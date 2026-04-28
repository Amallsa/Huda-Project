from pydantic import BaseModel, field_validator
from uuid import UUID
from typing import Literal


class CreateGroupRequest(BaseModel):
    name: str

    @field_validator("name")
    @classmethod
    def name_not_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("name cannot be empty")
        return v.strip()


class JoinGroupRequest(BaseModel):
    code: str


class SendMessageRequest(BaseModel):
    content: str
    type: Literal["text", "location", "alert"] = "text"


class GroupOut(BaseModel):
    id: UUID
    name: str
    code: str
    max_members: int
    member_count: int


class MemberOut(BaseModel):
    user_id: UUID
    name: str | None
    phone: str
    role: str
    lat: float | None = None
    lng: float | None = None
    floor: int | None = None
