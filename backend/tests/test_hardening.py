import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

import reminders_job
import server


def make_request(ip="1.2.3.4"):
    return SimpleNamespace(headers={}, client=SimpleNamespace(host=ip))


def test_rate_limit_blocks_after_limit(monkeypatch):
    monkeypatch.setattr(server, "_RATE_BUCKETS", {})
    for _ in range(3):
        server.enforce_rate_limit("login:x", limit=3, window_seconds=60)
    with pytest.raises(HTTPException) as exc:
        server.enforce_rate_limit("login:x", limit=3, window_seconds=60)
    assert exc.value.status_code == 429
    # outra chave não é afetada
    server.enforce_rate_limit("login:y", limit=3, window_seconds=60)


def test_client_ip_prefers_forwarded_header():
    req = SimpleNamespace(headers={"x-forwarded-for": "9.9.9.9, 10.0.0.1"}, client=SimpleNamespace(host="10.0.0.1"))
    assert server._client_ip(req) == "9.9.9.9"
    assert server._client_ip(make_request("5.5.5.5")) == "5.5.5.5"


def test_register_requires_eight_characters(monkeypatch):
    monkeypatch.setattr(server, "_RATE_BUCKETS", {})
    body = server.EmailRegisterBody(name="Ana", email="ana@example.com", password="1234567")
    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.auth_register(body, make_request()))
    assert exc.value.status_code == 400


def test_file_without_media_record_is_not_served(monkeypatch):
    class Media:
        async def find_one(self, query):
            return None

    async def file_user(request):
        return {"user_id": "user_1"}

    async def get_object(path):
        raise AssertionError("não deveria ler o storage sem registro de mídia")

    monkeypatch.setattr(server, "db", SimpleNamespace(media=Media()))
    monkeypatch.setattr(server, "file_user", file_user)
    monkeypatch.setattr(server, "get_object_async", get_object)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.get_file("qualquer/arquivo.jpg", make_request()))
    assert exc.value.status_code == 404


def test_file_from_another_owner_is_forbidden(monkeypatch):
    class Media:
        async def find_one(self, query):
            return {"path": query["path"], "owner_id": "user_2"}

    async def file_user(request):
        return {"user_id": "user_1"}

    monkeypatch.setattr(server, "db", SimpleNamespace(media=Media()))
    monkeypatch.setattr(server, "file_user", file_user)
    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.get_file("a.jpg", make_request()))
    assert exc.value.status_code == 403


def test_retry_filter_stops_after_max_attempts():
    f = reminders_job.retry_claim_filter("abc")
    assert f["state"] == "failed"
    assert {"attempts": {"$lt": reminders_job.MAX_REMINDER_ATTEMPTS}} in f["$or"]
    assert reminders_job.MAX_REMINDER_ATTEMPTS == 3


class FakeCursor:
    def __init__(self, items):
        self.items = items

    def sort(self, *args, **kwargs):
        return self

    def limit(self, *args, **kwargs):
        return self

    async def to_list(self, *args, **kwargs):
        return self.items


class RecordingCollection:
    def __init__(self, items=None):
        self.items = items or []
        self.queries = []

    def find(self, query=None, projection=None):
        self.queries.append(query)
        return FakeCursor(self.items)

    async def find_one(self, query):
        return None


def test_clinical_report_uses_clinic_timezone_for_appointments(monkeypatch):
    appointments = RecordingCollection([
        # 23:30 em São Paulo = 02:30 UTC do dia seguinte
        {"pet_id": "p1", "starts_at": "2026-12-16T02:30:00+00:00", "type": "consulta", "status": "agendado"},
    ])
    fake_db = SimpleNamespace(
        pets=RecordingCollection([]),
        tutors=RecordingCollection([]),
        records=RecordingCollection([]),
        vaccinations=RecordingCollection([]),
        treatments=RecordingCollection([]),
        appointments=appointments,
        settings=RecordingCollection([]),
    )
    monkeypatch.setattr(server, "db", fake_db)
    captured = {}
    real_xlsx = server._clinical_xlsx

    def spy(rows):
        captured["rows"] = rows
        return real_xlsx(rows)

    monkeypatch.setattr(server, "_clinical_xlsx", spy)
    asyncio.run(server.export_clinical_report(from_date="2026-12-15", to_date="2026-12-15", user={"user_id": "u1"}))

    starts_at_filter = appointments.queries[0]["starts_at"]
    assert starts_at_filter["$gte"] == "2026-12-15T03:00:00+00:00"
    assert starts_at_filter["$lt"] == "2026-12-16T03:00:00+00:00"
    # a linha mostra o dia local (15), não o dia UTC (16)
    assert captured["rows"][1][1] == "2026-12-15"
