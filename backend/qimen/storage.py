"""分析记录存在 Azure Blob Storage，用存储账户的访问密钥（access key）连接。

密钥只在服务器上；浏览器经 /api/records 读写，只能碰到自己账号下的记录。
每条记录两个 blob，放在 <邮箱>/ 下（本机不登录时放在 local/ 下）：
  <id>.json  载入用：时间、设置、求测人、盘、分析全文
  <id>.html  报告页，可直接打开阅读
id 形如 20261205T130102Z-1a2b3c4d，按名字倒序即最新在前。
"""

import json
import logging
import os
import re
import secrets
from datetime import datetime, timezone
from urllib.parse import quote, unquote

from azure.core.exceptions import (
    AzureError, ClientAuthenticationError, ResourceExistsError, ResourceNotFoundError,
)
from azure.storage.blob import ContainerClient, ContentSettings
from fastapi import HTTPException
from .i18n import tr

DEFAULT_CONTAINER = "qimen"
LOCAL_OWNER = "local"
ID_PATTERN = r"^\d{8}T\d{6}Z-[0-9a-f]{8}$"
QUESTION_IN_METADATA = 200  # blob 元数据总共只能 8 KB，列表里显示的问题截短
log = logging.getLogger(__name__)
ACCOUNT_NAME = re.compile(r"[a-z0-9]{3,24}")

# Azure SDK 在 INFO 级别会把每个请求的网址和请求头写进日志，配置填错时连密钥都会写进去
logging.getLogger("azure").setLevel(logging.WARNING)


def configured() -> bool:
    return bool(
        os.environ.get("AZURE_STORAGE_CONNECTION_STRING")
        or (os.environ.get("AZURE_STORAGE_ACCOUNT") and os.environ.get("AZURE_STORAGE_KEY"))
    )


def container() -> ContainerClient:
    """测试里换成内存里的假容器。"""
    name = os.environ.get("AZURE_STORAGE_CONTAINER") or DEFAULT_CONTAINER
    account = (os.environ.get("AZURE_STORAGE_ACCOUNT") or "").strip()
    key = (os.environ.get("AZURE_STORAGE_KEY") or "").strip()
    conn = (os.environ.get("AZURE_STORAGE_CONNECTION_STRING") or "").strip()
    if not conn and "AccountName=" in account:
        conn = account  # 常见误填：把门户里的整串连接字符串贴进了 AZURE_STORAGE_ACCOUNT
    if conn:
        try:
            return ContainerClient.from_connection_string(conn, name)
        except ValueError:
            raise HTTPException(503, tr("存储连接字符串格式不对，请从 Azure 门户的“访问密钥”重新复制", "The storage connection string is malformed. Copy it again from Access keys in the Azure portal")) from None
    if not (account and key):
        raise HTTPException(
            503, tr("历史记录尚未启用：服务器没有设置 AZURE_STORAGE_ACCOUNT 和 AZURE_STORAGE_KEY", "History isn't enabled: the server has no AZURE_STORAGE_ACCOUNT and AZURE_STORAGE_KEY")
        )
    # 也接受 https://<帐户名>.blob.core.windows.net 这样的网址
    account = re.sub(r"^https?://|\.blob\.core\.windows\.net.*$", "", account)
    if not ACCOUNT_NAME.fullmatch(account):
        raise HTTPException(
            503, tr("AZURE_STORAGE_ACCOUNT 应填存储帐户名（3 至 24 位小写字母和数字），不是网址或连接字符串", "AZURE_STORAGE_ACCOUNT must be the storage account name (3–24 lowercase letters and digits), not a URL or connection string")
        )
    return ContainerClient(
        f"https://{account}.blob.core.windows.net", name,
        credential={"account_name": account, "account_key": key},
    )


def owner_of(email: str | None) -> str:
    return email.lower() if email else LOCAL_OWNER


def _fail(e: AzureError) -> HTTPException:
    log.warning("azure storage error: %s: %s", type(e).__name__, str(e).splitlines()[0] if str(e) else "")
    if isinstance(e, ClientAuthenticationError):
        return HTTPException(503, tr("存储账户的访问密钥不对，请检查 AZURE_STORAGE_KEY", "The storage access key is wrong. Check AZURE_STORAGE_KEY"))
    return HTTPException(502, tr("存储服务暂时出错，请稍后再试", "Storage service error. Please try again later"))


def _upload(box: ContainerClient, name: str, data: bytes, content_type: str, metadata: dict | None = None):
    box.upload_blob(
        name, data, overwrite=False, metadata=metadata,
        content_settings=ContentSettings(content_type=content_type),
    )


def save(email: str | None, record: dict, html: str, title: str) -> dict:
    """record 不含 savedAt，这里补上；返回 {id, savedAt}。"""
    now = datetime.now(timezone.utc)
    record_id = f"{now:%Y%m%dT%H%M%SZ}-{secrets.token_hex(4)}"
    saved_at = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    prefix = f"{owner_of(email)}/{record_id}"
    question = str(record.get("asker", {}).get("question", ""))
    metadata = {  # 元数据只能是 ASCII，中文要编码
        "question": quote(question[:QUESTION_IN_METADATA]),
        "time": quote(str(record.get("time", ""))),
        "title": quote(title),
    }
    body = json.dumps({"version": 1, "savedAt": saved_at, **record}, ensure_ascii=False).encode()
    box = container()
    try:
        try:
            _upload(box, f"{prefix}.html", html.encode(), "text/html; charset=utf-8")
        except ResourceNotFoundError:  # 第一次用：容器还没建
            try:
                box.create_container()
            except ResourceExistsError:
                pass
            _upload(box, f"{prefix}.html", html.encode(), "text/html; charset=utf-8")
        # 先存报告页再存 json：列表只认 json，中途失败不会留下打不开的记录
        _upload(box, f"{prefix}.json", body, "application/json", metadata)
    except AzureError as e:
        raise _fail(e) from e
    return {"id": record_id, "savedAt": saved_at}


def _id_of(name: str) -> str | None:
    stem = name.rsplit("/", 1)[-1].removesuffix(".json")
    return stem if name.endswith(".json") and re.match(ID_PATTERN, stem) else None


def list_records(email: str | None) -> list[dict]:
    try:
        blobs = list(container().list_blobs(name_starts_with=f"{owner_of(email)}/", include=["metadata"]))
    except ResourceNotFoundError:
        return []  # 容器还没建，就是还没存过
    except AzureError as e:
        raise _fail(e) from e
    records = []
    for blob in blobs:
        if not (record_id := _id_of(blob.name)):
            continue
        meta = blob.metadata or {}
        created = blob.creation_time or blob.last_modified
        records.append({
            "id": record_id,
            "question": unquote(meta.get("question", "")),
            "time": unquote(meta.get("time", "")),
            "title": unquote(meta.get("title", "")),
            "savedAt": created.isoformat().replace("+00:00", "Z") if created else "",
        })
    return sorted(records, key=lambda r: r["id"], reverse=True)


def _read(email: str | None, record_id: str, ext: str) -> bytes:
    if not re.match(ID_PATTERN, record_id):
        raise HTTPException(404, tr("没有这条记录", "No such record"))
    try:
        return container().download_blob(f"{owner_of(email)}/{record_id}.{ext}").readall()
    except ResourceNotFoundError:
        raise HTTPException(404, tr("没有这条记录", "No such record")) from None
    except AzureError as e:
        raise _fail(e) from e


def load(email: str | None, record_id: str) -> dict:
    return json.loads(_read(email, record_id, "json"))


def load_html(email: str | None, record_id: str) -> str:
    return _read(email, record_id, "html").decode()


def delete(email: str | None, record_id: str) -> None:
    if not re.match(ID_PATTERN, record_id):
        raise HTTPException(404, tr("没有这条记录", "No such record"))
    box = container()
    found = False
    for ext in ("json", "html"):  # 先删 json，列表里立刻消失
        try:
            box.delete_blob(f"{owner_of(email)}/{record_id}.{ext}")
            found = True
        except ResourceNotFoundError:
            pass
        except AzureError as e:
            raise _fail(e) from e
    if not found:
        raise HTTPException(404, tr("没有这条记录", "No such record"))
