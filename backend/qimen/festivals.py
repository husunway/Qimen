"""宗教节日资料：管理员在管理页加入节日的名字、仪轨和简介，万年历上显示。

- 全部存在 Azure Blob Storage 的一个文件 _festivals.json（与历史记录同一容器），改动用 ETag，
  两个管理员同时编辑不会互相覆盖。
- 名字与历法库里的节日同名时（如“释迦牟尼佛圣诞”），资料附在那个节日上；
  另填了农历月、日时，即使历法库没有这个节日，也会在那天显示。
"""

import json
import logging
import secrets
from datetime import datetime, timezone
from typing import Annotated, Literal

from azure.core import MatchConditions
from azure.core.exceptions import AzureError, ResourceExistsError, ResourceModifiedError, ResourceNotFoundError
from azure.storage.blob import ContentSettings
from fastapi import HTTPException
from pydantic import BaseModel, Field, StringConstraints, model_validator

from . import storage
from .i18n import tr

log = logging.getLogger(__name__)

BLOB = "_festivals.json"
MAX_ITEMS = 500
ID_PATTERN = r"^[0-9a-f]{8}$"

Religion = Literal["buddhist", "taoist", "confucian", "other"]
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=3000)]


class FestivalIn(BaseModel):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=40)]
    religion: Religion
    # 农历日期，可不填；填了就要月、日都填
    month: Annotated[int, Field(ge=1, le=12)] | None = None
    day: Annotated[int, Field(ge=1, le=30)] | None = None
    ritual: Text = ""
    intro: Text = ""
    # 英文版用；空着时保存前由 AI 翻译（见 api.py）
    name_en: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = ""
    ritual_en: Text = ""
    intro_en: Text = ""

    def missing_english(self) -> bool:
        """有中文没英文的栏"""
        return bool(
            (self.name and not self.name_en)
            or (self.intro and not self.intro_en)
            or (self.ritual and not self.ritual_en)
        )

    @model_validator(mode="after")
    def _date_pair(self):
        if (self.month is None) != (self.day is None):
            raise ValueError("month and day go together")
        if not (self.ritual or self.intro):
            raise ValueError("ritual or intro is required")
        return self


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def _fail(e: AzureError) -> HTTPException:
    log.warning("festival storage error: %s", type(e).__name__)
    return HTTPException(502, tr("节日资料服务暂时出错，请稍后再试", "Festival notes service error. Please try again later"))


def _read() -> tuple[list[dict], str | None]:
    try:
        blob = storage.container().download_blob(BLOB)
        return json.loads(blob.readall()).get("festivals", []), blob.properties.etag
    except ResourceNotFoundError:
        return [], None
    except AzureError as e:
        raise _fail(e) from e


def _write(items: list[dict], etag: str | None) -> None:
    body = json.dumps({"festivals": items}, ensure_ascii=False).encode()
    settings = ContentSettings(content_type="application/json")
    box = storage.container()
    if etag is None:
        try:
            box.upload_blob(BLOB, body, overwrite=False, content_settings=settings)
        except ResourceNotFoundError:  # 容器还没建
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            box.upload_blob(BLOB, body, overwrite=False, content_settings=settings)
    else:
        box.upload_blob(
            BLOB, body, overwrite=True, content_settings=settings,
            etag=etag, match_condition=MatchConditions.IfNotModified,
        )


def _update(change) -> dict | None:
    """读出全部资料，change(items) 改完写回；并发冲突时重试。返回 change 的结果。"""
    for _ in range(5):
        items, etag = _read()
        result = change(items)
        try:
            _write(items, etag)
            return result
        except (ResourceExistsError, ResourceModifiedError):
            continue
        except AzureError as e:
            raise _fail(e) from e
    raise HTTPException(503, tr("节日资料服务繁忙，请稍后再试", "The festival notes service is busy. Please try again later"))


def _sorted(items: list[dict]) -> list[dict]:
    return sorted(items, key=lambda f: (f.get("month") or 13, f.get("day") or 31, f["name"]))


def list_all() -> list[dict]:
    """没配置存储时返回空表（万年历照常显示历法库的节日）"""
    if not storage.configured():
        return []
    # 加英文栏以前存的资料没有这几个字段，补成空字符串，前端不用分辨“没有”和“空”
    return _sorted([{**dict.fromkeys(ENGLISH_FIELDS, ""), **f} for f in _read()[0]])


def _check_name(items: list[dict], name: str, skip_id: str | None = None) -> None:
    if any(f["name"] == name and f["id"] != skip_id for f in items):
        raise HTTPException(409, tr(f"已经有“{name}”的资料了，请直接编辑它", f"There's already an entry for {name}. Edit that one instead"))


def create(body: FestivalIn, editor: str) -> dict:
    storage.container()  # 存储没配置时直接 503

    def change(items: list[dict]) -> dict:
        _check_name(items, body.name)
        if len(items) >= MAX_ITEMS:
            raise HTTPException(422, tr(f"最多 {MAX_ITEMS} 条节日资料", f"At most {MAX_ITEMS} festival entries"))
        item = {"id": secrets.token_hex(4), **body.model_dump(), "updated": _now(), "editor": editor}
        items.append(item)
        return item

    return _update(change)


def update(festival_id: str, body: FestivalIn, editor: str) -> dict:
    storage.container()

    def change(items: list[dict]) -> dict:
        for i, f in enumerate(items):
            if f["id"] == festival_id:
                _check_name(items, body.name, festival_id)
                items[i] = {"id": festival_id, **body.model_dump(), "updated": _now(), "editor": editor}
                return items[i]
        raise HTTPException(404, tr("没有这条节日资料", "No such festival entry"))

    return _update(change)


ENGLISH_FIELDS = ("name_en", "intro_en", "ritual_en")


def set_english(festival_id: str, english: dict, updated: str) -> None:
    """后台补译用：只填还空着的英文栏，不改编辑人和时间；资料在翻译期间被改过（updated 变了）就不写"""

    def change(items: list[dict]) -> None:
        for f in items:
            if f["id"] == festival_id and f.get("updated") == updated:
                for k in ENGLISH_FIELDS:
                    if not f.get(k) and english.get(k):
                        f[k] = english[k]

    _update(change)


def remove(festival_id: str) -> None:
    storage.container()

    def change(items: list[dict]) -> None:
        before = len(items)
        items[:] = [f for f in items if f["id"] != festival_id]
        if len(items) == before:
            raise HTTPException(404, tr("没有这条节日资料", "No such festival entry"))

    _update(change)


def public(item: dict) -> dict:
    """给普通用户看的：不含编辑人邮箱"""
    return {k: v for k, v in item.items() if k != "editor"}
