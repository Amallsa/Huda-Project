import asyncpg
import random
import string


def _gen_code() -> str:
    return "".join(random.choices(string.digits, k=6))


async def create(conn: asyncpg.Connection, name: str, owner_id: str) -> dict:
    for _ in range(10):
        code = _gen_code()
        exists = await conn.fetchval("SELECT 1 FROM groups WHERE code=$1", code)
        if not exists:
            break
    row = await conn.fetchrow(
        "INSERT INTO groups (name, code, owner_id) VALUES ($1,$2,$3) RETURNING *",
        name, code, owner_id,
    )
    await conn.execute(
        "INSERT INTO group_members (group_id, user_id, role) VALUES ($1,$2,'owner')",
        str(row["id"]), owner_id,
    )
    return dict(row)


async def get_by_code(conn: asyncpg.Connection, code: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM groups WHERE code=$1 AND is_active=true", code)
    return dict(row) if row else None


async def get_by_id(conn: asyncpg.Connection, group_id: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM groups WHERE id=$1 AND is_active=true", group_id)
    return dict(row) if row else None


async def is_member(conn: asyncpg.Connection, group_id: str, user_id: str) -> bool:
    return bool(await conn.fetchval(
        "SELECT 1 FROM group_members WHERE group_id=$1 AND user_id=$2 AND is_active=true",
        group_id, user_id,
    ))


async def join(conn: asyncpg.Connection, group_id: str, user_id: str) -> None:
    await conn.execute(
        """
        INSERT INTO group_members (group_id, user_id, role)
        VALUES ($1,$2,'member')
        ON CONFLICT (group_id, user_id) DO UPDATE SET is_active=true
        """,
        group_id, user_id,
    )


async def leave(conn: asyncpg.Connection, group_id: str, user_id: str) -> None:
    await conn.execute(
        "UPDATE group_members SET is_active=false WHERE group_id=$1 AND user_id=$2",
        group_id, user_id,
    )


async def get_members_with_location(conn: asyncpg.Connection, group_id: str) -> list[dict]:
    rows = await conn.fetch(
        """
        SELECT u.id AS user_id, u.name, u.phone, gm.role,
               ul.lat, ul.lng, ul.floor
        FROM group_members gm
        JOIN users u ON u.id = gm.user_id
        LEFT JOIN LATERAL (
            SELECT lat, lng, floor FROM user_locations
            WHERE user_id = u.id ORDER BY recorded_at DESC LIMIT 1
        ) ul ON true
        WHERE gm.group_id=$1 AND gm.is_active=true
        """,
        group_id,
    )
    return [dict(r) for r in rows]


async def add_message(conn: asyncpg.Connection, group_id: str, sender_id: str, content: str, msg_type: str) -> dict:
    row = await conn.fetchrow(
        "INSERT INTO group_messages (group_id, sender_id, content, type) VALUES ($1,$2,$3,$4) RETURNING *",
        group_id, sender_id, content, msg_type,
    )
    return dict(row)


async def get_messages(conn: asyncpg.Connection, group_id: str, limit: int = 50, offset: int = 0) -> list[dict]:
    rows = await conn.fetch(
        """
        SELECT gm.*, u.name AS sender_name FROM group_messages gm
        JOIN users u ON u.id = gm.sender_id
        WHERE gm.group_id=$1 AND gm.is_deleted=false
        ORDER BY gm.sent_at DESC LIMIT $2 OFFSET $3
        """,
        group_id, limit, offset,
    )
    return [dict(r) for r in rows]


async def get_user_groups(conn: asyncpg.Connection, user_id: str) -> list[dict]:
    rows = await conn.fetch(
        """
        SELECT g.*, COUNT(gm2.id) AS member_count
        FROM groups g
        JOIN group_members gm ON gm.group_id = g.id AND gm.user_id=$1 AND gm.is_active=true
        JOIN group_members gm2 ON gm2.group_id = g.id AND gm2.is_active=true
        WHERE g.is_active=true
        GROUP BY g.id
        """,
        user_id,
    )
    return [dict(r) for r in rows]
