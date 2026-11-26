"""Issue center: hashed admin password, reporter isolation, persist, no live 8080/8081."""

import http.client
import importlib.util
import json
from pathlib import Path
import tempfile
import threading
import time
import unittest

ROOT = Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("server_control", ROOT / "server-control" / "server.py")
control = importlib.util.module_from_spec(spec)
spec.loader.exec_module(control)
IssueStore = control.IssueStore


class StubGame:
    def status(self):
        return {"running": False, "controllable": True, "urls": ["http://127.0.0.1:8080/"]}

    def toggle(self):
        return self.status()


class IssueCenterTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        data = Path(self.directory.name)
        creds = data / "credentials.json"
        control.Authentication.configure(creds, "测试用户", "test-password")
        self.auth_path = data / "issue-center-auth.json"
        IssueStore.configure(self.auth_path, "test-issue-password")
        self.store = IssueStore(data / "issues-data", self.auth_path)
        self.server = control.create_server(
            control.Authentication(creds),
            StubGame(),
            host="127.0.0.1",
            port=0,
            issues=self.store,
            game_port=8080,
        )
        self.port = self.server.server_address[1]
        self.origin = f"http://127.0.0.1:{self.port}"
        self.game_origin = "http://127.0.0.1:8080"
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.stop)

    def stop(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)

    def request(self, method, path, value=None, headers=None, origin=None):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        all_headers = {"Content-Type": "application/json", **(headers or {})}
        if origin is not False:
            all_headers["Origin"] = origin or self.origin
        body = json.dumps(value).encode() if value is not None else None
        connection.request(method, path, body=body, headers=all_headers)
        response = connection.getresponse()
        status, response_headers, raw = response.status, dict(response.getheaders()), response.read()
        connection.close()
        try:
            payload = json.loads(raw.decode()) if raw else {}
        except ValueError:
            payload = raw
        return status, response_headers, payload

    def cookie(self, headers, name):
        values = []
        raw = headers.get("Set-Cookie") or headers.get("set-cookie")
        # http.client collapses to one; also check multiple
        items = []
        for key, value in headers.items():
            if key.lower() == "set-cookie":
                items.append(value)
        if raw and raw not in items:
            items.append(raw)
        for item in items:
            if item.startswith(name + "="):
                return item.split(";")[0]
        return ""

    def test_password_is_hashed_and_not_in_web_or_auth_file(self):
        text = self.auth_path.read_text()
        self.assertNotIn("test-issue-password", text)
        self.assertEqual(self.auth_path.stat().st_mode & 0o777, 0o600)
        self.assertEqual(self.request("GET", "/issue-center-auth.json")[0], 404)
        self.assertEqual(self.request("GET", "/issues.sqlite")[0], 404)
        self.assertEqual(self.request("GET", "/../.server-control-data/issue-center-auth.json")[0], 404)
        status, _, body = self.request("GET", "/issues.html")
        self.assertEqual(status, 200)
        self.assertIn("问题中心", body.decode() if isinstance(body, bytes) else json.dumps(body))
        page = body.decode() if isinstance(body, bytes) else str(body)
        self.assertNotIn("test-issue-password", page)
        status, _, report = self.request("GET", "/report.html")
        self.assertEqual(status, 200)
        self.assertIn("上报问题", report.decode())

    def test_admin_apis_require_session_and_csrf(self):
        self.assertEqual(self.request("GET", "/api/issues/admin/list")[0], 401)
        self.assertEqual(self.request("POST", "/api/issues/admin/reply", {"id": "x", "body": "hi"})[0], 401)
        status, headers, body = self.request("POST", "/api/issues/admin/login", {"password": "wrong"})
        self.assertEqual(status, 401)
        self.assertNotIn("Set-Cookie", {k.title(): v for k, v in headers.items()})
        self.assertNotIn("wrong", json.dumps(body))
        status, headers, data = self.request("POST", "/api/issues/admin/login", {"password": "test-issue-password"})
        self.assertEqual(status, 200)
        cookie = self.cookie(headers, "game_issue_admin")
        self.assertTrue(cookie)
        self.assertIn("HttpOnly", headers["Set-Cookie"])
        csrf = data["csrf"]
        self.assertEqual(self.request("POST", "/api/issues/admin/reply", {"id": "nope", "body": "x"}, headers={"Cookie": cookie})[0], 403)
        self.assertEqual(
            self.request(
                "POST",
                "/api/issues/admin/reply",
                {"id": "nope", "body": "x"},
                headers={"Cookie": cookie, "X-CSRF-Token": csrf},
                origin="http://evil.example",
            )[0],
            403,
        )

    def test_dual_reporter_isolation_reply_unread_and_persistence(self):
        st, headers_a, data_a = self.request(
            "POST",
            "/api/issues/report",
            {"title": "A启动失败", "description": "8080没有起来 <script>alert(1)</script>"},
        )
        self.assertEqual(st, 200)
        token_a = data_a["reporter_token"]
        id_a = data_a["id"]
        cookie_a = self.cookie(headers_a, "game_issue_reporter")
        st, headers_b, data_b = self.request(
            "POST",
            "/api/issues/report",
            {"title": "B也失败了", "description": "另一位用户的问题"},
        )
        self.assertEqual(st, 200)
        token_b = data_b["reporter_token"]
        id_b = data_b["id"]
        self.assertNotEqual(token_a, token_b)
        self.assertNotEqual(id_a, id_b)

        # B cannot read or mark A's issue
        st, _, mine_b = self.request("GET", "/api/issues/mine", headers={"X-Issue-Token": token_b})
        self.assertEqual(st, 200)
        self.assertEqual([item["id"] for item in mine_b["issues"]], [id_b])
        st, _, missing = self.request("GET", f"/api/issues/item?id={id_a}", headers={"X-Issue-Token": token_b})
        self.assertEqual(st, 404)
        st, _, denied = self.request(
            "POST",
            "/api/issues/read",
            {"id": id_a},
            headers={"X-Issue-Token": token_b},
        )
        self.assertEqual(st, 404)

        # enumeration of random ids fails
        self.assertEqual(self.request("GET", "/api/issues/item?id=aaaa", headers={"X-Issue-Token": token_a})[0], 404)

        # admin without login cannot list
        self.assertEqual(self.request("GET", "/api/issues/admin/list")[0], 401)
        st, headers, login = self.request("POST", "/api/issues/admin/login", {"password": "test-issue-password"})
        cookie = self.cookie(headers, "game_issue_admin")
        csrf = login["csrf"]
        st, _, listing = self.request("GET", "/api/issues/admin/list?state=open", headers={"Cookie": cookie})
        self.assertEqual(st, 200)
        ids = {item["id"] for item in listing["issues"]}
        self.assertEqual(ids, {id_a, id_b})
        # XSS payload stored as text
        a_item = next(item for item in listing["issues"] if item["id"] == id_a)
        self.assertIn("<script>alert(1)</script>", a_item["description"])

        st, _, replied = self.request(
            "POST",
            "/api/issues/admin/reply",
            {"id": id_a, "body": "请查看启动日志后再试。"},
            headers={"Cookie": cookie, "X-CSRF-Token": csrf},
        )
        self.assertEqual(st, 200)
        self.assertEqual(replied["issue"]["state"], "answered")

        st, _, notices_a = self.request("GET", "/api/issues/notices", headers={"X-Issue-Token": token_a})
        self.assertEqual(st, 200)
        self.assertEqual(notices_a["unread"], 1)
        self.assertEqual(notices_a["issues"][0]["replies"][0]["body"], "请查看启动日志后再试。")
        st, _, notices_b = self.request("GET", "/api/issues/notices", headers={"X-Issue-Token": token_b})
        self.assertEqual(notices_b["unread"], 0)

        st, _, _ = self.request(
            "POST",
            "/api/issues/admin/resolve",
            {"id": id_a},
            headers={"Cookie": cookie, "X-CSRF-Token": csrf},
        )
        self.assertEqual(st, 200)
        st, _, read = self.request(
            "POST",
            "/api/issues/read",
            {"id": id_a},
            headers={"X-Issue-Token": token_a, "Cookie": cookie_a} if cookie_a else {"X-Issue-Token": token_a},
        )
        self.assertEqual(st, 200)
        self.assertFalse(read["issue"]["unread"])
        self.assertEqual(read["issue"]["state"], "resolved")
        st, _, notices_a = self.request("GET", "/api/issues/notices", headers={"X-Issue-Token": token_a})
        self.assertEqual(notices_a["unread"], 0)

        # persist across process restart using the same sqlite file
        self.stop()
        restarted = IssueStore(Path(self.directory.name) / "issues-data", self.auth_path)
        item = restarted.get_for_reporter(token_a, id_a)
        self.assertEqual(item["state"], "resolved")
        self.assertEqual(item["replies"][0]["body"], "请查看启动日志后再试。")
        self.assertIsNone(restarted.get_for_reporter(token_b, id_a))
        # recreate server for cleanup safety
        creds = Path(self.directory.name) / "credentials.json"
        self.server = control.create_server(
            control.Authentication(creds), StubGame(), host="127.0.0.1", port=0, issues=restarted
        )
        self.port = self.server.server_address[1]
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def test_game_origin_can_submit_but_not_use_admin(self):
        st, _, data = self.request(
            "POST",
            "/api/issues/report",
            {"title": "跨源上报", "description": "从游戏主页提交"},
            origin=self.game_origin,
        )
        self.assertEqual(st, 200)
        token = data["reporter_token"]
        st, headers, mine = self.request(
            "GET",
            "/api/issues/mine",
            headers={"X-Issue-Token": token},
            origin=self.game_origin,
        )
        self.assertEqual(st, 200)
        self.assertIn("Access-Control-Allow-Origin", headers)
        self.assertEqual(headers["Access-Control-Allow-Origin"], self.game_origin)
        st, _, _ = self.request(
            "POST",
            "/api/issues/admin/login",
            {"password": "test-issue-password"},
            origin=self.game_origin,
        )
        self.assertEqual(st, 403)

    def test_length_and_login_rate_limit(self):
        st, _, body = self.request("POST", "/api/issues/report", {"title": "x" * 81, "description": "ok"})
        self.assertEqual(st, 400)
        for _ in range(5):
            self.assertEqual(self.request("POST", "/api/issues/admin/login", {"password": "nope"})[0], 401)
        self.assertEqual(self.request("POST", "/api/issues/admin/login", {"password": "nope"})[0], 429)
        self.assertEqual(self.request("POST", "/api/issues/admin/login", {"password": "test-issue-password"})[0], 429)

    def test_control_toggle_auth_is_unchanged(self):
        self.assertEqual(self.request("GET", "/api/status")[0], 401)
        st, headers, data = self.request("POST", "/api/login", {"name": "测试用户", "password": "test-password"})
        self.assertEqual(st, 200)
        cookie = headers["Set-Cookie"].split(";")[0]
        self.assertTrue(cookie.startswith("game_control_session="))
        self.assertEqual(self.request("POST", "/api/toggle", headers={"Cookie": cookie})[0], 403)
        st, _, _ = self.request(
            "POST",
            "/api/toggle",
            headers={"Cookie": cookie, "X-CSRF-Token": data["csrf"]},
        )
        self.assertEqual(st, 200)


if __name__ == "__main__":
    unittest.main()
