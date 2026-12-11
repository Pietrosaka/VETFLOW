import asyncio
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import HTTPException

import server
from security import verify_password


class ResetTokenCollection:
    def __init__(self, record):
        self.record = record

    async def find_one_and_delete(self, query):
        if (
            self.record
            and self.record.get("token_hash") == query["token_hash"]
        ):
            record, self.record = self.record, None
            return record
        return None


class UserCollection:
    def __init__(self):
        self.update = None

    async def update_one(self, query, update):
        self.update = (query, update)
        return SimpleNamespace(matched_count=1)


class SessionCollection:
    def __init__(self):
        self.deleted = None

    async def delete_many(self, query):
        self.deleted = query


class OAuthStateCollection:
    def __init__(self):
        self.records = []

    async def insert_one(self, record):
        self.records.append(record)


def test_reset_password_updates_hash_and_revokes_sessions(monkeypatch):
    reset_tokens = ResetTokenCollection(
        {
            "token_hash": server._token_digest("valid-reset-token"),
            "user_id": "user_123",
            "expires_at": datetime.now(timezone.utc) + timedelta(minutes=5),
        }
    )
    users = UserCollection()
    sessions = SessionCollection()
    monkeypatch.setattr(
        server,
        "db",
        SimpleNamespace(
            password_reset_tokens=reset_tokens,
            users=users,
            user_sessions=sessions,
        ),
    )

    response = asyncio.run(
        server.auth_reset_password(
            server.ResetPasswordBody(
                token="valid-reset-token",
                password="strong-password",
            )
        )
    )

    password_hash = users.update[1]["$set"]["password_hash"]
    assert response["message"].startswith("Senha redefinida")
    assert verify_password("strong-password", password_hash)
    assert sessions.deleted == {"user_id": "user_123"}


def test_reset_password_rejects_expired_token(monkeypatch):
    reset_tokens = ResetTokenCollection(
        {
            "token_hash": server._token_digest("expired-token"),
            "user_id": "user_123",
            "expires_at": datetime.now(timezone.utc) - timedelta(seconds=1),
        }
    )
    monkeypatch.setattr(
        server,
        "db",
        SimpleNamespace(password_reset_tokens=reset_tokens),
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            server.auth_reset_password(
                server.ResetPasswordBody(
                    token="expired-token",
                    password="strong-password",
                )
            )
        )

    assert exc.value.status_code == 400
    assert reset_tokens.record is None


def test_oauth_start_binds_state_to_secure_http_only_cookie(monkeypatch):
    states = OAuthStateCollection()
    monkeypatch.setattr(
        server,
        "db",
        SimpleNamespace(auth_oauth_states=states),
    )
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "client-id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "client-secret")
    monkeypatch.setenv("VETFLOW_API_URL", "https://api.example.test")
    monkeypatch.setenv("VETFLOW_FRONTEND_URL", "https://app.example.test")

    response = asyncio.run(server.auth_oauth_start("google"))

    query = parse_qs(urlparse(response.headers["location"]).query)
    cookie = response.headers["set-cookie"].lower()
    assert response.status_code == 303
    assert query["redirect_uri"] == [
        "https://api.example.test/api/auth/oauth/google/callback"
    ]
    assert states.records[0]["state"] == query["state"][0]
    assert "httponly" in cookie
    assert "secure" in cookie
    assert "samesite=lax" in cookie


def test_oauth_settings_rejects_unsupported_provider():
    with pytest.raises(HTTPException) as exc:
        server._oauth_settings("unsupported-provider")

    assert exc.value.status_code == 404
