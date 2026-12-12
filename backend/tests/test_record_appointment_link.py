import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

import server


class AppointmentCollection:
    async def find_one(self, _query):
        return None


class RecordCollection:
    async def insert_one(self, _document):
        raise AssertionError("Registro não deve ser criado com consulta não relacionada")


class PetCollection:
    async def update_one(self, *_args, **_kwargs):
        raise AssertionError("Prontuário do pet não deve ser atualizado")


def test_create_record_rejects_appointment_for_another_pet(monkeypatch):
    monkeypatch.setattr(
        server,
        "db",
        SimpleNamespace(
            appointments=AppointmentCollection(),
            records=RecordCollection(),
            pets=PetCollection(),
        ),
    )

    async def get_pet(_pet_id, _user):
        return {"_id": server.oid("1" * 24)}

    monkeypatch.setattr(server, "get_pet_or_404", get_pet)
    body = server.RecordBody(
        pet_id="1" * 24,
        appointment_id="2" * 24,
        date="2026-12-11",
        chief_complaint="Retorno",
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(server.create_record(body, user={"user_id": "user-1"}))

    assert exc.value.status_code == 400
