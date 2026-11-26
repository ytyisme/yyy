"""NPC 日程与寻路。忠实移植自 shared/life.ts。"""
from __future__ import annotations

import math
from typing import Callable, Optional

from free_city_layout import layout
from free_city_move import camera_right, car_blocks_step, is_blocked, slide_move, yaw_from_direction

SIM_MINUTES_PER_REAL_SECOND = 1.2
LIFE_EPOCH_MS = 1763683200000  # Date.parse("2026-11-21T00:00:00Z")

LINES = ["这杯有点烫", "下午的光正好", "面包刚出炉", "这本书的封面不错", "花今天开得齐", "回去的路不远", "这边阴凉一点", "活动室的门开着"]
LIFE_LINES = LINES

PI = math.pi

PLACES = [
    {"id": "homeW", "x": -64.5, "z": 12.15, "yaw": 0.4, "label": "西边住处", "kind": "home"},
    {"id": "homeMid", "x": -28, "z": 12.15, "yaw": PI, "label": "梧桐住处", "kind": "home"},
    {"id": "homeE", "x": 64, "z": 12.15, "yaw": PI, "label": "东边住处", "kind": "home"},
    {"id": "homeS", "x": -64, "z": -4.05, "yaw": 0.2, "label": "南巷住处", "kind": "home"},
    {"id": "homeN", "x": 60, "z": -4.05, "yaw": PI, "label": "里仁住处", "kind": "home"},
    {"id": "book", "x": -58, "z": 12.15, "yaw": PI, "label": "青石书店", "kind": "shop"},
    {"id": "bread", "x": -43, "z": 12.15, "yaw": PI, "label": "巷口面包", "kind": "shop"},
    {"id": "cafe", "x": -6, "z": 12.15, "yaw": PI, "label": "午后咖啡", "kind": "cafe"},
    {"id": "grocery", "x": 16, "z": 12.15, "yaw": PI, "label": "日常杂货", "kind": "shop"},
    {"id": "noodle", "x": -62, "z": -4.05, "yaw": 0, "label": "里巷面馆", "kind": "shop"},
    {"id": "stationery", "x": -48, "z": -4.05, "yaw": 0, "label": "南窗文具", "kind": "shop"},
    {"id": "flower", "x": -8, "z": -4.05, "yaw": 0, "label": "晴川花店", "kind": "shop"},
    {"id": "wood", "x": 14, "z": -4.05, "yaw": 0, "label": "原木家具", "kind": "shop"},
    {"id": "benchRoad", "x": 3.2, "z": 13.15, "yaw": 0, "label": "梧桐路长椅", "kind": "bench"},
    {"id": "benchPlaza", "x": -6, "z": -48, "yaw": 0, "label": "广场长椅", "kind": "bench"},
    {"id": "benchPark", "x": 58, "z": 39.4, "yaw": 0, "label": "公园长椅", "kind": "bench"},
    {"id": "hall", "x": 52, "z": -41.2, "yaw": PI, "label": "社区活动室", "kind": "hall"},
    {"id": "park", "x": 52, "z": 26, "yaw": 0.6, "label": "公园小径", "kind": "park", "loop": [{"x": 46, "z": 24}, {"x": 58, "z": 24}, {"x": 60, "z": 34}, {"x": 48, "z": 36}]},
    {"id": "plaza", "x": 4, "z": -46, "yaw": 1, "label": "石坊广场", "kind": "park", "loop": [{"x": -2, "z": -45}, {"x": 10, "z": -45}, {"x": 8, "z": -52}, {"x": -2, "z": -51}]},
    {"id": "crossing", "x": -18.6, "z": 4, "yaw": 0, "label": "青枫路口", "kind": "park", "loop": [
        {"x": -18.6, "z": 11.4}, {"x": -18.6, "z": -3.4}, {"x": -12.2, "z": -4.05}, {"x": -12.2, "z": 12.15},
    ]},
]

PEOPLE = [
    {"id": "baker", "shirt": "#8d4636", "pants": "#2c3138", "skin": "#f0d0b4", "hair": 1, "outfit": 2, "speed": 1.22, "beats": [
        {"at": 0, "place": "homeW", "activity": "home"},
        {"at": 7 * 60, "place": "bread", "activity": "work"},
        {"at": 11 * 60, "place": "cafe", "activity": "eat"},
        {"at": 12 * 60 + 30, "place": "bread", "activity": "work"},
        {"at": 16 * 60 + 30, "place": "benchPark", "activity": "sit"},
        {"at": 19 * 60, "place": "homeW", "activity": "home"},
    ]},
    {"id": "reader", "shirt": "#2f4f6a", "pants": "#34302c", "skin": "#e4b48d", "hair": 0, "outfit": 1, "speed": 1.28, "beats": [
        {"at": 0, "place": "homeMid", "activity": "home"},
        {"at": 8 * 60 + 30, "place": "book", "activity": "browse"},
        {"at": 11 * 60 + 20, "place": "cafe", "activity": "eat"},
        {"at": 14 * 60, "place": "stationery", "activity": "browse"},
        {"at": 17 * 60, "place": "benchRoad", "activity": "sit"},
        {"at": 20 * 60, "place": "homeMid", "activity": "home"},
    ]},
    {"id": "florist", "shirt": "#3e6b4a", "pants": "#2a3330", "skin": "#f3d4c4", "hair": 2, "outfit": 2, "speed": 1.18, "beats": [
        {"at": 0, "place": "homeS", "activity": "home"},
        {"at": 8 * 60, "place": "flower", "activity": "work"},
        {"at": 12 * 60, "place": "noodle", "activity": "eat"},
        {"at": 13 * 60 + 20, "place": "flower", "activity": "work"},
        {"at": 17 * 60, "place": "park", "activity": "stroll"},
        {"at": 19 * 60 + 30, "place": "homeS", "activity": "home"},
    ]},
    {"id": "grocer", "shirt": "#3d6280", "pants": "#2e3238", "skin": "#c68642", "hair": 3, "outfit": 2, "speed": 1.2, "beats": [
        {"at": 0, "place": "homeN", "activity": "home"},
        {"at": 8 * 60, "place": "grocery", "activity": "work"},
        {"at": 12 * 60 + 10, "place": "cafe", "activity": "eat"},
        {"at": 13 * 60 + 10, "place": "grocery", "activity": "work"},
        {"at": 17 * 60 + 30, "place": "benchRoad", "activity": "sit"},
        {"at": 20 * 60 + 30, "place": "homeN", "activity": "home"},
    ]},
    {"id": "guest", "shirt": "#6d4c32", "pants": "#3a342e", "skin": "#f6d8c8", "hair": 4, "outfit": 3, "speed": 1.3, "beats": [
        {"at": 0, "place": "homeE", "activity": "home"},
        {"at": 9 * 60, "place": "plaza", "activity": "stroll"},
        {"at": 11 * 60, "place": "hall", "activity": "browse"},
        {"at": 13 * 60 + 20, "place": "book", "activity": "browse"},
        {"at": 14 * 60 + 40, "place": "cafe", "activity": "eat"},
        {"at": 17 * 60 + 30, "place": "homeE", "activity": "home"},
    ]},
    {"id": "student", "shirt": "#4c4a78", "pants": "#2c3144", "skin": "#a86b45", "hair": 0, "outfit": 0, "speed": 1.38, "beats": [
        {"at": 0, "place": "homeW", "activity": "home"},
        {"at": 9 * 60 + 30, "place": "stationery", "activity": "buy"},
        {"at": 11 * 60 + 40, "place": "book", "activity": "browse"},
        {"at": 13 * 60 + 40, "place": "benchRoad", "activity": "sit"},
        {"at": 14 * 60 + 50, "place": "cafe", "activity": "eat"},
        {"at": 18 * 60, "place": "homeW", "activity": "home"},
    ]},
    {"id": "cook", "shirt": "#8c3b32", "pants": "#2a2e33", "skin": "#e0b08a", "hair": 5, "outfit": 2, "speed": 1.16, "beats": [
        {"at": 0, "place": "homeS", "activity": "home"},
        {"at": 9 * 60, "place": "noodle", "activity": "work"},
        {"at": 14 * 60, "place": "grocery", "activity": "buy"},
        {"at": 15 * 60 + 30, "place": "noodle", "activity": "work"},
        {"at": 19 * 60, "place": "cafe", "activity": "eat"},
        {"at": 21 * 60, "place": "homeS", "activity": "home"},
    ]},
    {"id": "walker", "shirt": "#5b5346", "pants": "#32363c", "skin": "#8d5524", "hair": 1, "outfit": 1, "speed": 1.34, "beats": [
        {"at": 0, "place": "homeN", "activity": "home"},
        {"at": 7 * 60 + 40, "place": "park", "activity": "stroll"},
        {"at": 10 * 60, "place": "benchPark", "activity": "sit"},
        {"at": 12 * 60, "place": "crossing", "activity": "stroll"},
        {"at": 14 * 60 + 30, "place": "flower", "activity": "buy"},
        {"at": 16 * 60, "place": "hall", "activity": "browse"},
        {"at": 18 * 60 + 30, "place": "homeN", "activity": "home"},
    ]},
]

_graph_cache = None


def _hash(value: str) -> int:
    h = 2166136261
    for ch in value:
        h ^= ord(ch)
        h = (h * 16777619) & 0xFFFFFFFF
    return h


def _round(value: float) -> float:
    return round(value * 1000) / 1000


def place_by_id(ident: str) -> dict:
    for item in PLACES:
        if item["id"] == ident:
            return item
    raise KeyError(f"未知地点 {ident}")


def slots_of(place: dict) -> list[dict]:
    if place["kind"] in ("bench", "hall"):
        return [{"x": place["x"], "z": place["z"], "yaw": place["yaw"]}]
    right = camera_right(place["yaw"])
    offsets = [-0.75, 0.75] if place["kind"] == "home" else [0, 0.95, -0.95]
    slots = []
    for offset in offsets:
        slot = {"x": place["x"] + right["x"] * offset, "z": place["z"] + right["z"] * offset, "yaw": place["yaw"]}
        if not is_blocked(layout, slot["x"], slot["z"], 0.2):
            slots.append(slot)
    return slots if slots else [{"x": place["x"], "z": place["z"], "yaw": place["yaw"]}]


def segment_clear(ax: float, az: float, bx: float, bz: float) -> bool:
    dist = math.hypot(bx - ax, bz - az)
    steps = max(1, math.ceil(dist / 0.45))
    for i in range(steps + 1):
        t = i / steps
        if is_blocked(layout, ax + (bx - ax) * t, az + (bz - az) * t, 0.2):
            return False
    return True


def build_graph() -> dict:
    nodes = []

    def add(x, z):
        if is_blocked(layout, x, z, 0.2):
            return
        if any(math.hypot(node["x"] - x, node["z"] - z) < 0.8 for node in nodes):
            return
        nodes.append({"x": x, "z": z})

    x = -66
    while x <= 66:
        add(x, 12.15)
        add(x, -4.05)
        x += 7
    for xv in (-18.6, 32):
        z = 12.15
        while z >= -4.05:
            add(xv, z)
            z -= 2.8
    z = -8
    while z >= -48:
        add(-10, z)
        add(6, z)
        add(52, z)
        z -= 5.5
    add(52, -33)
    add(52, -35.5)
    add(52, -41.2)
    for place in PLACES:
        add(place["x"], place["z"])
        for slot in slots_of(place):
            add(slot["x"], slot["z"])
        for point in place.get("loop") or []:
            add(point["x"], point["z"])
    links = [[] for _ in nodes]
    for i in range(len(nodes)):
        for j in range(i + 1, len(nodes)):
            dist = math.hypot(nodes[i]["x"] - nodes[j]["x"], nodes[i]["z"] - nodes[j]["z"])
            if dist > 11 or dist < 0.05:
                continue
            if not segment_clear(nodes[i]["x"], nodes[i]["z"], nodes[j]["x"], nodes[j]["z"]):
                continue
            links[i].append(j)
            links[j].append(i)
    return {"nodes": nodes, "links": links}


def graph() -> dict:
    global _graph_cache
    if _graph_cache is None:
        _graph_cache = build_graph()
    return _graph_cache


def nearest(x: float, z: float, goal_x: float, goal_z: float) -> int:
    g = graph()
    best = 0
    score = math.inf
    for i, node in enumerate(g["nodes"]):
        if not segment_clear(x, z, node["x"], node["z"]) and math.hypot(node["x"] - x, node["z"] - z) > 0.4:
            continue
        value = math.hypot(node["x"] - x, node["z"] - z) + math.hypot(node["x"] - goal_x, node["z"] - goal_z) * 0.02
        if value < score:
            score = value
            best = i
    return best


def find_path(x: float, z: float, goal_x: float, goal_z: float) -> list[dict]:
    g = graph()
    start = nearest(x, z, goal_x, goal_z)
    end = nearest(goal_x, goal_z, x, z)
    open_list = [start]
    came = {}
    score = {start: 0}
    est = {start: math.hypot(g["nodes"][start]["x"] - g["nodes"][end]["x"], g["nodes"][start]["z"] - g["nodes"][end]["z"])}
    while open_list:
        open_list.sort(key=lambda a: est.get(a, math.inf))
        current = open_list.pop(0)
        if current == end:
            break
        for nxt in g["links"][current]:
            step = math.hypot(g["nodes"][current]["x"] - g["nodes"][nxt]["x"], g["nodes"][current]["z"] - g["nodes"][nxt]["z"])
            next_score = score.get(current, math.inf) + step
            if next_score + 0.01 < score.get(nxt, math.inf):
                came[nxt] = current
                score[nxt] = next_score
                est[nxt] = next_score + math.hypot(g["nodes"][nxt]["x"] - g["nodes"][end]["x"], g["nodes"][nxt]["z"] - g["nodes"][end]["z"])
                if nxt not in open_list:
                    open_list.append(nxt)
    chain = []
    if end in came or start == end:
        cursor = end
        guard = set()
        while cursor is not None and cursor not in guard:
            guard.add(cursor)
            chain.append(g["nodes"][cursor])
            cursor = came.get(cursor)
        chain.reverse()
    if not chain:
        chain.append({"x": x, "z": z})
    if math.hypot(chain[0]["x"] - x, chain[0]["z"] - z) > 0.3:
        chain.insert(0, {"x": x, "z": z})
    last = chain[-1]
    if math.hypot(last["x"] - goal_x, last["z"] - goal_z) > 0.3:
        chain.append({"x": goal_x, "z": goal_z})
    return chain


def current_beat(beats, minute):
    chosen = beats[-1]
    for beat in beats:
        if beat["at"] <= minute:
            chosen = beat
    if minute < beats[0]["at"]:
        chosen = beats[-1]
    return chosen


def previous_beat(beats, minute):
    current = current_beat(beats, minute)
    index = beats.index(current)
    return beats[(index - 1 + len(beats)) % len(beats)]


def minutes_since(at, minute):
    delta = minute - at
    if delta < 0:
        delta += 1440
    return delta


def path_length(path):
    total = 0
    for i in range(1, len(path)):
        total += math.hypot(path[i]["x"] - path[i - 1]["x"], path[i]["z"] - path[i - 1]["z"])
    return total


def claim(place, self_id, agents):
    slots = slots_of(place)
    for slot in slots:
        taken = any(
            other["person"]["id"] != self_id
            and other["goalId"] == place["id"]
            and other["arrived"]
            and math.hypot(other["x"] - slot["x"], other["z"] - slot["z"]) < 0.62
            for other in agents
        )
        if not taken:
            return slot
    return None


def caption(agent, place):
    if agent["chatting"]:
        return "在跟旁边的路人说话"
    if agent["waiting"] == "car":
        return "在路口等车过去"
    if agent["waiting"] == "queue":
        return f"在{place['label']}旁边等一会儿"
    if not agent["arrived"]:
        return f"往{place['label']}去"
    if agent["plan"] == "home":
        return "在家门口"
    if agent["plan"] == "work":
        return f"在{place['label']}做事"
    if agent["plan"] == "browse":
        return f"在{place['label']}看东西"
    if agent["plan"] == "buy":
        return f"在{place['label']}买东西"
    if agent["plan"] == "eat":
        return f"在{place['label']}吃饭"
    if agent["plan"] == "sit":
        return f"坐在{place['label']}"
    if agent["plan"] == "stroll":
        return f"在{place['label']}散步"
    return f"在{place['label']}"


def pose_of(agent, place):
    if agent["moving"]:
        return "walk"
    if agent["arrived"] and (agent["plan"] == "sit" or (agent["plan"] == "eat" and place["kind"] == "bench") or (agent["chatting"] and place["kind"] == "bench")):
        return "sit"
    return "idle"


def activity_of(agent):
    if agent["chatting"]:
        return "chat"
    if agent["waiting"]:
        return "wait"
    if not agent["arrived"]:
        return "walk"
    return agent["plan"]


def minute_from_date(ms: float) -> float:
    sim = ((ms - LIFE_EPOCH_MS) / 1000) * SIM_MINUTES_PER_REAL_SECOND
    return ((sim % 1440) + 1440) % 1440


def format_minute(minute: float) -> str:
    rounded = ((math.floor(minute) % 1440) + 1440) % 1440
    hour = math.floor(rounded / 60)
    mins = rounded % 60
    return f"{int(hour)}:{int(mins):02d}"


class Life:
    def __init__(self, options=None):
        options = options or {}
        now = options.get("now") or (lambda: int(__import__("time").time() * 1000))
        self._now = now
        if "minute" in options and options["minute"] is not None:
            self.clock = options["minute"]
        else:
            self.clock = minute_from_date(now())
        self.real_ms = now()
        self.agents = []
        for person in PEOPLE:
            self.agents.append({
                "person": person,
                "x": 0, "z": 0, "yaw": 0,
                "goalId": person["beats"][0]["place"],
                "plan": person["beats"][0]["activity"],
                "arrived": False, "moving": False, "waiting": None,
                "path": [], "pathIndex": 0, "loopIndex": 0,
                "stuck": 0, "repaths": 0, "chatting": False, "line": "",
            })
        self._lay_down(self.clock)

    def retarget(self, agent, minute, fresh):
        beat = current_beat(agent["person"]["beats"], minute)
        place = place_by_id(beat["place"])
        changed = agent["goalId"] != beat["place"] or agent["plan"] != beat["activity"]
        agent["goalId"] = beat["place"]
        agent["plan"] = beat["activity"]
        if not changed and not fresh and agent["path"]:
            return
        slot = claim(place, agent["person"]["id"], self.agents) or slots_of(place)[0]
        agent["path"] = find_path(agent["x"], agent["z"], slot["x"], slot["z"])
        agent["pathIndex"] = 0
        agent["arrived"] = False
        agent["loopIndex"] = 0
        agent["repaths"] = 0
        if math.hypot(agent["x"] - slot["x"], agent["z"] - slot["z"]) < 0.45:
            agent["arrived"] = True
            agent["yaw"] = slot["yaw"]

    def _lay_down(self, minute):
        self.clock = ((minute % 1440) + 1440) % 1440
        used = {}
        for agent in self.agents:
            beat = current_beat(agent["person"]["beats"], self.clock)
            prev = previous_beat(agent["person"]["beats"], self.clock)
            frm = place_by_id(prev["place"])
            slots = slots_of(place_by_id(beat["place"]))
            slot = slots[(used.get(beat["place"], 0)) % len(slots)]
            used[beat["place"]] = used.get(beat["place"], 0) + 1
            agent["x"] = frm["x"]
            agent["z"] = frm["z"]
            agent["yaw"] = frm["yaw"]
            agent["goalId"] = ""
            agent["plan"] = prev["activity"]
            self.retarget(agent, self.clock, True)
            elapsed_real = minutes_since(beat["at"], self.clock) / SIM_MINUTES_PER_REAL_SECOND
            travel = path_length(agent["path"]) / agent["person"]["speed"]
            if prev["place"] == beat["place"] or elapsed_real >= travel + 0.8:
                agent["x"] = slot["x"]
                agent["z"] = slot["z"]
                agent["yaw"] = slot["yaw"]
                agent["arrived"] = True
                agent["path"] = []
                agent["moving"] = False
            else:
                walked = agent["person"]["speed"] * elapsed_real
                left = walked
                for i in range(1, len(agent["path"])):
                    seg = math.hypot(agent["path"][i]["x"] - agent["path"][i - 1]["x"], agent["path"][i]["z"] - agent["path"][i - 1]["z"])
                    if left <= seg:
                        t = 0 if seg < 1e-4 else left / seg
                        agent["x"] = agent["path"][i - 1]["x"] + (agent["path"][i]["x"] - agent["path"][i - 1]["x"]) * t
                        agent["z"] = agent["path"][i - 1]["z"] + (agent["path"][i]["z"] - agent["path"][i - 1]["z"]) * t
                        agent["pathIndex"] = i
                        agent["yaw"] = yaw_from_direction(agent["path"][i]["x"] - agent["x"], agent["path"][i]["z"] - agent["z"])
                        break
                    left -= seg
                agent["arrived"] = False
                agent["moving"] = True
        self._resolve_chat()

    def _advance(self, agent, dt):
        self.retarget(agent, self.clock, False)
        place = place_by_id(agent["goalId"])
        agent["waiting"] = None
        agent["moving"] = False
        if agent["arrived"] and agent["plan"] == "stroll":
            loop = place.get("loop") or [{"x": place["x"], "z": place["z"]}]
            point = loop[agent["loopIndex"] % len(loop)]
            self._step_toward(agent, point["x"], point["z"], dt, True)
            if math.hypot(agent["x"] - point["x"], agent["z"] - point["z"]) < 0.45:
                agent["loopIndex"] = (agent["loopIndex"] + 1) % len(loop)
            return
        if agent["arrived"]:
            slot = claim(place, agent["person"]["id"], self.agents)
            if not slot:
                agent["waiting"] = "queue"
                right = camera_right(place["yaw"])
                side = 1.35 if _hash(agent["person"]["id"]) % 2 == 0 else -1.35
                self._step_toward(agent, place["x"] + right["x"] * side, place["z"] + right["z"] * side, dt, False)
                return
            if math.hypot(agent["x"] - slot["x"], agent["z"] - slot["z"]) > 0.55:
                self._step_toward(agent, slot["x"], slot["z"], dt, False)
                return
            agent["x"] += (slot["x"] - agent["x"]) * min(1, dt * 3)
            agent["z"] += (slot["z"] - agent["z"]) * min(1, dt * 3)
            if not agent["chatting"]:
                agent["yaw"] = slot["yaw"]
            return
        slot = claim(place, agent["person"]["id"], self.agents)
        if not slot and math.hypot(agent["x"] - place["x"], agent["z"] - place["z"]) < 2.4:
            agent["waiting"] = "queue"
            return
        path = agent["path"]
        idx = min(agent["pathIndex"], max(0, len(path) - 1))
        target = path[idx] if path else {"x": place["x"], "z": place["z"]}
        self._step_toward(agent, target["x"], target["z"], dt, False)
        if math.hypot(agent["x"] - target["x"], agent["z"] - target["z"]) < 0.42:
            if agent["pathIndex"] < len(path) - 1:
                agent["pathIndex"] += 1
            goal = slot or {"x": place["x"], "z": place["z"], "yaw": place["yaw"]}
            if math.hypot(agent["x"] - goal["x"], agent["z"] - goal["z"]) < 0.55:
                agent["arrived"] = True
                agent["yaw"] = goal["yaw"]
                agent["moving"] = False

    def _step_toward(self, agent, tx, tz, dt, stroll):
        dx = tx - agent["x"]
        dz = tz - agent["z"]
        dist = math.hypot(dx, dz)
        if dist < 0.04:
            return
        dx /= dist
        dz /= dist
        for other in self.agents:
            if other is agent:
                continue
            ox = other["x"] - agent["x"]
            oz = other["z"] - agent["z"]
            gap = math.hypot(ox, oz)
            if gap < 0.9 and gap > 0.01 and ox * dx + oz * dz > 0:
                right = camera_right(yaw_from_direction(dx, dz))
                dx = right["x"]
                dz = right["z"]
        step = min(dist, agent["person"]["speed"] * dt)
        nx = agent["x"] + dx * step
        nz = agent["z"] + dz * step
        if not stroll and car_blocks_step(self.real_ms, agent["x"], agent["z"], nx, nz):
            agent["waiting"] = "car"
            agent["stuck"] = 0
            return
        before_x, before_z = agent["x"], agent["z"]
        moved = slide_move(layout, agent["x"], agent["z"], nx - agent["x"], nz - agent["z"], 0.22)
        delta = math.hypot(moved["x"] - before_x, moved["z"] - before_z)
        agent["x"] = moved["x"]
        agent["z"] = moved["z"]
        if delta > 0.012:
            agent["yaw"] = yaw_from_direction(moved["x"] - before_x, moved["z"] - before_z)
            agent["moving"] = True
            agent["stuck"] = max(0, agent["stuck"] - dt)
        elif step > 0.01:
            agent["stuck"] += dt
        if agent["stuck"] > 1.15 and agent["repaths"] < 6:
            right = camera_right(agent["yaw"])
            side = 1 if agent["repaths"] % 2 == 0 else -1
            slid = slide_move(layout, agent["x"], agent["z"], right["x"] * 0.42 * side, right["z"] * 0.42 * side, 0.22)
            agent["x"] = slid["x"]
            agent["z"] = slid["z"]
            agent["goalId"] = ""
            agent["stuck"] = 0
            agent["repaths"] += 1
            self.retarget(agent, self.clock, True)

    def _resolve_chat(self):
        for agent in self.agents:
            agent["chatting"] = False
            agent["line"] = ""
        for i, a in enumerate(self.agents):
            for b in self.agents[i + 1:]:
                if not a["arrived"] or not b["arrived"] or a["plan"] == "stroll" or b["plan"] == "stroll":
                    continue
                if a["goalId"] != b["goalId"]:
                    continue
                if math.hypot(a["x"] - b["x"], a["z"] - b["z"]) > 1.9:
                    continue
                a["chatting"] = True
                b["chatting"] = True
                line = LINES[(_hash(a["person"]["id"] + b["person"]["id"] + a["goalId"]) + math.floor(self.clock / 20)) % len(LINES)]
                a["line"] = line
                b["line"] = line
                if not a["moving"]:
                    a["yaw"] = yaw_from_direction(b["x"] - a["x"], b["z"] - a["z"])
                if not b["moving"]:
                    b["yaw"] = yaw_from_direction(a["x"] - b["x"], a["z"] - b["z"])

    def _publish(self, agent):
        place = place_by_id(agent["goalId"])
        return {
            "id": agent["person"]["id"],
            "x": _round(agent["x"]),
            "z": _round(agent["z"]),
            "yaw": _round(agent["yaw"]),
            "pose": pose_of(agent, place),
            "activity": activity_of(agent),
            "place": place["label"],
            "caption": caption(agent, place),
            "line": agent["line"],
            "shirt": agent["person"]["shirt"],
            "pants": agent["person"]["pants"],
            "skin": agent["person"]["skin"],
            "hair": agent["person"]["hair"],
            "outfit": agent["person"]["outfit"],
        }

    def at(self, minute):
        for agent in self.agents:
            agent["goalId"] = ""
        self._lay_down(minute)

    def step(self, real_dt, now_ms=None):
        if now_ms is not None:
            self.real_ms = now_ms
        else:
            self.real_ms += real_dt * 1000
        left = max(0, real_dt)
        while left > 1e-4:
            dt = min(0.05, left)
            self.clock = (self.clock + dt * SIM_MINUTES_PER_REAL_SECOND + 1440) % 1440
            for agent in self.agents:
                self._advance(agent, dt)
            self._resolve_chat()
            left -= dt

    def minute(self):
        return self.clock

    def npcs(self):
        return [self._publish(agent) for agent in self.agents]


def create_life(options=None) -> Life:
    return Life(options)
