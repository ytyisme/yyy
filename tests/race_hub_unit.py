#!/usr/bin/env python3
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from race_service import RaceHub, TIMEOUT, FIELD_SIZE

def main():
    clock = {"t": 1000.0}
    hub = RaceHub(now=lambda: clock["t"], rng=lambda: 0.5)
    first = hub.join({})
    assert first["ok"] and first["online"] == 1 and len(first["npcs"]) == 9
    second = hub.join({})
    first = hub.sync({"session": first["session"]})
    assert first["online"] == 2 and second["online"] == 2
    sid = second["session"]
    clock["t"] = 1003.0
    first = hub.sync({"session": first["session"]})
    assert first["online"] == 2
    clock["t"] = 1000.0 + TIMEOUT + 0.2
    left = hub.sync({"session": first["session"]})
    assert left["ok"] and left["online"] == 1, left
    assert len(left["npcs"]) == 8  # mid-race drop does not spawn a new stand-in
    gone = hub.sync({"session": sid})
    assert gone.get("ok") is False and gone.get("status") == 401
    # 11 humans rejected
    clock["t"] += 1
    others = [hub.join({}) for _ in range(9)]
    assert others[-1]["ok"] and others[-1]["online"] == 10 and others[-1]["npcs"] == []
    full = hub.join({})
    assert full.get("ok") is False and full.get("status") == 429
    print("PASS hub unit")
    return 0

if __name__ == "__main__":
    sys.exit(main())
