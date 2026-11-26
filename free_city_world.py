"""自由城市联机世界：协议、碰撞、校验与会话状态。忠实移植自 Origin 仓库 1.2.0。"""
from __future__ import annotations

import json
import math
import secrets
import threading
import time
from typing import Any, Callable, Optional

from free_city_layout import layout as default_layout
from free_city_life import create_life
from free_city_move import (
    CLIENT_RADIUS,
    SERVER_RADIUS,
    is_blocked,
    near_bench,
    slide_move,
    spawn_slot,
    inside_hall,
    wrap_angle,
    camera_right,
    yaw_from_direction,
)

PROTOCOL_VERSION = 1
POSES = ("idle", "walk", "run", "sit")
SHIRTS = [
    "#2c6e9e", "#3f6d4e", "#8d4636", "#a07a2e", "#4c4a78",
    "#6d3c52", "#3c6a68", "#7d5a3a", "#3d5680", "#8a6238",
]
SKINS = ["#f3d3bc", "#e4b48d", "#c68642", "#8d5524", "#f6d8c8", "#a86b45"]
MAX_SPEED = 6.1
ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"


def hash_string(value: str) -> int:
    h = 2166136261
    for ch in value:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def round3(n: float) -> float:
    return round(n * 1000) / 1000


def public_player(inp: dict) -> dict:
    return {
        "id": inp["id"],
        "color": inp["color"],
        "skin": inp["skin"],
        "x": round3(inp["x"]),
        "y": 0,
        "z": round3(inp["z"]),
        "yaw": round3(inp["yaw"]),
        "pitch": round3(inp["pitch"]),
        "headYaw": round3(inp["headYaw"]),
        "pose": inp["pose"],
    }


def _finite(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def parse_client_message(raw: Any) -> dict:
    if not raw or not isinstance(raw, dict):
        return {"kind": "invalid", "reason": "not-object"}
    if raw.get("v") != 1:
        return {"kind": "invalid", "reason": "version"}
    if raw.get("t") == "ping":
        return {"kind": "ping"}
    if raw.get("t") != "state":
        return {"kind": "ignore"}
    pose = raw.get("pose")
    if not isinstance(pose, str) or pose not in POSES:
        return {"kind": "invalid", "reason": "pose"}
    if not _finite(raw.get("x")) or not _finite(raw.get("y")) or not _finite(raw.get("z")):
        return {"kind": "invalid", "reason": "position"}
    if not _finite(raw.get("yaw")) or not _finite(raw.get("pitch")) or not _finite(raw.get("headYaw")):
        return {"kind": "invalid", "reason": "angle"}
    seq = raw.get("seq")
    if not isinstance(seq, int) or isinstance(seq, bool) or seq < 0 or seq > 1e15:
        return {"kind": "invalid", "reason": "seq"}
    if raw["y"] < -0.3 or raw["y"] > 0.5:
        return {"kind": "invalid", "reason": "height"}
    if raw["pitch"] < -1.45 or raw["pitch"] > 1.45:
        return {"kind": "invalid", "reason": "pitch"}
    return {
        "kind": "state",
        "state": {
            "t": "state",
            "v": 1,
            "x": raw["x"],
            "y": 0,
            "z": raw["z"],
            "yaw": wrap_angle(raw["yaw"]),
            "pitch": raw["pitch"],
            "headYaw": wrap_angle(raw["headYaw"]),
            "pose": pose,
            "seq": seq,
        },
    }


def _make_id(used: set[str]) -> str:
    for _ in range(8):
        ident = "".join(secrets.choice(ALPHABET) for _ in range(5))
        if ident not in used:
            return ident
    return f"{int(time.time() * 1000):x}{secrets.randbelow(1000)}"


class Connection:
    def __init__(self, ident: str, rejected: Optional[str] = None):
        self.id = ident
        self.rejected = rejected
        self._push: Callable[[str], None] = lambda raw: None
        self._close: Callable[[], None] = lambda: None

    def push(self, raw: str) -> None:
        self._push(raw)

    def close(self) -> None:
        self._close()


class World:
    def __init__(self, options: Optional[dict] = None):
        options = options or {}
        self._now = options.get("now") or (lambda: int(time.time() * 1000))
        self.max_players = options.get("maxPlayers", 32)
        self.city = options.get("layout") or default_layout
        self._conns: dict[str, dict] = {}
        self._color_index = 0
        life_opts = {"now": self._now}
        if "minute" in options and options["minute"] is not None:
            life_opts["minute"] = options["minute"]
        self.life = create_life(life_opts)
        self._life_at = self._now()
        self.lock = threading.RLock()

    def _view(self, conn: dict) -> dict:
        return public_player({
            "id": conn["id"],
            "color": conn["color"],
            "skin": conn["skin"],
            "x": conn["x"],
            "y": 0,
            "z": conn["z"],
            "yaw": conn["yaw"],
            "pitch": conn["pitch"],
            "headYaw": conn["headYaw"],
            "pose": conn["pose"],
        })

    def _broadcast(self, message: dict, except_id: Optional[str] = None) -> None:
        payload = message
        for conn in list(self._conns.values()):
            if conn["kicked"] or conn["id"] == except_id:
                continue
            conn["sink"](payload)

    def _remove(self, conn: dict) -> None:
        if conn["kicked"]:
            return
        conn["kicked"] = True
        self._conns.pop(conn["id"], None)
        self._broadcast({"t": "leave", "v": 1, "id": conn["id"], "online": len(self._conns)})

    def _kick(self, conn: dict, reason: str) -> None:
        notify = conn.get("onKick")
        self._remove(conn)
        if notify:
            notify(reason)

    def _correct(self, conn: dict) -> None:
        conn["sink"]({"t": "correct", "v": 1, "x": round3(conn["x"]), "z": round3(conn["z"]), "yaw": round3(conn["yaw"])})

    def _sit_or_idle(self, pose: str, x: float, z: float) -> str:
        if pose == "sit" and not near_bench(self.city, x, z, 1.85):
            return "idle"
        return pose

    def _commit(self, conn: dict, nxt: dict, tm: int) -> None:
        conn["x"] = nxt["x"]
        conn["z"] = nxt["z"]
        conn["yaw"] = nxt["yaw"]
        conn["pitch"] = nxt["pitch"]
        conn["headYaw"] = nxt["headYaw"]
        conn["pose"] = nxt["pose"]
        conn["seq"] = nxt["seq"]
        conn["lastMs"] = tm
        conn["placed"] = True
        conn["bad"] = 0

    def _apply_state(self, conn: dict, state: dict, tm: int) -> None:
        if state["seq"] <= conn["seq"]:
            return
        blocked = is_blocked(self.city, state["x"], state["z"], SERVER_RADIUS)
        if not conn["placed"]:
            conn["seq"] = state["seq"]
            conn["lastMs"] = tm
            if blocked:
                conn["placed"] = True
                self._correct(conn)
                return
            self._commit(conn, {**state, "pose": self._sit_or_idle(state["pose"], state["x"], state["z"])}, tm)
            return
        dt = min(3, max(0.05, (tm - conn["lastMs"]) / 1000))
        distance = math.hypot(state["x"] - conn["x"], state["z"] - conn["z"])
        allowed = MAX_SPEED * dt + 0.45
        conn["seq"] = state["seq"]
        conn["lastMs"] = tm
        if blocked or distance > allowed:
            conn["bad"] += 1
            if blocked or distance > 8 or conn["bad"] >= 2:
                conn["bad"] = 0
                self._correct(conn)
            return
        self._commit(conn, {**state, "pose": self._sit_or_idle(state["pose"], state["x"], state["z"])}, tm)

    def tick(self) -> None:
        with self.lock:
            tm = self._now()
            self.life.step(min(1, max(0, (tm - self._life_at) / 1000)), tm)
            self._life_at = tm
            npcs = self.life.npcs()
            minute = self.life.minute()
            for conn in list(self._conns.values()):
                players = [self._view(other) for other in self._conns.values() if other["id"] != conn["id"]]
                conn["sink"]({
                    "t": "snapshot", "v": 1, "now": tm, "online": len(self._conns),
                    "minute": minute, "npcs": npcs, "players": players,
                })

    def connect(self, sink: Callable[[dict], None], hooks: Optional[dict] = None) -> Connection:
        with self.lock:
            if len(self._conns) >= self.max_players:
                sink({"t": "full", "v": 1, "max": self.max_players})
                if hooks and hooks.get("onKick"):
                    hooks["onKick"]("full")
                conn = Connection("", "full")
                return conn
            slot = spawn_slot(self.city, len(self._conns))
            ident = _make_id(set(self._conns))
            rec = {
                "id": ident,
                "color": SHIRTS[self._color_index % len(SHIRTS)],
                "skin": SKINS[self._color_index % len(SKINS)],
                "x": slot["x"],
                "z": slot["z"],
                "yaw": slot["yaw"],
                "pitch": 0,
                "headYaw": self.city["spawn"]["yaw"],
                "pose": "idle",
                "seq": -1,
                "placed": False,
                "lastMs": self._now(),
                "bad": 0,
                "strikes": 0,
                "windowStart": self._now(),
                "windowCount": 0,
                "sink": sink,
                "onKick": (hooks or {}).get("onKick"),
                "kicked": False,
            }
            self._color_index += 1
            self._conns[ident] = rec
            others = [self._view(other) for other in self._conns.values() if other["id"] != ident]
            sink({
                "t": "welcome", "v": 1, "id": ident, "color": rec["color"], "skin": rec["skin"],
                "x": slot["x"], "z": slot["z"], "yaw": slot["yaw"], "online": len(self._conns),
                "minute": self.life.minute(), "npcs": self.life.npcs(), "players": others,
            })
            self._broadcast({"t": "join", "v": 1, "player": self._view(rec), "online": len(self._conns)}, ident)

        connection = Connection(ident)

        def push(raw: str) -> None:
            with self.lock:
                if rec["kicked"]:
                    return
                tm = self._now()
                if tm - rec["windowStart"] >= 1000:
                    rec["windowStart"] = tm
                    rec["windowCount"] = 0
                rec["windowCount"] += 1
                if rec["windowCount"] > 40:
                    rec["strikes"] += 1
                    if rec["strikes"] >= 3:
                        self._kick(rec, "rate")
                    return
                if len(raw.encode("utf-8")) > 2048 and len(raw) > 2048:
                    # JS uses string length; match JS raw.length
                    pass
                if len(raw) > 2048:
                    self._kick(rec, "size")
                    return
                try:
                    payload = json.loads(raw)
                except Exception:
                    rec["strikes"] += 1
                    if rec["strikes"] >= 8:
                        self._kick(rec, "json")
                    return
                parsed = parse_client_message(payload)
                if parsed["kind"] == "invalid":
                    rec["strikes"] += 1
                    if rec["strikes"] >= 8:
                        self._kick(rec, parsed["reason"])
                    return
                if parsed["kind"] == "state":
                    self._apply_state(rec, parsed["state"], tm)

        def close() -> None:
            with self.lock:
                self._remove(rec)

        connection._push = push
        connection._close = close
        return connection

    def online(self) -> int:
        with self.lock:
            return len(self._conns)

    def ids(self) -> list[str]:
        with self.lock:
            return list(self._conns.keys())

    def player(self, ident: str):
        with self.lock:
            rec = self._conns.get(ident)
            return self._view(rec) if rec else None


def create_world(options: Optional[dict] = None) -> World:
    return World(options)
