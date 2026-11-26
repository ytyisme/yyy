#!/usr/bin/env python3
import json
import math
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def post(port, action, body, raw=None, timeout=4):
    data = raw if raw is not None else json.dumps(body).encode("utf-8")
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/api/snake/{action}",
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as res:
            return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw_body = err.read().decode("utf-8")
        try:
            payload = json.loads(raw_body)
        except ValueError:
            payload = {"ok": False, "error": raw_body}
        return err.code, payload


def fetch(port, path, method="GET"):
    req = urllib.request.Request(f"http://127.0.0.1:{port}{path}", method=method)
    try:
        with urllib.request.urlopen(req, timeout=4) as res:
            return res.status, res.headers.get("Content-Type", ""), res.read()
    except urllib.error.HTTPError as err:
        return err.code, err.headers.get("Content-Type", ""), err.read()


def skin_payload():
    colors = ["#aabbcc", "#112233"]
    cells = ("1" * 8 + "0" * (32 * 16 - 8))
    return {"w": 32, "h": 16, "colors": colors, "cells": cells}


def main():
    proc = subprocess.Popen(
        [sys.executable, str(ROOT / "tests" / "snake_temp_hub.py")],
        stdout=subprocess.PIPE,
        text=True,
    )
    errors = []
    try:
        line = proc.stdout.readline().strip()
        port = int(line)

        def check(cond, msg):
            if not cond:
                errors.append(msg)

        status, _ctype, _body = fetch(port, "/api/snake/join")
        check(status == 405, f"GET join should be 405, got {status}")

        status, a = post(port, "join", {"name": "甲", "skin": skin_payload()})
        check(status == 200 and a.get("ok"), f"join a failed {status} {a}")
        status, b = post(port, "join", {"name": "乙"})
        check(status == 200 and b.get("ok"), f"join b failed {status} {b}")
        status, a = post(port, "sync", {"session": a["session"], "heading": a["you"]["heading"]})
        check(status == 200 and a.get("ok"), f"refresh a failed {status} {a}")
        check(a.get("online") == 2 and b.get("online") == 2, f"online {a.get('online')} {b.get('online')}")
        check(a.get("playerId") != b.get("playerId"), "player ids must differ")
        check(all(p.get("kind") == "player" for p in a.get("peers", [])), "peers must be real players")
        peer = next((p for p in b.get("peers", []) if p.get("id") == a.get("playerId")), None)
        check(peer is not None, "b should see a")
        check(peer and peer.get("skin", {}).get("colors", [None])[0] == "#aabbcc", f"skin not synced {peer}")
        check(peer and peer.get("name") == "甲", f"name missing {peer}")
        check("电脑" not in (peer or {}).get("name", ""), "human must not be labeled computer")

        # steer a due east long enough to turn and travel, b must see the new place
        last_a, last_b = a, b
        for _ in range(16):
            time.sleep(0.08)
            status, last_a = post(port, "sync", {"session": a["session"], "heading": 0})
            status2, last_b = post(port, "sync", {"session": b["session"], "heading": math.pi})
            check(status == 200 and last_a.get("ok"), f"sync a {status} {last_a}")
            check(status2 == 200 and last_b.get("ok"), f"sync b {status2} {last_b}")
        moved = math.hypot(last_a["you"]["x"] - a["you"]["x"], last_a["you"]["y"] - a["you"]["y"])
        check(moved > 15, f"a should have moved, dist={moved}")
        seen = next((p for p in last_b.get("peers", []) if p.get("id") == a["playerId"]), None)
        check(seen is not None, "b lost sight of a after moves")
        if seen:
            check(abs(seen["x"] - last_a["you"]["x"]) < 8 and abs(seen["y"] - last_a["you"]["y"]) < 8,
                  f"positions diverge a={last_a['you']} seen={seen}")
        check(last_a.get("online") == 2, f"online after move {last_a.get('online')}")

        # grow A, then pause: score/length/skin kept, no beans dropped, B still moves
        # give A a known score through the hub-less API by eating is hard; use a second sync after movement then pause
        status, grown = post(port, "sync", {"session": a["session"], "heading": 0, "score": 50})
        check(status == 200 and grown.get("ok"), f"forged score must be ignored safely {grown}")
        check(grown["you"]["score"] != 50, f"client must not be able to set score, got {grown['you']['score']}")
        score_before = grown["you"]["score"]
        skin_a = grown["you"]["skin"]
        status, paused_a = post(port, "sync", {"session": a["session"], "heading": 0, "paused": True})
        check(status == 200 and paused_a.get("paused") and paused_a["you"]["paused"], f"pause {paused_a}")
        check(paused_a["world"].get("pauseKeepLength") is True, "server must advertise pauseKeepLength")
        check(paused_a["you"]["score"] == score_before, f"pause dropped score {score_before}->{paused_a['you']['score']}")
        check(paused_a["you"]["body"] == [], "paused body must be gone so it cannot block")
        check(paused_a["you"]["skin"]["colors"][0] == "#aabbcc", "skin kept while paused")
        time.sleep(0.3)
        status, still_b = post(port, "sync", {"session": b["session"], "heading": math.pi})
        check(status == 200 and still_b.get("ok") and still_b.get("online") == 2, f"b during pause {still_b}")
        seen = next((p for p in still_b.get("peers", []) if p.get("id") == a["playerId"]), None)
        check(seen and seen.get("paused") and not seen.get("body") and seen.get("score") == score_before, f"b should see paused a without body {seen}")
        moved_b = math.hypot(still_b["you"]["x"] - last_b["you"]["x"], still_b["you"]["y"] - last_b["you"]["y"])
        check(moved_b > 8, f"b should keep moving while a is paused, {moved_b}")
        status, resumed = post(port, "sync", {"session": a["session"], "heading": 0, "paused": False})
        check(status == 200 and resumed.get("ok") and not resumed.get("paused") and resumed["you"]["alive"], f"resume {resumed}")
        check(resumed["you"]["score"] == score_before, f"resume lost score {score_before}->{resumed['you']['score']}")
        check(resumed["you"]["skin"]["colors"][0] == "#aabbcc", "skin kept after resume")
        # second round
        status, paused_a = post(port, "sync", {"session": a["session"], "heading": 0, "paused": True})
        status, resumed = post(port, "sync", {"session": a["session"], "heading": 0, "paused": False})
        check(resumed["you"]["score"] == score_before, f"second resume score {resumed['you']['score']}")
        a = resumed
        last_a, last_b = resumed, still_b

        # leave
        status, left = post(port, "leave", {"session": b["session"]})
        check(status == 200 and left.get("ok") and left.get("online") == 1, f"leave {status} {left}")
        status, after = post(port, "sync", {"session": a["session"], "heading": 0})
        check(status == 200 and after.get("online") == 1, f"after leave online {after}")
        check(all(p.get("id") != b.get("playerId") for p in after.get("peers", [])), "departed peer still listed")
        status, stale = post(port, "sync", {"session": b["session"], "heading": 0})
        check(status == 401 and stale.get("ok") is False, f"stale session {status} {stale}")

        # invalid and oversized skins / bodies
        status, bad = post(port, "join", {"name": "坏", "skin": {"w": 2, "h": 2, "colors": ["#ffffff"], "cells": "0000"}})
        check(status == 400 and bad.get("ok") is False, f"bad skin {status} {bad}")
        huge_skin = {"w": 32, "h": 16, "colors": ["#ffffff"], "cells": "0" * 512, "pad": "z" * 5000}
        status, huge = post(port, "join", {"name": "大", "skin": huge_skin})
        check(status == 400 and "过大" in (huge.get("error") or ""), f"huge skin {status} {huge}")
        status, fat = post(port, "join", {}, raw=b"x" * 70000)
        check(status == 413, f"oversize body {status} {fat}")

        # static assets and blocked service source
        for path in (
            "/season3-lv11.html", "/season3-lv11.css", "/season3-lv11.js",
            "/lib/snake.mjs", "/lib/snake-const.mjs", "/lib/snake-skin.mjs",
            "/lib/snake-input.mjs", "/lib/snake-view.mjs", "/lib/snake-net.mjs",
            "/season3.html",
        ):
            status, ctype, body = fetch(port, path)
            check(status == 200 and body, f"missing {path} {status}")
        html = fetch(port, "/season3-lv11.html")[2].decode("utf-8", "replace")
        check("贪吃蛇对战" in html and "电脑蛇" in html, "page should describe computer snakes")
        check("当前离线" in html or "离线" in html, "page should mention offline")
        check("保存到这台设备" in html, "page should say skins stay on this device")
        skin_js = fetch(port, "/lib/snake-skin.mjs")[2].decode("utf-8", "replace")
        check("保存到本机" in skin_js, "editor should save skins on device")
        check("不是“贪吃蛇大作战”" in html or "不是" in html, "must not impersonate the commercial game")
        status, _, _ = fetch(port, "/snake_service.py")
        check(status == 404, f"service source should be blocked, got {status}")
        status, _, _ = fetch(port, "/race_service.py")
        check(status == 404, f"race service should stay blocked, got {status}")

        season = fetch(port, "/season3.html")[2].decode("utf-8", "replace")
        check('href="season3-lv11.html"' in season, "grid should link level 11")
        check("season3-lv10.html" in season and "season3-lv9.html" in season, "older levels must stay linked")
        check(season.count('href="season3-lv11.html"') == 1, "only one level 11 link")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=3)

    if errors:
        print("FAIL")
        for item in errors:
            print(" -", item)
        return 1
    print("PASS snake protocol")
    return 0


if __name__ == "__main__":
    sys.exit(main())
