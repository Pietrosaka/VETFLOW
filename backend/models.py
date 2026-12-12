# VetFlow domain models
from pydantic import BaseModel, Field

from database import BaseDocument, PyObjectId, now_iso


class Address(BaseModel):
    street: str = ""
    number: str = ""
    complement: str | None = None
    district: str = ""
    city: str = ""
    state: str = ""
    zip: str = ""


def address_str(a: Address | None) -> str:
    if not a:
        return ""
    parts = [
        f"{a.street}{' ' + a.number if a.number else ''}",
        a.district,
        a.city,
        a.state,
        a.zip,
    ]
    return ", ".join(p for p in parts if p)


class UserDoc(BaseDocument):
    user_id: str
    email: str
    name: str
    password_hash: str | None = None
    picture: str | None = None
    role: str = "vet"
    created_at: str = Field(default_factory=now_iso)


class SessionDoc(BaseDocument):
    session_token: str
    user_id: str
    # BSON date (needed for the TTL index); naive datetimes normalized on read.
    expires_at: object | None = None
    created_at: str = Field(default_factory=now_iso)


class MediaItem(BaseModel):
    path: str
    type: str = "photo"  # photo | video
    created_at: str = Field(default_factory=now_iso)


class TutorDoc(BaseDocument):
    owner_id: str
    name: str
    phone: str = ""
    whatsapp_opt_in: bool = False
    email: str | None = None
    address: Address | None = None
    lat: float | None = None
    lng: float | None = None
    notes: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class PetDoc(BaseDocument):
    owner_id: str
    tutor_id: str
    name: str
    species: str = "cao"  # cao | gato | ave | reptil | outro
    breed: str | None = None
    sex: str | None = None  # M | F
    birth_date: str | None = None  # ISO date
    weight: float | None = None
    color: str | None = None
    microchip: str | None = None
    castrated: bool | None = None
    photo_path: str | None = None  # storage path or https URL
    media: list[MediaItem] = []
    notes: str | None = None
    summary: str | None = None  # AI clinical summary
    summary_at: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class AppointmentDoc(BaseDocument):
    owner_id: str
    pet_id: str
    tutor_id: str
    starts_at: str  # ISO datetime (UTC)
    duration_min: int | None = None
    type: str = "consulta"  # consulta | retorno | vacina | cirurgia | exame | visita
    status: str = "agendado"  # agendado | confirmado | concluido | cancelado | faltou
    location_type: str = "clinica"  # clinica | domicilio
    address: str | None = None
    lat: float | None = None
    lng: float | None = None
    notes: str | None = None
    price: float | None = None
    payment_status: str | None = None  # pago | pendente
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class MedicalRecordDoc(BaseDocument):
    owner_id: str
    pet_id: str
    appointment_id: str | None = None
    date: str
    chief_complaint: str
    anamnesis: str | None = None
    weight: float | None = None
    temp: float | None = None
    heart_rate: int | None = None
    diagnosis: str | None = None
    progress: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class MedicationItem(BaseModel):
    name: str
    dose: str = ""
    frequency: str = ""
    duration: str | None = None
    instructions: str | None = None


class TreatmentDoc(BaseDocument):
    owner_id: str
    pet_id: str
    name: str
    diagnosis: str | None = None
    medications: list[MedicationItem] = []
    start_date: str
    end_date: str | None = None
    status: str = "ativo"  # ativo | concluido | suspenso
    notes: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class VaccinationDoc(BaseDocument):
    owner_id: str
    pet_id: str
    vaccine_name: str
    applied_date: str
    next_due_date: str | None = None
    batch: str | None = None
    vet: str | None = None
    notes: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class PrescriptionItem(BaseModel):
    medication: str
    dosage: str = ""
    instructions: str | None = None


class PrescriptionDoc(BaseDocument):
    owner_id: str
    pet_id: str
    date: str
    items: list[PrescriptionItem] = []
    observations: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class ReminderDoc(BaseDocument):
    owner_id: str
    pet_id: str | None = None
    title: str
    description: str | None = None
    due_date: str  # ISO datetime
    type: str = "outro"  # vacina | consulta | medicamento | retorno | outro
    status: str = "pendente"  # pendente | concluido
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class FinanceDoc(BaseDocument):
    owner_id: str
    date: str
    description: str
    amount: float
    type: str = "receita"  # receita | despesa
    payment_method: str | None = None  # dinheiro | pix | cartao | transferencia
    status: str = "pago"  # pago | pendente
    appointment_id: str | None = None
    pet_id: str | None = None
    tutor_id: str | None = None
    created_at: str = Field(default_factory=now_iso)
    deleted_at: str | None = None


class SettingsDoc(BaseDocument):
    owner_id: str
    clinic_name: str = "Clínica Veterinária"
    vet_name: str = ""
    phone: str = ""
    whatsapp: str = ""
    address: str = ""
    open_hours: str = ""
    timezone: str = "America/Sao_Paulo"
    reminder_window_start: str = "09:00"
    reminder_window_end: str = "20:00"
    updated_at: str = Field(default_factory=now_iso)
