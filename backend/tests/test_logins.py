"""登录记录：每次登录尝试都记下，管理员能看最近 14 天的。存储用 test_storage 的假容器。"""

from datetime import datetime, timedelta, timezone

import pytest
from azure.core.exceptions import ServiceRequestError
from fastapi.testclient import TestClient

from qimen import accounts, api, auth, logins
from tests.test_auth import KEY, OTHER_KEY, SECRET, id_token
from tests.test_storage import box, login  # noqa: F401

MEMBER = "member@x.com"


@pytest.fixture
def client(box, monkeypatch):  # noqa: F811
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "g-cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    monkeypatch.setattr(auth, "signing_key", lambda provider, token: KEY.public_key())
    accounts._cache.clear()
    yield TestClient(api.app, base_url="https://testserver", headers={"user-agent": "TestBrowser/1.0"})
    accounts._cache.clear()


def sign_in(client, token, provider="google"):
    return client.post("/api/auth/session", json={"provider": provider, "id_token": token},
                       headers={"x-forwarded-for": "203.0.113.7, 10.0.0.1"})


def attempts(client, monkeypatch):
    login(client, monkeypatch, accounts.ADMIN_EMAIL)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "g-cid")
    res = client.get("/api/admin/logins")
    assert res.status_code == 200, res.text
    assert res.json()["days"] == 14
    return res.json()["attempts"]


def test_records_success_and_refusals(client, box, monkeypatch):  # noqa: F811
    monkeypatch.setenv("ALLOWED_EMAILS", MEMBER)
    assert sign_in(client, id_token("google", email=MEMBER)).status_code == 200
    assert sign_in(client, id_token("google", email="stranger@x.com")).status_code == 403
    assert sign_in(client, id_token("google", email="raw@x.com", email_verified=False)).status_code == 403
    assert sign_in(client, id_token("google", key=OTHER_KEY, email="forged@x.com")).status_code == 401
    assert sign_in(client, id_token("google", email=MEMBER), provider="apple").status_code == 400

    got = attempts(client, monkeypatch)
    assert [(a["email"], a["ok"], a["reason"], a["email_checked"]) for a in got] == [
        (MEMBER, False, "unsupported", False),
        ("forged@x.com", False, "invalid", False),  # 签名不对：邮箱仅供参考
        ("raw@x.com", False, "unverified", True),
        ("stranger@x.com", False, "not_allowed", True),
        (MEMBER, True, "", True),
    ]
    first = got[-1]
    assert (first["provider"], first["via"], first["ip"], first["agent"]) == ("google", "web", "203.0.113.7", "TestBrowser/1.0")


def test_only_admin_can_read(client, box, monkeypatch):  # noqa: F811
    assert client.get("/api/admin/logins").status_code == 401
    monkeypatch.setenv("ALLOWED_EMAILS", MEMBER)
    login(client, monkeypatch, MEMBER)
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "g-cid")
    assert client.get("/api/admin/logins").status_code == 403


def test_old_attempts_are_pruned(client, box, monkeypatch):  # noqa: F811
    old = datetime.now(timezone.utc) - timedelta(days=15)
    box.exists = True
    box.blobs[f"{logins.PREFIX}{old:%Y%m%dT%H%M%SZ}-00000000"] = (b"{}", {"email": "old%40x.com", "ok": "1"}, "application/json")
    monkeypatch.setenv("ALLOWED_EMAILS", MEMBER)
    sign_in(client, id_token("google", email=MEMBER))
    assert [a["email"] for a in attempts(client, monkeypatch)] == [MEMBER]
    assert not any("old" in str(m) for _, m, _ in box.blobs.values())


def test_storage_failure_does_not_block_sign_in(client, box, monkeypatch):  # noqa: F811
    monkeypatch.setenv("ALLOWED_EMAILS", MEMBER)
    monkeypatch.setattr(accounts, "ensure", lambda email: None)
    box.error = ServiceRequestError("down")
    assert sign_in(client, id_token("google", email=MEMBER)).status_code == 200
