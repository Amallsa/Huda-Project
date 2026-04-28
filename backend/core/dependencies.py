from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from core.security import decode_token
from core.database import get_conn
import asyncpg

bearer = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
    conn: asyncpg.Connection = Depends(get_conn),
) -> dict:
    payload = decode_token(credentials.credentials)
    if payload.get("type") != "access":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="invalid_token_type")

    user = await conn.fetchrow(
        "SELECT id, phone, name, user_type, gender, language, nationality, permit_number FROM users WHERE id=$1",
        payload["sub"],
    )
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="user_not_found")
    return dict(user)


async def get_current_staff(
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
) -> dict:
    staff = await conn.fetchrow(
        "SELECT s.*, array_agg(sp.permission) AS permissions "
        "FROM staff s "
        "LEFT JOIN staff_permissions sp ON sp.staff_id = s.id "
        "WHERE s.user_id=$1 AND s.is_active=true "
        "GROUP BY s.id",
        current_user["id"],
    )
    if not staff:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="not_staff")
    return {**dict(staff), "user": current_user}


def require_permission(permission: str):
    async def checker(staff: dict = Depends(get_current_staff)) -> dict:
        perms = staff.get("permissions") or []
        if "full_control" not in perms and permission not in perms:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="insufficient_permissions")
        return staff
    return checker
