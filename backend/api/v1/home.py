from fastapi import APIRouter, Depends
import asyncpg
from core.dependencies import get_conn

router = APIRouter(prefix="/home", tags=["home"])


@router.get("/crowd")
async def get_crowd(conn: asyncpg.Connection = Depends(get_conn)):
    try:
        rows = await conn.fetch(
            "SELECT zone, zone_ar, pct, updated_at FROM crowd_status ORDER BY id"
        )
        return {
            "data": [
                {
                    "zone":       r["zone"],
                    "zone_ar":    r["zone_ar"],
                    "pct":        r["pct"],
                    "updated_at": r["updated_at"].isoformat(),
                }
                for r in rows
            ]
        }
    except Exception as e:
        return {"data": [], "error": str(e)}


@router.put("/crowd/{zone}")
async def update_crowd(
    zone: str,
    pct: int,
    conn: asyncpg.Connection = Depends(get_conn),
):
    await conn.execute(
        "UPDATE crowd_status SET pct=$1, updated_at=NOW() WHERE zone=$2",
        pct, zone,
    )
    return {"ok": True}
