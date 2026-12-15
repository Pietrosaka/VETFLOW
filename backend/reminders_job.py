import asyncio
import logging
import os
import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from bson import ObjectId
from pymongo import ASCENDING
from pymongo.errors import DuplicateKeyError

from database import db
from whatsapp_reminders import normalize_whatsapp_phone, send_appointment_reminder

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger("vetflow.whatsapp.reminders")


def parse_window_time(value: str) -> int:
    try:
        if not re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", value):
            raise ValueError
        hour, minute = value.split(":", 1)
        hour_value, minute_value = int(hour), int(minute)
        if not (0 <= hour_value <= 23 and 0 <= minute_value <= 59):
            raise ValueError
        return hour_value * 60 + minute_value
    except (AttributeError, TypeError, ValueError) as exc:
        raise ValueError("Horário da janela deve estar no formato HH:MM") from exc


def is_within_send_window(local_now: datetime, start: str, end: str) -> bool:
    current_minute = local_now.hour * 60 + local_now.minute
    start_minute = parse_window_time(start)
    end_minute = parse_window_time(end)
    if start_minute < end_minute:
        return start_minute <= current_minute < end_minute
    return current_minute >= start_minute or current_minute < end_minute


MAX_REMINDER_ATTEMPTS = 3


def retry_claim_filter(appointment_id: str) -> dict:
    """Só reenvia lembretes que falharam e ainda não esgotaram as tentativas."""
    return {
        "appointment_id": appointment_id,
        "state": "failed",
        "$or": [
            {"attempts": {"$exists": False}},
            {"attempts": {"$lt": MAX_REMINDER_ATTEMPTS}},
        ],
    }


async def send_due_reminders() -> int:
    await db.whatsapp_reminders.create_index([("appointment_id", ASCENDING)], unique=True)
    now = datetime.now(timezone.utc)
    starts_after = (now + timedelta(hours=10)).isoformat()
    starts_before = (now + timedelta(hours=26)).isoformat()
    appointments = await db.appointments.find({
        "starts_at": {"$gte": starts_after, "$lt": starts_before},
        "status": {"$in": ["agendado", "confirmado"]},
        "deleted_at": None,
    }).to_list(500)
    sent_count = 0

    for appointment in appointments:
        appointment_id = str(appointment["_id"])
        settings = await db.settings.find_one({"owner_id": appointment["owner_id"]}) or {}
        try:
            clinic_tz = ZoneInfo(settings.get("timezone", "America/Sao_Paulo"))
            if not is_within_send_window(
                now.astimezone(clinic_tz),
                settings.get("reminder_window_start", "09:00"),
                settings.get("reminder_window_end", "20:00"),
            ):
                continue
            starts_at = datetime.fromisoformat(appointment["starts_at"])
            if starts_at.tzinfo is None:
                starts_at = starts_at.replace(tzinfo=timezone.utc)
            due_at = starts_at.astimezone(timezone.utc) - timedelta(hours=24)
            if due_at > now or starts_at.astimezone(timezone.utc) - now < timedelta(hours=10):
                continue
        except (ValueError, KeyError) as exc:
            logger.warning("Configuração de fuso/janela inválida para %s: %s", appointment_id, exc)
            continue

        tutor = await db.tutors.find_one({"_id": ObjectId(appointment["tutor_id"])})
        pet = await db.pets.find_one({"_id": ObjectId(appointment["pet_id"])}, {"name": 1})
        if not tutor or not tutor.get("phone") or not pet or not tutor.get("whatsapp_opt_in", False):
            logger.info("Lembrete ignorado: cadastro, telefone ou autorização ausente para %s", appointment_id)
            continue
        try:
            phone = normalize_whatsapp_phone(tutor["phone"])
        except ValueError as exc:
            logger.warning("Telefone inválido para consulta %s: %s", appointment_id, exc)
            continue

        created_at = datetime.now(timezone.utc).isoformat()
        try:
            claim = await db.whatsapp_reminders.insert_one({
                "appointment_id": appointment_id,
                "owner_id": appointment["owner_id"],
                "to_phone": phone,
                "starts_at": appointment["starts_at"],
                "reminder_due_at": due_at.isoformat(),
                "timezone": settings.get("timezone", "America/Sao_Paulo"),
                "state": "sending",
                "attempts": 1,
                "attempted_at": created_at,
            })
            claim_id = claim.inserted_id
        except DuplicateKeyError:
            # A failed attempt should be retried on the next cron run. The unique
            # appointment index still prevents duplicate sends after success.
            retry = await db.whatsapp_reminders.update_one(
                retry_claim_filter(appointment_id),
                {"$inc": {"attempts": 1}, "$set": {
                    "owner_id": appointment["owner_id"],
                    "to_phone": phone,
                    "starts_at": appointment["starts_at"],
                    "reminder_due_at": due_at.isoformat(),
                    "timezone": settings.get("timezone", "America/Sao_Paulo"),
                    "state": "sending",
                    "attempted_at": created_at,
                }, "$unset": {"message_id": "", "sent_at": ""}},
            )
            if not retry.modified_count:
                continue
            existing_claim = await db.whatsapp_reminders.find_one({"appointment_id": appointment_id})
            if not existing_claim:
                continue
            claim_id = existing_claim["_id"]

        try:
            current = await db.appointments.find_one({"_id": appointment["_id"], "status": {"$in": ["agendado", "confirmado"]}, "deleted_at": None})
            if not current:
                await db.whatsapp_reminders.update_one({"_id": claim_id}, {"$set": {"state": "skipped"}})
                continue
            message_id = await send_appointment_reminder(phone, pet["name"], appointment["starts_at"])
            await db.whatsapp_reminders.update_one(
                {"_id": claim_id},
                {"$set": {"state": "sent", "message_id": message_id, "sent_at": datetime.now(timezone.utc).isoformat()}},
            )
            sent_count += 1
        except Exception:
            await db.whatsapp_reminders.update_one({"_id": claim_id}, {"$set": {"state": "failed"}})
            logger.exception("Falha ao enviar lembrete da consulta %s", appointment_id)

    return sent_count


async def main() -> None:
    if not os.getenv("WHATSAPP_ACCESS_TOKEN") or not os.getenv("WHATSAPP_PHONE_NUMBER_ID"):
        raise RuntimeError("Configure WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID para habilitar o cron")
    try:
        count = await send_due_reminders()
        logger.info("Lembretes enviados nesta execução: %s", count)
    finally:
        from database import client

        client.close()


if __name__ == "__main__":
    asyncio.run(main())
