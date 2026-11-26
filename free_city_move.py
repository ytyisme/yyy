"""碰撞、出生点、车辆轨迹与角度工具。"""
from __future__ import annotations

import math
from typing import Optional

from free_city_layout import layout as default_layout

CLIENT_RADIUS = 0.34
SERVER_RADIUS = 0.24
SPAWN_OFFSETS = [
    (0, 0), (2.2, 0.35), (2.35, -0.4), (-2.15, 0.45),
    (-2.3, -0.35), (4.3, 0.2), (4.4, -0.45), (-4.2, 0.15),
]


def wrap_angle(angle: float) -> float:
    if not math.isfinite(angle):
        return 0.0
    value = angle % (math.pi * 2)
    if value > math.pi:
        value -= math.pi * 2
    if value < -math.pi:
        value += math.pi * 2
    return value


def lerp_angle(frm: float, to: float, t: float) -> float:
    return wrap_angle(frm + wrap_angle(to - frm) * t)


def clamp(value: float, lo: float, hi: float) -> float:
    return min(hi, max(lo, value))


def camera_forward(yaw: float) -> dict:
    return {"x": -math.sin(yaw), "z": -math.cos(yaw)}


def camera_right(yaw: float) -> dict:
    forward = camera_forward(yaw)
    return {"x": -forward["z"], "z": forward["x"]}


def yaw_from_direction(x: float, z: float) -> float:
    return math.atan2(-x, -z)


def is_blocked(city: dict, x: float, z: float, radius: float = CLIENT_RADIUS) -> bool:
    if not math.isfinite(x) or not math.isfinite(z):
        return True
    bounds = city["bounds"]
    if (
        x < bounds["minX"] + radius
        or x > bounds["maxX"] - radius
        or z < bounds["minZ"] + radius
        or z > bounds["maxZ"] - radius
    ):
        return True
    for box in city["colliders"]:
        if x > box["minX"] - radius and x < box["maxX"] + radius and z > box["minZ"] - radius and z < box["maxZ"] + radius:
            return True
    for circle in city["circles"]:
        if math.hypot(circle["x"] - x, circle["z"] - z) < circle["r"] + radius:
            return True
    return False


def slide_move(city: dict, x: float, z: float, dx: float, dz: float, radius: float = CLIENT_RADIUS) -> dict:
    next_x, next_z = x, z
    if dx != 0 and not is_blocked(city, x + dx, z, radius):
        next_x = x + dx
    if dz != 0 and not is_blocked(city, next_x, z + dz, radius):
        next_z = z + dz
    elif dz != 0 and next_x != x and not is_blocked(city, x, z + dz, radius):
        next_x = x
        next_z = z + dz
    return {"x": next_x, "z": next_z}


def near_bench(city: dict, x: float, z: float, reach: float = 1.7):
    best = None
    for bench in city["benches"]:
        if bench.get("reserved"):
            continue
        d = math.hypot(bench["x"] - x, bench["z"] - z)
        if d <= reach and (best is None or d < best["d"]):
            best = {"id": bench["id"], "d": d}
    return {"id": best["id"]} if best else None


def spawn_slot(city: dict, index: int) -> dict:
    yaw = city["spawn"]["yaw"]
    ring = index // len(SPAWN_OFFSETS)
    ox, oz = SPAWN_OFFSETS[index % len(SPAWN_OFFSETS)]
    x = city["spawn"]["x"] + ox + ring * 1.6
    z = city["spawn"]["z"] + oz
    if not is_blocked(city, x, z, 0.4):
        return {"x": x, "z": z, "yaw": yaw}
    return {"x": city["spawn"]["x"], "z": city["spawn"]["z"], "yaw": yaw}


def inside_hall(city: dict, x: float, z: float) -> bool:
    hall = city.get("hallInterior")
    if not hall:
        return False
    return hall["minX"] < x < hall["maxX"] and hall["minZ"] < z < hall["maxZ"]


def car_states(now_ms: float, city: Optional[dict] = None) -> list[dict]:
    lanes = (city or default_layout)["lanes"]
    t = now_ms / 1000
    out = []
    for index, lane in enumerate(lanes):
        span = max(1, lane["max"] - lane["min"])
        speed = 6.2 + (index % 3) * 0.55
        period = (span * 2) / speed
        u = (((t + index * 4.7) % period) + period) % period / period
        direction = 1 if u < 0.5 else -1
        dist = lane["min"] + u * 2 * span if u < 0.5 else lane["max"] - (u - 0.5) * 2 * span
        out.append({
            "x": dist if lane["axis"] == "x" else lane["coord"],
            "z": dist if lane["axis"] == "z" else lane["coord"],
            "dir": direction,
            "axis": lane["axis"],
            "coord": lane["coord"],
        })
    return out


def car_blocks_step(now_ms: float, x: float, z: float, nx: float, nz: float, city: Optional[dict] = None) -> bool:
    for car in car_states(now_ms, city):
        next_lateral = abs(nz - car["coord"]) if car["axis"] == "x" else abs(nx - car["coord"])
        if next_lateral > 2.15:
            continue
        along = (nx - car["x"]) * car["dir"] if car["axis"] == "x" else (nz - car["z"]) * car["dir"]
        close = math.hypot(nx - car["x"], nz - car["z"]) < 7.5 or (-1.2 < along < 11)
        if close and math.hypot(nx - x, nz - z) > 0.01:
            return True
    return False
