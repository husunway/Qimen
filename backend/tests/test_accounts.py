"""订阅额度与管理员接口。存储用 test_storage 的假容器，AI 用 test_analysis 的假模型。"""

import pytest

from qimen import accounts, auth
from tests.test_analysis import FakeStream, post  # noqa: F401  （post 是 fixture）
from tests.test_storage import RECORD, box, client, login  # noqa: F401
from tests.test_auth import SECRET, session_cookie

ADMIN = accounts.ADMIN_EMAIL
MEMBER = "member@x.com"


@pytest.fixture(autouse=True)
def fresh_cache():
    accounts._cache.clear()
    yield
    accounts._cache.clear()


def as_member(client, monkeypatch, email=MEMBER):
    monkeypatch.setenv("ALLOWED_EMAILS", email)
    login(client, monkeypatch, email)


def test_plans():
    assert {k: (p.ai, p.records) for k, p in accounts.PLANS.items()} == {
        "free": (3, 3), "standard": (30, 30), "premium": (300, 300),
    }


def test_member_starts_on_free_plan(client, box, monkeypatch):
    as_member(client, monkeypatch)
    me = client.get("/api/account").json()
    assert (me["plan"], me["plan_name"], me["ai_limit"], me["records_limit"], me["admin"]) == ("free", "免费版", 3, 3, False)
    assert me["ai_used"] == 0 and me["records_used"] == 0


def test_free_plan_stores_at_most_three(client, box, monkeypatch):
    as_member(client, monkeypatch)
    ids = [client.post("/api/records", json=RECORD).json()["id"] for _ in range(3)]
    res = client.post("/api/records", json=RECORD)
    assert res.status_code == 403 and "最多存 3 条" in res.json()["detail"]
    client.delete(f"/api/records/{ids[0]}")
    assert client.post("/api/records", json=RECORD).status_code == 200
    assert client.get("/api/account").json()["records_used"] == 3


def test_ai_quota_counts_only_finished_analyses(post, box, monkeypatch):  # noqa: F811
    for name in ("AZURE_STORAGE_CONNECTION_STRING", "AZURE_STORAGE_CONTAINER"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", "qimenstore")
    monkeypatch.setenv("AZURE_STORAGE_KEY", "a2V5")
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    monkeypatch.setenv("ALLOWED_EMAILS", MEMBER)
    cookie = {auth.COOKIE: session_cookie(auth.User(MEMBER, "google"))}

    res, events = post(FakeStream(["半"], error=RuntimeError("boom")), cookies=cookie)
    assert events[-1]["type"] == "error"
    assert accounts.status(MEMBER).ai_used == 0  # 失败的不算

    for _ in range(3):
        res, events = post(FakeStream(["好"]), cookies=cookie)
        assert events[-1] == {"type": "done"}
    assert accounts.status(MEMBER).ai_used == 3

    calls = len(post.calls)
    res, _ = post(FakeStream(["好"]), cookies=cookie)
    assert res.status_code == 429 and "本月 3 次" in res.json()["detail"]
    assert len(post.calls) == calls  # 用完了就不调用 AI

    accounts.set_plan(MEMBER, "standard")
    res, events = post(FakeStream(["好"]), cookies=cookie)
    assert events[-1] == {"type": "done"} and accounts.status(MEMBER).ai_used == 4

    # 到了下个月重新计数
    monkeypatch.setattr(accounts, "this_month", lambda: "2099-01")
    assert accounts.status(MEMBER).ai_used == 0


def test_admin_is_unlimited(client, box, monkeypatch):
    login(client, monkeypatch, ADMIN)
    me = client.get("/api/account").json()
    assert me["admin"] and me["ai_limit"] is None and me["records_limit"] is None
    for _ in range(4):
        assert client.post("/api/records", json=RECORD).status_code == 200


def test_only_admin_can_use_admin_pages(client, box, monkeypatch):
    as_member(client, monkeypatch)
    assert client.get("/api/admin/accounts").status_code == 403
    assert client.put(f"/api/admin/accounts/{MEMBER}", json={"plan": "premium"}).status_code == 403
    assert client.delete(f"/api/admin/accounts/{MEMBER}").status_code == 403
    client.cookies.clear()
    assert client.get("/api/admin/accounts").status_code == 401


def test_admin_adds_upgrades_and_removes(client, box, monkeypatch):
    monkeypatch.delenv("ALLOWED_EMAILS", raising=False)
    login(client, monkeypatch, ADMIN)
    new = "New@Example.com"
    assert not accounts.allowed(new)

    assert client.put(f"/api/admin/accounts/{new}", json={"plan": "standard", "note": "已付款"}).status_code == 200
    assert accounts.allowed(new)  # 加进来就能登录了
    rows = client.get("/api/admin/accounts").json()
    assert rows["plans"]["premium"] == {"name": "高级版", "ai": 300, "records": 300}
    [row] = rows["accounts"]
    assert (row["email"], row["plan"], row["note"], row["from_env"]) == ("new@example.com", "standard", "已付款", False)

    assert client.put(f"/api/admin/accounts/{new}", json={"plan": "premium"}).status_code == 200
    assert client.get("/api/admin/accounts").json()["accounts"][0]["plan"] == "premium"
    assert client.get("/api/admin/accounts").json()["accounts"][0]["note"] == "已付款"  # 没给备注就不改

    assert client.put(f"/api/admin/accounts/{new}", json={"plan": "gold"}).status_code == 422
    assert client.put("/api/admin/accounts/not-an-email", json={"plan": "free"}).status_code == 422
    assert client.put(f"/api/admin/accounts/{ADMIN}", json={"plan": "free"}).status_code == 422
    assert client.delete(f"/api/admin/accounts/{ADMIN}").status_code == 422

    assert client.delete(f"/api/admin/accounts/{new}").status_code == 200
    assert not accounts.allowed(new) and client.get("/api/admin/accounts").json()["accounts"] == []
    assert client.delete(f"/api/admin/accounts/{new}").status_code == 404


def test_env_members_are_listed_and_stay_allowed(client, box, monkeypatch):
    monkeypatch.setenv("ALLOWED_EMAILS", f"{MEMBER}, {ADMIN}")
    login(client, monkeypatch, ADMIN)
    [row] = client.get("/api/admin/accounts").json()["accounts"]
    assert row["email"] == MEMBER and row["from_env"] and row["plan"] == "free"


def test_concurrent_updates_retry(box, monkeypatch):
    """两个请求同时扣次数：后写的那个 ETag 过期，重读后再扣，不会丢一次。"""
    monkeypatch.setenv("AZURE_STORAGE_ACCOUNT", "qimenstore")
    monkeypatch.setenv("AZURE_STORAGE_KEY", "a2V5")
    accounts.set_plan(MEMBER, "free")
    real_read = accounts._read
    raced = []

    def racing_read(email):
        result = real_read(email)
        if not raced:
            raced.append(1)
            accounts._update(email, lambda a: setattr(a, "ai_used", 1) or setattr(a, "month", accounts.this_month()))
        return result

    monkeypatch.setattr(accounts, "_read", racing_read)
    accounts._update(MEMBER, lambda a: setattr(a, "ai_used", a.used_this_month() + 1) or setattr(a, "month", accounts.this_month()))
    monkeypatch.setattr(accounts, "_read", real_read)
    assert accounts.status(MEMBER).ai_used == 2


def test_plan_tabs_default_to_all(client, box, monkeypatch):
    as_member(client, monkeypatch)
    assert client.get("/api/account").json()["tabs"] == list(accounts.TABS)


Q = {"time": "2025-03-18T17:00", "tz": "Asia/Shanghai", "longitude": "116.41"}


def test_admin_limits_tabs_per_plan(client, box, monkeypatch):
    login(client, monkeypatch, ADMIN)
    assert client.get("/api/admin/plan-tabs").json()["tabs"]["free"] == list(accounts.TABS)
    tabs = {"free": ["learn", "yin", "calendar"], "standard": list(accounts.TABS), "premium": list(accounts.TABS)}
    res = client.put("/api/admin/plan-tabs", json={"tabs": tabs})
    assert res.status_code == 200, res.text
    assert res.json()["tabs"]["free"] == ["yin", "calendar", "learn"]  # 按固定顺序
    # 管理员自己不受限
    assert client.get("/api/account").json()["tabs"] == list(accounts.TABS)
    assert client.get("/api/yangpan", params=Q).status_code == 200

    as_member(client, monkeypatch)
    me = client.get("/api/account").json()
    assert me["tabs"] == ["yin", "calendar", "learn"]
    assert client.get("/api/yinpan", params=Q).status_code == 200
    res = client.get("/api/yangpan", params=Q)
    assert res.status_code == 403 and "阳盘" in res.json()["detail"]
    for path in ("/api/yinpan/remedies", "/api/chuxing"):
        assert client.get(path, params=Q).status_code == 403
    assert client.get("/api/records").status_code == 403
    assert client.get("/api/community/posts").status_code == 403

    accounts.set_plan(MEMBER, "standard")
    assert client.get("/api/records").status_code == 200
    assert client.get("/api/yangpan", params=Q).status_code == 200


def test_plan_tabs_validation(client, box, monkeypatch):
    login(client, monkeypatch, ADMIN)
    all_tabs = list(accounts.TABS)
    assert client.put("/api/admin/plan-tabs", json={"tabs": {"free": [], "standard": all_tabs, "premium": all_tabs}}).status_code == 422
    assert client.put("/api/admin/plan-tabs", json={"tabs": {"free": all_tabs}}).status_code == 422
    assert client.put("/api/admin/plan-tabs", json={"tabs": {"free": ["nope"], "standard": all_tabs, "premium": all_tabs}}).status_code == 422
    as_member(client, monkeypatch)
    assert client.put("/api/admin/plan-tabs", json={"tabs": {}}).status_code == 403


def test_extra_admins_from_env(client, box, monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", " Second.Admin@x.com , ")
    assert accounts.is_admin("second.admin@x.com") and accounts.is_admin(ADMIN)
    assert not accounts.is_admin(MEMBER)
    assert accounts.allowed("SECOND.ADMIN@x.com")  # 管理员总能登录
    login(client, monkeypatch, "second.admin@x.com")
    me = client.get("/api/account").json()
    assert me["admin"] and me["ai_limit"] is None
    assert client.get("/api/admin/accounts").status_code == 200
    assert "second.admin@x.com" not in [a["email"] for a in client.get("/api/admin/accounts").json()["accounts"]]
    monkeypatch.delenv("ADMIN_EMAILS")
    assert client.get("/api/admin/accounts").status_code == 401  # 不在任何名单里，连登录都不行
