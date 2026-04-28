import asyncpg
from uuid import UUID


async def get_by_phone(conn: asyncpg.Connection, phone: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM users WHERE phone=$1", phone)
    return dict(row) if row else None


async def get_by_id(conn: asyncpg.Connection, user_id: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM users WHERE id=$1", user_id)
    return dict(row) if row else None


async def create(conn: asyncpg.Connection, phone: str, language: str, user_type: str) -> dict:
    row = await conn.fetchrow(
        "INSERT INTO users (phone, language, user_type) VALUES ($1,$2,$3) RETURNING *",
        phone, language, user_type,
    )
    return dict(row)


async def update_profile(conn: asyncpg.Connection, user_id: str, fields: dict) -> dict:
    set_parts = [f"{k}=${i+2}" for i, k in enumerate(fields.keys())]
    values = list(fields.values())
    row = await conn.fetchrow(
        f"UPDATE users SET {', '.join(set_parts)}, updated_at=NOW() WHERE id=$1 RETURNING *",
        user_id, *values,
    )
    return dict(row)


async def upsert_location(conn: asyncpg.Connection, user_id: str, data: dict) -> None:
    await conn.execute(
        """
        INSERT INTO user_locations (user_id, lat, lng, altitude, floor, heading, accuracy)
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        """,
        user_id, data["lat"], data["lng"],
        data.get("altitude"), data.get("floor", 0),
        data.get("heading"), data.get("accuracy"),
    )


async def get_latest_location(conn: asyncpg.Connection, user_id: str) -> dict | None:
    row = await conn.fetchrow(
        "SELECT * FROM user_locations WHERE user_id=$1 ORDER BY recorded_at DESC LIMIT 1",
        user_id,
    )
    return dict(row) if row else None
