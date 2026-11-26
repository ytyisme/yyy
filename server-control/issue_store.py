#!/usr/bin/env python3
"""Issue center storage, reporter tickets, and admin sessions. No secrets in this file."""

import hashlib
import hmac
import json
import sqlite3
import threading
import time
import secrets
from pathlib import Path

from http import cookies

REPORTER_COOKIE = "game_issue_reporter"
ADMIN_COOKIE = "game_issue_admin"
ADMIN_TTL = 12 * 60 * 60
TITLE_MAX = 80
BODY_MAX = 4000
ERROR_MAX = 4000
PAGE_MAX = 200
STATUS_MAX = 200
DIAG_MAX = 1000
REPLY_MAX = 4000
REPORTS_PER_WINDOW = 5
REPORT_WINDOW = 10 * 60
LOGIN_TRIES = 5
LOGIN_WINDOW = 15 * 60
PBKDF2_ROUNDS = 310000


def write_private(path, value):
    path = Path(path)
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    temporary = path.with_suffix(".tmp")
    with open(temporary, "w", encoding="utf-8") as file:
        import os
        os.chmod(temporary, 0o600)
        json.dump(value, file, ensure_ascii=False)
    temporary.replace(path)


def _hash_secret(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _clip(value, limit, default=""):
    if value is None:
        return default
    if not isinstance(value, str):
        raise ValueError("字段格式不正确")
    text = value.strip()
    if len(text) > limit:
        raise ValueError("内容过长")
    return text


class RateLimiter:
    def __init__(self):
        self.lock = threading.Lock()
        self.events = {}

    def allow(self, key, limit, window):
        now = time.monotonic()
        with self.lock:
            stamps = [t for t in self.events.get(key, []) if now - t < window]
            if len(stamps) >= limit:
                self.events[key] = stamps
                return False
            stamps.append(now)
            self.events[key] = stamps
            return True


class IssueStore:
    def __init__(self, data_dir, auth_path=None):
        self.data_dir = Path(data_dir)
        self.data_dir.mkdir(mode=0o700, parents=True, exist_ok=True)
        self.auth_path = Path(auth_path) if auth_path else self.data_dir / "issue-center-auth.json"
        self.db_path = self.data_dir / "issues.sqlite"
        self.lock = threading.Lock()
        self.admin_sessions = {}
        self.reports = RateLimiter()
        self.logins = RateLimiter()
        self._init_db()
        self.credentials = self._load_auth()

    def _init_db(self):
        with self.lock:
            conn = sqlite3.connect(self.db_path)
            try:
                conn.execute("PRAGMA journal_mode=WAL")
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS issues (
                        id TEXT PRIMARY KEY,
                        reporter_hash TEXT NOT NULL,
                        title TEXT NOT NULL,
                        description TEXT NOT NULL,
                        error_text TEXT NOT NULL DEFAULT '',
                        page TEXT NOT NULL DEFAULT '',
                        status_text TEXT NOT NULL DEFAULT '',
                        diagnostics TEXT NOT NULL DEFAULT '',
                        state TEXT NOT NULL DEFAULT 'open',
                        created_at REAL NOT NULL,
                        updated_at REAL NOT NULL,
                        submitter_seen_at REAL NOT NULL
                    )"""
                )
                conn.execute(
                    """CREATE TABLE IF NOT EXISTS replies (
                        id TEXT PRIMARY KEY,
                        issue_id TEXT NOT NULL,
                        body TEXT NOT NULL,
                        created_at REAL NOT NULL
                    )"""
                )
                conn.commit()
            finally:
                conn.close()
            try:
                import os
                os.chmod(self.db_path, 0o600)
            except OSError:
                pass

    def _connect(self):
        conn = sqlite3.connect(self.db_path, timeout=5)
        conn.row_factory = sqlite3.Row
        return conn

    def _load_auth(self):
        if not self.auth_path.exists():
            return None
        data = json.loads(self.auth_path.read_text(encoding="utf-8"))
        if not data.get("salt") or not data.get("digest"):
            return None
        return data

    @staticmethod
    def configure(path, password):
        if not isinstance(password, str) or not password:
            raise ValueError("密码不能为空")
        salt = secrets.token_bytes(32)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PBKDF2_ROUNDS)
        write_private(Path(path), {"salt": salt.hex(), "digest": digest.hex(), "kdf": "pbkdf2-sha256", "rounds": PBKDF2_ROUNDS})

    def configured(self):
        return self.credentials is not None

    def login_allowed(self, ip):
        return self.logins.allow(f"login:{ip}", LOGIN_TRIES, LOGIN_WINDOW)

    def report_allowed(self, key):
        return self.reports.allow(f"report:{key}", REPORTS_PER_WINDOW, REPORT_WINDOW)

    def admin_login(self, password):
        if not self.credentials or not isinstance(password, str):
            return None
        digest = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            bytes.fromhex(self.credentials["salt"]),
            int(self.credentials.get("rounds") or PBKDF2_ROUNDS),
        )
        if not hmac.compare_digest(digest.hex(), self.credentials["digest"]):
            return None
        token = secrets.token_urlsafe(32)
        session = {"csrf": secrets.token_urlsafe(32), "expires": time.monotonic() + ADMIN_TTL}
        with self.lock:
            self.admin_sessions = {
                key: value for key, value in self.admin_sessions.items() if value["expires"] > time.monotonic()
            }
            self.admin_sessions[token] = session
        return token, session

    def admin_session(self, cookie_header):
        token = self._cookie(cookie_header, ADMIN_COOKIE)
        if not token:
            return None
        with self.lock:
            session = self.admin_sessions.get(token)
            if session and session["expires"] > time.monotonic():
                return session
            self.admin_sessions.pop(token, None)
        return None

    def admin_logout(self, cookie_header):
        token = self._cookie(cookie_header, ADMIN_COOKIE)
        if token:
            with self.lock:
                self.admin_sessions.pop(token, None)

    @staticmethod
    def _cookie(cookie_header, name):
        jar = cookies.SimpleCookie()
        try:
            jar.load(cookie_header or "")
            return jar[name].value if name in jar else ""
        except cookies.CookieError:
            return ""

    def reporter_token_from(self, cookie_header, header_token=None):
        token = (header_token or "").strip() or self._cookie(cookie_header, REPORTER_COOKIE)
        if not token or len(token) < 16 or len(token) > 128:
            return None
        return token

    def ensure_reporter(self, cookie_header, header_token=None):
        token = self.reporter_token_from(cookie_header, header_token)
        if token:
            return token, False
        return secrets.token_urlsafe(32), True

    def submit(self, reporter_token, payload, include_diagnostics=False):
        title = _clip(payload.get("title"), TITLE_MAX)
        description = _clip(payload.get("description"), BODY_MAX)
        if not title or not description:
            raise ValueError("请填写标题和说明")
        error_text = _clip(payload.get("error_text"), ERROR_MAX)
        page = _clip(payload.get("page"), PAGE_MAX)
        status_text = _clip(payload.get("status_text"), STATUS_MAX)
        diagnostics = ""
        if include_diagnostics:
            raw = payload.get("diagnostics")
            if raw is not None and not isinstance(raw, str):
                raw = json.dumps(raw, ensure_ascii=False)
            diagnostics = _clip(raw, DIAG_MAX)
        now = time.time()
        issue_id = secrets.token_urlsafe(18)
        reporter_hash = _hash_secret(reporter_token)
        with self.lock:
            conn = self._connect()
            try:
                conn.execute(
                    """INSERT INTO issues (id, reporter_hash, title, description, error_text, page, status_text,
                       diagnostics, state, created_at, updated_at, submitter_seen_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)""",
                    (issue_id, reporter_hash, title, description, error_text, page, status_text, diagnostics, now, now, now),
                )
                conn.commit()
            finally:
                conn.close()
        return issue_id

    def mine(self, reporter_token):
        reporter_hash = _hash_secret(reporter_token)
        with self.lock:
            conn = self._connect()
            try:
                rows = conn.execute(
                    "SELECT * FROM issues WHERE reporter_hash = ? ORDER BY updated_at DESC",
                    (reporter_hash,),
                ).fetchall()
                result = [self._issue_view(conn, row, for_admin=False) for row in rows]
            finally:
                conn.close()
        return result

    def get_for_reporter(self, reporter_token, issue_id):
        return self._get(issue_id, reporter_hash=_hash_secret(reporter_token), for_admin=False)

    def get_for_admin(self, issue_id):
        return self._get(issue_id, reporter_hash=None, for_admin=True)

    def list_for_admin(self, state=None):
        with self.lock:
            conn = self._connect()
            try:
                if state in ("open", "answered", "resolved"):
                    rows = conn.execute(
                        "SELECT * FROM issues WHERE state = ? ORDER BY updated_at DESC",
                        (state,),
                    ).fetchall()
                else:
                    rows = conn.execute("SELECT * FROM issues ORDER BY updated_at DESC").fetchall()
                result = [self._issue_view(conn, row, for_admin=True) for row in rows]
            finally:
                conn.close()
        return result

    def reply(self, issue_id, body):
        text = _clip(body, REPLY_MAX)
        if not text:
            raise ValueError("请填写回复内容")
        now = time.time()
        reply_id = secrets.token_urlsafe(16)
        with self.lock:
            conn = self._connect()
            try:
                row = conn.execute("SELECT id, state FROM issues WHERE id = ?", (issue_id,)).fetchone()
                if not row:
                    return None
                conn.execute(
                    "INSERT INTO replies (id, issue_id, body, created_at) VALUES (?, ?, ?, ?)",
                    (reply_id, issue_id, text, now),
                )
                new_state = "resolved" if row["state"] == "resolved" else "answered"
                conn.execute(
                    "UPDATE issues SET state = ?, updated_at = ? WHERE id = ?",
                    (new_state, now, issue_id),
                )
                conn.commit()
            finally:
                conn.close()
        return self.get_for_admin(issue_id)

    def resolve(self, issue_id):
        now = time.time()
        with self.lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    "UPDATE issues SET state = 'resolved', updated_at = ? WHERE id = ?",
                    (now, issue_id),
                )
                conn.commit()
                if cur.rowcount == 0:
                    return None
            finally:
                conn.close()
        return self.get_for_admin(issue_id)

    def mark_read(self, reporter_token, issue_id):
        reporter_hash = _hash_secret(reporter_token)
        now = time.time()
        with self.lock:
            conn = self._connect()
            try:
                cur = conn.execute(
                    "UPDATE issues SET submitter_seen_at = ? WHERE id = ? AND reporter_hash = ?",
                    (now, issue_id, reporter_hash),
                )
                conn.commit()
                if cur.rowcount == 0:
                    return None
            finally:
                conn.close()
        return self.get_for_reporter(reporter_token, issue_id)

    def _get(self, issue_id, reporter_hash, for_admin):
        if not issue_id or not isinstance(issue_id, str) or len(issue_id) > 80:
            return None
        with self.lock:
            conn = self._connect()
            try:
                if reporter_hash:
                    row = conn.execute(
                        "SELECT * FROM issues WHERE id = ? AND reporter_hash = ?",
                        (issue_id, reporter_hash),
                    ).fetchone()
                else:
                    row = conn.execute("SELECT * FROM issues WHERE id = ?", (issue_id,)).fetchone()
                if not row:
                    return None
                return self._issue_view(conn, row, for_admin=for_admin)
            finally:
                conn.close()

    def _issue_view(self, conn, row, for_admin):
        replies = conn.execute(
            "SELECT id, body, created_at FROM replies WHERE issue_id = ? ORDER BY created_at ASC",
            (row["id"],),
        ).fetchall()
        last_reply = replies[-1]["created_at"] if replies else 0
        unread = last_reply > row["submitter_seen_at"] + 1e-6
        view = {
            "id": row["id"],
            "title": row["title"],
            "description": row["description"],
            "error_text": row["error_text"],
            "page": row["page"],
            "status_text": row["status_text"],
            "diagnostics": row["diagnostics"],
            "state": row["state"],
            "created_at": row["created_at"],
            "updated_at": row["updated_at"],
            "unread": unread,
            "replies": [{"id": item["id"], "body": item["body"], "created_at": item["created_at"]} for item in replies],
        }
        if for_admin:
            view["has_reporter"] = True
        return view
