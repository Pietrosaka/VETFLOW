# Emergent Object Storage helpers (managed integration). The Expo app talks only
# to our FastAPI backend, which talks to storage with EMERGENT_LLM_KEY.
import logging
import os

import requests
from fastapi.concurrency import run_in_threadpool

logger = logging.getLogger(__name__)

STORAGE_BASE = (os.environ.get("INTEGRATION_PROXY_URL") or "").strip() or "https://integrations.emergentagent.com"
STORAGE_URL = STORAGE_BASE.rstrip("/") + "/objstore/api/v1/storage"
APP_NAME = "vetflow"

storage_key: str | None = None


def _init_storage() -> str:
    global storage_key
    if storage_key:
        return storage_key
    emergent_key = os.environ.get("EMERGENT_LLM_KEY", "")
    if not emergent_key:
        raise RuntimeError("EMERGENT_LLM_KEY not configured")
    resp = requests.post(f"{STORAGE_URL}/init", json={"emergent_key": emergent_key}, timeout=30)
    resp.raise_for_status()
    storage_key = resp.json()["storage_key"]
    return storage_key


def init_storage_safe() -> None:
    try:
        _init_storage()
        logger.info("Object storage initialized")
    except Exception as exc:
        logger.error("Object storage init failed: %s", exc)


def put_object(path: str, data: bytes, content_type: str) -> dict:
    global storage_key
    key = _init_storage()
    resp = requests.put(
        f"{STORAGE_URL}/objects/{path}",
        headers={"X-Storage-Key": key, "Content-Type": content_type},
        data=data,
        timeout=120,
    )
    if resp.status_code == 503 and storage_key:
        # stale storage_key -> reset and re-init once
        storage_key = None
        key = _init_storage()
        resp = requests.put(
            f"{STORAGE_URL}/objects/{path}",
            headers={"X-Storage-Key": key, "Content-Type": content_type},
            data=data,
            timeout=120,
        )
    resp.raise_for_status()
    return resp.json()


def get_object(path: str) -> tuple[bytes, str]:
    key = _init_storage()
    resp = requests.get(f"{STORAGE_URL}/objects/{path}", headers={"X-Storage-Key": key}, timeout=60)
    resp.raise_for_status()
    return resp.content, resp.headers.get("Content-Type", "application/octet-stream")


async def put_object_async(path: str, data: bytes, content_type: str) -> dict:
    return await run_in_threadpool(put_object, path, data, content_type)


async def get_object_async(path: str) -> tuple[bytes, str]:
    return await run_in_threadpool(get_object, path)
