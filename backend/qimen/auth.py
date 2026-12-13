"""登录：浏览器用 Google、Apple 或 Microsoft 登录拿到 ID token，这里核验后发本站自己的会话 cookie。

- 三家的 ID token 都是 RS256 签名的 JWT，用各自公开的 JWKS 核验签名、签发方、受众和有效期。
- 只有名单里（ALLOWED_EMAILS、管理员加的账户、管理员本人，见 accounts.allowed）、且邮箱经过该平台验证的账号才能登录。
- 登录后发 HttpOnly cookie（本站签名，30 天），之后的请求只认这个 cookie；
  从名单删掉某个邮箱（最多一分钟后生效），或更换 SESSION_SECRET，已发出的会话随即失效。
"""

import base64
import hashlib
import hmac
import os
import re
import secrets
import time
from dataclasses import dataclass
from functools import cache
from typing import Annotated, Literal

import jwt
from fastapi import Cookie, HTTPException, Response

from . import accounts
from .i18n import tr

Provider = Literal["google", "apple", "microsoft"]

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


class Rejected(HTTPException):
    """登录被拒：除了给用户看的 detail，还带原因代码和（知道时）邮箱，供登录记录用。

    reason: unsupported 不支持的登录方式、service 连不上登录服务、invalid 凭证无效或过期、
    unverified 邮箱没验证、not_allowed 不在名单里。
    email_checked 为 False 时邮箱取自没核验过的凭证，只能作参考。
    """

    def __init__(self, status: int, detail: str, reason: str, email: str = "", email_checked: bool = True):
        super().__init__(status, detail)
        self.reason = reason
        self.email = email
        self.email_checked = email_checked


def claimed_email(token: str, field: str = "email") -> str:
    """不验签名读出凭证里自称的邮箱，只用于登录记录，不能用来放行。"""
    try:
        claims = jwt.decode(token, options={"verify_signature": False})
    except jwt.PyJWTError:
        return ""
    return str(claims.get(field) or "").strip().lower()[:254]


def client_ids() -> dict[str, str]:
    """已配置的登录方式及其 Client ID（Client ID 本来就是公开的）。"""
    out = {}
    for name, cfg in PROVIDERS.items():
        value = os.environ.get(cfg.env, "").strip()
        if value:
            out[name] = value
    return out


_dev_secret = secrets.token_urlsafe(32)


def session_secret() -> str:
    secret = os.environ.get("SESSION_SECRET", "")
    if len(secret) >= 32:
        return secret
    if os.environ.get("VERCEL"):
        raise HTTPException(503, tr("登录尚未启用：网站没有设置 SESSION_SECRET（至少 32 个字符）", "Sign-in isn't enabled: the site has no SESSION_SECRET (at least 32 characters)"))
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
        raise Rejected(400, tr("不支持这种登录方式", "This sign-in method isn't supported"), "unsupported",
                       claimed_email(token), False)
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
        raise Rejected(503, tr("暂时无法连接登录服务核验身份，请稍后再试", "Can't reach the sign-in service to verify you. Please try again later"),
                       "service", claimed_email(token), False) from None
    except (jwt.PyJWTError, ValueError):
        raise Rejected(401, tr("登录凭证无效或已过期，请重新登录", "The sign-in token is invalid or expired. Please sign in again"),
                       "invalid", claimed_email(token), False) from None

    email = str(claims.get("email", "")).strip().lower()
    if provider == "microsoft":
        match = MS_ISSUER.fullmatch(str(claims["iss"]))
        if not match or match.group(1) != claims.get("tid"):
            raise Rejected(401, tr("登录凭证无效，请重新登录", "The sign-in token is invalid. Please sign in again"), "invalid", email, False)
        # 工作、学校账号的 email 可由租户管理员随意填写，只有微软确认过域名归属（xms_edov）才可信
        verified = claims.get("tid") == MS_CONSUMER_TENANT or claims.get("xms_edov") in (True, "true", "1", 1)
    else:
        if claims["iss"] not in cfg.issuers:
            raise Rejected(401, tr("登录凭证无效，请重新登录", "The sign-in token is invalid. Please sign in again"), "invalid", email, False)
        # Apple 的 email_verified 是字符串 "true"
        verified = claims.get("email_verified") in (True, "true")

    if not email or not verified:
        raise Rejected(403, tr("这个账号的邮箱没有经过验证，无法用来登录", "This account's email isn't verified, so it can't sign in"), "unverified", email)
    if not accounts.allowed(email):
        raise Rejected(403, tr(f"{email} 没有使用权限", f"{email} isn't authorized"), "not_allowed", email)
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
    if provider not in PROVIDERS or not accounts.allowed(email):
        return None
    return User(email, provider)


# ---- iPhone App 登录交接 ----
# Google 不允许在 App 内嵌网页里登录，App 改到 Safari 里登录（三家的登录弹窗在 Safari 里都能用）：
#   1. App 生成随机 verifier，用 Safari 打开 /auth/app?challenge=BASE64URL(SHA256(verifier))
#   2. 用户在 Safari 里照常登录，网页调用 POST /api/auth/app-code 取一次性 code（本站签名，2 分钟内有效，绑定 challenge），
#      跳回 qimen://auth?code=…
#   3. App 在自己的网页视图里打开 /api/auth/app-exchange?code=…&verifier=…，核对后发会话 cookie
# verifier 只在 App 里，截获 code 也换不到会话。code 的签发方与会话不同，不能互相冒用。

APP_CODE_ISSUER = "qimen-app"
APP_CODE_SECONDS = 120
CHALLENGE = re.compile(r"[A-Za-z0-9_-]{43}")
VERIFIER = re.compile(r"[A-Za-z0-9_-]{43,128}")


def challenge_of(verifier: str) -> str:
    return base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()


def issue_app_code(user: User, challenge: str) -> str:
    if not CHALLENGE.fullmatch(challenge):
        raise HTTPException(422, tr("challenge 无效", "Invalid challenge"))
    now = int(time.time())
    return jwt.encode(
        {"iss": APP_CODE_ISSUER, "sub": user.email, "provider": user.provider, "chal": challenge,
         "iat": now, "exp": now + APP_CODE_SECONDS},
        session_secret(),
        algorithm="HS256",
    )


def redeem_app_code(code: str, verifier: str) -> User:
    """核对一次性 code 与 verifier；不符、过期、账号已无权限都抛 401/403。"""
    if not VERIFIER.fullmatch(verifier):
        raise Rejected(401, tr("登录凭证无效，请重新登录", "The sign-in token is invalid. Please sign in again"), "invalid",
                       claimed_email(code, "sub"), False)
    try:
        claims = jwt.decode(
            code, session_secret(), algorithms=["HS256"], issuer=APP_CODE_ISSUER,
            options={"require": ["exp", "iat", "iss", "sub", "chal"]},
        )
    except jwt.PyJWTError:
        raise Rejected(401, tr("登录凭证无效或已过期，请重新登录", "The sign-in token is invalid or expired. Please sign in again"),
                       "invalid", claimed_email(code, "sub"), False) from None
    email, provider = claims["sub"], claims.get("provider")
    if not hmac.compare_digest(str(claims["chal"]), challenge_of(verifier)):
        raise Rejected(401, tr("登录凭证无效，请重新登录", "The sign-in token is invalid. Please sign in again"), "invalid", email)
    if provider not in PROVIDERS:
        raise Rejected(401, tr("登录凭证无效，请重新登录", "The sign-in token is invalid. Please sign in again"), "invalid", email)
    if not accounts.allowed(email):
        raise Rejected(403, tr(f"{email} 没有使用权限", f"{email} isn't authorized"), "not_allowed", email)
    return User(email, provider)


def login_required() -> bool:
    """配置了任一登录方式就要求登录；本机开发全都不配则不要求。"""
    if client_ids():
        return True
    if os.environ.get("VERCEL"):
        raise HTTPException(503, tr("网站暂停服务：没有配置任何登录方式", "The site is unavailable: no sign-in method is configured"))
    return False


def require_user(session: Annotated[str | None, Cookie(alias=COOKIE)] = None) -> str | None:
    """返回已登录的邮箱；本机开发不要求登录时返回 None。"""
    if not login_required():
        return None
    user = read_session(session)
    if user is None:
        raise HTTPException(401, tr("请先登录", "Please sign in first"))
    return user.email
