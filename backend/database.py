# VetFlow backend — MongoDB access + base document helpers
import os
from datetime import datetime, timezone
from typing import Annotated, Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, BeforeValidator, ConfigDict, Field
from dotenv import load_dotenv
from pathlib import Path

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get("DB_NAME", "vetflow")]


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _oid_to_str(v: Any) -> Any:
    if isinstance(v, ObjectId):
        return str(v)
    return v


# Coerces ObjectId -> str so documents are always JSON serializable.
PyObjectId = Annotated[str, BeforeValidator(_oid_to_str)]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="ignore")

    id: PyObjectId | None = Field(default=None, alias="_id")

    def to_mongo(self) -> dict:
        doc = self.model_dump(by_alias=True, exclude_none=True)
        if doc.get("_id"):
            doc["_id"] = ObjectId(str(doc["_id"]))
        else:
            object_id = ObjectId()
            doc["_id"] = object_id
            object.__setattr__(self, "id", str(object_id))
        return doc

    @classmethod
    def from_mongo(cls, doc: dict | None):
        if not doc:
            return None
        data = dict(doc)
        data["_id"] = str(data["_id"])
        return cls(**data)

    def serialized(self) -> dict:
        return self.model_dump(exclude_none=True)
