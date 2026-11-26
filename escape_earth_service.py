# In-memory public scene for Season 3 Level 9. Stdlib only. No accounts.
from __future__ import annotations

import json
import secrets
import threading
import time
from urllib.parse import urlsplit

PREFIX = "/api/escape-earth"
MAX_CLIENTS = 16
TIMEOUT = 8.0
MIN_INTERVAL = 0.08
PHASES = {
    "intro", "city", "night", "track", "train", "invite", "board",
    "voyage", "moon", "refuse", "quake", "lava", "dead",
}
EARTH = {"city", "night", "track", "train", "invite", "board", "refuse", "quake", "lava"}


def phase_area(phase):
    if phase == "voyage":
        return "voyage"
    if phase == "moon":
        return "moon"
    if phase in EARTH:
        return "earth"
    return "none"


def clamp(value, low, high, default=0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if number != number or number in (float("inf"), float("-inf")):
        return default
    return max(low, min(high, number))


class EscapeEarthHub:
    def __init__(self, now=time.time):
        self.now = now
        self.lock = threading.Lock()
        self.players = {}

    def _purge(self, t):
        stale = [key for key, player in self.players.items() if t - player["seen"] > TIMEOUT]
        for key in stale:
            self.players.pop(key, None)

    def _peer(self, player):
        return {
            "id": player["id"],
            "x": player["x"],
            "y": player["y"],
            "z": player["z"],
            "yaw": player["yaw"],
            "phase": player["phase"],
            "area": player["area"],
        }

    def _roster(self, session=None):
        t = self.now()
        self._purge(t)
        peers = [self._peer(player) for key, player in self.players.items() if key != session]
        return peers, len(self.players)

    def _pose(self, body, player=None):
        phase = body.get("phase") if isinstance(body, dict) else None
        if phase not in PHASES:
            phase = player["phase"] if player else "city"
        return {
            "phase": phase,
            "area": phase_area(phase),
            "x": clamp(body.get("x") if isinstance(body, dict) else None, -40, 40, player["x"] if player else 0),
            "y": clamp(body.get("y") if isinstance(body, dict) else None, -4, 8, player["y"] if player else 0),
            "z": clamp(body.get("z") if isinstance(body, dict) else None, -40, 40, player["z"] if player else 6),
            "yaw": clamp(body.get("yaw") if isinstance(body, dict) else None, -20, 20, player["yaw"] if player else 0),
        }

    def join(self, body):
        t = self.now()
        with self.lock:
            self._purge(t)
            session = body.get("session") if isinstance(body, dict) else None
            player = self.players.get(session) if isinstance(session, str) else None
            if player is None:
                if len(self.players) >= MAX_CLIENTS:
                    return {"ok": False, "error": "公共场景已满", "status": 429}
                session = secrets.token_urlsafe(16)
                player = {
                    "id": "p_" + secrets.token_hex(8),
                    "seen": t,
                    "last": 0,
                    **self._pose(body or {}),
                }
                self.players[session] = player
            else:
                if t - player["last"] >= MIN_INTERVAL:
                    player.update(self._pose(body, player), seen=t, last=t)
                else:
                    player["seen"] = t
            peers, online = self._roster(session)
            return {
                "ok": True,
                "session": session,
                "playerId": player["id"],
                "peers": peers,
                "online": online,
                "public": True,
            }

    def sync(self, body):
        t = self.now()
        session = body.get("session") if isinstance(body, dict) else None
        with self.lock:
            self._purge(t)
            player = self.players.get(session) if isinstance(session, str) else None
            if not player:
                return {"ok": False, "error": "需要重新加入公共场景", "status": 401}
            if t - player["last"] < MIN_INTERVAL:
                peers, online = self._roster(session)
                return {"ok": True, "playerId": player["id"], "peers": peers, "online": online, "throttled": True}
            player.update(self._pose(body, player), seen=t, last=t)
            peers, online = self._roster(session)
            return {"ok": True, "playerId": player["id"], "peers": peers, "online": online}

    def leave(self, body):
        session = body.get("session") if isinstance(body, dict) else None
        with self.lock:
            self.players.pop(session, None)
            peers, online = self._roster()
            return {"ok": True, "peers": peers, "online": online}

    def handle_action(self, action, body):
        if action == "join":
            return self.join(body)
        if action == "sync":
            return self.sync(body)
        if action == "leave":
            return self.leave(body)
        return {"ok": False, "error": "未知请求", "status": 404}


HUB = EscapeEarthHub()


def handle(handler):
    parts = urlsplit(handler.path)
    if not parts.path.startswith(PREFIX + "/") and parts.path != PREFIX:
        return False
    method = (getattr(handler, "command", None) or "").upper()
    if method and method != "POST":
        _reply(handler, {"ok": False, "error": "请使用 POST"}, 405)
        return True
    action = parts.path[len(PREFIX):].strip("/") or ""
    length = int(handler.headers.get("Content-Length") or 0)
    if length > 8000:
        _reply(handler, {"ok": False, "error": "请求过大"}, 413)
        return True
    raw = handler.rfile.read(length) if length else b"{}"
    try:
        body = json.loads(raw.decode("utf-8") or "{}")
    except (ValueError, UnicodeDecodeError):
        _reply(handler, {"ok": False, "error": "格式无效"}, 400)
        return True
    if not isinstance(body, dict):
        _reply(handler, {"ok": False, "error": "格式无效"}, 400)
        return True
    result = HUB.handle_action(action, body)
    _reply(handler, result, int(result.pop("status", 200)))
    return True


def _reply(handler, payload, status=200):
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)
