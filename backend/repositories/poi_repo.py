import asyncpg


async def get_all(conn: asyncpg.Connection, gender: str | None = None) -> list[dict]:
    if gender and gender != "all":
        rows = await conn.fetch(
            "SELECT * FROM pois WHERE is_active=true AND (gender='all' OR gender=$1) ORDER BY category",
            gender,
        )
    else:
        rows = await conn.fetch("SELECT * FROM pois WHERE is_active=true ORDER BY category")
    return [dict(r) for r in rows]


async def get_by_id(conn: asyncpg.Connection, poi_id: str) -> dict | None:
    row = await conn.fetchrow("SELECT * FROM pois WHERE id=$1 AND is_active=true", poi_id)
    return dict(row) if row else None


async def search(conn: asyncpg.Connection, query: str) -> list[dict]:
    rows = await conn.fetch(
        "SELECT * FROM pois WHERE is_active=true AND (name_ar ILIKE $1 OR name_en ILIKE $1)",
        f"%{query}%",
    )
    return [dict(r) for r in rows]


async def create(conn: asyncpg.Connection, data: dict, added_by: str) -> dict:
    row = await conn.fetchrow(
        """
        INSERT INTO pois (name_ar, name_en, category, lat, lng, floor, gender, icon, color, added_by)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *
        """,
        data["name_ar"], data.get("name_en"), data["category"],
        data["lat"], data["lng"], data.get("floor", 0),
        data.get("gender", "all"), data.get("icon"), data.get("color", "#1B5E3B"),
        added_by,
    )
    return dict(row)


async def update(conn: asyncpg.Connection, poi_id: str, fields: dict) -> dict:
    set_parts = [f"{k}=${i+2}" for i, k in enumerate(fields.keys())]
    row = await conn.fetchrow(
        f"UPDATE pois SET {', '.join(set_parts)} WHERE id=$1 RETURNING *",
        poi_id, *fields.values(),
    )
    return dict(row)


async def delete(conn: asyncpg.Connection, poi_id: str) -> None:
    await conn.execute("UPDATE pois SET is_active=false WHERE id=$1", poi_id)
