from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from azure.core.exceptions import (
    ClientAuthenticationError, ResourceExistsError, ResourceModifiedError, ResourceNotFoundError,
    ServiceRequestError,
)
from fastapi.testclient import TestClient

from qimen import api, auth, storage
from tests.test_auth import SECRET, session_cookie

OWNER = "husunwayinc@gmail.com"
RECORD = {
    "time": "2019-05-02T09:09",
    "settings": {"longitude": -79.42, "tz": "America/Toronto"},
    "asker": {"question": "今年换工作是否顺利？" * 30, "gender": "男", "birthYear": "1984", "otherBirthYear": ""},
    "chart": {"plate": {"palaces": []}},
    "text": "## 二、用神选取\n……",
    "html": "<!DOCTYPE html><html><body><h1>报告</h1><script>alert(1)</script></body></html>",
    "title": "奇门阴盘_2019-05-02_0909_今年换工作",
}


class FakeContainer:
    """只实现 storage.py 用到的 ContainerClient 方法，行为照 Azure：容器不存在时抛 ResourceNotFoundError。"""

    def __init__(self):
        self.exists = False
        self.blobs: dict[str, tuple[bytes, dict, str]] = {}
        self.error: Exception | None = None
        self.etags: dict[str, str] = {}

    def _check(self):
        if self.error:
            raise self.error
        if not self.exists:
            raise ResourceNotFoundError("ContainerNotFound")

    def create_container(self):
        if self.exists:
            raise ResourceExistsError("ContainerAlreadyExists")
        self.exists = True

    def upload_blob(self, name, data, overwrite=False, metadata=None, content_settings=None,
                    etag=None, match_condition=None):
        self._check()
        if name in self.blobs and not overwrite:
            raise ResourceExistsError("BlobAlreadyExists")
        if match_condition is not None and self.etags.get(name) != etag:
            raise ResourceModifiedError("ConditionNotMet")
        assert all(v.isascii() for v in (metadata or {}).values())
        self.blobs[name] = (data, metadata or {}, content_settings.content_type)
        self.etags[name] = f"e{len(self.etags)}-{data.__hash__()}"

    def list_blobs(self, name_starts_with=None, include=None):
        self._check()
        now = datetime.now(timezone.utc)
        return [
            SimpleNamespace(name=n, metadata=m if include and "metadata" in include else None, creation_time=now, last_modified=now)
            for n, (_, m, _) in self.blobs.items() if n.startswith(name_starts_with)
        ]

    def download_blob(self, name):
        self._check()
        if name not in self.blobs:
            raise ResourceNotFoundError("BlobNotFound")
        return SimpleNamespace(readall=lambda: self.blobs[name][0], properties=SimpleNamespace(etag=self.etags.get(name)))

    def delete_blob(self, name):
        self._check()
        if self.blobs.pop(name, None) is None:
            raise ResourceNotFoundError("BlobNotFound")


@pytest.fixture
def box(monkeypatch):
    fake = FakeContainer()
    monkeypatch.setattr(storage, "container", lambda: fake)
    for name in ("GOOGLE_CLIENT_ID", "APPLE_CLIENT_ID", "MICROSOFT_CLIENT_ID", "ALLOWED_EMAILS", "VERCEL",
                 "AZURE_STORAGE_CONNECTION_STRING", "AZURE_STORAGE_CONTAINER"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", "qimenstore")
    monkeypatch.setenv("AZURE_STORAGE_KEY", "a2V5")
    return fake


@pytest.fixture
def client(box):
    return TestClient(api.app, base_url="https://testserver")


def login(client, monkeypatch, email=OWNER):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    client.cookies.set(auth.COOKIE, session_cookie(auth.User(email, "google")), domain="testserver.local", path="/api")


def test_save_list_load_delete(client, box, monkeypatch):
    login(client, monkeypatch)
    res = client.post("/api/records", json=RECORD)
    assert res.status_code == 200, res.text
    record_id = res.json()["id"]
    assert box.exists  # 第一次保存时自动建容器
    assert set(box.blobs) == {f"{OWNER}/{record_id}.json", f"{OWNER}/{record_id}.html"}

    second = client.post("/api/records", json=RECORD | {"asker": RECORD["asker"] | {"question": "第二问"}}).json()["id"]
    listed = client.get("/api/records").json()["records"]
    assert [r["id"] for r in listed] == sorted([record_id, second], reverse=True)
    first = next(r for r in listed if r["id"] == record_id)
    assert first["question"] == RECORD["asker"]["question"][: storage.QUESTION_IN_METADATA]
    assert first["time"] == RECORD["time"] and first["title"] == RECORD["title"]

    loaded = client.get(f"/api/records/{record_id}").json()
    assert loaded["text"] == RECORD["text"] and loaded["asker"] == RECORD["asker"] and loaded["version"] == 1
    assert "html" not in loaded and "title" not in loaded and loaded["savedAt"].endswith("Z")

    page = client.get(f"/api/records/{record_id}/html")
    assert page.text == RECORD["html"] and page.headers["content-type"].startswith("text/html")
    assert page.headers["content-security-policy"] == "sandbox"

    assert client.delete(f"/api/records/{record_id}").status_code == 200
    assert client.get(f"/api/records/{record_id}").status_code == 404
    assert client.delete(f"/api/records/{record_id}").status_code == 404
    assert [r["id"] for r in client.get("/api/records").json()["records"]] == [second]


def test_users_only_see_their_own(client, box, monkeypatch):
    login(client, monkeypatch)
    record_id = client.post("/api/records", json=RECORD).json()["id"]
    monkeypatch.setenv("ALLOWED_EMAILS", f"{OWNER}, other@x.com")
    login(client, monkeypatch, "other@x.com")
    assert client.get("/api/records").json() == {"records": []}
    assert client.get(f"/api/records/{record_id}").status_code == 404
    assert client.delete(f"/api/records/{record_id}").status_code == 404


def test_login_required_when_configured(client, monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    assert client.get("/api/records").status_code == 401
    assert client.post("/api/records", json=RECORD).status_code == 401


def test_local_without_login(client, box):
    record_id = client.post("/api/records", json=RECORD).json()["id"]
    assert f"local/{record_id}.json" in box.blobs


@pytest.mark.parametrize("path", ["../x", "20261205T130102Z-1a2b3c4d.json", "abc"])
def test_bad_ids(client, path):
    assert client.get(f"/api/records/{path}").status_code in (404, 422)


def test_empty_before_first_save(client):
    assert client.get("/api/records").json() == {"records": []}


@pytest.mark.parametrize("error, status", [
    (ClientAuthenticationError("bad key"), 503),
    (ServiceRequestError("offline"), 502),
])
def test_azure_errors(client, box, error, status):
    box.exists, box.error = True, error
    assert client.post("/api/records", json=RECORD).status_code == status
    assert client.get("/api/records").status_code == status


def test_validation(client):
    assert client.post("/api/records", json=RECORD | {"title": " "}).status_code == 422
    assert client.post("/api/records", json={k: v for k, v in RECORD.items() if k != "chart"}).status_code == 422


def test_config_and_client(monkeypatch, box):
    assert TestClient(api.app).get("/api/auth/config").json()["storage"] is True
    monkeypatch.delenv("AZURE_STORAGE_KEY")
    assert storage.configured() is False


def test_real_container_client(monkeypatch):
    """不联网，只看连接参数。"""
    monkeypatch.delenv("AZURE_STORAGE_CONNECTION_STRING", raising=False)
    monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", "qimenstore")
    monkeypatch.setenv("AZURE_STORAGE_KEY", "a2V5")
    monkeypatch.setenv("AZURE_STORAGE_CONTAINER", "records")
    c = storage.container()
    assert c.url == "https://qimenstore.blob.core.windows.net/records"
    assert c.credential.account_name == "qimenstore"

    monkeypatch.setenv(
        "AZURE_STORAGE_CONNECTION_STRING",
        "DefaultEndpointsProtocol=https;AccountName=other;AccountKey=a2V5;EndpointSuffix=core.windows.net",
    )
    assert storage.container().url == "https://other.blob.core.windows.net/records"

    for name in ("AZURE_STORAGE_CONNECTION_STRING", "AZURE_STORAGE_KEY"):
        monkeypatch.delenv(name)
    with pytest.raises(storage.HTTPException) as e:
        storage.container()
    assert e.value.status_code == 503


def test_account_misconfiguration(monkeypatch):
    """常见误填：账户名一栏贴了连接字符串或网址。"""
    monkeypatch.delenv("AZURE_STORAGE_CONNECTION_STRING", raising=False)
    monkeypatch.setenv("AZURE_STORAGE_CONTAINER", "records")
    monkeypatch.setenv("AZURE_STORAGE_KEY", "a2V5")
    monkeypatch.setenv(
        "AZURE_STORAGE_ACCOUNT",
        "DefaultEndpointsProtocol=https;AccountName=pasted;AccountKey=a2V5;EndpointSuffix=core.windows.net",
    )
    assert storage.container().url == "https://pasted.blob.core.windows.net/records"

    monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", "https://qimenstore.blob.core.windows.net/")
    assert storage.container().url == "https://qimenstore.blob.core.windows.net/records"

    for bad in ("Qimen Store", "ab", "AccountName=x;garbage"):
        monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", bad)
        with pytest.raises(storage.HTTPException) as e:
            storage.container()
        assert e.value.status_code == 503


def test_azure_request_logging_is_quiet():
    import logging
    assert not logging.getLogger("azure.core.pipeline.policies.http_logging_policy").isEnabledFor(logging.INFO)
