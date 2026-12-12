"""宗教节日资料：管理员增改删，登录用户读取，不泄露编辑人邮箱。存储用 test_storage 的假容器。"""

import pytest

from qimen import accounts, festivals
from tests.test_storage import box, client, login  # noqa: F401

ADMIN = accounts.ADMIN_EMAIL
USER = "alice@x.com"
NOTE = {
    "name": "释迦牟尼佛圣诞",
    "religion": "buddhist",
    "month": 4,
    "day": 8,
    "ritual": "浴佛：以香汤灌洗佛像，供花供果，诵经。",
    "intro": "纪念释迦牟尼佛诞生，又称浴佛节。",
}


@pytest.fixture(autouse=True)
def fresh_cache():
    accounts._cache.clear()
    yield
    accounts._cache.clear()


@pytest.fixture
def act(client, monkeypatch):
    monkeypatch.setenv("ALLOWED_EMAILS", USER)

    def switch(email):
        login(client, monkeypatch, email)
        return client

    return switch


def test_admin_adds_edits_and_removes(act, box):
    r = act(ADMIN).post("/api/admin/festivals", json=NOTE)
    assert r.status_code == 200, r.text
    item = r.json()
    assert item["name"] == NOTE["name"] and item["editor"] == ADMIN and len(item["id"]) == 8
    assert festivals.BLOB in box.blobs

    # 普通用户能读，但看不到编辑人邮箱
    listed = act(USER).get("/api/festivals")
    assert listed.status_code == 200
    assert listed.json()["festivals"][0]["intro"] == NOTE["intro"]
    assert "@" not in listed.text

    # 只有一个日期的节日；同名不能重复加
    assert act(ADMIN).post("/api/admin/festivals", json=NOTE).status_code == 409
    other = act(ADMIN).post("/api/admin/festivals", json={**NOTE, "name": "腊八", "month": None, "day": None}).json()
    names = [f["name"] for f in act(USER).get("/api/festivals").json()["festivals"]]
    assert names == ["释迦牟尼佛圣诞", "腊八"]  # 有日期的在前，按农历排序

    edited = act(ADMIN).put(f"/api/admin/festivals/{item['id']}", json={**NOTE, "intro": "新的简介"}).json()
    assert edited["intro"] == "新的简介" and edited["id"] == item["id"]
    assert act(ADMIN).put(f"/api/admin/festivals/{item['id']}", json={**NOTE, "name": "腊八"}).status_code == 409
    assert act(ADMIN).put("/api/admin/festivals/deadbeef", json=NOTE).status_code == 404

    assert act(ADMIN).delete(f"/api/admin/festivals/{other['id']}").json() == {"ok": True}
    assert act(ADMIN).delete(f"/api/admin/festivals/{other['id']}").status_code == 404
    assert [f["name"] for f in act(USER).get("/api/festivals").json()["festivals"]] == ["释迦牟尼佛圣诞"]


def test_only_admin_can_edit(act, box):
    assert act(USER).post("/api/admin/festivals", json=NOTE).status_code == 403
    assert act(USER).get("/api/admin/festivals").status_code == 403
    item = act(ADMIN).post("/api/admin/festivals", json=NOTE).json()
    assert act(USER).put(f"/api/admin/festivals/{item['id']}", json=NOTE).status_code == 403
    assert act(USER).delete(f"/api/admin/festivals/{item['id']}").status_code == 403


@pytest.mark.parametrize("change", [
    {"month": 4, "day": None},  # 月、日要一起填
    {"month": 13},
    {"day": 31},
    {"religion": "islam"},
    {"name": "x"},
    {"ritual": "", "intro": ""},  # 至少要有仪轨或简介
    {"intro": "长" * 3001},
])
def test_validation(act, box, change):
    assert act(ADMIN).post("/api/admin/festivals", json={**NOTE, **change}).status_code == 422


def test_without_storage_lists_nothing(act, box, monkeypatch):
    act(USER)
    monkeypatch.delenv("AZURE_STORAGE_ACCOUNT")
    monkeypatch.delenv("AZURE_STORAGE_KEY")
    assert act(USER).get("/api/festivals").json() == {"festivals": []}


def test_requires_login(act, client, box):
    act(USER)  # 打开登录
    client.cookies.clear()
    assert client.get("/api/festivals").status_code == 401


def test_old_entries_get_empty_english_fields(monkeypatch):
    """加英文栏以前存的资料没有英文字段；列出来时补成空字符串，前端不会读到 undefined"""
    from qimen import festivals

    old = {"id": "a", "name": "太乙救苦天尊圣诞", "religion": "taoist", "month": 11, "day": 11, "intro": "简介", "ritual": "仪轨", "updated": "t"}
    monkeypatch.setattr(festivals.storage, "configured", lambda: True)
    monkeypatch.setattr(festivals, "_read", lambda: ([dict(old)], "etag"))
    [item] = festivals.list_all()
    assert (item["name_en"], item["intro_en"], item["ritual_en"]) == ("", "", "")
    assert item["intro"] == "简介"
