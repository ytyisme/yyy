#!/usr/bin/env python3
"""Serve /api/snake from a given snake_service.py directory (legacy or current)."""
import mimetypes
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

legacy = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[1]
sys.path.insert(0, str(legacy))
from snake_service import handle, SnakeHub
import snake_service
import random
snake_service.HUB = SnakeHub(rng=random.Random(20261125))

ROOT = Path(__file__).resolve().parents[1]
BLOCKED = {
    "server.py", "server-control", "community_store.py", "video_service.py",
    "xiaoyan_service.py", "escape_earth_service.py", "race_service.py",
    "snake_service.py", "__server-control__", ".server-control-data",
}
ALLOWED_SUFFIX = {".html", ".css", ".js", ".mjs", ".json", ".webmanifest", ".png", ".svg", ".ico", ".woff2"}

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        handle(self)
    def do_GET(self):
        if handle(self):
            return
        path = unquote(urlsplit(self.path).path)
        if path.endswith("/"):
            path += "index.html"
        if path.startswith("/"):
            path = path[1:]
        target = (ROOT / path).resolve()
        try:
            target.relative_to(ROOT.resolve())
        except ValueError:
            self.send_error(404)
            return
        if (not path or ".." in Path(path).parts or any(part in BLOCKED for part in Path(path).parts)
                or not target.is_file() or target.suffix.lower() not in ALLOWED_SUFFIX):
            self.send_error(404)
            return
        ctype = mimetypes.guess_type(str(target))[0] or "application/octet-stream"
        if target.suffix == ".mjs":
            ctype = "text/javascript; charset=utf-8"
        data = target.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)
    def log_message(self, *args):
        pass

def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    print(server.server_address[1], flush=True)
    try:
        server.serve_forever()
    finally:
        server.server_close()

if __name__ == "__main__":
    main()
