from fastapi import APIRouter, Depends
from core.database import get_conn
from core.dependencies import get_current_user
from models.user import UpdateProfileRequest, UserOut, LocationUpdate
from models.common import Response
from repositories import user_repo
import asyncpg

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=Response)
async def get_profile(current_user: dict = Depends(get_current_user)):
    return Response(data=current_user)


@router.put("/me", response_model=Response)
async def update_profile(
    body: UpdateProfileRequest,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    fields = body.model_dump(exclude_none=True)
    if not fields:
        return Response(data=current_user)
    updated = await user_repo.update_profile(conn, str(current_user["id"]), fields)
    return Response(data=updated)


@router.post("/me/location", response_model=Response)
async def update_location(
    body: LocationUpdate,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    await user_repo.upsert_location(conn, str(current_user["id"]), body.model_dump())
    return Response(message="location_updated")


@router.get("/me/location", response_model=Response)
async def get_location(
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    loc = await user_repo.get_latest_location(conn, str(current_user["id"]))
    return Response(data=loc)
