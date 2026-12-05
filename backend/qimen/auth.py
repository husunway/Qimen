"""登录：浏览器用 Google、Apple 或 Microsoft 登录拿到 ID token，这里核验后发本站自己的会话 cookie。

- 三家的 ID token 都是 RS256 签名的 JWT，用各自公开的 JWKS 核验签名、签发方、受众和有效期。
- 只有 ALLOWED_EMAILS 里、且邮箱经过该平台验证的账号才能登录。
- 登录后发 HttpOnly cookie（本站签名，30 天），之后的请求只认这个 cookie；
  从 ALLOWED_EMAILS 删掉某个邮箱，或更换 SESSION_SECRET，已发出的会话随即失效。
"""

import os
import re
import secrets
import time
from dataclasses import dataclass
from functools import cache
from typing import Annotated, Literal

import jwt
from fastapi import Cookie, HTTPException, Response

Provider = Literal["google", "apple", "microsoft"]

DEFAULT_ALLOWED = "husunwayinc@gmail.com"
COOKIE = "qimen_session"
SESSION_DAYS = 30
SESSION_ISSUER = "qimen"

# 微软个人账号（outlook.com、hotmail.com 等）所在的租户；这里的邮箱由微软验证过
MS_CONSUMER_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad"
MS_ISSUER = re.compile(r"https://login\.microsoftonline\.com/([0-9a-f-]{36})/v2\.0")


@dataclass(frozen=True)
class ProviderConfig:
    env: str  # Client ID 所在的环境变量
    jwks: str
    issuers: tuple[str, ...]  # 微软的签发方含租户 ID，另行检查


PROVIDERS: dict[str, ProviderConfig] = {
    "google": ProviderConfig(
        "GOOGLE_CLIENT_ID", "https://www.googleapis.com/oauth2/v3/certs",
        ("https://accounts.google.com", "accounts.google.com"),
    ),
    # Apple 的 Client ID 是 Services ID，如 com.example.qimen.web
    "apple": ProviderConfig("APPLE_CLIENT_ID", "https://appleid.apple.com/auth/keys", ("https://appleid.apple.com",)),
    "microsoft": ProviderConfig(
        "MICROSOFT_CLIENT_ID", "https://login.microsoftonline.com/common/discovery/v2.0/keys", (),
    ),
}


@dataclass(frozen=True)
class User:
    email: str
    provider: Provider


def client_ids() -> dict[str, str]:
    """已配置的登录方式及其 Client ID（Client ID 本来就是公开的）。"""
    out = {}
    for name, cfg in PROVIDERS.items():
        value = os.environ.get(cfg.env, "").strip()
        if value:
            out[name] = value
    return out


def allowed_emails() -> set[str]:
    raw = os.environ.get("ALLOWED_EMAILS") or DEFAULT_ALLOWED
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


_dev_secret = secrets.token_urlsafe(32)


def session_secret() -> str:
    secret = os.environ.get("SESSION_SECRET", "")
    if len(secret) >= 32:
        return secret
    if os.environ.get("VERCEL"):
        raise HTTPException(503, "登录尚未启用：网站没有设置 SESSION_SECRET（至少 32 个字符）")
    return _dev_secret  # 本机开发：每次重启后需重新登录


@cache
def _jwks(url: str) -> jwt.PyJWKClient:
    return jwt.PyJWKClient(url, cache_keys=True, lifespan=3600, timeout=10)


def signing_key(provider: str, token: str):
    """单独成函数，测试时可换成本地生成的密钥。"""
    return _jwks(PROVIDERS[provider].jwks).get_signing_key_from_jwt(token).key


def verify_id_token(provider: str, token: str) -> User:
    """核验第三方 ID token，返回经过验证的邮箱；任何不符都抛 HTTPException。"""
    cfg = PROVIDERS.get(provider)
    client_id = client_ids().get(provider)
    if not cfg or not client_id:
        raise HTTPException(400, "不支持这种登录方式")
    try:
        claims = jwt.decode(
            token,
            signing_key(provider, token),
            algorithms=["RS256"],
            audience=client_id,
            leeway=10,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
        )
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(503, "暂时无法连接登录服务核验身份，请稍后再试") from None
    except (jwt.PyJWTError, ValueError):
        raise HTTPException(401, "登录凭证无效或已过期，请重新登录") from None

    email = str(claims.get("email", "")).strip().lower()
    if provider == "microsoft":
        match = MS_ISSUER.fullmatch(str(claims["iss"]))
        if not match or match.group(1) != claims.get("tid"):
            raise HTTPException(401, "登录凭证无效，请重新登录")
        # 工作、学校账号的 email 可由租户管理员随意填写，只有微软确认过域名归属（xms_edov）才可信
        verified = claims.get("tid") == MS_CONSUMER_TENANT or claims.get("xms_edov") in (True, "true", "1", 1)
    else:
        if claims["iss"] not in cfg.issuers:
            raise HTTPException(401, "登录凭证无效，请重新登录")
        # Apple 的 email_verified 是字符串 "true"
        verified = claims.get("email_verified") in (True, "true")

    if not email or not verified:
        raise HTTPException(403, "这个账号的邮箱没有经过验证，无法用来登录")
    if email not in allowed_emails():
        raise HTTPException(403, f"{email} 没有使用权限")
    return User(email, provider)  # type: ignore[arg-type]


def issue_session(response: Response, user: User) -> None:
    now = int(time.time())
    token = jwt.encode(
        {"iss": SESSION_ISSUER, "sub": user.email, "provider": user.provider, "iat": now,
         "exp": now + SESSION_DAYS * 86400},
        session_secret(),
        algorithm="HS256",
    )
    response.set_cookie(
        COOKIE, token, max_age=SESSION_DAYS * 86400, httponly=True, secure=True, samesite="lax", path="/api",
    )


def clear_session(response: Response) -> None:
    response.delete_cookie(COOKIE, path="/api", httponly=True, secure=True, samesite="lax")


def read_session(token: str | None) -> User | None:
    if not token:
        return None
    try:
        claims = jwt.decode(
            token, session_secret(), algorithms=["HS256"], issuer=SESSION_ISSUER,
            options={"require": ["exp", "iat", "iss", "sub"]},
        )
    except jwt.PyJWTError:
        return None
    email, provider = claims["sub"], claims.get("provider")
    if email not in allowed_emails() or provider not in PROVIDERS:
        return None
    return User(email, provider)


def login_required() -> bool:
    """配置了任一登录方式就要求登录；本机开发全都不配则不要求。"""
    if client_ids():
        return True
    if os.environ.get("VERCEL"):
        raise HTTPException(503, "AI 分析尚未启用：网站没有配置任何登录方式")
    return False


def require_user(session: Annotated[str | None, Cookie(alias=COOKIE)] = None) -> str | None:
    """返回已登录的邮箱；本机开发不要求登录时返回 None。"""
    if not login_required():
        return None
    user = read_session(session)
    if user is None:
        raise HTTPException(401, "请先登录")
    return user.email
