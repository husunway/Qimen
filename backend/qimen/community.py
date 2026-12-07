"""求测社区：用户分享阴盘和问题，其他用户帮忙预测；求测人给每条预测打 1～5 星，结帖时评分最高的预测得奖励点，
奖励点可兑换高级版订阅的折扣券。

- 帖子存在 Azure Blob Storage 的 _community/posts/<id>.json（与历史记录同一容器），预测放在帖子里；
  列表只读 blob 元数据。每次改帖子都用 ETag，几个人同时回答不会互相覆盖。
- 其他用户只看到昵称，看不到邮箱。分享的是起局时间和地点设置（不含姓名、出生年等），由各人自己的浏览器排盘。
- 奖励点记在账户（accounts.Account.points）。结帖时先给获奖者记点（按“帖子/预测”去重，重试不会多发），再把帖子标为已结。
- 没有在线支付：兑换生成折扣券，管理员给该用户升级高级版时在管理页把券标为已用。
"""

import hashlib
import json
import logging
import re
import secrets
from datetime import datetime, timezone
from urllib.parse import quote, unquote

from azure.core import MatchConditions
from azure.core.exceptions import AzureError, ResourceExistsError, ResourceModifiedError, ResourceNotFoundError
from azure.storage.blob import ContentSettings
from fastapi import HTTPException

from . import accounts, storage
from .i18n import tr

log = logging.getLogger(__name__)

POSTS = "_community/posts/"
ID_PATTERN = storage.ID_PATTERN
REWARD_POINTS = 10  # 结帖时评分最高的预测得多少点
MIN_REWARD_STARS = 3  # 最高分低于 3 星不发奖励
MAX_OPEN_POSTS = 5  # 每人同时未结的求测
POINTS_PER_10_PERCENT = 100  # 100 点换 10% 折扣
MAX_DISCOUNT = 50  # 一张券最多 50%
DISCOUNTS = tuple(range(10, MAX_DISCOUNT + 1, 10))
NICKNAME = re.compile(r"[^@\s<>]{2,16}")


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _new_id() -> str:
    return f"{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}-{secrets.token_hex(4)}"


def _fail(e: AzureError) -> HTTPException:
    log.warning("community storage error: %s", type(e).__name__)
    return HTTPException(502, tr("社区服务暂时出错，请稍后再试", "Community service error. Please try again later"))


def _require(email: str | None) -> str:
    if email is None:
        raise HTTPException(403, tr("求测社区需要登录后使用", "Sign in to use the community"))
    if not storage.configured():
        raise HTTPException(503, tr("求测社区尚未启用：服务器没有配置存储", "The community isn't enabled: the server has no storage configured"))
    return email.lower()


# ---- 昵称与奖励点 ----

def default_nickname(email: str) -> str:
    return "道友" + hashlib.sha256(email.lower().encode()).hexdigest()[:4]


def nickname_of(email: str) -> str:
    account, _ = accounts._read(email)
    return (account.nickname if account and account.nickname else "") or default_nickname(email)


def profile(email: str | None) -> dict:
    email = _require(email)
    account, _ = accounts._read(email)
    account = account or accounts.Account(email)
    return {
        "nickname": account.nickname or default_nickname(email),
        "points": account.points,
        "earned": account.earned,
        "coupons": account.coupons,
        "rules": {
            "reward": REWARD_POINTS, "min_stars": MIN_REWARD_STARS, "max_open": MAX_OPEN_POSTS,
            "points_per_10": POINTS_PER_10_PERCENT, "discounts": list(DISCOUNTS),
        },
    }


def set_nickname(email: str | None, nickname: str) -> dict:
    email = _require(email)
    nickname = nickname.strip()
    if not NICKNAME.fullmatch(nickname):
        raise HTTPException(422, tr("昵称 2～16 个字，不能含 @、空格或尖括号", "Nicknames are 2–16 characters, without @, spaces or angle brackets"))

    def change(a: accounts.Account):
        a.nickname = nickname

    accounts._update(email, change)
    return profile(email)


def redeem(email: str | None, percent: int) -> dict:
    """用奖励点换一张高级版折扣券。"""
    email = _require(email)
    if percent not in DISCOUNTS:
        raise HTTPException(422, tr(f"折扣只能是 {'、'.join(f'{d}%' for d in DISCOUNTS)}", f"The discount must be one of {', '.join(f'{d}%' for d in DISCOUNTS)}"))
    cost = percent // 10 * POINTS_PER_10_PERCENT

    def take(a: accounts.Account):
        if a.points < cost:
            raise HTTPException(409, tr(f"奖励点不够：{percent}% 折扣需要 {cost} 点，你有 {a.points} 点", f"Not enough points: a {percent}% discount needs {cost} points, you have {a.points}"))
        a.points -= cost
        a.coupons.append({
            "id": secrets.token_hex(4), "percent": percent, "points": cost, "plan": "premium",
            "created": _now(), "used": False, "used_at": "",
        })

    accounts._update(email, take)
    return profile(email)


def use_coupon(email: str, coupon_id: str) -> None:
    """管理员给用户升级高级版时，把折扣券标为已用。"""

    def change(a: accounts.Account):
        for c in a.coupons:
            if c.get("id") == coupon_id:
                if c.get("used"):
                    raise HTTPException(409, tr("这张券已经用过", "This coupon has already been used"))
                c["used"], c["used_at"] = True, _now()
                return
        raise HTTPException(404, tr("没有这张券", "No such coupon"))

    if accounts._read(email)[0] is None:
        raise HTTPException(404, tr("没有这个账户", "No such account"))
    accounts._update(email, change)


def _credit(email: str, key: str, points: int) -> None:
    """给 email 记 points 点；同一个 key 只记一次。"""

    def change(a: accounts.Account):
        if key in a.rewards:
            return
        a.rewards.append(key)
        a.points += points
        a.earned += points

    accounts._update(email, change)


# ---- 帖子存取 ----

def _name(post_id: str) -> str:
    return f"{POSTS}{post_id}.json"


def _read(post_id: str) -> tuple[dict, str]:
    if not re.fullmatch(ID_PATTERN.strip("^$"), post_id):
        raise HTTPException(404, tr("没有这个求测", "No such question"))
    try:
        blob = storage.container().download_blob(_name(post_id))
        return json.loads(blob.readall()), blob.properties.etag
    except ResourceNotFoundError:
        raise HTTPException(404, tr("没有这个求测", "No such question")) from None
    except AzureError as e:
        raise _fail(e) from e


def _metadata(post: dict) -> dict:
    return {  # 元数据只能是 ASCII
        "author": quote(post["author"]),
        "nickname": quote(post["nickname"]),
        "question": quote(post["question"][:storage.QUESTION_IN_METADATA]),
        "status": post["status"],
        "answers": str(len(post["answers"])),
        "created": post["created"],
    }


def _write(post: dict, etag: str | None) -> None:
    body = json.dumps(post, ensure_ascii=False).encode()
    settings = ContentSettings(content_type="application/json")
    box = storage.container()
    if etag is None:
        try:
            box.upload_blob(_name(post["id"]), body, overwrite=False, metadata=_metadata(post), content_settings=settings)
        except ResourceNotFoundError:
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            box.upload_blob(_name(post["id"]), body, overwrite=False, metadata=_metadata(post), content_settings=settings)
    else:
        box.upload_blob(
            _name(post["id"]), body, overwrite=True, metadata=_metadata(post), content_settings=settings,
            etag=etag, match_condition=MatchConditions.IfNotModified,
        )


def _update(post_id: str, change) -> dict:
    for _ in range(5):
        post, etag = _read(post_id)
        change(post)
        try:
            _write(post, etag)
            return post
        except ResourceModifiedError:
            continue
        except AzureError as e:
            raise _fail(e) from e
    raise HTTPException(503, tr("社区服务繁忙，请稍后再试", "The community service is busy. Please try again later"))


def _summaries() -> list[dict]:
    try:
        blobs = list(storage.container().list_blobs(name_starts_with=POSTS, include=["metadata"]))
    except ResourceNotFoundError:
        return []
    except AzureError as e:
        raise _fail(e) from e
    out = []
    for b in blobs:
        post_id = b.name[len(POSTS):].removesuffix(".json")
        meta = b.metadata or {}
        if not b.name.endswith(".json") or not re.fullmatch(ID_PATTERN.strip("^$"), post_id):
            continue
        out.append({
            "id": post_id,
            "author": unquote(meta.get("author", "")),
            "nickname": unquote(meta.get("nickname", "")),
            "question": unquote(meta.get("question", "")),
            "status": meta.get("status", "open"),
            "answers": int(meta.get("answers", "0") or 0),
            "created": meta.get("created", ""),
        })
    return sorted(out, key=lambda p: p["id"], reverse=True)


# ---- 对外接口 ----

def list_posts(email: str | None, which: str) -> list[dict]:
    """which：open 待预测、closed 已结帖、mine 我发起的、answered 我预测过的（需读全文，较慢）。"""
    email = _require(email)
    posts = _summaries()
    if which == "open":
        posts = [p for p in posts if p["status"] == "open"]
    elif which == "closed":
        posts = [p for p in posts if p["status"] == "closed"]
    elif which == "mine":
        posts = [p for p in posts if p["author"] == email]
    elif which == "answered":
        posts = [p for p in posts[:200] if p["answers"] and any(a["author"] == email for a in _read(p["id"])[0]["answers"])]
    else:
        raise HTTPException(422, tr("未知的列表", "Unknown list"))
    return [{**{k: v for k, v in p.items() if k != "author"}, "mine": p["author"] == email} for p in posts[:100]]


def create(email: str | None, question: str, time: str, settings: dict) -> dict:
    email = _require(email)
    if sum(1 for p in _summaries() if p["author"] == email and p["status"] == "open") >= MAX_OPEN_POSTS:
        raise HTTPException(409, tr(f"你已有 {MAX_OPEN_POSTS} 个未结帖的求测，请先结帖再发起新的", f"You already have {MAX_OPEN_POSTS} open questions. Close one before asking another"))
    post = {
        "version": 1,
        "id": _new_id(),
        "author": email,
        "nickname": nickname_of(email),
        "created": _now(),
        "question": question,
        "time": time,
        "settings": settings,
        "status": "open",
        "closed": "",
        "answers": [],
    }
    try:
        _write(post, None)
    except AzureError as e:
        raise _fail(e) from e
    return view(post, email)


def view(post: dict, email: str) -> dict:
    """给某个用户看的帖子：去掉邮箱，标出哪些是他的。"""
    mine = post["author"] == email
    return {
        **{k: v for k, v in post.items() if k not in ("author", "answers")},
        "mine": mine,
        "admin": accounts.is_admin(email),
        "answered": any(a["author"] == email for a in post["answers"]),
        "answers": [
            {**{k: v for k, v in a.items() if k != "author"}, "mine": a["author"] == email}
            for a in post["answers"]
        ],
    }


def get(email: str | None, post_id: str) -> dict:
    email = _require(email)
    return view(_read(post_id)[0], email)


def answer(email: str | None, post_id: str, text: str) -> dict:
    email = _require(email)
    nickname = nickname_of(email)

    def add(post: dict):
        if post["status"] != "open":
            raise HTTPException(409, tr("这个求测已经结帖", "This question is closed"))
        if post["author"] == email:
            raise HTTPException(403, tr("不能预测自己的求测", "You can't answer your own question"))
        if any(a["author"] == email for a in post["answers"]):
            raise HTTPException(409, tr("你已经预测过这个求测", "You've already answered this question"))
        post["answers"].append({
            "id": secrets.token_hex(4), "author": email, "nickname": nickname, "created": _now(),
            "text": text, "stars": None, "rewarded": 0,
        })

    return view(_update(post_id, add), email)


def rate(email: str | None, post_id: str, answer_id: str, stars: int) -> dict:
    email = _require(email)

    def set_stars(post: dict):
        if post["author"] != email:
            raise HTTPException(403, tr("只有求测人可以评分", "Only the asker can rate answers"))
        if post["status"] != "open":
            raise HTTPException(409, tr("已经结帖，不能再改评分", "The question is closed; ratings can't change"))
        for a in post["answers"]:
            if a["id"] == answer_id:
                a["stars"] = stars
                return
        raise HTTPException(404, tr("没有这条预测", "No such answer"))

    return view(_update(post_id, set_stars), email)


def winners(post: dict) -> list[dict]:
    rated = [a for a in post["answers"] if a.get("stars")]
    if not rated:
        return []
    top = max(a["stars"] for a in rated)
    return [a for a in rated if a["stars"] == top] if top >= MIN_REWARD_STARS else []


def close(email: str | None, post_id: str) -> dict:
    """结帖：评分最高（且不低于 3 星）的预测各得 REWARD_POINTS 点。"""
    email = _require(email)
    post, _ = _read(post_id)
    if post["author"] != email:
        raise HTTPException(403, tr("只有求测人可以结帖", "Only the asker can close the question"))
    if post["status"] != "open":
        raise HTTPException(409, tr("已经结帖", "Already closed"))
    if post["answers"] and not any(a.get("stars") for a in post["answers"]):
        raise HTTPException(409, tr("请先给预测评分再结帖", "Rate the answers before closing"))
    # 先记点（可重复调用，不会多记），再标结帖：中途失败重试结帖即可
    for a in winners(post):
        _credit(a["author"], f"{post_id}/{a['id']}", REWARD_POINTS)
    won = {a["id"] for a in winners(post)}

    def finish(p: dict):
        if p["status"] != "open":
            return
        p["status"], p["closed"] = "closed", _now()
        for a in p["answers"]:
            a["rewarded"] = REWARD_POINTS if a["id"] in won else 0

    return view(_update(post_id, finish), email)


def delete_post(email: str | None, post_id: str) -> None:
    """求测人可删除还没人预测的帖子；管理员可删任何帖子（已发的奖励点不收回）。"""
    email = _require(email)
    post, _ = _read(post_id)
    if not accounts.is_admin(email):
        if post["author"] != email:
            raise HTTPException(403, tr("只能删除自己的求测", "You can only delete your own questions"))
        if post["answers"]:
            raise HTTPException(409, tr("已经有人预测，不能删除；可以结帖", "Someone has answered, so it can't be deleted; you can close it"))
    try:
        storage.container().delete_blob(_name(post_id))
    except ResourceNotFoundError:
        raise HTTPException(404, tr("没有这个求测", "No such question")) from None
    except AzureError as e:
        raise _fail(e) from e


def delete_answer(email: str | None, post_id: str, answer_id: str) -> dict:
    """作者可删除自己还没评分的预测；管理员可删任何预测（不当内容）。"""
    email = _require(email)

    def remove(post: dict):
        for i, a in enumerate(post["answers"]):
            if a["id"] != answer_id:
                continue
            if not accounts.is_admin(email):
                if a["author"] != email:
                    raise HTTPException(403, tr("只能删除自己的预测", "You can only delete your own answers"))
                if a.get("stars") or post["status"] != "open":
                    raise HTTPException(409, tr("已经评分或结帖，不能删除", "It has been rated or closed and can't be deleted"))
            del post["answers"][i]
            return
        raise HTTPException(404, tr("没有这条预测", "No such answer"))

    return view(_update(post_id, remove), email)
