# In-memory public arena for Season 3 Level 11. Stdlib only. No accounts.
from __future__ import annotations

import json
import math
import random
import secrets
import threading
import time
from urllib.parse import urlsplit

PREFIX = "/api/snake"
WORLD_RADIUS = 1100.0
BEAN_TARGET = 900
MAX_HUMANS = 16
TIMEOUT = 8.0
MIN_INTERVAL = 0.05
BASE_SPEED = 140.0
BOOST_SPEED = 210.0
TURN_RATE = 3.6
SEGMENT_GAP = 10.0
BASE_SEGMENTS = 12
HEAD_RADIUS = 8.0
BEAN_RADIUS = 5.0
VIEW_RADIUS = 720.0
SKIN_W = 32
SKIN_H = 16
SKIN_MAX_COLORS = 16
SKIN_MAX_JSON = 4096
RESPAWN_WAIT = 1.6
BOOST_DRAIN = 4.2
MAX_BODY = 65536

HEX = "0123456789ABCDEF"


def clamp(value, low, high, default=0.0):
    try:
        number = float(value)
    except (TypeError, ValueError):
        return default
    if number != number or number in (float("inf"), float("-inf")):
        return default
    return max(low, min(high, number))


def wrap_angle(angle):
    x = angle
    while x > math.pi:
        x -= math.tau
    while x < -math.pi:
        x += math.tau
    return x


def default_skin():
    colors = ["#2bb673", "#1e8a54", "#e8f7ee", "#0d3b24"]
    cells = []
    for y in range(SKIN_H):
        for x in range(SKIN_W):
            if y < 2 or y >= SKIN_H - 2:
                cells.append("2")
            elif (x + y) % 8 < 3:
                cells.append("1")
            else:
                cells.append("0")
    return {"w": SKIN_W, "h": SKIN_H, "colors": colors, "cells": "".join(cells)}


def validate_skin(raw):
    if raw is None:
        return default_skin()
    if not isinstance(raw, dict):
        raise ValueError("皮肤格式无效")
    packed = json.dumps(raw, ensure_ascii=False, separators=(",", ":"))
    if len(packed.encode("utf-8")) > SKIN_MAX_JSON:
        raise ValueError("皮肤过大")
    w = int(raw.get("w") or 0)
    h = int(raw.get("h") or 0)
    if w != SKIN_W or h != SKIN_H:
        raise ValueError("皮肤尺寸无效")
    colors = raw.get("colors")
    if not isinstance(colors, list) or not 1 <= len(colors) <= SKIN_MAX_COLORS:
        raise ValueError("皮肤颜色无效")
    clean_colors = []
    for item in colors:
        if not isinstance(item, str) or len(item) != 7 or not item.startswith("#"):
            raise ValueError("皮肤颜色无效")
        try:
            int(item[1:], 16)
        except ValueError as exc:
            raise ValueError("皮肤颜色无效") from exc
        clean_colors.append("#" + item[1:].lower())
    cells = raw.get("cells")
    if not isinstance(cells, str) or len(cells) != w * h:
        raise ValueError("皮肤图案无效")
    max_index = len(clean_colors) - 1
    out = []
    for ch in cells.upper():
        if ch not in HEX:
            raise ValueError("皮肤图案无效")
        idx = int(ch, 16)
        if idx > max_index:
            raise ValueError("皮肤图案无效")
        out.append(HEX[idx])
    return {"w": w, "h": h, "colors": clean_colors, "cells": "".join(out)}


def length_from_score(score):
    return BASE_SEGMENTS + int(max(0, score) * 0.65)


class SnakeHub:
    def __init__(self, now=time.time, rng=None):
        self.now = now
        self.rng = rng or random.Random(20261125)
        self.lock = threading.Lock()
        self.players = {}
        self.beans = {}
        self.next_bean = 1
        self.tick_at = now()
        self._seed_beans()

    def _rand(self):
        return self.rng.random()

    def _seed_beans(self):
        while len(self.beans) < BEAN_TARGET:
            self._spawn_bean(1 if self._rand() > 0.08 else 3)

    def _spawn_bean(self, value=1, x=None, y=None):
        if x is None or y is None:
            ang = self._rand() * math.tau
            rad = math.sqrt(self._rand()) * (WORLD_RADIUS - 30)
            x = math.cos(ang) * rad
            y = math.sin(ang) * rad
        bean_id = self.next_bean
        self.next_bean += 1
        self.beans[bean_id] = {"id": bean_id, "x": x, "y": y, "v": 1 if value <= 1 else 3}
        return self.beans[bean_id]

    def _purge(self, t):
        stale = [key for key, rec in self.players.items() if t - rec["seen"] > TIMEOUT]
        for key in stale:
            rec = self.players.get(key)
            if rec and not rec.get("paused"):
                self._kill(rec, drop=True)
            self.players.pop(key, None)

    def _safe_spawn(self):
        for _ in range(40):
            ang = self._rand() * math.tau
            rad = math.sqrt(self._rand()) * (WORLD_RADIUS * 0.72)
            x, y = math.cos(ang) * rad, math.sin(ang) * rad
            if all(math.hypot(x - p["x"], y - p["y"]) > 80 for p in self.players.values() if p["alive"]):
                return x, y, ang + math.pi
        return 0.0, 0.0, 0.0

    def _build_body(self, x, y, heading, segments):
        body = []
        dx, dy = math.cos(heading), math.sin(heading)
        for i in range(segments):
            body.append((x - dx * SEGMENT_GAP * i, y - dy * SEGMENT_GAP * i))
        return body

    def _make_player(self, t, name, skin):
        x, y, heading = self._safe_spawn()
        pid = secrets.token_urlsafe(8)
        return {
            "id": pid,
            "name": name,
            "x": x,
            "y": y,
            "heading": heading,
            "want": heading,
            "boost": False,
            "alive": True,
            "score": 0,
            "best": 0,
            "body": self._build_body(x, y, heading, BASE_SEGMENTS),
            "skin": skin,
            "deadAt": 0,
            "paused": False,
            "pausedAt": 0,
            "joinedAt": t,
            "seen": t,
            "last": 0,
            "deaths": 0,
        }

    def _target_segments(self, player):
        return min(420, length_from_score(player["score"]))

    def _move_player(self, player, dt):
        if not player["alive"]:
            return
        delta = wrap_angle(player["want"] - player["heading"])
        max_turn = TURN_RATE * dt
        if delta > max_turn:
            delta = max_turn
        elif delta < -max_turn:
            delta = -max_turn
        player["heading"] = wrap_angle(player["heading"] + delta)
        speed = BOOST_SPEED if player["boost"] and player["score"] > 6 else BASE_SPEED
        if player["boost"] and player["score"] > 6:
            player["score"] = max(0, player["score"] - BOOST_DRAIN * dt)
        player["x"] += math.cos(player["heading"]) * speed * dt
        player["y"] += math.sin(player["heading"]) * speed * dt
        if math.hypot(player["x"], player["y"]) > WORLD_RADIUS - HEAD_RADIUS:
            self._kill(player, drop=True)
            return
        body = player["body"]
        body.insert(0, (player["x"], player["y"]))
        # tighten chain
        for i in range(1, len(body)):
            px, py = body[i - 1]
            cx, cy = body[i]
            dist = math.hypot(px - cx, py - cy)
            if dist > SEGMENT_GAP and dist > 1e-6:
                k = (dist - SEGMENT_GAP) / dist
                body[i] = (cx + (px - cx) * k, cy + (py - cy) * k)
        target = self._target_segments(player)
        if len(body) > target:
            del body[target:]
        elif len(body) < target:
            tail = body[-1]
            while len(body) < target:
                body.append(tail)
        player["body"] = body

    def _eat(self, player):
        if not player["alive"]:
            return []
        eaten = []
        hx, hy = player["x"], player["y"]
        reach = HEAD_RADIUS + BEAN_RADIUS
        # local scan: iterate copy because we mutate
        # spatial bucket
        cell = 48
        nearby = []
        gx, gy = int(hx // cell), int(hy // cell)
        buckets = self._bean_buckets(cell)
        for ox in range(-2, 3):
            for oy in range(-2, 3):
                nearby.extend(buckets.get((gx + ox, gy + oy), ()))
        for bean in nearby:
            if math.hypot(hx - bean["x"], hy - bean["y"]) <= reach:
                player["score"] += bean["v"]
                player["best"] = max(player["best"], player["score"])
                eaten.append(bean["id"])
                self.beans.pop(bean["id"], None)
        while len(self.beans) < BEAN_TARGET:
            self._spawn_bean(1 if self._rand() > 0.08 else 3)
        return eaten

    def _bean_buckets(self, cell=48):
        buckets = {}
        for bean in self.beans.values():
            key = (int(bean["x"] // cell), int(bean["y"] // cell))
            buckets.setdefault(key, []).append(bean)
        return buckets

    def _collide(self):
        living = [p for p in self.players.values() if p["alive"]]
        # precompute others' segments skipping the neck
        for hunter in living:
            if not hunter["alive"]:
                continue
            hx, hy = hunter["x"], hunter["y"]
            for other in living:
                if other is hunter or not other["alive"]:
                    continue
                segs = other["body"][4:]
                for sx, sy in segs:
                    if math.hypot(hx - sx, hy - sy) <= HEAD_RADIUS + 4:
                        self._kill(hunter, drop=True)
                        break

    def _kill(self, player, drop=True):
        if not player["alive"]:
            return
        player["alive"] = False
        player["deadAt"] = self.now()
        player["deaths"] += 1
        player["boost"] = False
        if drop:
            step = max(1, len(player["body"]) // 28)
            for i, (x, y) in enumerate(player["body"]):
                if i % step == 0:
                    jitter = (self._rand() - 0.5) * 8
                    self._spawn_bean(1, x + jitter, y + jitter)
        player["body"] = []
        player["score"] = 0

    def _respawn(self, player, t, force=False):
        if player.get("paused"):
            return
        if player["alive"]:
            return
        if not force and t - player["deadAt"] < RESPAWN_WAIT:
            return
        x, y, heading = self._safe_spawn()
        player.update({
            "x": x, "y": y, "heading": heading, "want": heading,
            "alive": True, "score": 0, "boost": False,
            "body": self._build_body(x, y, heading, BASE_SEGMENTS),
            "deadAt": 0,
        })

    def _tick(self, t):
        self._purge(t)
        dt = min(0.25, max(0.0, t - self.tick_at))
        self.tick_at = t
        if dt <= 0:
            return
        steps = max(1, int(math.ceil(dt / 0.05)))
        step = dt / steps
        for _ in range(steps):
            for player in list(self.players.values()):
                self._respawn(player, t)
                self._move_player(player, step)
                self._eat(player)
            self._collide()

    def _downsample(self, body, keep=36):
        if len(body) <= keep:
            return [{"x": p[0], "y": p[1]} for p in body]
        step = max(1, (len(body) - 1) / (keep - 1))
        out = []
        i = 0.0
        while len(out) < keep - 1:
            idx = min(len(body) - 1, int(round(i)))
            x, y = body[idx]
            out.append({"x": x, "y": y})
            i += step
        tail = body[-1]
        out.append({"x": tail[0], "y": tail[1]})
        return out

    def _public(self, player, detailed=False):
        keep = 56 if detailed else 32
        return {
            "id": player["id"],
            "name": player["name"],
            "x": player["x"],
            "y": player["y"],
            "heading": player["heading"],
            "alive": player["alive"],
            "score": int(player["score"]),
            "best": int(player["best"]),
            "kind": "player",
            "boost": bool(player["boost"] and player["alive"]),
            "skin": player["skin"],
            "paused": bool(player.get("paused")),
            "body": self._downsample(player["body"], keep) if player["alive"] and not player.get("paused") else [],
            "respawnIn": 0 if player["alive"] or player.get("paused") else max(0, RESPAWN_WAIT - (self.now() - player["deadAt"])),
        }

    def _ranking(self):
        rows = sorted(self.players.values(), key=lambda p: (p["score"] if (p["alive"] or p.get("paused")) else -1, p["best"]), reverse=True)
        out = []
        for i, p in enumerate(rows, 1):
            out.append({
                "place": i,
                "id": p["id"],
                "name": p["name"],
                "score": int(p["score"] if (p["alive"] or p.get("paused")) else 0),
                "best": int(p["best"]),
                "alive": p["alive"],
                "paused": bool(p.get("paused")),
                "kind": "player",
            })
        return out

    def _beans_near(self, x, y):
        out = []
        r = VIEW_RADIUS
        for bean in self.beans.values():
            if math.hypot(bean["x"] - x, bean["y"] - y) <= r:
                out.append({"id": bean["id"], "x": bean["x"], "y": bean["y"], "v": bean["v"]})
        return out

    def _view(self, session):
        rec = self.players[session]
        others = [self._public(p) for key, p in self.players.items() if key != session]
        view = {
            "ok": True,
            "session": session,
            "playerId": rec["id"],
            "online": len(self.players),
            "you": self._public(rec, detailed=True),
            "peers": others,
            "beans": self._beans_near(rec["x"], rec["y"]),
            "ranking": self._ranking(),
            "world": {"radius": WORLD_RADIUS, "beanTarget": BEAN_TARGET, "maxHumans": MAX_HUMANS, "pauseKeepLength": True, "pauseSessionSeconds": TIMEOUT},
            "serverTime": self.now(),
            "paused": bool(rec.get("paused")),
        }
        if rec.get("paused"):
            view["onlineNote"] = "你已暂停。长度、积分和皮肤由服务器保存，蛇已暂时离开场地：不会挡路、不会掉豆、也不能吃豆。其他玩家仍在移动。继续后会在安全位置以原来的长度出现。进度只保存在当前会话里，约 %s 秒无联络会掉线丢失，服务器重启也不会保留。" % int(TIMEOUT)
        return view

    def _resume_from_pause(self, player, t):
        x, y, heading = self._safe_spawn()
        segments = min(420, max(BASE_SEGMENTS, length_from_score(player["score"])))
        player.update({
            "x": x, "y": y, "heading": heading, "want": heading,
            "alive": True, "boost": False, "paused": False, "pausedAt": 0,
            "body": self._build_body(x, y, heading, segments),
            "deadAt": 0,
        })

    def _set_paused(self, player, paused, t):
        paused = bool(paused)
        if paused == bool(player.get("paused")):
            return
        if paused:
            player["paused"] = True
            player["pausedAt"] = t
            player["boost"] = False
            player["alive"] = False
            player["body"] = []
            # Keep score. Do not drop beans, do not trust any client-submitted length.
        else:
            player["paused"] = False
            player["pausedAt"] = 0
            self._resume_from_pause(player, t)

    def join(self, body):
        t = self.now()
        self._tick(t)
        if len(self.players) >= MAX_HUMANS:
            return {"ok": False, "error": "当前场地已满，请稍后再试", "status": 429}
        name = body.get("name") if isinstance(body, dict) else None
        if not isinstance(name, str) or not name.strip():
            name = "你"
        name = name.strip()[:12]
        try:
            skin = validate_skin(body.get("skin") if isinstance(body, dict) else None)
        except ValueError as error:
            return {"ok": False, "error": str(error), "status": 400}
        session = secrets.token_urlsafe(18)
        self.players[session] = self._make_player(t, name, skin)
        view = self._view(session)
        view["onlineNote"] = "已自动加入同一场地，不用建房间。"
        return view

    def sync(self, body):
        t = self.now()
        session = body.get("session") if isinstance(body, dict) else None
        rec = self.players.get(session)
        if not rec:
            return {"ok": False, "error": "会话无效", "status": 401}
        if isinstance(body, dict) and "paused" in body:
            self._set_paused(rec, body.get("paused"), t)
        rec["seen"] = t
        if t - rec["last"] < MIN_INTERVAL:
            self._tick(t)
            return self._view(session)
        rec["last"] = t
        if rec.get("paused"):
            rec["boost"] = False
        else:
            rec["want"] = wrap_angle(clamp(body.get("heading"), -20, 20, rec["heading"]))
            rec["boost"] = bool(body.get("boost"))
        if "skin" in body and body.get("skin") is not None:
            try:
                rec["skin"] = validate_skin(body.get("skin"))
            except ValueError as error:
                return {"ok": False, "error": str(error), "status": 400}
        # Never accept client-submitted score, length, or body.
        self._tick(t)
        return self._view(session)

    def leave(self, body):
        session = body.get("session") if isinstance(body, dict) else None
        rec = self.players.pop(session, None)
        if rec:
            self._kill(rec, drop=True)
        return {"ok": True, "online": len(self.players)}

    def handle_action(self, action, body):
        with self.lock:
            if action == "join":
                return self.join(body)
            if action == "sync":
                return self.sync(body)
            if action == "leave":
                return self.leave(body)
            return {"ok": False, "error": "未知操作", "status": 404}


HUB = SnakeHub()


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
    if length > MAX_BODY:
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
