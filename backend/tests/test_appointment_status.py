import pytest
from fastapi import HTTPException

from server import appointment_intervals_overlap, validate_appointment_transition


@pytest.mark.parametrize(
    ("current", "target"),
    [
        ("agendado", "confirmado"),
        ("agendado", "cancelado"),
        ("confirmado", "concluido"),
        ("confirmado", "cancelado"),
        ("agendado", "agendado"),
    ],
)
def test_appointment_status_allows_valid_transition(current, target):
    validate_appointment_transition(current, target)


@pytest.mark.parametrize(
    ("current", "target"),
    [
        ("agendado", "concluido"),
        ("concluido", "confirmado"),
        ("cancelado", "agendado"),
        ("confirmado", "agendado"),
        ("agendado", "unknown"),
    ],
)
def test_appointment_status_rejects_invalid_transition(current, target):
    with pytest.raises(HTTPException):
        validate_appointment_transition(current, target)


@pytest.mark.parametrize(
    ("first_start", "first_duration", "second_start", "second_duration", "expected"),
    [
        ("2026-12-11T10:00:00+00:00", 30, "2026-12-11T10:15:00+00:00", 30, True),
        ("2026-12-11T10:00:00+00:00", 30, "2026-12-11T10:30:00+00:00", 30, False),
        ("2026-12-11T10:00:00+00:00", None, "2026-12-11T10:29:00+00:00", 15, True),
        ("2026-12-11T10:00:00-03:00", 30, "2026-12-11T13:15:00+00:00", 30, True),
        ("2026-12-11T10:00:00+00:00", 60, "2026-12-11T10:45:00+00:00", 15, True),
    ],
)
def test_appointment_intervals_detect_conflicts(first_start, first_duration, second_start, second_duration, expected):
    assert appointment_intervals_overlap(first_start, first_duration, second_start, second_duration) is expected
