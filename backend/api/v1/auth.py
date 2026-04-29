from fastapi import APIRouter, Depends, HTTPException, status
from core.database import get_conn
from core.security import create_access_token, create_refresh_token, decode_token
from core.redis import client as redis_client
from core.config import settings
from models.user import SendOtpRequest, VerifyOtpRequest, TokenResponse, RefreshRequest
from repositories import user_repo
import asyncpg
import random
import string
import time

router = APIRouter(prefix="/auth", tags=["auth"])

# fallback in-memory store when Redis is unavailable
_mem_store: dict[str, tuple[str, float]] = {}


def _mem_set(key: str, value: str, ttl_seconds: int):
    _mem_store[key] = (value, time.time() + ttl_seconds)


def _mem_get(key: str) -> str | None:
    entry = _mem_store.get(key)
    if not entry:
        return None
    value, expires_at = entry
    if time.time() > expires_at:
        _mem_store.pop(key, None)
        return None
    return value


def _mem_del(key: str):
    _mem_store.pop(key, None)


def _gen_otp() -> str:
    return "".join(random.choices(string.digits, k=settings.OTP_LENGTH))


def _otp_key(phone: str) -> str:
    return f"otp:{phone}"


def _attempts_key(phone: str) -> str:
    return f"otp_attempts:{phone}"


@router.post("/send-otp")
async def send_otp(body: SendOtpRequest):
    r = redis_client()
    ttl = settings.OTP_EXPIRE_MINUTES * 60

    if r:
        attempts = await r.get(_attempts_key(body.phone))
        if attempts and int(attempts) >= 5:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="too_many_attempts")
        otp = _gen_otp()
        await r.setex(_otp_key(body.phone), ttl, otp)
        await r.incr(_attempts_key(body.phone))
        await r.expire(_attempts_key(body.phone), 3600)
    else:
        attempts_raw = _mem_get(_attempts_key(body.phone))
        if attempts_raw and int(attempts_raw) >= 5:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail="too_many_attempts")
        otp = _gen_otp()
        _mem_set(_otp_key(body.phone), otp, ttl)
        current = int(attempts_raw or "0") + 1
        _mem_set(_attempts_key(body.phone), str(current), 3600)

    return {
        "success": True,
        "message": "otp_sent",
        "expires_in": ttl,
        "dev_otp": otp if settings.APP_DEBUG else None,
    }


@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    body: VerifyOtpRequest,
    conn: asyncpg.Connection = Depends(get_conn),
):
    DEV_MASTER = "111111"
    is_master  = settings.APP_DEBUG and body.otp == DEV_MASTER

    if not is_master:
        r = redis_client()
        if r:
            stored = await r.get(_otp_key(body.phone))
            if not stored or stored != body.otp:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid_otp")
            await r.delete(_otp_key(body.phone))
            await r.delete(_attempts_key(body.phone))
        else:
            stored = _mem_get(_otp_key(body.phone))
            if not stored or stored != body.otp:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="invalid_otp")
            _mem_del(_otp_key(body.phone))
            _mem_del(_attempts_key(body.phone))

    user = await user_repo.get_by_phone(conn, body.phone)
    is_new = user is None
    if is_new:
        user = await user_repo.create(conn, body.phone, body.language, body.user_type)

    fields: dict = {}
    if body.name:
        fields["name"] = body.name
    if body.gender:
        fields["gender"] = body.gender
    if body.user_type:
        fields["user_type"] = body.user_type
    if fields:
        user = await user_repo.update_profile(conn, str(user["id"]), fields)

    uid = str(user["id"])
    return TokenResponse(
        access_token=create_access_token(uid, {"is_new": is_new}),
        refresh_token=create_refresh_token(uid),
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(body: RefreshRequest):
    payload = decode_token(body.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid_token_type")
    uid = payload["sub"]
    return TokenResponse(
        access_token=create_access_token(uid),
        refresh_token=create_refresh_token(uid),
    )
