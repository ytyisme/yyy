#!/usr/bin/env python3
"""Leave/rejoin pause against a legacy snake_service that ignores paused flags."""
import json
import math
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LEGACY = Path("/Users/yangtianyu/code/yyy-backup-pre-s3-lv11-pause-stick-20261125-221801")

def post(port, action, body):
    req = urllib.request.Request(
        f"http://127.0.0.1:{port}/api/snake/{action}",
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=4) as res:
            return res.status, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8")
        try:
            data = json.loads(raw)
        except ValueError:
            data = {"ok": False, "error": raw}
        return err.code, data

def run_against(label, root):
    proc = subprocess.Popen(
        [sys.executable, str(ROOT / "tests" / "snake_temp_legacy_hub.py"), str(root)],
        stdout=subprocess.PIPE,
        text=True,
    )
    errors = []
    try:
        port = int(proc.stdout.readline().strip())
        def check(cond, msg):
            if not cond:
                errors.append(f"{label}: {msg}")
        skin = {"w": 32, "h": 16, "colors": ["#aabbcc", "#112233"], "cells": "1"*8 + "0"*(32*16-8)}
        status, a = post(port, "join", {"name": "甲", "skin": skin})
        check(status == 200 and a.get("ok"), f"join a {status} {a}")
        status, b = post(port, "join", {"name": "乙"})
        check(status == 200 and b.get("ok"), f"join b {status}")
        # old server should ignore paused and keep the snake in the world — that is why the client no longer relies on it
        status, ignored = post(port, "sync", {"session": a["session"], "heading": 0, "paused": True})
        if ignored.get("you", {}).get("paused"):
            # this copy already supports pause; leave/rejoin still must work
            pass
        else:
            check(ignored.get("ok") and ignored.get("you", {}).get("alive"), f"legacy must ignore paused, {ignored}")
        status, left = post(port, "leave", {"session": a["session"]})
        check(status == 200 and left.get("online") == 1, f"leave {left}")
        time.sleep(0.2)
        status, b2 = post(port, "sync", {"session": b["session"], "heading": math.pi})
        check(status == 200 and b2.get("online") == 1, f"b after leave {b2.get('online')}")
        check(all(p.get("id") != a.get("playerId") for p in b2.get("peers", [])), "a still listed")
        status, a2 = post(port, "join", {"name": "甲", "skin": skin})
        check(status == 200 and a2.get("ok") and a2.get("online") == 2, f"rejoin {a2}")
        check(a2["you"]["skin"]["colors"][0] == "#aabbcc", "skin missing after rejoin")
        status, b3 = post(port, "sync", {"session": b["session"], "heading": 0})
        seen = next((p for p in b3.get("peers", []) if p.get("id") == a2.get("playerId")), None)
        check(seen and seen.get("skin", {}).get("colors", [None])[0] == "#aabbcc", f"peer skin {seen}")
        post(port, "leave", {"session": a2["session"]})
        post(port, "leave", {"session": b["session"]})
        status, probe = post(port, "join", {"name": "探"})
        check(probe.get("online") == 1 and probe.get("peers") == [], f"leftover {probe}")
        post(port, "leave", {"session": probe["session"]})
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=3)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=3)
    return errors

def main():
    errors = []
    if not (LEGACY / "snake_service.py").is_file():
        print("SKIP no legacy backup service")
    else:
        errors.extend(run_against("legacy", LEGACY))
    if errors:
        print("FAIL")
        for item in errors:
            print(" -", item)
        return 1
    print("PASS leave-pause compat")
    return 0

if __name__ == "__main__":
    sys.exit(main())
