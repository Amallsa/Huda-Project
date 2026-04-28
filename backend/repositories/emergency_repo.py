import asyncpg


async def create(conn: asyncpg.Connection, user_id: str, data: dict) -> dict:
    row = await conn.fetchrow(
        """
        INSERT INTO emergency_requests (user_id, type, lat, lng, floor, description, media_url)
        VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *
        """,
        user_id, data["type"], data.get("lat"), data.get("lng"),
        data.get("floor", 0), data.get("description") or data.get("notes"), data.get("media_url"),
    )
    return dict(row)


async def get_active(conn: asyncpg.Connection) -> list[dict]:
    rows = await conn.fetch(
        """
        SELECT er.*, u.name AS user_name, u.phone AS user_phone
        FROM emergency_requests er
        JOIN users u ON u.id = er.user_id
        WHERE er.status NOT IN ('resolved','false_alarm')
        ORDER BY er.created_at DESC
        """,
    )
    return [dict(r) for r in rows]


async def get_by_id(conn: asyncpg.Connection, req_id: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM emergency_requests WHERE id=$1", req_id)
    return dict(row) if row else None


async def update_status(conn: asyncpg.Connection, req_id: str, staff_id: str, status: str, notes: str | None) -> dict:
    row = await conn.fetchrow(
        """
        UPDATE emergency_requests
        SET status=$2, assigned_staff=$3, response_notes=$4,
            assigned_at=CASE WHEN assigned_at IS NULL THEN NOW() ELSE assigned_at END,
            resolved_at=CASE WHEN $2 IN ('resolved','false_alarm') THEN NOW() ELSE NULL END
        WHERE id=$1 RETURNING *
        """,
        req_id, status, staff_id, notes,
    )
    return dict(row)
