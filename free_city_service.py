"""yyy 8080 上的自由城市 HTTP 与 WebSocket 入口。"""
from __future__ import annotations

import base64
import hashlib
import json
import struct
import threading
import time
from http.server import BaseHTTPRequestHandler
from typing import Optional

from free_city_world import World, create_world

PREFIX = "/api/free-city"
WS_PATH = "/api/free-city/ws"
GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_PER_IP = 16
MAX_BUFFERED = 1_000_000
ABOUT = {
    "name": "自由城市",
    "slice": True,
    "photoreal": False,
    "rooms": False,
    "accounts": False,
    "multiplayer": "same-server",
    "persistentDeployment": False,
    "npcCountedAsPlayers": False,
    "npcAuthority": "server",
    "simulatedLife": "accelerated",
    "season": 3,
    "level": 12,
    "art": {
        "photoreal": False,
        "people": "microsoft-rocketbox",
        "surfaces": "polyhaven-cc0",
        "vehicle": "procedural",
        "vehicleGap": "no verified-license realistic vehicle mesh",
    },
}

_world: Optional[World] = None
_world_lock = threading.Lock()
_tick_started = False
_ip_counts: dict[str, int] = {}
_ip_lock = threading.Lock()


def world() -> World:
    global _world, _tick_started
    with _world_lock:
        if _world is None:
            _world = create_world()
        if not _tick_started:
            _tick_started = True
            threading.Thread(target=_tick_loop, args=(_world,), name="free-city-tick", daemon=True).start()
        return _world


def reset_world(options=None) -> World:
    """测试用：换一套世界并允许重新开 tick。"""
    global _world
    with _world_lock:
        _world = create_world(options or {})
        return _world


def _tick_loop(w: World) -> None:
    while True:
        try:
            if _world is w:
                w.tick()
        except Exception:
            pass
        time.sleep(0.08)


def wants(path: str) -> bool:
    return path == PREFIX or path.startswith(PREFIX + "/")


def handle(handler: BaseHTTPRequestHandler, method: str, path: str) -> bool:
    if not wants(path):
        return False
    if path == WS_PATH and method == "GET":
        return _upgrade_websocket(handler)
    if method in ("GET", "HEAD") and path in (PREFIX, PREFIX + "/", PREFIX + "/health"):
        _send_json(handler, 200, {"ok": True, "name": "自由城市", "online": world().online()}, head_only=(method == "HEAD"))
        return True
    if method in ("GET", "HEAD") and path == PREFIX + "/about":
        _send_json(handler, 200, ABOUT, head_only=(method == "HEAD"))
        return True
    _send_json(handler, 404, {"ok": False, "error": "not found"})
    return True


def _send_json(handler: BaseHTTPRequestHandler, status: int, payload: dict, head_only: bool = False) -> None:
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Cache-Control", "no-store")
    handler.send_header("X-Content-Type-Options", "nosniff")
    handler.send_header("Content-Length", str(len(body)))
    handler.end_headers()
    if not head_only:
        handler.wfile.write(body)


def _upgrade_websocket(handler: BaseHTTPRequestHandler) -> bool:
    key = handler.headers.get("Sec-WebSocket-Key")
    upgrade = (handler.headers.get("Upgrade") or "").lower()
    if not key or upgrade != "websocket":
        _send_json(handler, 400, {"ok": False, "error": "expected websocket"})
        return True
    ip = handler.client_address[0] if handler.client_address else "unknown"
    with _ip_lock:
        used = _ip_counts.get(ip, 0)
        if used >= MAX_PER_IP:
            handler.send_response(403)
            handler.send_header("Content-Type", "text/plain; charset=utf-8")
            handler.send_header("Content-Length", "0")
            handler.end_headers()
            return True
        _ip_counts[ip] = used + 1
    accept = base64.b64encode(hashlib.sha1((key + GUID).encode("ascii")).digest()).decode("ascii")
    handler.send_response(101, "Switching Protocols")
    handler.send_header("Upgrade", "websocket")
    handler.send_header("Connection", "Upgrade")
    handler.send_header("Sec-WebSocket-Accept", accept)
    handler.end_headers()
    sock = handler.connection
    sock.settimeout(30)
    closed = {"done": False}
    socket_alive = {"ok": True}

    def sink(message: dict) -> None:
        if closed["done"]:
            return
        try:
            data = json.dumps(message, ensure_ascii=False).encode("utf-8")
            sock.sendall(_encode_frame(data, 0x1))
        except Exception:
            closed["done"] = True

    def on_kick(_reason: str) -> None:
        try:
            sock.sendall(_encode_frame(b"", 0x8, close_code=4003))
        except Exception:
            pass
        try:
            sock.close()
        except Exception:
            pass

    connection = world().connect(sink, {"onKick": on_kick})
    if connection.rejected == "full":
        try:
            sock.sendall(_encode_frame(b"", 0x8, close_code=4008))
        except Exception:
            pass
        _release_ip(ip)
        try:
            sock.close()
        except Exception:
            pass
        return True

    ping_stop = threading.Event()

    def ping_loop():
        while not ping_stop.wait(15):
            if closed["done"]:
                break
            if not socket_alive["ok"]:
                try:
                    sock.close()
                except Exception:
                    pass
                break
            socket_alive["ok"] = False
            try:
                sock.sendall(_encode_frame(b"", 0x9))
            except Exception:
                break

    threading.Thread(target=ping_loop, name="free-city-ping", daemon=True).start()
    try:
        while not closed["done"]:
            opcode, payload, fin = _read_frame(handler.rfile)
            if opcode is None:
                break
            if opcode == 0x8:
                break
            if opcode == 0x9:
                sock.sendall(_encode_frame(payload, 0xA))
                continue
            if opcode == 0xA:
                socket_alive["ok"] = True
                continue
            if opcode != 0x1:
                sock.sendall(_encode_frame(b"", 0x8, close_code=4009))
                break
            if connection.rejected:
                continue
            text = payload.decode("utf-8", errors="strict")
            if len(text) > 2048:
                sock.sendall(_encode_frame(b"", 0x8, close_code=4009))
                break
            socket_alive["ok"] = True
            connection.push(text)
    except Exception:
        pass
    finally:
        ping_stop.set()
        closed["done"] = True
        connection.close()
        _release_ip(ip)
        try:
            sock.close()
        except Exception:
            pass
    return True


def _release_ip(ip: str) -> None:
    with _ip_lock:
        next_count = _ip_counts.get(ip, 1) - 1
        if next_count <= 0:
            _ip_counts.pop(ip, None)
        else:
            _ip_counts[ip] = next_count


def _encode_frame(payload: bytes, opcode: int, close_code: Optional[int] = None) -> bytes:
    if close_code is not None and opcode == 0x8 and not payload:
        payload = struct.pack("!H", close_code)
    header = bytearray()
    header.append(0x80 | (opcode & 0x0F))
    n = len(payload)
    if n < 126:
        header.append(n)
    elif n < 65536:
        header.append(126)
        header.extend(struct.pack("!H", n))
    else:
        header.append(127)
        header.extend(struct.pack("!Q", n))
    return bytes(header) + payload


def _read_exact(rfile, n: int) -> bytes:
    chunks = []
    left = n
    while left > 0:
        piece = rfile.read(left)
        if not piece:
            raise EOFError("short websocket read")
        chunks.append(piece)
        left -= len(piece)
    return b"".join(chunks)


def _read_frame(rfile):
    hdr = rfile.read(2)
    if not hdr or len(hdr) < 2:
        return None, b"", True
    b1, b2 = hdr[0], hdr[1]
    fin = (b1 & 0x80) != 0
    opcode = b1 & 0x0F
    masked = (b2 & 0x80) != 0
    length = b2 & 0x7F
    if length == 126:
        length = struct.unpack("!H", _read_exact(rfile, 2))[0]
    elif length == 127:
        length = struct.unpack("!Q", _read_exact(rfile, 8))[0]
    mask = _read_exact(rfile, 4) if masked else b""
    payload = _read_exact(rfile, length) if length else b""
    if masked:
        payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
    return opcode, payload, fin
