import asyncio
from types import SimpleNamespace

import pytest
from bson import ObjectId
from fastapi import HTTPException

import server


class AppointmentCursor:
    def __init__(self, documents):
        self.documents = documents

    def __aiter__(self):
        self._iterator = iter(self.documents)
        return self

    async def __anext__(self):
        try:
            return next(self._iterator)
        except StopIteration:
            raise StopAsyncIteration


class AppointmentCollection:
    def __init__(self, documents=None, current=None):
        self.documents = documents or []
        self.current = current
        self.inserted = 0
        self.updated = 0

    def find(self, _query):
        return AppointmentCursor(self.documents)

    async def find_one(self, _query):
        return self.current

    async def insert_one(self, _document):
        self.inserted += 1

    async def update_one(self, *_args, **_kwargs):
        self.updated += 1
        update = _args[1]
        if self.current:
            self.current.update(update.get("$set", {}))
            self.documents = [self.current if item.get("_id") == self.current.get("_id") else item for item in self.documents]
        return SimpleNamespace(matched_count=1)


class LookupCollection:
    def __init__(self, document):
        self.document = document

    async def find_one(self, *_args, **_kwargs):
        return self.document


def test_create_appointment_rejects_overlapping_active_appointment(monkeypatch):
    appointments = AppointmentCollection(documents=[{
        "_id": ObjectId(),
        "starts_at": "2026-12-11T13:15:00+00:00",
        "duration_min": 30,
        "status": "confirmado",
    }])
    monkeypatch.setattr(server, "db", SimpleNamespace(appointments=appointments))

    async def get_pet(_pet_id, _user):
        return {"tutor_id": str(ObjectId())}

    monkeypatch.setattr(server, "get_pet_or_404", get_pet)
    body = server.AppointmentBody(
        pet_id=str(ObjectId()),
        starts_at="2026-12-11T13:00:00+00:00",
        duration_min=30,
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.create_appointment(body, user={"user_id": "owner-1"}))

    assert exc.value.status_code == 409
    assert appointments.inserted == 0


def test_reschedule_conflict_excludes_current_appointment(monkeypatch):
    current_id = ObjectId()
    current = {
        "_id": current_id,
        "owner_id": "owner-1",
        "deleted_at": None,
        "status": "agendado",
        "starts_at": "2026-12-11T13:00:00+00:00",
        "duration_min": 30,
        "pet_id": str(ObjectId()),
        "tutor_id": str(ObjectId()),
    }
    appointments = AppointmentCollection(documents=[current], current=current)
    monkeypatch.setattr(server, "db", SimpleNamespace(
        appointments=appointments,
        pets=LookupCollection({"name": "Luna", "species": "cao"}),
        tutors=LookupCollection({"name": "Ana", "phone": ""}),
    ))
    body = server.AppointmentBody(
        pet_id=current["pet_id"],
        starts_at="2026-12-11T13:00:00+00:00",
        duration_min=30,
    )

    result = asyncio.run(server.update_appointment(str(current_id), body, user={"user_id": "owner-1"}))

    assert appointments.updated == 1
    assert result["status"] == "agendado"


def test_reschedule_rejects_overlap_with_another_appointment(monkeypatch):
    current_id = ObjectId()
    current = {
        "_id": current_id,
        "owner_id": "owner-1",
        "deleted_at": None,
        "status": "agendado",
        "starts_at": "2026-12-11T13:00:00+00:00",
        "duration_min": 30,
        "pet_id": str(ObjectId()),
    }
    conflict = {
        "_id": ObjectId(),
        "starts_at": "2026-12-11T14:15:00+00:00",
        "duration_min": 45,
        "status": "agendado",
    }
    appointments = AppointmentCollection(documents=[current, conflict], current=current)
    monkeypatch.setattr(server, "db", SimpleNamespace(appointments=appointments))
    body = server.AppointmentBody(
        pet_id=current["pet_id"],
        starts_at="2026-12-11T14:00:00+00:00",
        duration_min=30,
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.update_appointment(str(current_id), body, user={"user_id": "owner-1"}))

    assert exc.value.status_code == 409
    assert appointments.updated == 0
