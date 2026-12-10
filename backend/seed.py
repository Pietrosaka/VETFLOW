# Idempotent demo data seed: creates the demo vet account + a lively practice
# the first time the app boots with an empty users collection.
import logging
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

from database import db, now_iso
from models import (
    Address,
    AppointmentDoc,
    FinanceDoc,
    MedicalRecordDoc,
    PetDoc,
    PrescriptionDoc,
    ReminderDoc,
    TreatmentDoc,
    TutorDoc,
    UserDoc,
    VaccinationDoc,
)
from security import hash_password

logger = logging.getLogger(__name__)

SP_TZ = ZoneInfo("America/Sao_Paulo")
DEMO_EMAIL = "vet@vetflow.com.br"
DEMO_PASSWORD = "VetFlow@123"


def _sp_today_at(hour: int, minute: int = 0, day_offset: int = 0) -> str:
    d = datetime.now(SP_TZ).replace(hour=hour, minute=minute, second=0, microsecond=0) + timedelta(days=day_offset)
    return d.astimezone(timezone.utc).isoformat()


def _date_offset(days: int) -> str:
    d = (datetime.now(SP_TZ) + timedelta(days=days)).date()
    return d.isoformat()


async def seed_demo_data() -> None:
    if await db.users.count_documents({}) > 0:
        return

    owner = "user_vetflowdemo"
    user = UserDoc(
        user_id=owner,
        email=DEMO_EMAIL,
        name="Dra. Ana Martins",
        password_hash=hash_password(DEMO_PASSWORD),
        role="vet",
    )
    await db.users.insert_one(user.to_mongo())
    logger.info("Seeded demo user %s", DEMO_EMAIL)

    tutors = [
        TutorDoc(
            owner_id=owner,
            name="Mariana Souza",
            phone="+55 11 98877-1234",
            email="mariana.souza@email.com",
            address=Address(street="Rua das Acácias", number="120", district="Vila Mariana", city="São Paulo", state="SP", zip="04101-000"),
            lat=-23.5895,
            lng=-46.6350,
        ),
        TutorDoc(
            owner_id=owner,
            name="Carlos Lima",
            phone="+55 11 97654-3210",
            email="carlos.lima@email.com",
            address=Address(street="Av. Paulista", number="900", district="Bela Vista", city="São Paulo", state="SP", zip="01310-100"),
            lat=-23.5614,
            lng=-46.6559,
        ),
        TutorDoc(
            owner_id=owner,
            name="Fernanda Costa",
            phone="+55 11 99123-4567",
            email="fernanda.costa@email.com",
            address=Address(street="Rua Harmonia", number="45", district="Vila Madalena", city="São Paulo", state="SP", zip="05435-000"),
            lat=-23.5510,
            lng=-46.6902,
        ),
    ]
    for t in tutors:
        await db.tutors.insert_one(t.to_mongo())
    mariana, carlos, fernanda = tutors

    pets = [
        PetDoc(
            owner_id=owner, tutor_id=str(mariana.id), name="Thor", species="cao", breed="Golden Retriever",
            sex="M", birth_date="2020-03-15", weight=31.5, color="Dourado", castrated=True,
            photo_path="https://images.unsplash.com/photo-1602241628512-459cdd3234fe",
            notes="Muito dócil, adora bolinhas.",
        ),
        PetDoc(
            owner_id=owner, tutor_id=str(carlos.id), name="Mel", species="gato", breed="SRD",
            sex="F", birth_date="2021-07-20", weight=4.2, color="Caramelo", castrated=True,
            photo_path="https://images.unsplash.com/photo-1789586167281-90ba5463067c",
            notes="Reservada na consulta, usar towel felpuda.",
        ),
        PetDoc(
            owner_id=owner, tutor_id=str(fernanda.id), name="Bidu", species="cao", breed="Bulldog Francês",
            sex="M", birth_date="2019-11-02", weight=12.1, color="Tigrado", castrated=False,
            notes="Síndrome braquicefálica leve. Evitar esforço no calor.",
        ),
    ]
    for p in pets:
        await db.pets.insert_one(p.to_mongo())
    thor, mel, bidu = pets
    thor_id, mel_id, bidu_id = str(thor.id), str(mel.id), str(bidu.id)

    appointments = [
        AppointmentDoc(
            owner_id=owner, pet_id=thor_id, tutor_id=str(mariana.id),
            starts_at=_sp_today_at(9, 0), duration_min=30, type="consulta", status="concluido",
            price=180.0, payment_status="pago", notes="Check-up anual.",
        ),
        AppointmentDoc(
            owner_id=owner, pet_id=mel_id, tutor_id=str(carlos.id),
            starts_at=_sp_today_at(14, 30), duration_min=30, type="consulta", status="agendado",
            price=180.0, payment_status="pendente",
        ),
        AppointmentDoc(
            owner_id=owner, pet_id=bidu_id, tutor_id=str(fernanda.id),
            starts_at=_sp_today_at(17, 0), duration_min=45, type="visita", status="confirmado",
            location_type="domicilio", address=str(fernanda.address), lat=fernanda.lat, lng=fernanda.lng,
            price=250.0, payment_status="pendente", notes="Avaliação dermatológica em casa.",
        ),
        AppointmentDoc(
            owner_id=owner, pet_id=thor_id, tutor_id=str(mariana.id),
            starts_at=_sp_today_at(10, 0, 1), duration_min=30, type="retorno", status="agendado",
            price=120.0, payment_status="pendente",
        ),
        AppointmentDoc(
            owner_id=owner, pet_id=mel_id, tutor_id=str(carlos.id),
            starts_at=_sp_today_at(16, 0, 2), duration_min=30, type="vacina", status="agendado",
            price=140.0, payment_status="pendente",
        ),
    ]
    for a in appointments:
        await db.appointments.insert_one(a.to_mongo())
    done_appt = appointments[0]

    await db.records.insert_one(
        MedicalRecordDoc(
            owner_id=owner, pet_id=thor_id, appointment_id=str(done_appt.id),
            date=_sp_today_at(9, 20), chief_complaint="Check-up anual",
            anamnesis="Tutora relata paciente saudável, apetite e eliminações normais. Sem vômitos ou diarreia.",
            weight=31.5, temp=38.4, heart_rate=96, diagnosis="Saudável. Leve tártaro em pré-molares superiores.",
            progress="Orientada escovação dental diária e retorno em 6 meses.",
        ).to_mongo()
    )
    await db.records.insert_one(
        MedicalRecordDoc(
            owner_id=owner, pet_id=thor_id,
            date=_date_offset(-180) + "T12:00:00+00:00", chief_complaint="Otorrite bilateral",
            anamnesis="Prurido auricular há 5 dias, abanando a cabeça com frequência. Sem alterações de apetite.",
            weight=30.8, temp=38.7, heart_rate=100, diagnosis="Otitis externa bilat. (Malassezia)",
            progress="Tratamento tópico por 14 dias com boa resposta.",
        ).to_mongo()
    )
    await db.records.insert_one(
        MedicalRecordDoc(
            owner_id=owner, pet_id=mel_id,
            date=_date_offset(-90) + "T15:00:00+00:00", chief_complaint="Espirros frequentes",
            anamnesis="Espirros paroxísticos há 2 semanas, sem secreção.",
            weight=4.2, temp=38.2, heart_rate=160, diagnosis="Rinite alérgica leve",
            progress="Anti-histamínico por 10 dias. Sem recidivas desde então.",
        ).to_mongo()
    )

    await db.vaccinations.insert_one(
        VaccinationDoc(
            owner_id=owner, pet_id=thor_id, vaccine_name="V10 (Polivalente)",
            applied_date=_date_offset(-30), next_due_date=_date_offset(335), batch="V10BR2026",
        ).to_mongo()
    )
    await db.vaccinations.insert_one(
        VaccinationDoc(
            owner_id=owner, pet_id=thor_id, vaccine_name="Antirrábica",
            applied_date=_date_offset(-30), next_due_date=_date_offset(335), batch="RAV2026",
        ).to_mongo()
    )
    await db.vaccinations.insert_one(
        VaccinationDoc(
            owner_id=owner, pet_id=mel_id, vaccine_name="V4 (Quádrupla)",
            applied_date=_date_offset(-365), next_due_date=_date_offset(5), batch="V4BR2025",
        ).to_mongo()
    )

    await db.treatments.insert_one(
        TreatmentDoc(
            owner_id=owner, pet_id=bidu_id, name="Dermatite alérgica — controle",
            diagnosis="Dermatite atópica", medications=[
                {"name": "Apoquel 16mg", "dose": "1 comprimido", "frequency": "2x ao dia", "duration": "14 dias"},
                {"name": "Shampoo chlorhexidina", "dose": "Banho", "frequency": "2x por semana", "instructions": "Deixar agir por 10 min"},
            ],
            start_date=_date_offset(-5), status="ativo", notes="Reavaliar em 2 semanas.",
        ).to_mongo()
    )
    await db.treatments.insert_one(
        TreatmentDoc(
            owner_id=owner, pet_id=thor_id, name="Otitis externa — tópico",
            medications=[{"name": "Otomax", "dose": "5 gotas", "frequency": "2x ao dia", "duration": "14 dias"}],
            start_date=_date_offset(-180), end_date=_date_offset(-166), status="concluido",
        ).to_mongo()
    )

    await db.prescriptions.insert_one(
        PrescriptionDoc(
            owner_id=owner, pet_id=bidu_id, date=_date_offset(-5),
            items=[
                {"medication": "Apoquel 16mg (oclacitinibe)", "dosage": "1 comprimido a cada 12h", "instructions": "Dar com alimento"},
                {"medication": "Ômega 3", "dosage": "1 cápsula ao dia", "instructions": "Misturar na ração"},
            ],
            observations="Retornar se prurido persistir após 14 dias.",
        ).to_mongo()
    )
    await db.prescriptions.insert_one(
        PrescriptionDoc(
            owner_id=owner, pet_id=mel_id, date=_date_offset(-90),
            items=[{"medication": "Clorfeniramina 4mg", "dosage": "1/2 comprimido a cada 12h", "instructions": "Por 10 dias"}],
        ).to_mongo()
    )

    await db.reminders.insert_one(
        ReminderDoc(
            owner_id=owner, pet_id=mel_id, title="Reforço V4 da Mel",
            description="Aplicar reforço anual da quádrupla.",
            due_date=_sp_today_at(16, 0, 2), type="vacina",
        ).to_mongo()
    )
    await db.reminders.insert_one(
        ReminderDoc(
            owner_id=owner, pet_id=bidu_id, title="Reavaliação dermatite do Bidu",
            due_date=_sp_today_at(17, 0, 9), type="retorno",
        ).to_mongo()
    )
    await db.reminders.insert_one(
        ReminderDoc(
            owner_id=owner, title="Comprar luvas e seringas", due_date=_sp_today_at(12, 0, 1), type="outro",
        ).to_mongo()
    )

    finances = [
        FinanceDoc(owner_id=owner, date=_sp_today_at(9, 30), description="Consulta check-up — Thor", amount=180.0, type="receita", payment_method="pix", status="pago", appointment_id=str(done_appt.id), pet_id=thor_id, tutor_id=str(mariana.id)),
        FinanceDoc(owner_id=owner, date=_date_offset(-3) + "T15:00:00+00:00", description="Consulta dermatológica — Bidu", amount=200.0, type="receita", payment_method="cartao", status="pago", pet_id=bidu_id, tutor_id=str(fernanda.id)),
        FinanceDoc(owner_id=owner, date=_date_offset(-10) + "T15:00:00+00:00", description="Vacina V4 — Mel", amount=140.0, type="receita", payment_method="pix", status="pago", pet_id=mel_id, tutor_id=str(carlos.id)),
        FinanceDoc(owner_id=owner, date=_date_offset(-7) + "T15:00:00+00:00", description="Aluguel da sala (mensal)", amount=1200.0, type="despesa", payment_method="transferencia", status="pago"),
        FinanceDoc(owner_id=owner, date=_date_offset(-2) + "T15:00:00+00:00", description="Reposição de materiais", amount=230.0, type="despesa", payment_method="cartao", status="pago"),
        FinanceDoc(owner_id=owner, date=_date_offset(-1) + "T15:00:00+00:00", description="Consulta geriátrica — Thor", amount=180.0, type="receita", payment_method="dinheiro", status="pendente", pet_id=thor_id, tutor_id=str(mariana.id)),
    ]
    for f in finances:
        await db.finances.insert_one(f.to_mongo())

    from models import SettingsDoc

    await db.settings.insert_one(
        SettingsDoc(
            owner_id=owner,
            clinic_name="Clínica VetFlow — Dra. Ana Martins",
            vet_name="Dra. Ana Martins",
            phone="+55 11 3344-5566",
            whatsapp="+55 11 98877-0000",
            address="Rua das Flores, 300 — Vila Mariana, São Paulo/SP",
            open_hours="Seg a Sex, 08h às 18h",
            default_duration=30,
            default_price=180.0,
        ).to_mongo()
    )
    logger.info("Demo data seeded: 3 tutors, 3 pets, %s appointments", len(appointments))
