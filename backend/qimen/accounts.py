"""账户与订阅：每个账号一种订阅，限制每月 AI 分析次数和可存的记录数。

- 免费版：每月 3 次 AI 分析，最多存 3 条记录；标准版 30、30；高级版 300、300。
- 每种订阅能用哪些功能页由管理员设定（存在 _plan_tabs.json），没设过时全部能用。
- 账户存在 Azure Blob Storage 的 _accounts/<邮箱>.json，和历史记录同一个容器。
- 能登录的人 = 环境变量 ALLOWED_EMAILS 里的邮箱 + 管理员在管理页面加过的账户 + 管理员本人。
  名单里的人第一次登录时自动建免费版账户。
- 管理员是 ADMIN_EMAIL 加上环境变量 ADMIN_EMAILS 里的邮箱，不受额度限制。
- AI 次数按北京时间的自然月计；写回时用 ETag 防止两个请求同时扣次数时互相覆盖。
"""

import json
import logging
import os
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime
from typing import Literal
from zoneinfo import ZoneInfo

from azure.core import MatchConditions
from azure.core.exceptions import (
    AzureError, ResourceExistsError, ResourceModifiedError, ResourceNotFoundError,
)
from azure.storage.blob import ContentSettings
from fastapi import HTTPException

from . import storage
from .i18n import tr

log = logging.getLogger(__name__)

ADMIN_EMAIL = "husunwayinc@gmail.com"
PREFIX = "_accounts/"  # 邮箱里一定有 @，不会和 <邮箱>/ 下的历史记录混淆
MONTH_TZ = ZoneInfo("Asia/Shanghai")
CACHE_SECONDS = 60  # 每个请求都要查能否登录，缓存一下账户名单

PlanId = Literal["free", "standard", "premium"]


@dataclass(frozen=True)
class Plan:
    name: str
    ai: int  # 每月 AI 分析次数
    records: int  # 最多存几条记录


PLANS: dict[str, Plan] = {
    "free": Plan("免费版", 3, 3),
    "standard": Plan("标准版", 30, 30),
    "premium": Plan("高级版", 300, 300),
}
PLAN_EN = {"free": "Free", "standard": "Standard", "premium": "Premium", "admin": "Admin", "local": "Local dev"}

# 首页的功能页，顺序同前端 ChartApp 的 TABS。管理员可以设定每种订阅能用哪些；没设过时全部能用。
TabId = Literal["yin", "yang", "remedy", "chuxing", "calendar", "community", "ai", "history", "learn"]
TABS: tuple[str, ...] = ("yin", "yang", "remedy", "chuxing", "calendar", "community", "ai", "history", "learn")
TABS_BLOB = "_plan_tabs.json"


def plan_label(plan_id: str) -> str:
    """订阅名，按所选语言"""
    zh = PLANS[plan_id].name if plan_id in PLANS else ("管理员" if plan_id == "admin" else "本机开发")
    return tr(zh, PLAN_EN.get(plan_id, plan_id))


@dataclass
class Account:
    email: str
    plan: str = "free"
    created: str = ""
    month: str = ""  # 用量所在的月份，如 2026-12
    ai_used: int = 0
    note: str = ""  # 管理员备注
    # 求测社区（community.py）
    nickname: str = ""  # 社区里显示的名字；空则用 default_nickname
    points: int = 0  # 可用的奖励点
    earned: int = 0  # 累计获得的奖励点
    rewards: list = field(default_factory=list)  # 已发过奖励的 "帖子id/回答id"，防止重复发
    coupons: list = field(default_factory=list)  # 兑换的高级版折扣券

    def used_this_month(self) -> int:
        return self.ai_used if self.month == this_month() else 0


def this_month() -> str:
    return datetime.now(MONTH_TZ).strftime("%Y-%m")


def admin_emails() -> set[str]:
    """ADMIN_EMAIL 加上环境变量 ADMIN_EMAILS（逗号分隔）里的邮箱。其他管理员的邮箱放环境变量，不写进公开的代码。"""
    raw = os.environ.get("ADMIN_EMAILS") or ""
    return {ADMIN_EMAIL} | {e.strip().lower() for e in raw.split(",") if e.strip()}


def is_admin(email: str | None) -> bool:
    return email is not None and email.lower() in admin_emails()


def env_emails() -> set[str]:
    raw = os.environ.get("ALLOWED_EMAILS") or ""
    return {e.strip().lower() for e in raw.split(",") if e.strip()}


def _name(email: str) -> str:
    return f"{PREFIX}{email.lower()}.json"


def _fail(e: AzureError) -> HTTPException:
    log.warning("account storage error: %s", type(e).__name__)
    return HTTPException(502, tr("账户服务暂时出错，请稍后再试", "Account service error. Please try again later"))


def _read(email: str) -> tuple[Account | None, str | None]:
    """账户和它的 ETag；没有这个账户时为 (None, None)。"""
    try:
        blob = storage.container().download_blob(_name(email))
        data = json.loads(blob.readall())
        return Account(**{k: v for k, v in data.items() if k in Account.__dataclass_fields__}), blob.properties.etag
    except ResourceNotFoundError:
        return None, None
    except AzureError as e:
        raise _fail(e) from e


def _write(account: Account, etag: str | None) -> None:
    """etag 为 None 表示新建：已有同名账户时抛 ResourceExistsError；否则只在没被改过时写回。"""
    body = json.dumps(asdict(account), ensure_ascii=False).encode()
    settings = ContentSettings(content_type="application/json")
    box = storage.container()
    if etag is None:
        try:
            box.upload_blob(_name(account.email), body, overwrite=False, content_settings=settings)
        except ResourceNotFoundError:  # 容器还没建
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            box.upload_blob(_name(account.email), body, overwrite=False, content_settings=settings)
    else:
        box.upload_blob(
            _name(account.email), body, overwrite=True, content_settings=settings,
            etag=etag, match_condition=MatchConditions.IfNotModified,
        )
    _cache.clear()


def _update(email: str, change) -> Account:
    """读出账户（没有就按免费版新建），change(account) 改完写回；并发冲突时重试。"""
    for _ in range(5):
        account, etag = _read(email)
        if account is None:
            account = Account(email.lower(), created=datetime.now(MONTH_TZ).isoformat(timespec="seconds"))
        change(account)
        try:
            _write(account, etag)
            return account
        except (ResourceExistsError, ResourceModifiedError):
            continue  # 别的请求刚改过，重读再来
        except AzureError as e:
            raise _fail(e) from e
    raise HTTPException(503, tr("账户服务繁忙，请稍后再试", "The account service is busy. Please try again later"))


# ---- 能否登录 ----

_cache: dict[str, tuple[float, set[str]]] = {}


def _stored_emails() -> set[str]:
    hit = _cache.get("emails")
    if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    try:
        blobs = storage.container().list_blobs(name_starts_with=PREFIX)
        emails = {b.name[len(PREFIX):].removesuffix(".json") for b in blobs if b.name.endswith(".json")}
    except ResourceNotFoundError:
        emails = set()
    except AzureError as e:
        log.warning("cannot list accounts: %s", type(e).__name__)
        emails = set()  # 存储出错时只认环境变量里的名单和管理员
    _cache["emails"] = (time.monotonic(), emails)
    return emails


def allowed(email: str) -> bool:
    email = email.lower()
    if is_admin(email) or email in env_emails():
        return True
    return storage.configured() and email in _stored_emails()


def ensure(email: str) -> None:
    """登录时调用：名单里的人第一次登录，建一个免费版账户。"""
    if not storage.configured() or is_admin(email):
        return
    account, _ = _read(email)
    if account is None:
        _update(email, lambda a: None)


# ---- 额度 ----

@dataclass(frozen=True)
class Status:
    email: str | None
    plan: str
    plan_name: str
    ai_limit: int | None  # None 表示不限（管理员、本机开发）
    ai_used: int
    records_limit: int | None
    records_used: int
    admin: bool
    plans: dict[str, Plan] = field(default_factory=lambda: PLANS)
    tabs: list[str] = field(default_factory=lambda: list(TABS))  # 这个账号能用的功能页


def _plan_of(email: str | None) -> tuple[str, Plan | None, Account | None]:
    if email is None or is_admin(email) or not storage.configured():
        return ("admin" if is_admin(email) else "local"), None, None
    account, _ = _read(email)
    plan_id = account.plan if account and account.plan in PLANS else "free"
    return plan_id, PLANS[plan_id], account


def status(email: str | None) -> Status:
    plan_id, plan, account = _plan_of(email)
    records = len(storage.list_records(email)) if storage.configured() else 0
    return Status(
        email=email,
        plan=plan_id,
        plan_name=plan_label(plan_id),
        ai_limit=plan.ai if plan else None,
        ai_used=account.used_this_month() if account else 0,
        records_limit=plan.records if plan else None,
        records_used=records,
        admin=is_admin(email),
        tabs=plan_tabs()[plan_id] if plan else list(TABS),
    )


# ---- 每种订阅能用的功能页 ----

def _all_tabs() -> dict[str, list[str]]:
    return {plan_id: list(TABS) for plan_id in PLANS}


def plan_tabs() -> dict[str, list[str]]:
    """每种订阅能用的功能页。没配置存储或管理员没设过时全部能用；缓存一会儿，因为每个受限的请求都要查。"""
    if not storage.configured():
        return _all_tabs()
    hit = _cache.get("tabs")
    if hit and time.monotonic() - hit[0] < CACHE_SECONDS:
        return hit[1]
    result = _all_tabs()
    try:
        saved = json.loads(storage.container().download_blob(TABS_BLOB).readall())
        for plan_id, tabs in saved.items():
            if plan_id in result and isinstance(tabs, list):
                result[plan_id] = [t for t in TABS if t in tabs]  # 去掉不认识的、按固定顺序
    except ResourceNotFoundError:
        pass
    except (AzureError, ValueError) as e:
        log.warning("cannot read plan tabs: %s", type(e).__name__)
        return result  # 读不到时不缓存，下次再试
    _cache["tabs"] = (time.monotonic(), result)
    return result


def set_plan_tabs(tabs: dict[str, list[str]]) -> dict[str, list[str]]:
    if set(tabs) != set(PLANS):
        raise HTTPException(422, tr("要给每种订阅都设定功能页", "Set the tabs for every plan"))
    clean = {plan_id: [t for t in TABS if t in tabs[plan_id]] for plan_id in PLANS}
    if any(not v for v in clean.values()):
        raise HTTPException(422, tr("每种订阅至少要开一个功能页", "Each plan needs at least one tab"))
    body = json.dumps(clean).encode()
    box = storage.container()
    settings = ContentSettings(content_type="application/json")
    try:
        try:
            box.upload_blob(TABS_BLOB, body, overwrite=True, content_settings=settings)
        except ResourceNotFoundError:  # 容器还没建
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            box.upload_blob(TABS_BLOB, body, overwrite=True, content_settings=settings)
    except AzureError as e:
        raise _fail(e) from e
    _cache.pop("tabs", None)
    return clean


TAB_NAMES = {
    "yin": ("阴盘", "Yin chart"), "yang": ("阳盘", "Yang chart"), "remedy": ("化解", "Remedies"),
    "chuxing": ("出行", "Travel"), "calendar": ("万年历", "Calendar"), "community": ("求测", "Community"),
    "ai": ("AI 分析", "AI reading"), "history": ("历史", "History"), "learn": ("学习", "Learn"),
}


def check_tab(email: str | None, tab: str) -> None:
    """订阅里没开这个功能页时抛 403。管理员、本机开发不限。"""
    plan_id, plan, _ = _plan_of(email)
    if plan is None or tab in plan_tabs()[plan_id]:
        return
    zh, en = TAB_NAMES[tab]
    raise HTTPException(
        403, tr(f"{plan.name}不包含“{zh}”功能，请管理员升级订阅。", f"The {plan_label(plan_id)} plan doesn't include {en}. Ask the admin to upgrade your plan.")
    )


def consume_ai(email: str | None) -> None:
    """用掉一次 AI 分析；本月已用完时抛 429，不调用 AI。"""
    plan_id, plan, _ = _plan_of(email)
    if plan is None or email is None:
        return

    def take(account: Account):
        used = account.used_this_month()
        limit = PLANS.get(account.plan, PLANS["free"]).ai
        if used >= limit:
            raise HTTPException(
                429, tr(f"本月 {limit} 次 AI 分析已用完（{PLANS.get(account.plan, PLANS['free']).name}），下个月 1 日恢复，或请管理员升级订阅。", f"You've used all {limit} AI analyses this month ({plan_label(account.plan)}). They reset on the 1st, or ask the admin to upgrade your plan.")
            )
        account.month, account.ai_used = this_month(), used + 1

    _update(email, take)


def refund_ai(email: str | None) -> None:
    """AI 没有写完（出错、超时）时退回这一次。"""
    plan_id, plan, _ = _plan_of(email)
    if plan is None or email is None:
        return

    def give_back(account: Account):
        if account.month == this_month() and account.ai_used > 0:
            account.ai_used -= 1

    try:
        _update(email, give_back)
    except HTTPException:
        log.warning("could not refund an AI use for %s", email)


def check_records(email: str | None) -> None:
    """存新记录前检查是否已存满。"""
    plan_id, plan, _ = _plan_of(email)
    if plan is None:
        return
    if len(storage.list_records(email)) >= plan.records:
        raise HTTPException(
            403, tr(f"{plan.name}最多存 {plan.records} 条记录，已经存满。请先删除旧记录，或请管理员升级订阅。", f"The {plan_label(plan_id)} plan stores up to {plan.records} records and is full. Delete old records first, or ask the admin to upgrade.")
        )


# ---- 管理员 ----

@dataclass(frozen=True)
class AccountRow:
    email: str
    plan: str
    ai_used: int
    records: int
    created: str
    note: str
    from_env: bool  # 在 ALLOWED_EMAILS 名单里（删掉账户也还能登录）
    points: int = 0
    coupons: list = field(default_factory=list)  # 未使用的折扣券


def list_accounts() -> list[AccountRow]:
    emails = (_stored_emails_fresh() | env_emails()) - admin_emails()
    rows = []
    for email in sorted(emails):
        account, _ = _read(email)
        account = account or Account(email)
        rows.append(AccountRow(
            email=email,
            plan=account.plan if account.plan in PLANS else "free",
            ai_used=account.used_this_month(),
            records=len(storage.list_records(email)),
            created=account.created,
            note=account.note,
            from_env=email in env_emails(),
            points=account.points,
            coupons=[c for c in account.coupons if not c.get("used")],
        ))
    return rows


def _stored_emails_fresh() -> set[str]:
    _cache.clear()
    return _stored_emails()


def set_plan(email: str, plan: str, note: str | None = None) -> None:
    if plan not in PLANS:
        raise HTTPException(422, tr("没有这种订阅", "No such plan"))
    if is_admin(email):
        raise HTTPException(422, tr("管理员不受额度限制，不用设置订阅", "Admins have no limits and need no plan"))

    def change(account: Account):
        account.plan = plan
        if note is not None:
            account.note = note

    _update(email, change)


def remove(email: str) -> None:
    if is_admin(email):
        raise HTTPException(422, tr("不能删除管理员", "The admin can't be deleted"))
    try:
        storage.container().delete_blob(_name(email))
    except ResourceNotFoundError:
        raise HTTPException(404, tr("没有这个账户", "No such account")) from None
    except AzureError as e:
        raise _fail(e) from e
    _cache.clear()
