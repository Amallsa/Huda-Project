import redis.asyncio as aioredis
from core.config import settings

_client: aioredis.Redis | None = None


async def create_client() -> None:
    global _client
    _client = aioredis.Redis(
        host=settings.REDIS_HOST,
        port=settings.REDIS_PORT,
        password=settings.REDIS_PASSWORD or None,
        db=settings.REDIS_DB,
        decode_responses=True,
    )


async def close_client() -> None:
    global _client
    if _client:
        await _client.aclose()
        _client = None


def client() -> aioredis.Redis:
    return _client
