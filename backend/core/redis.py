import redis.asyncio as aioredis
from core.config import settings

_client: aioredis.Redis | None = None


async def create_client() -> None:
    global _client
    try:
        _client = aioredis.Redis(
            host=settings.REDIS_HOST,
            port=settings.REDIS_PORT,
            password=settings.REDIS_PASSWORD or None,
            db=settings.REDIS_DB,
            decode_responses=True,
        )
        await _client.ping()
        print("✅ Redis connected")
    except Exception as e:
        print(f"⚠️  Redis unavailable ({e}) — running without cache")
        _client = None


async def close_client() -> None:
    global _client
    if _client:
        await _client.aclose()
        _client = None


def client() -> aioredis.Redis | None:
    return _client
