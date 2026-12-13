"""FastAPI integration tests for lobby lifecycle, auth, maintenance and moderation."""
import os
import tempfile
import unittest

_TEST_DB = os.path.join(tempfile.gettempdir(), "durakmaster-api-tests.sqlite3")
os.environ["DATABASE_PATH"] = _TEST_DB
os.environ["ALLOW_DEMO_AUTH"] = "1"
os.environ["ADMIN_IDS"] = "1001"
os.environ["BOT_TOKEN"] = ""

from fastapi.testclient import TestClient
import main
from core import db


class ApiIntegrationTests(unittest.TestCase):
    def setUp(self):
        with db() as conn:
            for table in (
                "admin_audit", "lobby_invites", "friendships", "friend_requests",
                "referrals", "games", "seats", "lobbies", "settings", "users",
            ):
                conn.execute(f"DELETE FROM {table}")
            conn.execute("INSERT INTO settings(key,value) VALUES('maintenance','0')")
            conn.execute("INSERT INTO settings(key,value) VALUES('welcome_text','Test welcome')")

    def headers(self, uid):
        return {"X-Demo-User": str(uid)}

    def create_two_player_lobby(self, client):
        response = client.post(
            "/api/lobbies",
            headers=self.headers(1001),
            json={"title": "Integration table", "rules": "throw_in", "deck": 36,
                  "max_players": 2, "private": False},
        )
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()["id"]

    def test_waiting_lobby_starts_and_join_is_idempotent(self):
        with TestClient(main.app) as client:
            lobby_id = self.create_two_player_lobby(client)
            waiting = client.get(f"/api/game/{lobby_id}/state", headers=self.headers(1001))
            self.assertEqual(waiting.status_code, 409)

            joined = client.post(f"/api/lobbies/{lobby_id}/join", headers=self.headers(1002), json={})
            self.assertEqual(joined.status_code, 200, joined.text)
            self.assertTrue(joined.json()["started"])

            state = client.get(f"/api/game/{lobby_id}/state", headers=self.headers(1001))
            self.assertEqual(state.status_code, 200, state.text)
            payload = state.json()
            self.assertEqual(len(payload["players"]), 2)
            self.assertEqual(len(payload["hand"]), 6)
            self.assertNotIn("hands", payload)
            self.assertTrue(all("name" in player for player in payload["players"]))

            reopened = client.post(f"/api/lobbies/{lobby_id}/join", headers=self.headers(1001), json={})
            self.assertEqual(reopened.status_code, 200, reopened.text)
            self.assertTrue(reopened.json()["already_joined"])
            self.assertTrue(reopened.json()["started"])

    def test_server_rejects_action_from_wrong_turn(self):
        with TestClient(main.app) as client:
            lobby_id = self.create_two_player_lobby(client)
            client.post(f"/api/lobbies/{lobby_id}/join", headers=self.headers(1002), json={})
            state = client.get(f"/api/game/{lobby_id}/state", headers=self.headers(1001)).json()
            current = state["turn"]
            wrong_uid = 1002 if current == 1001 else 1001
            response = client.post(
                f"/api/game/{lobby_id}/action",
                headers=self.headers(wrong_uid),
                json={"action": "attack", "card": "not-a-card"},
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("ход другого игрока", response.json()["detail"])

    def test_transfer_mode_requires_three_players(self):
        with TestClient(main.app) as client:
            response = client.post(
                "/api/lobbies",
                headers=self.headers(1001),
                json={"title": "Invalid transfer", "rules": "transfer", "deck": 36,
                      "max_players": 2, "private": False},
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn("трёх игроков", response.json()["detail"])

    def test_admin_can_ban_and_unban_player_and_audit_is_written(self):
        with TestClient(main.app) as client:
            self.assertEqual(client.get("/api/me", headers=self.headers(1002)).status_code, 200)
            banned = client.post(
                "/api/admin/users/1002/ban",
                headers=self.headers(1001),
                json={"reason": "test moderation"},
            )
            self.assertEqual(banned.status_code, 200, banned.text)
            self.assertEqual(client.get("/api/me", headers=self.headers(1002)).status_code, 403)

            unbanned = client.post("/api/admin/users/1002/unban", headers=self.headers(1001), json={})
            self.assertEqual(unbanned.status_code, 200, unbanned.text)
            self.assertEqual(client.get("/api/me", headers=self.headers(1002)).status_code, 200)

            audit = client.get("/api/admin/audit", headers=self.headers(1001))
            self.assertEqual(audit.status_code, 200, audit.text)
            self.assertEqual([item["action"] for item in audit.json()], ["user_unban", "user_ban"])

    def test_maintenance_blocks_players_but_keeps_admin_access(self):
        with TestClient(main.app) as client:
            self.assertEqual(client.get("/api/me", headers=self.headers(1002)).status_code, 200)
            setting = client.post(
                "/api/admin/settings",
                headers=self.headers(1001),
                json={"key": "maintenance", "value": "1"},
            )
            self.assertEqual(setting.status_code, 200, setting.text)
            self.assertEqual(client.get("/api/me", headers=self.headers(1002)).status_code, 503)
            self.assertEqual(client.get("/api/me", headers=self.headers(1001)).status_code, 200)

    def test_admin_can_close_only_waiting_lobbies(self):
        with TestClient(main.app) as client:
            lobby_id = self.create_two_player_lobby(client)
            closed = client.post(
                f"/api/admin/lobbies/{lobby_id}/close",
                headers=self.headers(1001),
                json={},
            )
            self.assertEqual(closed.status_code, 200, closed.text)
            tables = client.get("/api/admin/lobbies", headers=self.headers(1001))
            self.assertEqual(tables.status_code, 200, tables.text)
            self.assertEqual(tables.json()[0]["status"], "cancelled")


if __name__ == "__main__":
    unittest.main()
