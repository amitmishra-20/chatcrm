import asyncio
import logging
import time
from datetime import datetime, UTC, timedelta
from fastapi import Depends, HTTPException, Request, status
from starlette.types import ASGIApp, Receive, Scope, Send
from starlette.datastructures import MutableHeaders
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import RateLimitHit

logger = logging.getLogger("chatcrm.security")
rate_limit_lock = asyncio.Lock()

class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["Content-Security-Policy"] = (
                    "default-src 'self'; "
                    "script-src 'self' 'unsafe-inline' 'unsafe-eval'; "
                    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
                    "font-src 'self' https://fonts.gstatic.com; "
                    "img-src 'self' data:; "
                    "connect-src 'self' ws: wss:;"
                )
                headers["Strict-Transport-Security"] = "max-age=63072000; includeSubDomains; preload"
                headers["X-Frame-Options"] = "DENY"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-XSS-Protection"] = "1; mode=block"
                headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            await send(message)

        await self.app(scope, receive, send_wrapper)


async def check_rate_limit(request: Request, db: Session, limit: int, window_seconds: int, key_prefix: str = ""):
    client_ip = request.client.host if request.client else "unknown"
    path = request.url.path
    key = f"{key_prefix}:{client_ip}:{path}"
    
    async with rate_limit_lock:
        now = datetime.now(UTC)
        cutoff = now - timedelta(seconds=window_seconds)
        
        # Clean up expired hits
        try:
            db.query(RateLimitHit).filter(
                RateLimitHit.key == key,
                RateLimitHit.timestamp < cutoff
            ).delete()
            
            # Count current hits
            current_hits = db.query(RateLimitHit).filter(
                RateLimitHit.key == key
            ).count()
            
            if current_hits >= limit:
                db.commit()
                logger.warning(f"Rate limit exceeded for IP {client_ip} on path {path}")
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many requests. Please try again later."
                )
            
            # Add new hit
            db.add(RateLimitHit(key=key, timestamp=now))
            db.commit()
        except HTTPException:
            raise
        except Exception as e:
            db.rollback()
            logger.error(f"Error in rate limiter check: {e}")


def rate_limiter(limit: int, window_seconds: int, key_prefix: str = ""):
    async def dependency(request: Request, db: Session = Depends(get_db)):
        await check_rate_limit(request, db, limit, window_seconds, key_prefix)
    return dependency


class RequestLoggingMiddleware:
    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        client_ip = scope["client"][0] if scope.get("client") else "unknown"
        method = scope["method"]
        path = scope["path"]
        start_time = time.time()
        status_code = [500]

        async def send_wrapper(message) -> None:
            if message["type"] == "http.response.start":
                status_code[0] = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
            duration = time.time() - start_time
            logger.info(f"Request: {method} {path} - Status: {status_code[0]} - Client IP: {client_ip} - Duration: {duration:.4f}s")
        except Exception as e:
            duration = time.time() - start_time
            logger.error(f"Request: {method} {path} - Failed - Client IP: {client_ip} - Duration: {duration:.4f}s - Error: {e}", exc_info=True)
            raise
