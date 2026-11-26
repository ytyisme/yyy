# In-memory public race for Season 3 Level 10. Stdlib only. No accounts.
from __future__ import annotations

import json
import math
import secrets
import threading
import time
from pathlib import Path
from urllib.parse import urlsplit

PREFIX = "/api/race"
FIELD_SIZE = 10
MAX_HUMANS = 10
TIMEOUT = 8.0
MIN_INTERVAL = 0.08
COUNTDOWN = 3.0
RACE_LIMIT = 43200.0
FINISH_HOLD = 20.0
IDLE_CLEAR = 45.0
FINISH_MARGIN = 1.2
CAR = {
    "halfWidth": 0.9,
    "wheelbase": 2.55,
    "engine": 16.0,
    "brake": 24.0,
    "roll": 1.55,
    "drag": 0.042,
    "dragQ": 0.00215,
    "maxSpeed": 62.0,
    "reverseMax": 10.0,
    "grip": 13.5,
}
PLAYER_COLORS = [
    "#c62828", "#1565c0", "#2e7d32", "#ef6c00", "#6a1b9a",
    "#00838f", "#ad1457", "#4527a0", "#558b2f", "#4e342e",
]
PERSONALITIES = [
    {"id": "steady", "name": "NPC 稳重", "speedMul": 0.96, "look": 22, "skill": 0.92, "mistake": 0.08},
    {"id": "rash", "name": "NPC 莽撞", "speedMul": 1.08, "look": 12, "skill": 0.7, "mistake": 0.38},
    {"id": "rookie", "name": "NPC 新手", "speedMul": 0.84, "look": 16, "skill": 0.58, "mistake": 0.42},
    {"id": "careful", "name": "NPC 谨慎", "speedMul": 0.88, "look": 26, "skill": 0.9, "mistake": 0.10},
    {"id": "drifter", "name": "NPC 漂移", "speedMul": 1.02, "look": 14, "skill": 0.78, "mistake": 0.28},
    {"id": "warm", "name": "NPC 慢热", "speedMul": 0.90, "look": 20, "skill": 0.80, "mistake": 0.16},
    {"id": "nervous", "name": "NPC 紧张", "speedMul": 0.86, "look": 18, "skill": 0.66, "mistake": 0.32},
    {"id": "focused", "name": "NPC 认真", "speedMul": 1.00, "look": 22, "skill": 0.94, "mistake": 0.06},
    {"id": "lost", "name": "NPC 迷路", "speedMul": 0.80, "look": 13, "skill": 0.55, "mistake": 0.48},
]
GRID_ROW_GAP = 6.5
GRID_LATERAL = 1.75
_RECIPE_PATH = Path(__file__).resolve().parent / "lib" / "race-track-recipe.json"


def _load_recipe():
    data = json.loads(_RECIPE_PATH.read_text(encoding="utf-8"))
    return data


_RECIPE_DATA = _load_recipe()
RECIPE = _RECIPE_DATA["segments"]
START_Y = float(_RECIPE_DATA["startY"])
TRACK_LENGTH = float(_RECIPE_DATA["length"])
LEAD_IN = float(_RECIPE_DATA.get("leadIn") or 400)
GRID_FRONT_S = float(_RECIPE_DATA.get("gridFrontS") or 280)
START_LINE_S = float(_RECIPE_DATA.get("startLineS") or 288)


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


def right_of(yaw):
    return math.cos(yaw), -math.sin(yaw)


def segment_length(seg):
    if seg.get("type") == "straight":
        return float(seg.get("length") or 0)
    return abs(float(seg.get("radius") or 0) * (float(seg.get("angleDeg") or 0) * math.pi / 180.0))


def segment_delta_y(seg):
    length = segment_length(seg)
    if length <= 0:
        return 0.0
    if seg.get("transition") and "startGrade" in seg and "endGrade" in seg:
        return (float(seg["startGrade"]) + float(seg["endGrade"])) / 2.0 * length
    return float(seg.get("grade") or 0) * length


def _grade_at(seg, t):
    if seg.get("transition") and "startGrade" in seg and "endGrade" in seg:
        return float(seg["startGrade"]) + (float(seg["endGrade"]) - float(seg["startGrade"])) * t
    return float(seg.get("grade") or 0)


def _width_at(seg, t):
    a = float(seg.get("width") or 10)
    b = float(seg["endWidth"]) if "endWidth" in seg else a
    return a + (b - a) * t


def compile_track(recipe=None, start_y=None):
    recipe = recipe if recipe is not None else RECIPE
    x, y, z, yaw, s = 0.0, float(START_Y if start_y is None else start_y), 0.0, 0.0, 0.0
    segments = []
    for raw in recipe:
        length = segment_length(raw)
        angle = float(raw.get("angleDeg") or 0) * math.pi / 180.0
        compiled = dict(raw)
        compiled.update(length=length, angle=angle, x0=x, y0=y, z0=z, yaw0=yaw, s0=s, dy=segment_delta_y(raw))
        if raw.get("type") == "arc":
            radius = float(raw.get("radius") or 1)
            sign = 1 if angle >= 0 else -1
            rx, rz = right_of(yaw)
            compiled["cx"] = x + rx * radius * sign
            compiled["cz"] = z + rz * radius * sign
            compiled["radius"] = radius
            compiled["sign"] = sign
            yaw = wrap_angle(yaw + angle)
            r1x, r1z = right_of(yaw)
            x = compiled["cx"] - r1x * radius * sign
            z = compiled["cz"] - r1z * radius * sign
        else:
            x += math.sin(yaw) * length
            z += math.cos(yaw) * length
        y += compiled["dy"]
        s += length
        compiled.update(x1=x, y1=y, z1=z, yaw1=yaw, s1=s)
        segments.append(compiled)
    length = TRACK_LENGTH if abs(s - TRACK_LENGTH) < 1e-6 else s
    if segments:
        segments[-1]["s1"] = length
    return {"segments": segments, "length": length, "startY": float(START_Y if start_y is None else start_y)}


TRACK = compile_track()


def segment_index_at(s, track=TRACK):
    samples = track["segments"]
    ss = clamp(s, 0, track["length"], 0)
    lo, hi = 0, len(samples) - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if samples[mid]["s1"] <= ss and mid < len(samples) - 1:
            lo = mid + 1
        else:
            hi = mid
    if ss < samples[lo]["s0"] and lo > 0:
        return lo - 1
    return lo


def pose_at(s, lateral=0.0, track=TRACK):
    segments = track["segments"]
    if not segments:
        return {"x": 0, "y": track.get("startY", 0), "z": 0, "yaw": 0, "s": 0, "lateral": lateral, "width": 12, "radius": float("inf"), "grade": 0, "narrow": False, "sharp": False}
    ss = clamp(s, 0, track["length"], 0)
    seg = segments[segment_index_at(ss, track)]
    length = max(1e-9, seg["length"])
    t = clamp((ss - seg["s0"]) / length, 0, 1, 0)
    if seg.get("type") == "arc":
        yaw = wrap_angle(seg["yaw0"] + seg["angle"] * t)
        rx, rz = right_of(yaw)
        x = seg["cx"] - rx * seg["radius"] * seg["sign"]
        z = seg["cz"] - rz * seg["radius"] * seg["sign"]
        radius = seg["radius"]
    else:
        yaw = seg["yaw0"]
        x = seg["x0"] + math.sin(yaw) * (ss - seg["s0"])
        z = seg["z0"] + math.cos(yaw) * (ss - seg["s0"])
        radius = float("inf")
    y = seg["y0"] + (seg["y1"] - seg["y0"]) * t
    rx, rz = right_of(yaw)
    width = _width_at(seg, t)
    return {
        "x": x + rx * lateral,
        "y": y,
        "z": z + rz * lateral,
        "yaw": yaw,
        "s": ss,
        "lateral": lateral,
        "width": width,
        "radius": radius,
        "grade": _grade_at(seg, t),
        "narrow": bool(seg.get("narrow")),
        "sharp": bool(seg.get("sharp")),
    }


def _closest_on_segment(seg, x, z):
    if seg.get("type") == "arc":
        radius = seg["radius"]
        sign = seg["sign"]
        sin_y = (z - seg["cz"]) / (radius * sign)
        cos_y = (seg["cx"] - x) / (radius * sign)
        yaw = math.atan2(sin_y, cos_y)
        a0, a1 = seg["yaw0"], seg["yaw0"] + seg["angle"]
        lo, hi = (a0, a1) if a0 <= a1 else (a1, a0)
        while yaw < lo - math.pi:
            yaw += math.tau
        while yaw > hi + math.pi:
            yaw -= math.tau
        used = clamp(yaw, lo, hi, a0)
        rx, rz = right_of(used)
        px = seg["cx"] - rx * radius * sign
        pz = seg["cz"] - rz * radius * sign
        span = 0.0 if seg["angle"] == 0 else (used - a0) / seg["angle"]
        t = clamp(span, 0, 1, 0)
        d2 = (x - px) ** 2 + (z - pz) ** 2
        return {"t": t, "x": px, "z": pz, "yaw": wrap_angle(used), "d2": d2}
    fx, fz = math.sin(seg["yaw0"]), math.cos(seg["yaw0"])
    along = (x - seg["x0"]) * fx + (z - seg["z0"]) * fz
    t = clamp(along / max(1e-9, seg["length"]), 0, 1, 0)
    px = seg["x0"] + fx * t * seg["length"]
    pz = seg["z0"] + fz * t * seg["length"]
    return {"t": t, "x": px, "z": pz, "yaw": seg["yaw0"], "d2": (x - px) ** 2 + (z - pz) ** 2}


def project_point(x, z, track=TRACK, hint_s=None):
    segments = track["segments"]
    if not segments:
        return pose_at(0, 0, track)
    start, end = 0, len(segments) - 1
    if hint_s is not None and hint_s == hint_s:
        i = segment_index_at(hint_s, track)
        start, end = max(0, i - 4), min(len(segments) - 1, i + 6)
    best = None

    def scan(a, b):
        nonlocal best
        for i in range(a, b + 1):
            hit = _closest_on_segment(segments[i], x, z)
            if best is None or hit["d2"] < best["hit"]["d2"]:
                best = {"hit": hit, "i": i}

    scan(start, end)
    if hint_s is None or best is None or (best["hit"]["d2"] > 400 and best["i"] in (start, end)):
        scan(0, len(segments) - 1)
    seg = segments[best["i"]]
    t = best["hit"]["t"]
    yaw = best["hit"]["yaw"]
    rx, rz = right_of(yaw)
    lateral = (x - best["hit"]["x"]) * rx + (z - best["hit"]["z"]) * rz
    width = _width_at(seg, t)
    s = seg["s0"] + t * seg["length"]
    return {
        "x": best["hit"]["x"],
        "y": seg["y0"] + (seg["y1"] - seg["y0"]) * t,
        "z": best["hit"]["z"],
        "yaw": yaw,
        "s": s,
        "lateral": lateral,
        "width": width,
        "radius": seg["radius"] if seg.get("type") == "arc" else float("inf"),
        "grade": _grade_at(seg, t),
        "dist": math.sqrt(best["hit"]["d2"]),
        "narrow": bool(seg.get("narrow")),
        "sharp": bool(seg.get("sharp")),
        "onTrack": abs(lateral) <= width / 2,
    }


def slope_at(s, track=TRACK):
    a = pose_at(s, 0, track)
    b = pose_at(min(track["length"], s + 6), 0, track)
    ds = b["s"] - a["s"]
    return (b["y"] - a["y"]) / ds if ds > 1e-6 else 0.0


def upcoming_window(s, ahead, track=TRACK):
    start = pose_at(s, 0, track)
    min_width, min_radius = start["width"], start["radius"]
    sharp, narrow = start["sharp"], start["narrow"]
    for i in range(1, 9):
        p = pose_at(s + ahead * (i / 8), 0, track)
        min_width = min(min_width, p["width"])
        min_radius = min(min_radius, p["radius"])
        sharp = sharp or p["sharp"]
        narrow = narrow or p["narrow"]
    return min_width, min_radius, sharp, narrow


def grid_pose(slot, field=FIELD_SIZE, track=TRACK):
    index = int(clamp(math.floor(slot), 0, field - 1, 0))
    row, col = index // 2, index % 2
    lateral = -GRID_LATERAL if col == 0 else GRID_LATERAL
    return pose_at(GRID_FRONT_S - row * GRID_ROW_GAP, lateral, track)


def recover_car(car):
    pose = pose_at(clamp(car.get("s", 0), 0, TRACK["length"] - 3, 0), 0)
    car.update(x=pose["x"], y=pose["y"], z=pose["z"], yaw=pose["yaw"], lateral=0, s=pose["s"], steer=0)
    car["speed"] = max(0.0, min(car.get("speed", 0), 10)) * 0.3
    car["recovering"] = 0.9
    car["hit"] = 0


def step_car(car, inp, dt, can_move, now):
    t = clamp(dt, 0, 0.08, 0)
    if car.get("recovering", 0) > 0:
        car["recovering"] = max(0.0, car["recovering"] - t)
    if car.get("finished"):
        car["speed"] = max(0.0, car.get("speed", 0) - 18 * t)
        hold = pose_at(TRACK["length"] - 0.4, clamp(car.get("lateral", 0), -2, 2, 0))
        car.update(x=hold["x"], y=hold["y"], z=hold["z"], yaw=hold["yaw"], s=TRACK["length"])
        return
    if not can_move:
        car["speed"] = 0
        car["steer"] = 0
        return
    throttle = clamp(inp.get("throttle", 0), 0, 1, 0)
    brake = clamp(inp.get("brake", 0), 0, 1, 0)
    steer_in = clamp(inp.get("steer", 0), -1, 1, 0)
    proj = project_point(car["x"], car["z"], hint_s=car.get("s")) or pose_at(car.get("s", 0), 0)
    slope = slope_at(proj["s"])
    align = math.cos(wrap_angle(car["yaw"] - proj["yaw"]))
    g_along = 9.81 * (-slope) * align
    max_steer = 0.6 / (1 + abs(car.get("speed", 0)) * 0.046)
    blend = 1 - math.exp(-10 * t)
    car["steer"] = car.get("steer", 0) + (steer_in * max_steer - car.get("steer", 0)) * blend
    acc = throttle * CAR["engine"]
    if brake > 0:
        acc -= brake * CAR["brake"] * (1 if car.get("speed", 0) >= 0 else -1)
    speed = car.get("speed", 0)
    acc -= (1 if speed > 0 else -1 if speed < 0 else 0) * (CAR["roll"] + CAR["drag"] * abs(speed) + CAR["dragQ"] * speed * speed)
    acc += g_along
    speed = clamp(speed + acc * t, -CAR["reverseMax"], CAR["maxSpeed"], 0)
    if brake > 0.85 and abs(speed) < 0.45:
        speed = 0
    yaw_rate = 0 if abs(speed) < 0.25 else (speed / CAR["wheelbase"]) * math.tan(car["steer"])
    lat_need = abs(yaw_rate * speed)
    slip = 1.0
    if lat_need > CAR["grip"]:
        slip = CAR["grip"] / lat_need
        speed *= max(0.4, 1 - 1.8 * t * (1 - slip))
    car["speed"] = speed
    car["yaw"] = wrap_angle(car["yaw"] + yaw_rate * slip * t)
    car["x"] += math.sin(car["yaw"]) * speed * t
    car["z"] += math.cos(car["yaw"]) * speed * t
    hit = project_point(car["x"], car["z"], hint_s=proj.get("s", car.get("s"))) or proj
    limit = max(0.15, hit["width"] / 2 - CAR["halfWidth"])
    off = abs(hit["lateral"])
    if off > limit:
        overflow = off - limit
        side = 1 if hit["lateral"] >= 0 else -1
        rx, rz = right_of(hit["yaw"])
        car["x"] -= rx * side * overflow
        car["z"] -= rz * side * overflow
        penalty = min(0.7, 0.12 * overflow + 0.25 * t * abs(car["speed"]))
        car["speed"] *= max(0.28, 1 - penalty)
        car["yaw"] = wrap_angle(car["yaw"] - side * min(0.35, 0.12 * overflow))
        car["hit"] = overflow
    else:
        car["hit"] = 0
    after = project_point(car["x"], car["z"], hint_s=hit.get("s", proj.get("s"))) or hit
    if after["dist"] > 14 or abs(after["lateral"]) > after["width"] / 2 + 7:
        recover_car(car)
    else:
        car["y"] = after["y"]
        car["s"] = after["s"]
        car["lateral"] = after["lateral"]
    if car["s"] >= TRACK["length"] - FINISH_MARGIN:
        car["finished"] = True
        car["finishTime"] = now
        car["s"] = TRACK["length"]
        car["speed"] = min(car["speed"], 8)


def npc_input(car, dt, rng):
    p = car["personality"]
    car["nextMistake"] -= dt
    if car.get("mistakeT", 0) > 0:
        car["mistakeT"] -= dt
        if car["mistakeT"] <= 0:
            car["mistake"] = None
    elif car["nextMistake"] <= 0:
        car["nextMistake"] = 3.2 + rng() * 5.5
        if rng() < p["mistake"]:
            roll = rng()
            car["mistake"] = "late-brake" if roll < 0.45 else "swerve" if roll < 0.8 else "hesitate"
            car["mistakeT"] = 0.45 + rng() * 0.55
    look = p["look"] + abs(car.get("speed", 0)) * 0.32
    min_width, min_radius, sharp, _narrow = upcoming_window(car["s"], look)
    comfort = 38 * p["speedMul"] * p["skill"]
    if min_radius < 1e8:
        comfort = min(comfort, math.sqrt(max(4, CAR["grip"] * min_radius)) * (0.72 + 0.4 * p["skill"]) * p["speedMul"])
    if min_width < 6:
        comfort = min(comfort, (8 + min_width * 1.6) * p["speedMul"])
    if sharp:
        comfort = min(comfort, 16 * p["speedMul"])
    if car.get("mistake") == "late-brake":
        comfort *= 1.45
    if car.get("mistake") == "hesitate":
        comfort *= 0.45
    target_lat = -0.55 if car["slot"] % 2 == 0 else 0.55
    if car.get("mistake") == "swerve":
        target_lat += -1.7 if car["slot"] % 2 == 0 else 1.7
    look_pose = pose_at(car["s"] + look * 0.65, target_lat)
    to_yaw = math.atan2(look_pose["x"] - car["x"], look_pose["z"] - car["z"])
    steer = clamp(wrap_angle(to_yaw - car["yaw"]) / 0.45, -1, 1, 0)
    steer = clamp(steer + clamp((car.get("lateral", 0) - target_lat) / 2.2, -0.5, 0.5, 0), -1, 1, 0)
    diff = comfort - car.get("speed", 0)
    if diff > 1.2:
        throttle, brake = clamp(0.45 + diff / 12, 0, 1, 0), 0.0
    elif diff < -1.2:
        throttle, brake = 0.0, clamp(-diff / 14, 0, 1, 0)
    else:
        throttle, brake = 0.28, 0.0
    if car.get("hit", 0) > 0.4:
        brake = max(brake, 0.4)
    return {"throttle": throttle, "brake": brake, "steer": steer}


def rank_cars(cars):
    def key(car):
        finished = 0 if car.get("finished") else 1
        finish = car.get("finishTime") if car.get("finished") else 0
        if finish is None:
            finish = float("inf")
        return (finished, finish if not finished else finish, -car.get("s", 0), car.get("id", ""))

    ordered = sorted(cars, key=key)
    ranking = []
    for i, car in enumerate(ordered):
        car["place"] = i + 1
        ranking.append({
            "id": car["id"],
            "name": car["name"],
            "kind": car["kind"],
            "place": i + 1,
            "s": car.get("s", 0),
            "speed": car.get("speed", 0),
            "finished": bool(car.get("finished")),
            "finishTime": car.get("finishTime"),
            "color": car.get("color"),
        })
    return ranking


def public_car(car):
    payload = {
        "id": car["id"],
        "name": car["name"],
        "kind": car["kind"],
        "slot": car["slot"],
        "color": car["color"],
        "x": car["x"],
        "y": car["y"],
        "z": car["z"],
        "yaw": car["yaw"],
        "speed": car.get("speed", 0),
        "s": car.get("s", 0),
        "lateral": car.get("lateral", 0),
        "finished": bool(car.get("finished")),
        "finishTime": car.get("finishTime"),
        "place": car.get("place"),
    }
    if car["kind"] == "npc" and car.get("personality"):
        payload["personalityId"] = car["personality"]["id"]
    return payload


class RaceHub:
    def __init__(self, now=time.time, rng=None):
        self.now = now
        self.lock = threading.Lock()
        self.rng = rng or (lambda: secrets.randbelow(10**9) / 10**9)
        self.race = None

    def _empty_race(self, t):
        return {
            "id": "race_" + secrets.token_hex(6),
            "phase": "countdown",
            "goAt": t + COUNTDOWN,
            "startedAt": 0,
            "finishedAt": 0,
            "humans": {},  # session -> car+meta
            "npcs": [],
            "tickAt": t,
            "seed": secrets.token_hex(8),
        }

    def _free_slots(self, race):
        used = {p["car"]["slot"] for p in race["humans"].values()}
        used.update(npc["slot"] for npc in race["npcs"])
        return [slot for slot in range(FIELD_SIZE) if slot not in used]

    def _make_human(self, slot, index, t):
        pose = grid_pose(slot)
        name = "你" if index == 1 else "玩家" + str(index)
        return {
            "id": "p_" + secrets.token_hex(8),
            "name": name,
            "kind": "player",
            "slot": slot,
            "color": PLAYER_COLORS[slot % len(PLAYER_COLORS)],
            "x": pose["x"], "y": pose["y"], "z": pose["z"], "yaw": pose["yaw"],
            "speed": 0, "steer": 0, "s": pose["s"], "lateral": pose["lateral"],
            "finished": False, "finishTime": None, "hit": 0, "recovering": 0, "place": slot + 1,
        }

    def _make_npc(self, slot, personality, t):
        pose = grid_pose(slot)
        return {
            "id": "npc_" + personality["id"] + "_" + str(slot),
            "name": personality["name"],
            "kind": "npc",
            "slot": slot,
            "color": PLAYER_COLORS[(slot + 3) % len(PLAYER_COLORS)],
            "personality": personality,
            "x": pose["x"], "y": pose["y"], "z": pose["z"], "yaw": pose["yaw"],
            "speed": 0, "steer": 0, "s": pose["s"], "lateral": pose["lateral"],
            "finished": False, "finishTime": None, "hit": 0, "recovering": 0,
            "mistake": None, "mistakeT": 0, "nextMistake": 2 + slot * 0.37,
            "place": slot + 1,
        }

    def _fill_npcs(self, race, t):
        need = max(0, FIELD_SIZE - len(race["humans"]))
        # keep existing NPCs that still fit, drop extras from the back of the pack
        if len(race["npcs"]) > need:
            ranked = sorted(race["npcs"], key=lambda c: (c.get("finished", False), -c.get("s", 0), c["slot"]))
            race["npcs"] = ranked[:need]
        while len(race["npcs"]) < need:
            used = {p["car"]["slot"] for p in race["humans"].values()}
            used.update(npc["slot"] for npc in race["npcs"])
            slot = next((i for i in range(FIELD_SIZE) if i not in used), None)
            if slot is None:
                break
            used_ids = {npc["personality"]["id"] for npc in race["npcs"]}
            personality = next((p for p in PERSONALITIES if p["id"] not in used_ids), PERSONALITIES[slot % len(PERSONALITIES)])
            race["npcs"].append(self._make_npc(slot, personality, t))

    def _relabel_humans(self, race):
        # Keep stable ids; first joiner stays 你 only on their own client. Server names: 玩家N by join order except we send name as 玩家 for others.
        joined = sorted(race["humans"].items(), key=lambda item: item[1]["joinedAt"])
        for i, (_session, rec) in enumerate(joined, start=1):
            rec["car"]["name"] = "玩家" + str(i)

    def _purge(self, t):
        if not self.race:
            return
        stale = [key for key, rec in self.race["humans"].items() if t - rec["seen"] > TIMEOUT]
        for key in stale:
            self.race["humans"].pop(key, None)
        if not self.race["humans"]:
            if t - self.race.get("emptyAt", t) > 8 if self.race.get("emptyAt") else True:
                # mark empty; clear shortly
                if "emptyAt" not in self.race:
                    self.race["emptyAt"] = t
                if t - self.race["emptyAt"] > 8:
                    self.race = None
            return
        self.race.pop("emptyAt", None)

    def _can_move(self, race, t):
        self._advance_phase(race, t)
        return race["phase"] == "racing"

    def _advance_phase(self, race, t):
        if race["phase"] == "countdown" and t >= race["goAt"]:
            race["phase"] = "racing"
            race["startedAt"] = race["goAt"]
        if race["phase"] == "racing":
            humans = [rec["car"] for rec in race["humans"].values()]
            all_done = humans and all(car.get("finished") for car in humans)
            timed_out = race["startedAt"] and t - race["startedAt"] > RACE_LIMIT
            first_finish = min((car["finishTime"] for car in humans if car.get("finished") and car.get("finishTime") is not None), default=None)
            hold_over = first_finish is not None and t - first_finish > FINISH_HOLD and all_done
            if all_done or timed_out or hold_over:
                if all_done or timed_out:
                    race["phase"] = "finished"
                    race["finishedAt"] = t
        if race["phase"] == "finished" and race.get("finishedAt") and t - race["finishedAt"] > IDLE_CLEAR:
            # keep until someone restarts or everyone leaves
            pass

    def _tick(self, t):
        if not self.race:
            return
        race = self.race
        dt = clamp(t - race["tickAt"], 0, 0.25, 0)
        race["tickAt"] = t
        self._advance_phase(race, t)
        can_move = race["phase"] == "racing"
        if dt > 0 and (can_move or race["phase"] == "countdown"):
            steps = max(1, int(math.ceil(dt / 0.05)))
            step = dt / steps
            for _ in range(steps):
                for npc in race["npcs"]:
                    inp = npc_input(npc, step, self.rng) if can_move else {"throttle": 0, "brake": 0, "steer": 0}
                    step_car(npc, inp, step, can_move, t)
        cars = [rec["car"] for rec in race["humans"].values()] + race["npcs"]
        race["ranking"] = rank_cars(cars)

    def _view(self, session=None, late=False):
        t = self.now()
        self._purge(t)
        if not self.race:
            return {"ok": False, "error": "没有进行中的比赛", "status": 404}
        self._tick(t)
        race = self.race
        rec = race["humans"].get(session) if session else None
        peers = [public_car(item["car"]) for key, item in race["humans"].items() if key != session]
        # rename "你" never appears for peers; already 玩家N
        if rec:
            you = dict(public_car(rec["car"]))
            you["name"] = "你"
        else:
            you = None
        return {
            "ok": True,
            "session": session,
            "playerId": rec["car"]["id"] if rec else None,
            "raceId": race["id"],
            "slot": rec["car"]["slot"] if rec else None,
            "field": FIELD_SIZE,
            "trackLength": TRACK["length"],
            "phase": race["phase"],
            "goAt": race["goAt"],
            "startedAt": race["startedAt"],
            "serverTime": t,
            "seed": race["seed"],
            "you": you,
            "peers": peers,
            "npcs": [public_car(npc) for npc in race["npcs"]],
            "ranking": race.get("ranking") or rank_cars([item["car"] for item in race["humans"].values()] + race["npcs"]),
            "online": len(race["humans"]),
            "public": True,
            "late": late,
        }

    def _start_new(self, t):
        self.race = self._empty_race(t)
        return self.race

    def _reset_cars_to_grid(self, race):
        for rec in race["humans"].values():
            pose = grid_pose(rec["car"]["slot"])
            rec["car"].update(
                x=pose["x"], y=pose["y"], z=pose["z"], yaw=pose["yaw"],
                speed=0, steer=0, s=pose["s"], lateral=pose["lateral"],
                finished=False, finishTime=None, hit=0, recovering=0,
            )
        race["npcs"] = []
        self._fill_npcs(race, self.now())

    def join(self, body):
        t = self.now()
        with self.lock:
            self._purge(t)
            session = body.get("session") if isinstance(body, dict) else None
            if self.race and session in self.race["humans"]:
                rec = self.race["humans"][session]
                rec["seen"] = t
                self._tick(t)
                return self._view(session)
            if self.race and self.race["phase"] in {"countdown", "racing"}:
                if len(self.race["humans"]) >= MAX_HUMANS:
                    return {"ok": False, "error": "比赛已满，请稍后再试", "status": 429}
                race = self.race
                late = race["phase"] == "racing"
            else:
                race = self._start_new(t)
                late = False
            used = {rec["car"]["slot"] for rec in race["humans"].values()}
            used.update(npc["slot"] for npc in race["npcs"])
            slot = next((i for i in range(FIELD_SIZE) if i not in used), None)
            if slot is None:
                if race["npcs"]:
                    weakest = sorted(race["npcs"], key=lambda c: (c.get("finished", False), c.get("s", 0)))[0]
                    slot = weakest["slot"]
                    race["npcs"] = [npc for npc in race["npcs"] if npc is not weakest]
                else:
                    return {"ok": False, "error": "比赛已满，请稍后再试", "status": 429}
            session = secrets.token_urlsafe(16)
            index = len(race["humans"]) + 1
            car = self._make_human(slot, index, t)
            if late:
                # late joiners start at the start grid and may drive immediately
                pass
            race["humans"][session] = {"car": car, "seen": t, "last": 0, "joinedAt": t}
            self._relabel_humans(race)
            self._fill_npcs(race, t)
            self._tick(t)
            return self._view(session, late=late)

    def _pose_from_body(self, body, car):
        # accept client pose but keep it on-track and reject teleports
        x = clamp(body.get("x"), -2000, 2000, car["x"])
        z = clamp(body.get("z"), -2000, 2000, car["z"])
        y = clamp(body.get("y"), -20, 200, car["y"])
        yaw = clamp(body.get("yaw"), -20, 20, car["yaw"])
        speed = clamp(body.get("speed"), -CAR["reverseMax"] - 5, CAR["maxSpeed"] + 5, car.get("speed", 0))
        proj = project_point(x, z, hint_s=car.get("s")) or pose_at(car.get("s", 0), 0)
        # reject huge progress jumps
        s = proj["s"]
        if car.get("finished"):
            s = TRACK["length"]
        elif s - car.get("s", 0) > 40:
            s = car.get("s", 0) + 8
            pose = pose_at(s, clamp(proj["lateral"], -proj["width"] / 2, proj["width"] / 2, 0))
            x, y, z, yaw = pose["x"], pose["y"], pose["z"], pose["yaw"]
        finished = bool(body.get("finished")) or s >= TRACK["length"] - FINISH_MARGIN
        finish_time = car.get("finishTime")
        if finished and finish_time is None:
            finish_time = clamp(body.get("finishTime"), 0, self.now() + 5, self.now())
        if not finished:
            finish_time = None
        car.update(
            x=x, y=proj["y"] if abs(y - proj["y"]) < 8 else proj["y"], z=z, yaw=wrap_angle(yaw),
            speed=speed, s=s, lateral=proj["lateral"], finished=finished, finishTime=finish_time,
        )
        return car

    def sync(self, body):
        t = self.now()
        session = body.get("session") if isinstance(body, dict) else None
        with self.lock:
            self._purge(t)
            if not self.race or session not in self.race["humans"]:
                return {"ok": False, "error": "需要重新加入公共比赛", "status": 401}
            rec = self.race["humans"][session]
            if t - rec["last"] < MIN_INTERVAL:
                rec["seen"] = t
                self._tick(t)
                result = self._view(session)
                result["throttled"] = True
                return result
            rec["seen"] = t
            rec["last"] = t
            if self.race["phase"] in {"racing", "finished"}:
                self._pose_from_body(body or {}, rec["car"])
            else:
                # freeze during countdown
                pose = grid_pose(rec["car"]["slot"])
                rec["car"].update(x=pose["x"], y=pose["y"], z=pose["z"], yaw=pose["yaw"], speed=0, s=pose["s"], finished=False, finishTime=None)
            self._tick(t)
            return self._view(session)

    def leave(self, body):
        session = body.get("session") if isinstance(body, dict) else None
        t = self.now()
        with self.lock:
            if self.race:
                self.race["humans"].pop(session, None)
                self._purge(t)
                if self.race:
                    self._tick(t)
                    view = self._view()
                    view.pop("session", None)
                    return view
            return {"ok": True, "peers": [], "npcs": [], "ranking": [], "online": 0}

    def restart(self, body):
        t = self.now()
        session = body.get("session") if isinstance(body, dict) else None
        with self.lock:
            self._purge(t)
            if not self.race or session not in self.race["humans"]:
                return {"ok": False, "error": "需要重新加入公共比赛", "status": 401}
            rec = self.race["humans"][session]
            rec["seen"] = t
            race = self.race
            humans = [item["car"] for item in race["humans"].values()]
            alone = len(race["humans"]) == 1
            all_done = all(car.get("finished") for car in humans) if humans else True
            if race["phase"] == "finished" or alone or all_done:
                race["id"] = "race_" + secrets.token_hex(6)
                race["phase"] = "countdown"
                race["goAt"] = t + COUNTDOWN
                race["startedAt"] = 0
                race["finishedAt"] = 0
                race["seed"] = secrets.token_hex(8)
                race["tickAt"] = t
                self._reset_cars_to_grid(race)
                self._tick(t)
                return self._view(session)
            rec["queued"] = True
            view = self._view(session)
            view["waiting"] = True
            view["error"] = None
            return view

    def handle_action(self, action, body):
        if action == "join":
            return self.join(body)
        if action == "sync":
            return self.sync(body)
        if action == "leave":
            return self.leave(body)
        if action == "restart":
            return self.restart(body)
        return {"ok": False, "error": "未知请求", "status": 404}


HUB = RaceHub()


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
