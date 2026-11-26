#!/usr/bin/env python3
import json
import math
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from snake_service import (
    BASE_SEGMENTS, BEAN_TARGET, MAX_HUMANS, RESPAWN_WAIT, SKIN_H, SKIN_MAX_JSON,
    SKIN_W, TIMEOUT, WORLD_RADIUS, SnakeHub, default_skin, length_from_score,
    validate_skin,
)


def skin(colors=None, cells=None, **extra):
    colors = colors or ["#2bb673", "#114422"]
    cells = cells or ("0" * (SKIN_W * SKIN_H))
    data = {"w": SKIN_W, "h": SKIN_H, "colors": colors, "cells": cells}
    data.update(extra)
    return data


def main():
    clock = {"t": 1000.0}
    hub = SnakeHub(now=lambda: clock["t"], rng=random.Random(7))
    assert len(hub.beans) == BEAN_TARGET

    painted = skin(colors=["#ff8800", "#003366"], cells=("1" * 16 + "0" * (SKIN_W * SKIN_H - 16)))
    a = hub.join({"name": "甲", "skin": painted})
    b = hub.join({"name": "乙"})
    assert a["ok"] and b["ok"]
    a = hub.sync({"session": a["session"], "heading": a["you"]["heading"]})
    assert a["ok"] and a["online"] == 2 and b["online"] == 2
    assert a["playerId"] != b["playerId"]
    assert a["world"]["radius"] == WORLD_RADIUS
    assert all(p["kind"] == "player" for p in a["peers"])
    peer_b = next(p for p in a["peers"] if p["id"] == b["playerId"])
    peer_a = next(p for p in b["peers"] if p["id"] == a["playerId"])
    assert peer_a["name"] == "甲" and peer_b["name"] == "乙"
    assert peer_a["skin"]["colors"][0] == "#ff8800"
    assert peer_a["skin"]["cells"].startswith("1111")

    # movement is server-side and visible to the other client
    sa, sb = a["session"], b["session"]
    pa, pb = hub.players[sa], hub.players[sb]
    pa["x"], pa["y"], pa["heading"], pa["want"] = 0.0, 0.0, 0.0, 0.0
    pa["body"] = hub._build_body(0.0, 0.0, 0.0, BASE_SEGMENTS)
    pb["x"], pb["y"], pb["heading"], pb["want"] = 0.0, 200.0, math.pi / 2, math.pi / 2
    pb["body"] = hub._build_body(0.0, 200.0, math.pi / 2, BASE_SEGMENTS)
    clock["t"] += 0.25
    va = hub.sync({"session": sa, "heading": 0.0})
    clock["t"] += 0.25
    va = hub.sync({"session": sa, "heading": 0.0})
    vb = hub.sync({"session": sb, "heading": math.pi / 2})
    assert va["you"]["x"] > 60, va["you"]
    seen = next(p for p in vb["peers"] if p["id"] == va["playerId"])
    assert abs(seen["x"] - va["you"]["x"]) < 1.0
    assert seen["y"] == va["you"]["y"] or abs(seen["y"] - va["you"]["y"]) < 1.0

    # one bean eaten once, growth matches on both views
    bean_id = 90001
    hub.beans[bean_id] = {"id": bean_id, "x": pa["x"], "y": pa["y"], "v": 3}
    before_a, before_b = pa["score"], pb["score"]
    clock["t"] += 0.05
    va = hub.sync({"session": sa, "heading": 0.0})
    vb = hub.sync({"session": sb, "heading": math.pi / 2})
    assert bean_id not in hub.beans
    assert pa["score"] == before_a + 3
    assert pb["score"] == before_b
    assert va["you"]["score"] == pa["score"]
    seen = next(p for p in vb["peers"] if p["id"] == va["playerId"])
    assert seen["score"] == va["you"]["score"]
    clock["t"] += 0.05
    va = hub.sync({"session": sa, "heading": 0.0})
    vb = hub.sync({"session": sb, "heading": math.pi / 2})
    assert len(pa["body"]) == length_from_score(pa["score"])
    seen = next(p for p in vb["peers"] if p["id"] == va["playerId"])
    assert seen["score"] == va["you"]["score"] == pa["score"]

    # two heads on one bean: only first eater in the tick gets it
    bean_id = 90002
    pa["x"], pa["y"] = 40.0, 40.0
    pb["x"], pb["y"] = 40.0, 40.0
    hub.beans[bean_id] = {"id": bean_id, "x": 40.0, "y": 40.0, "v": 1}
    clock["t"] += 0.05
    hub._tick(clock["t"])
    assert bean_id not in hub.beans
    gained = (pa["score"] - (before_a + 3)) + (pb["score"] - before_b)
    assert gained == 1, gained

    # death drops beans, then respawn
    victim = pa
    victim["score"] = 20
    victim["body"] = hub._build_body(victim["x"], victim["y"], victim["heading"], length_from_score(20))
    beans_before = len(hub.beans)
    hub._kill(victim, drop=True)
    assert victim["alive"] is False and victim["score"] == 0
    assert len(hub.beans) > beans_before
    clock["t"] += RESPAWN_WAIT + 0.05
    va = hub.sync({"session": sa, "heading": 0.0})
    assert va["you"]["alive"] is True
    assert va["you"]["score"] == 0
    assert len(hub.players[sa]["body"]) == BASE_SEGMENTS

    # leave removes the player for the other client
    leave = hub.leave({"session": sb})
    assert leave["ok"] and leave["online"] == 1
    va = hub.sync({"session": sa, "heading": 0.0})
    assert va["online"] == 1
    assert all(p["id"] != b["playerId"] for p in va["peers"])
    gone = hub.sync({"session": sb, "heading": 0.0})
    assert gone.get("ok") is False and gone.get("status") == 401

    # illegal / oversized skins
    bad = hub.join({"name": "丙", "skin": {"w": 8, "h": 8, "colors": ["#ffffff"], "cells": "0" * 64}})
    assert bad.get("ok") is False and bad.get("status") == 400
    huge = skin(pad="x" * (SKIN_MAX_JSON + 50))
    assert len(json.dumps(huge, ensure_ascii=False, separators=(",", ":")).encode()) > SKIN_MAX_JSON
    too_big = hub.join({"name": "丁", "skin": huge})
    assert too_big.get("ok") is False and too_big.get("status") == 400 and "过大" in too_big["error"]
    color_bad = hub.join({"name": "戊", "skin": skin(colors=["red"])})
    assert color_bad.get("ok") is False and color_bad.get("status") == 400
    clean = default_skin()
    assert validate_skin(None)["cells"] == clean["cells"]
    assert validate_skin(painted)["colors"][0] == "#ff8800"

    # capacity and timeout cleanup
    clock["t"] += 1
    while len(hub.players) < MAX_HUMANS:
        rec = hub.join({"name": "座"})
        assert rec["ok"], rec
    full = hub.join({"name": "满"})
    assert full.get("ok") is False and full.get("status") == 429
    clock["t"] += TIMEOUT + 0.2
    later = hub.join({"name": "新"})
    assert later["ok"] and later["online"] == 1, later
    hub.leave({"session": later["session"]})

    # pause withdraws the snake but does not freeze others
    clock["t"] += 1
    a = hub.join({"name": "甲"})
    b = hub.join({"name": "乙"})
    sa, sb = a["session"], b["session"]
    pa, pb = hub.players[sa], hub.players[sb]
    pa["x"], pa["y"], pa["heading"], pa["want"] = 20.0, 0.0, 0.0, 0.0
    pa["score"] = 12
    pa["best"] = 12
    pa["body"] = hub._build_body(20.0, 0.0, 0.0, length_from_score(12))
    kept_len = len(pa["body"])
    pb["x"], pb["y"], pb["heading"], pb["want"] = 0.0, 80.0, 1.2, 1.2
    beans_before = len(hub.beans)
    clock["t"] += 0.05
    va = hub.sync({"session": sa, "heading": 0.0, "paused": True, "score": 999, "length": 400})
    assert va["ok"] and va["paused"] and va["you"]["paused"] and not va["you"]["alive"]
    assert va["online"] == 2
    assert va["you"]["body"] == []
    assert va["you"]["score"] == 12
    assert va["world"]["pauseKeepLength"] is True
    assert len(hub.beans) == beans_before
    bx, by = pb["x"], pb["y"]
    # place a bean on B and let B eat while A is paused
    hub.beans[91001] = {"id": 91001, "x": pb["x"], "y": pb["y"], "v": 3}
    clock["t"] += 0.25
    vb = hub.sync({"session": sb, "heading": pb["heading"], "paused": False})
    assert vb["ok"] and vb["online"] == 2
    assert not vb["you"]["paused"]
    assert vb["you"]["alive"]
    assert math.hypot(vb["you"]["x"] - bx, vb["you"]["y"] - by) > 10
    assert vb["you"]["score"] >= 3
    seen = next(p for p in vb["peers"] if p["id"] == va["playerId"])
    assert seen["paused"] and seen["body"] == []
    assert seen["score"] == 12
    # A must not have eaten the bean
    assert hub.players[sa]["score"] == 12
    clock["t"] += 0.05
    va = hub.sync({"session": sa, "heading": 0.0, "paused": False})
    assert va["ok"] and not va["paused"] and va["you"]["alive"]
    assert va["you"]["score"] == 12
    assert len(hub.players[sa]["body"]) == kept_len == length_from_score(12)
    # second pause/resume keeps the same score, no extra beans
    beans_mid = len(hub.beans)
    va = hub.sync({"session": sa, "heading": 0.0, "paused": True})
    va = hub.sync({"session": sa, "heading": 0.0, "paused": True})
    assert va["you"]["score"] == 12
    assert len(hub.beans) == beans_mid
    va = hub.sync({"session": sa, "heading": 0.0, "paused": False})
    assert va["you"]["alive"] and not va["you"]["paused"]
    assert va["you"]["score"] == 12
    leave = hub.leave({"session": sa})
    assert leave["ok"] and leave["online"] == 1
    vb = hub.sync({"session": sb, "heading": 0.0})
    assert vb["online"] == 1 and all(p["id"] != a["playerId"] for p in vb["peers"])
    hub.leave({"session": sb})

    print("PASS snake hub unit")
    return 0


if __name__ == "__main__":
    sys.exit(main())
