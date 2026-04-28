from fastapi import APIRouter, Depends, HTTPException, status
from core.database import get_conn
from core.dependencies import get_current_user, require_permission
from models.emergency import EmergencyRequest, UpdateEmergencyStatus
from models.common import Response
from repositories import emergency_repo
import asyncpg

router = APIRouter(prefix="/emergency", tags=["emergency"])


@router.post("", response_model=Response)
async def create_request(
    body: EmergencyRequest,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    req = await emergency_repo.create(conn, str(current_user["id"]), body.model_dump())
    return Response(data=req)


@router.get("", response_model=Response)
async def list_active(
    staff: dict = Depends(require_permission("handle_emergency")),
    conn: asyncpg.Connection = Depends(get_conn),
):
    data = await emergency_repo.get_active(conn)
    return Response(data=data)


@router.put("/{req_id}", response_model=Response)
async def update_status(
    req_id: str,
    body: UpdateEmergencyStatus,
    staff: dict = Depends(require_permission("handle_emergency")),
    conn: asyncpg.Connection = Depends(get_conn),
):
    req = await emergency_repo.get_by_id(conn, req_id)
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="request_not_found")
    updated = await emergency_repo.update_status(
        conn, req_id, str(staff["id"]), body.status, body.response_notes
    )
    return Response(data=updated)
