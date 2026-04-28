from fastapi import APIRouter, Depends, HTTPException, status
from core.database import get_conn
from core.dependencies import get_current_user
from models.group import CreateGroupRequest, JoinGroupRequest, SendMessageRequest
from models.common import Response
from repositories import group_repo
import asyncpg

router = APIRouter(prefix="/groups", tags=["groups"])


@router.get("", response_model=Response)
async def my_groups(
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    data = await group_repo.get_user_groups(conn, str(current_user["id"]))
    return Response(data=data)


@router.post("", response_model=Response)
async def create_group(
    body: CreateGroupRequest,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    group = await group_repo.create(conn, body.name, str(current_user["id"]))
    return Response(data=group)


@router.post("/join", response_model=Response)
async def join_group(
    body: JoinGroupRequest,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    group = await group_repo.get_by_code(conn, body.code)
    if not group:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="group_not_found")
    await group_repo.join(conn, str(group["id"]), str(current_user["id"]))
    return Response(data=group)


@router.get("/{group_id}/members", response_model=Response)
async def get_members(
    group_id: str,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    if not await group_repo.is_member(conn, group_id, str(current_user["id"])):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="not_member")
    members = await group_repo.get_members_with_location(conn, group_id)
    return Response(data=members)


@router.delete("/{group_id}/leave", response_model=Response)
async def leave_group(
    group_id: str,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    await group_repo.leave(conn, group_id, str(current_user["id"]))
    return Response(message="left_group")


@router.post("/{group_id}/messages", response_model=Response)
async def send_message(
    group_id: str,
    body: SendMessageRequest,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    if not await group_repo.is_member(conn, group_id, str(current_user["id"])):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="not_member")
    msg = await group_repo.add_message(conn, group_id, str(current_user["id"]), body.content, body.type)
    return Response(data=msg)


@router.get("/{group_id}/messages", response_model=Response)
async def get_messages(
    group_id: str,
    limit: int = 50,
    offset: int = 0,
    current_user: dict = Depends(get_current_user),
    conn: asyncpg.Connection = Depends(get_conn),
):
    if not await group_repo.is_member(conn, group_id, str(current_user["id"])):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="not_member")
    msgs = await group_repo.get_messages(conn, group_id, limit, offset)
    return Response(data=msgs)
