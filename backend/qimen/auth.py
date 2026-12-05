"""AI 分析只对指定的 Google 账号开放：浏览器用 Google 登录拿到 ID token，这里核验后放行。"""

import os
from typing import Annotated

import google.auth.exceptions
import google.auth.transport.requests
from fastapi import Header, HTTPException
from google.oauth2 import id_token

DEFAULT_ALLOWED = "husunwayinc@gmail.com"

# 复用连接；Google 公钥每次核验时取，量很小，不缓存
_transport = google.auth.transport.requests.Request()


def client_id() -> str:
    return os.environ.get("GOOGLE_CLIENT_ID", "").strip()


def allowed_emails() -> set[str]:
    raw = os.environ.get("ALLOWED_EMAILS") or DEFAULT_ALLOWED
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


def verify_token(token: str) -> dict:
    """核验签名、签发方、有效期和受众（本站的 Client ID），返回令牌内容。"""
    return id_token.verify_oauth2_token(token, _transport, client_id(), clock_skew_in_seconds=10)


def require_user(authorization: Annotated[str, Header()] = "") -> str | None:
    """返回已登录的邮箱；本机没配 GOOGLE_CLIENT_ID 时不要求登录，返回 None。

    同步函数，FastAPI 放到线程池里跑，取 Google 公钥的网络请求不会卡住其他请求。
    """
    if not client_id():
        if os.environ.get("VERCEL"):
            raise HTTPException(503, "AI 分析尚未启用：网站没有设置 GOOGLE_CLIENT_ID")
        return None

    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise HTTPException(401, "请先用 Google 账号登录")
    try:
        claims = verify_token(token)
    except google.auth.exceptions.TransportError:
        raise HTTPException(503, "暂时无法连接 Google 核验登录，请稍后再试") from None
    except (ValueError, google.auth.exceptions.GoogleAuthError):  # 格式、签名、受众不符或已过期
        raise HTTPException(401, "登录已过期，请重新登录") from None

    email = str(claims.get("email", "")).lower()
    if not claims.get("email_verified") or email not in allowed_emails():
        raise HTTPException(403, "这个 Google 账号没有使用 AI 分析的权限")
    return email
