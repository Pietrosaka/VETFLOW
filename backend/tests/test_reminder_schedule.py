from datetime import datetime

import pytest

from reminders_job import is_within_send_window, parse_window_time


@pytest.mark.parametrize(
    ("hour", "minute", "start", "end", "expected"),
    [
        (9, 0, "09:00", "20:00", True),
        (19, 59, "09:00", "20:00", True),
        (20, 0, "09:00", "20:00", False),
        (8, 59, "09:00", "20:00", False),
        (22, 30, "22:00", "06:00", True),
        (5, 59, "22:00", "06:00", True),
        (6, 0, "22:00", "06:00", False),
        (12, 0, "22:00", "06:00", False),
    ],
)
def test_reminder_window_supports_day_and_overnight_ranges(hour, minute, start, end, expected):
    local_now = datetime(2026, 12, 11, hour, minute)
    assert is_within_send_window(local_now, start, end) is expected


@pytest.mark.parametrize("value", ["9:00", "24:00", "12:60", "invalid", ""])
def test_reminder_window_rejects_invalid_time(value):
    with pytest.raises(ValueError):
        parse_window_time(value)
