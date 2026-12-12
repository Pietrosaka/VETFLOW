import os
from datetime import datetime
from zoneinfo import ZoneInfo

import httpx

SP_TZ = ZoneInfo("America/Sao_Paulo")


def normalize_whatsapp_phone(value: str) -> str:
    digits = "".join(character for character in value if character.isdigit())
    if digits.startswith("0"):
        digits = digits[1:]
    if len(digits) in (10, 11):
        digits = f"55{digits}"
    if not digits.startswith("55") or len(digits) not in (12, 13):
        raise ValueError("Telefone do tutor deve incluir DDD brasileiro")
    return digits


def format_appointment_datetime(value: str) -> tuple[str, str]:
    starts_at = datetime.fromisoformat(value)
    if starts_at.tzinfo is None:
        starts_at = starts_at.replace(tzinfo=ZoneInfo("UTC"))
    local = starts_at.astimezone(SP_TZ)
    return local.strftime("%d/%m/%Y"), local.strftime("%H:%M")


def reminder_text(pet_name: str, starts_at: str) -> str:
    date, time = format_appointment_datetime(starts_at)
    return (
        f"Olá! Lembrete da consulta de {pet_name} em {date}, às {time}. "
        "Responda 1 para confirmar ou 2 para cancelar."
    )


async def send_appointment_reminder(phone: str, pet_name: str, starts_at: str) -> str:
    token = os.getenv("WHATSAPP_ACCESS_TOKEN", "")
    phone_number_id = os.getenv("WHATSAPP_PHONE_NUMBER_ID", "")
    version = os.getenv("WHATSAPP_API_VERSION", "v22.0")
    template_name = os.getenv("WHATSAPP_TEMPLATE_NAME", "vetflow_consulta_lembrete")
    template_language = os.getenv("WHATSAPP_TEMPLATE_LANGUAGE", "pt_BR")
    if not token or not phone_number_id:
        raise RuntimeError("WHATSAPP_ACCESS_TOKEN e WHATSAPP_PHONE_NUMBER_ID precisam estar configurados")
    date, time = format_appointment_datetime(starts_at)

    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.post(
            f"https://graph.facebook.com/{version}/{phone_number_id}/messages",
            headers={"Authorization": f"Bearer {token}"},
            json={
                "messaging_product": "whatsapp",
                "recipient_type": "individual",
                "to": phone,
                "type": "template",
                "template": {
                    "name": template_name,
                    "language": {"code": template_language},
                    "components": [{
                        "type": "body",
                        "parameters": [
                            {"type": "text", "text": pet_name},
                            {"type": "text", "text": date},
                            {"type": "text", "text": time},
                        ],
                    }],
                },
            },
        )
    response.raise_for_status()
    messages = response.json().get("messages", [])
    if not messages or not messages[0].get("id"):
        raise RuntimeError("A API do WhatsApp não retornou o identificador da mensagem")
    return messages[0]["id"]
