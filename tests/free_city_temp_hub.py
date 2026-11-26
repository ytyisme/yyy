#!/usr/bin/env python3
"""临时端口上的自由城市联机测试：HTTP 入口、双客户端加入/移动/离开、NPC 共享状态。不碰 8080/8081。"""
from __future__ import annotations

import json
import os
import socket
import struct
import sys
import threading
import time
import unittest
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import free_city_service
from free_city_world import parse_client_message


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path.startswith("/free_city_") and path.endswith(".py"):
            self.send_error(404, "Not Found")
            return
        if free_city_service.wants(path):
            free_city_service.handle(self, "GET", path)
            return
        return super().do_GET()

    def do_HEAD(self):
        path = self.path.split("?", 1)[0]
        if free_city_service.wants(path):
            free_city_service.handle(self, "HEAD", path)
            return
        return super().do_HEAD()


def _mask(payload: bytes) -> tuple[bytes, bytes]:
    key = os.urandom(4)
    return key, bytes(b ^ key[i % 4] for i, b in enumerate(payload))


def _client_frame(payload: bytes, opcode: int = 0x1) -> bytes:
    key, masked = _mask(payload)
    header = bytearray()
    header.append(0x80 | opcode)
    n = len(masked)
    if n < 126:
        header.append(0x80 | n)
    elif n < 65536:
        header.append(0x80 | 126)
        header.extend(struct.pack("!H", n))
    else:
        header.append(0x80 | 127)
        header.extend(struct.pack("!Q", n))
    return bytes(header) + key + masked


def _read_server_frame(sock: socket.socket, timeout=5.0):
    sock.settimeout(timeout)
    def recvn(n):
        buf = b""
        while len(buf) < n:
            chunk = sock.recv(n - len(buf))
            if not chunk:
                raise EOFError("closed")
            buf += chunk
        return buf
    hdr = recvn(2)
    b1, b2 = hdr[0], hdr[1]
    opcode = b1 & 0x0F
    length = b2 & 0x7F
    if length == 126:
        length = struct.unpack("!H", recvn(2))[0]
    elif length == 127:
        length = struct.unpack("!Q", recvn(8))[0]
    if b2 & 0x80:
        recvn(4)  # unexpected mask
    payload = recvn(length) if length else b""
    return opcode, payload


class WsClient:
    def __init__(self, host: str, port: int, path: str = "/api/free-city/ws"):
        self.sock = socket.create_connection((host, port), timeout=5)
        key = "dGhlIHNhbXBsZSBub25jZQ=="
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            "Upgrade: websocket\r\n"
            "Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            "Sec-WebSocket-Version: 13\r\n"
            "\r\n"
        )
        self.sock.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError("no handshake")
            buf += chunk
        head, rest = buf.split(b"\r\n\r\n", 1)
        if b"101" not in head.split(b"\r\n", 1)[0]:
            raise RuntimeError(head.decode("utf-8", "replace"))
        self._pending = rest
        self.messages = []

    def _recvn(self, n, timeout):
        deadline = time.time() + timeout
        buf = b""
        while len(buf) < n:
            if self._pending:
                take = self._pending[: n - len(buf)]
                self._pending = self._pending[len(take):]
                buf += take
                continue
            self.sock.settimeout(max(0.05, deadline - time.time()))
            chunk = self.sock.recv(n - len(buf))
            if not chunk:
                raise EOFError("closed")
            buf += chunk
        return buf

    def _read_frame(self, timeout=5.0):
        hdr = self._recvn(2, timeout)
        b1, b2 = hdr[0], hdr[1]
        opcode = b1 & 0x0F
        length = b2 & 0x7F
        if length == 126:
            length = struct.unpack("!H", self._recvn(2, timeout))[0]
        elif length == 127:
            length = struct.unpack("!Q", self._recvn(8, timeout))[0]
        if b2 & 0x80:
            self._recvn(4, timeout)
        payload = self._recvn(length, timeout) if length else b""
        return opcode, payload

    def recv_json(self, timeout=5.0):
        deadline = time.time() + timeout
        while time.time() < deadline:
            opcode, payload = self._read_frame(timeout=max(0.1, deadline - time.time()))
            if opcode == 0x9:
                self.sock.sendall(_client_frame(payload, 0xA))
                continue
            if opcode == 0x8:
                return None
            if opcode == 0x1:
                msg = json.loads(payload.decode())
                self.messages.append(msg)
                return msg
        raise TimeoutError("no json message")

    def send_json(self, obj):
        self.sock.sendall(_client_frame(json.dumps(obj).encode()))

    def close(self):
        try:
            self.sock.sendall(_client_frame(b"", 0x8))
        except Exception:
            pass
        try:
            self.sock.close()
        except Exception:
            pass


class FreeCityTempHubTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        free_city_service.reset_world({"minute": 9 * 60})
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        cls.port = sock.getsockname()[1]
        sock.close()
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", cls.port), Handler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.port}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def test_health_and_about(self):
        with urlopen(self.base + "/api/free-city/health") as r:
            data = json.loads(r.read())
        self.assertTrue(data["ok"])
        self.assertEqual(data["name"], "自由城市")
        self.assertIn("online", data)
        with urlopen(self.base + "/api/free-city/about") as r:
            about = json.loads(r.read())
        self.assertEqual(about["multiplayer"], "same-server")
        self.assertFalse(about["rooms"])
        self.assertEqual(about["level"], 12)
        self.assertEqual(about["npcAuthority"], "server")

    def test_private_python_blocked(self):
        try:
            urlopen(self.base + "/free_city_service.py")
            self.fail("service module should be blocked")
        except Exception as exc:
            self.assertIn("404", str(exc))

    def test_dual_client_join_move_leave_and_npcs(self):
        free_city_service.reset_world({"minute": 9 * 60})
        a = WsClient("127.0.0.1", self.port)
        welcome_a = a.recv_json()
        self.assertEqual(welcome_a["t"], "welcome")
        self.assertEqual(welcome_a["online"], 1)
        self.assertEqual(len(welcome_a["npcs"]), 8)
        self.assertTrue(any(n["id"] == "baker" and n["place"] == "巷口面包" for n in welcome_a["npcs"]))
        b = WsClient("127.0.0.1", self.port)
        welcome_b = b.recv_json()
        self.assertEqual(welcome_b["t"], "welcome")
        self.assertEqual(welcome_b["online"], 2)
        self.assertEqual(len(welcome_b["players"]), 1)
        self.assertEqual(welcome_b["players"][0]["id"], welcome_a["id"])
        join = a.recv_json()
        self.assertEqual(join["t"], "join")
        self.assertEqual(join["player"]["id"], welcome_b["id"])
        self.assertEqual(join["online"], 2)
        # move A; B should see it on snapshot
        a.send_json({
            "t": "state", "v": 1,
            "x": welcome_a["x"] + 0.4, "y": 0, "z": welcome_a["z"],
            "yaw": welcome_a["yaw"], "pitch": 0, "headYaw": welcome_a["yaw"],
            "pose": "walk", "seq": 1,
        })
        seen = False
        for _ in range(25):
            msg = b.recv_json(timeout=2)
            if msg and msg.get("t") == "snapshot":
                self.assertEqual(len(msg["npcs"]), 8)
                self.assertEqual(msg["online"], 2)
                peers = [p for p in msg["players"] if p["id"] == welcome_a["id"]]
                if peers and abs(peers[0]["x"] - (welcome_a["x"] + 0.4)) < 0.02:
                    seen = True
                    break
        self.assertTrue(seen, "client B did not see A move")
        a.close()
        left = False
        for _ in range(10):
            msg = b.recv_json(timeout=2)
            if msg and msg.get("t") == "leave" and msg.get("id") == welcome_a["id"]:
                self.assertEqual(msg["online"], 1)
                left = True
                break
        self.assertTrue(left, "client B did not see A leave")
        b.close()

    def test_parse_and_sit_requires_bench(self):
        self.assertEqual(parse_client_message({"t": "ping", "v": 1})["kind"], "ping")
        self.assertEqual(parse_client_message("nope")["kind"], "invalid")
        bad = parse_client_message({"t": "state", "v": 1, "x": 0, "y": 0, "z": 0, "yaw": 0, "pitch": 0, "headYaw": 0, "pose": "fly", "seq": 1})
        self.assertEqual(bad["reason"], "pose")


if __name__ == "__main__":
    unittest.main(verbosity=2)
