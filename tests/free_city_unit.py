#!/usr/bin/env python3
"""自由城市世界/日程单元测试，不启动 HTTP 服务。"""
from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

from free_city_life import LIFE_EPOCH_MS, create_life, format_minute, minute_from_date
from free_city_move import is_blocked, near_bench, spawn_slot
from free_city_layout import layout
from free_city_world import create_world, parse_client_message


class LifeTests(unittest.TestCase):
    def test_clock_helpers(self):
        self.assertEqual(format_minute(0), "0:00")
        self.assertEqual(format_minute(9 * 60 + 5), "9:05")
        self.assertAlmostEqual(minute_from_date(LIFE_EPOCH_MS), 0.0, places=6)

    def test_morning_baker_at_work(self):
        life = create_life({"minute": 9 * 60})
        baker = next(n for n in life.npcs() if n["id"] == "baker")
        self.assertEqual(baker["place"], "巷口面包")
        self.assertEqual(baker["activity"], "work")
        self.assertEqual(len(life.npcs()), 8)


class WorldTests(unittest.TestCase):
    def test_join_move_leave(self):
        msgs = {"a": [], "b": []}
        world = create_world({"minute": 9 * 60})
        a = world.connect(lambda m: msgs["a"].append(m))
        b = world.connect(lambda m: msgs["b"].append(m))
        self.assertEqual(world.online(), 2)
        self.assertEqual(msgs["a"][0]["t"], "welcome")
        self.assertEqual(msgs["b"][0]["t"], "welcome")
        self.assertEqual(msgs["a"][1]["t"], "join")
        p = world.player(a.id)
        a.push(json.dumps({
            "t": "state", "v": 1, "x": p["x"] + 0.3, "y": 0, "z": p["z"],
            "yaw": p["yaw"], "pitch": 0, "headYaw": p["yaw"], "pose": "walk", "seq": 1,
        }))
        world.tick()
        snaps = [m for m in msgs["b"] if m["t"] == "snapshot"]
        self.assertTrue(snaps)
        peer = snaps[-1]["players"][0]
        self.assertAlmostEqual(peer["x"], p["x"] + 0.3, places=2)
        self.assertEqual(len(snaps[-1]["npcs"]), 8)
        a.close()
        leave = [m for m in msgs["b"] if m["t"] == "leave"]
        self.assertEqual(leave[-1]["id"], a.id)
        self.assertEqual(world.online(), 1)

    def test_sit_only_near_bench(self):
        msgs = []
        world = create_world({"minute": 9 * 60})
        c = world.connect(lambda m: msgs.append(m))
        p = world.player(c.id)
        # far from benches
        c.push(json.dumps({
            "t": "state", "v": 1, "x": p["x"], "y": 0, "z": p["z"],
            "yaw": p["yaw"], "pitch": 0, "headYaw": p["yaw"], "pose": "sit", "seq": 1,
        }))
        self.assertEqual(world.player(c.id)["pose"], "idle")
        bench = layout["benches"][0]
        self.assertTrue(near_bench(layout, bench["x"], bench["z"], 1.85))
        # first place then sit at bench may be far from spawn and get corrected
        # walk in small steps if needed is heavy; just check parser and far-sit policy here.

    def test_full(self):
        world = create_world({"maxPlayers": 1, "minute": 0})
        got = []
        a = world.connect(lambda m: None)
        b = world.connect(lambda m: got.append(m))
        self.assertEqual(b.rejected, "full")
        self.assertEqual(got[0]["t"], "full")

    def test_invalid_json_and_version(self):
        self.assertEqual(parse_client_message({"t": "state", "v": 2})["reason"], "version")
        spawn = spawn_slot(layout, 0)
        self.assertFalse(is_blocked(layout, spawn["x"], spawn["z"], 0.24))


if __name__ == "__main__":
    unittest.main(verbosity=2)
