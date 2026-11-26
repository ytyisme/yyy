#!/usr/bin/env python3
import json
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from race_service import TRACK, FIELD_SIZE, HUB, RaceHub, pose_at, TRACK_LENGTH


def post(port, action, body):
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/api/race/{action}",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=3) as res:
            return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8")
        try:
            data = json.loads(raw)
        except ValueError:
            data = {"ok": False, "error": raw}
        return err.code, data


def main():
    proc = subprocess.Popen(
        [sys.executable, str(ROOT / "tests" / "race_temp_hub.py")],
        stdout=subprocess.PIPE,
        text=True,
    )
    try:
        port = int(proc.stdout.readline().strip())
        errors = []

        def check(cond, msg):
            if not cond:
                errors.append(msg)

        status, a = post(port, "join", {})
        check(status == 200 and a.get("ok"), f"join a failed {status} {a}")
        check(a.get("online") == 1 and len(a.get("npcs", [])) == 9, f"solo should fill 9 NPCs, {a.get('online')} {len(a.get('npcs', []))}")
        status, b = post(port, "join", {})
        check(status == 200 and b.get("ok"), f"join b failed {status} {b}")
        status, a = post(port, "sync", {"session": a["session"]})
        check(status == 200 and a.get("ok"), f"refresh a failed {status} {a}")
        check(a["raceId"] == b["raceId"], "clients should share one public race")
        check(abs(a["goAt"] - b["goAt"]) < 1e-6, "countdown start must be shared")
        check(a["phase"] == "countdown" and b["phase"] == "countdown", "both should be in countdown")
        check(a["online"] == 2 and b["online"] == 2, f"online should be 2 humans, got {a.get('online')} {b.get('online')}")
        check(len(a["npcs"]) == 8 and len(b["npcs"]) == 8, f"2 humans should leave 8 NPCs, got {len(a.get('npcs',[]))} {len(b.get('npcs',[]))}")
        check({n["id"] for n in a["npcs"]} == {n["id"] for n in b["npcs"]}, "NPC ids must match across clients")
        check(all(n["kind"] == "npc" and n["name"].startswith("NPC ") for n in a["npcs"]), "NPCs must be labeled")
        check(all(p["kind"] == "player" for p in a["peers"]), "peers must be real players")
        check(a["playerId"] != b["playerId"], "players need distinct ids")
        check(a["you"]["name"] == "你" and b["you"]["name"] == "你", "local name should be 你")

        # freeze during countdown: reported speed 0, same grid
        status, a2 = post(port, "sync", {"session": a["session"], "x": a["you"]["x"] + 20, "z": a["you"]["z"] + 20, "speed": 30, "s": 80})
        check(status == 200 and a2.get("ok"), "sync during countdown")
        check(abs(a2["you"]["speed"]) < 1e-6, "cannot launch during countdown")
        check(abs(a2["you"]["s"] - a["you"]["s"]) < 0.2, "grid should hold during countdown")

        # wait until go, then tick NPCs
        wait = max(0, a["goAt"] - a["serverTime"]) + 0.15
        time.sleep(wait)
        status, a3 = post(port, "sync", {"session": a["session"], **{k: a2["you"][k] for k in ("x","y","z","yaw","speed","s")}})
        status, b3 = post(port, "sync", {"session": b["session"], **{k: b["you"][k] for k in ("x","y","z","yaw","speed","s")}})
        check(a3.get("phase") == "racing" and b3.get("phase") == "racing", f"should be racing, {a3.get('phase')} {b3.get('phase')}")
        time.sleep(0.8)
        status, a4 = post(port, "sync", {"session": a["session"], **{k: a3["you"][k] for k in ("x","y","z","yaw","speed","s")}})
        status, b4 = post(port, "sync", {"session": b["session"], **{k: b3["you"][k] for k in ("x","y","z","yaw","speed","s")}})
        npc_a = {n["id"]: n for n in a3["npcs"]}
        moved = 0
        jumped = 0
        for n in a4["npcs"]:
            prev = npc_a.get(n["id"])
            if not prev:
                jumped += 1
                continue
            ds = n["s"] - prev["s"]
            if ds > 0.05:
                moved += 1
            if ds > 25:
                jumped += 1
        check(moved >= 3, f"NPCs should advance after go, moved={moved}")
        check(jumped == 0, f"NPC teleport/jump detected: {jumped}")
        check({n["id"] for n in a4["npcs"]} == {n["id"] for n in b4["npcs"]}, "NPC set should stay aligned")
        check([r["id"] for r in a4["ranking"]] == [r["id"] for r in b4["ranking"]], "ranking must be identical")
        check(a4["online"] == 2, "online must stay human-only")

        # late third player
        status, c = post(port, "join", {})
        check(status == 200 and c.get("ok") and c.get("late") is True, f"late join {status} {c}")
        check(c["raceId"] == a4["raceId"], "late joiner stays in the same race")
        check(c["online"] == 3 and len(c["npcs"]) == 7, f"3 humans should leave 7 NPCs, online={c.get('online')} npcs={len(c.get('npcs',[]))}")
        check(c["phase"] == "racing", "late joiner should see racing phase")

        # fill to 10 humans, 11th rejected
        extras = [c]
        for i in range(7):
            st, extra = post(port, "join", {})
            check(st == 200 and extra.get("ok"), f"join extra {i} failed {st} {extra}")
            extras.append(extra)
        check(extras[-1]["online"] == 10 and extras[-1]["npcs"] == [], f"full field should be 10 humans, online={extras[-1].get('online')} npcs={len(extras[-1].get('npcs',[]))}")
        st, full = post(port, "join", {})
        check(st == 429 and not full.get("ok"), f"11th should be rejected, {st} {full}")

        # leave reduces online
        st, left = post(port, "leave", {"session": extras[-1]["session"]})
        check(st == 200 and left.get("ok") and left.get("online") == 9, f"leave online {left}")

        # restart while others racing should wait, not silently forge a second public room mid-race
        # finish one player and try restart: waiting is ok
        st, wait_view = post(port, "restart", {"session": a["session"]})
        check(st == 200 and wait_view.get("ok"), f"restart request {st} {wait_view}")
        # still same race because others are racing
        check(wait_view.get("raceId") == a4["raceId"] or wait_view.get("waiting"), "should not split the public race mid-event unless finished/alone")

        # new hub: restart after finish / alone
        if errors:
            print("FAIL")
            for item in errors:
                print("-", item)
            return 1
        print("PASS protocol")
        return 0
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=2)
        except subprocess.TimeoutExpired:
            proc.kill()


def track_report():
    from race_service import GRID_FRONT_S, START_LINE_S, pose_at as _pose, grid_pose
    stations = {}
    for s in (0, GRID_FRONT_S, 100000, TRACK["length"]):
        p = pose_at(s)
        stations[str(int(s) if float(s).is_integer() else s)] = {"s": p["s"], "x": p["x"], "y": p["y"], "z": p["z"], "yaw": p["yaw"]}
    grid = [grid_pose(i) for i in range(FIELD_SIZE)]
    print("PY_TRACK", json.dumps({
        "length": TRACK["length"],
        "target": TRACK_LENGTH,
        "gridFrontS": GRID_FRONT_S,
        "startLineS": START_LINE_S,
        "stations": stations,
        "grid": [{"s": g["s"], "x": g["x"], "y": g["y"], "z": g["z"]} for g in grid],
        "n": len(TRACK["segments"]),
        "field": FIELD_SIZE,
    }))


if __name__ == "__main__":
    if sys.argv[1:] == ["track"]:
        track_report()
        sys.exit(0)
    sys.exit(main())
