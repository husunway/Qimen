"""登录记录：每次登录（成功或被拒）存一个空 blob，内容都放在元数据里，管理员一次列表就能看到最近 14 天的。

blob 名 _logins/<时间>-<随机>，如 _logins/20261213T160102.123456Z-1a2b3c4d（含微秒，同一秒内也按先后排），按名字倒序即最新在前。
元数据只能是 ASCII，邮箱、浏览器信息都编码后存。超过 14 天的在管理员查看时删掉。
记录失败只写日志，绝不影响登录本身。
"""

import logging
import secrets
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Literal
from urllib.parse import quote, unquote

from azure.core.exceptions import AzureError, ResourceExistsError, ResourceNotFoundError
from azure.storage.blob import ContentSettings
from fastapi import HTTPException, Request

from . import storage
from .i18n import tr

PREFIX = "_logins/"
KEEP_DAYS = 14
PRUNE_AT_MOST = 500  # 一次查看最多删这么多条过期记录，免得请求太久
AGENT_CHARS = 200
log = logging.getLogger(__name__)

Via = Literal["web", "app"]


@dataclass(frozen=True)
class Attempt:
    time: str  # ISO 8601，UTC
    email: str  # 可能为空：凭证读不出邮箱
    email_checked: bool  # False 表示邮箱取自没核验过的凭证
    provider: str
    via: Via
    ok: bool
    reason: str  # 成功时为空；失败原因代码见 auth.Rejected
    ip: str
    agent: str  # 浏览器 User-Agent，截短


def _client_ip(request: Request | None) -> str:
    if request is None:
        return ""
    # Vercel 把真实客户端地址放在 x-forwarded-for 的第一个
    forwarded = request.headers.get("x-forwarded-for", "")
    ip = forwarded.split(",")[0].strip() or (request.client.host if request.client else "")
    return ip[:64]


def record(
    request: Request | None, *, email: str, provider: str, via: Via, ok: bool,
    reason: str = "", email_checked: bool = True,
) -> None:
    if not storage.configured():
        return
    now = datetime.now(timezone.utc)
    name = f"{PREFIX}{now:%Y%m%dT%H%M%S.%fZ}-{secrets.token_hex(4)}"
    agent = request.headers.get("user-agent", "")[:AGENT_CHARS] if request is not None else ""
    metadata = {
        "email": quote(email[:254]),
        "checked": "1" if email_checked else "0",
        "provider": quote(provider[:20]),
        "via": via,
        "ok": "1" if ok else "0",
        "reason": quote(reason[:40]),
        "ip": quote(_client_ip(request)),
        "agent": quote(agent),
    }
    settings = ContentSettings(content_type="application/json")
    try:
        box = storage.container()
        try:
            box.upload_blob(name, b"{}", overwrite=False, metadata=metadata, content_settings=settings)
        except ResourceNotFoundError:  # 容器还没建
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            box.upload_blob(name, b"{}", overwrite=False, metadata=metadata, content_settings=settings)
    except (AzureError, HTTPException) as e:
        log.warning("cannot record login attempt: %s", type(e).__name__)


def _time_of(name: str) -> datetime | None:
    stamp = name[len(PREFIX):].split("-")[0]
    for fmt in ("%Y%m%dT%H%M%S.%fZ", "%Y%m%dT%H%M%SZ"):
        try:
            return datetime.strptime(stamp, fmt).replace(tzinfo=timezone.utc)
        except ValueError:
            pass
    return None


def recent(now: datetime | None = None) -> list[Attempt]:
    """最近 14 天的登录记录，最新在前；顺手删掉更早的。"""
    now = now or datetime.now(timezone.utc)
    cutoff = now - timedelta(days=KEEP_DAYS)
    box = storage.container()
    try:
        blobs = list(box.list_blobs(name_starts_with=PREFIX, include=["metadata"]))
    except ResourceNotFoundError:
        return []
    except AzureError as e:
        log.warning("cannot list login attempts: %s", type(e).__name__)
        raise HTTPException(502, tr("登录记录暂时读不到，请稍后再试", "Can't read sign-in attempts right now. Please try again later")) from e

    out: list[tuple[str, Attempt]] = []
    stale: list[str] = []
    for blob in blobs:
        when = _time_of(blob.name)
        if when is None:
            continue
        if when < cutoff:
            stale.append(blob.name)
            continue
        meta = blob.metadata or {}
        out.append((blob.name, Attempt(
            time=when.isoformat(timespec="seconds").replace("+00:00", "Z"),
            email=unquote(meta.get("email", "")),
            email_checked=meta.get("checked") != "0",
            provider=unquote(meta.get("provider", "")),
            via="app" if meta.get("via") == "app" else "web",
            ok=meta.get("ok") == "1",
            reason=unquote(meta.get("reason", "")),
            ip=unquote(meta.get("ip", "")),
            agent=unquote(meta.get("agent", "")),
        )))

    for name in stale[:PRUNE_AT_MOST]:
        try:
            box.delete_blob(name)
        except AzureError:
            pass  # 下次再删
    out.sort(key=lambda pair: pair[0], reverse=True)
    return [attempt for _, attempt in out]
