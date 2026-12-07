"""求测社区：发帖、预测、评分、结帖发奖励点、兑换折扣券。存储用 test_storage 的假容器。"""

import pytest

from qimen import accounts, community
from tests.test_storage import box, client, login  # noqa: F401

ADMIN = accounts.ADMIN_EMAIL
ASKER, ALICE, BOB = "asker@x.com", "alice@x.com", "bob@x.com"
POST = {
    "question": "这次面试能否通过？",
    "time": "2026-03-01T10:30",
    "settings": {"dayStart": "23", "yearBy": "lichun", "trueSolar": True, "city": "多伦多",
                 "longitude": "-79.38", "tz": "America/Toronto", "yangMethod": "chaibu"},
}
ANSWER = "开门落乾宫，值符生门，面试可以通过。"


@pytest.fixture(autouse=True)
def fresh_cache():
    accounts._cache.clear()
    yield
    accounts._cache.clear()


@pytest.fixture
def act(client, monkeypatch):
    """act(email) 切换到该用户登录"""
    monkeypatch.setenv("ALLOWED_EMAILS", ",".join([ASKER, ALICE, BOB]))

    def switch(email):
        login(client, monkeypatch, email)
        return client

    return switch


def new_post(act, **change):
    r = act(ASKER).post("/api/community/posts", json={**POST, **change})
    assert r.status_code == 200, r.text
    return r.json()


def answer(act, email, post_id, text=ANSWER):
    return act(email).post(f"/api/community/posts/{post_id}/answers", json={"text": text})


def points(act, email):
    return act(email).get("/api/community/profile").json()["points"]


def test_full_flow_rewards_top_answers(act, box):
    post = new_post(act)
    assert post["mine"] and post["status"] == "open" and "author" not in post
    pid = post["id"]

    a = answer(act, ALICE, pid).json()["answers"][0]
    b = answer(act, BOB, pid, "伤门当道，难成，宜再准备。").json()["answers"][1]

    # 其他人看到的列表和帖子里都没有邮箱
    listed = act(BOB).get("/api/community/posts").json()["posts"]
    assert [p["id"] for p in listed] == [pid] and listed[0]["answers"] == 2 and not listed[0]["mine"]
    body = act(BOB).get(f"/api/community/posts/{pid}").text
    assert "@x.com" not in body
    assert act(ALICE).get("/api/community/posts?which=answered").json()["posts"][0]["id"] == pid

    # 结帖前要先评分
    assert act(ASKER).post(f"/api/community/posts/{pid}/close").status_code == 409
    assert act(ALICE).put(f"/api/community/posts/{pid}/answers/{a['id']}/stars", json={"stars": 5}).status_code == 403
    act(ASKER).put(f"/api/community/posts/{pid}/answers/{a['id']}/stars", json={"stars": 5})
    act(ASKER).put(f"/api/community/posts/{pid}/answers/{b['id']}/stars", json={"stars": 2})
    closed = act(ASKER).post(f"/api/community/posts/{pid}/close").json()
    assert closed["status"] == "closed"
    assert [x["rewarded"] for x in closed["answers"]] == [community.REWARD_POINTS, 0]

    assert points(act, ALICE) == community.REWARD_POINTS and points(act, BOB) == 0
    # 结帖后不能再回答、评分、重复结帖
    assert act(ASKER).post(f"/api/community/posts/{pid}/close").status_code == 409
    assert act(ASKER).put(f"/api/community/posts/{pid}/answers/{b['id']}/stars", json={"stars": 5}).status_code == 409
    assert act(BOB).get("/api/community/posts?which=closed").json()["posts"][0]["id"] == pid
    assert act(BOB).get("/api/community/posts").json()["posts"] == []


def test_ties_share_and_low_scores_get_nothing(act):
    pid = new_post(act)["id"]
    ids = [answer(act, e, pid).json()["answers"][-1]["id"] for e in (ALICE, BOB)]
    for i in ids:
        act(ASKER).put(f"/api/community/posts/{pid}/answers/{i}/stars", json={"stars": 4})
    act(ASKER).post(f"/api/community/posts/{pid}/close")
    assert points(act, ALICE) == points(act, BOB) == community.REWARD_POINTS

    pid = new_post(act)["id"]
    i = answer(act, ALICE, pid).json()["answers"][0]["id"]
    act(ASKER).put(f"/api/community/posts/{pid}/answers/{i}/stars", json={"stars": 2})
    act(ASKER).post(f"/api/community/posts/{pid}/close")
    assert points(act, ALICE) == community.REWARD_POINTS


def test_retrying_close_never_pays_twice(act):
    pid = new_post(act)["id"]
    aid = answer(act, ALICE, pid).json()["answers"][0]["id"]
    act(ASKER).put(f"/api/community/posts/{pid}/answers/{aid}/stars", json={"stars": 5})
    post, _ = community._read(pid)
    # 模拟：第一次结帖已记点，但没来得及把帖子标为已结
    community._credit(ALICE, f"{pid}/{aid}", community.REWARD_POINTS)
    assert community.winners(post)[0]["id"] == aid
    act(ASKER).post(f"/api/community/posts/{pid}/close")
    assert points(act, ALICE) == community.REWARD_POINTS


def test_answer_rules(act):
    pid = new_post(act)["id"]
    assert answer(act, ASKER, pid).status_code == 403  # 不能答自己的
    assert answer(act, ALICE, pid).status_code == 200
    assert answer(act, ALICE, pid).status_code == 409  # 每人一次
    assert answer(act, BOB, pid, "太短").status_code == 422
    assert act(BOB).get("/api/community/posts/20260101T000000Z-zzzz").status_code in (404, 422)


def test_close_without_answers_and_delete(act):
    pid = new_post(act)["id"]
    assert act(ALICE).delete(f"/api/community/posts/{pid}").status_code == 403
    assert act(ASKER).delete(f"/api/community/posts/{pid}").json() == {"ok": True}
    assert act(ASKER).get(f"/api/community/posts/{pid}").status_code == 404

    pid = new_post(act)["id"]
    aid = answer(act, ALICE, pid).json()["answers"][0]["id"]
    assert act(ASKER).delete(f"/api/community/posts/{pid}").status_code == 409
    assert act(BOB).delete(f"/api/community/posts/{pid}/answers/{aid}").status_code == 403
    assert act(ALICE).delete(f"/api/community/posts/{pid}/answers/{aid}").json()["answers"] == []
    assert act(ASKER).post(f"/api/community/posts/{pid}/close").json()["status"] == "closed"


def test_admin_moderates(act):
    pid = new_post(act)["id"]
    aid = answer(act, ALICE, pid).json()["answers"][0]["id"]
    act(ASKER).put(f"/api/community/posts/{pid}/answers/{aid}/stars", json={"stars": 3})
    assert act(ALICE).delete(f"/api/community/posts/{pid}/answers/{aid}").status_code == 409
    assert act(ADMIN).get(f"/api/community/posts/{pid}").json()["admin"]
    assert act(ADMIN).delete(f"/api/community/posts/{pid}/answers/{aid}").json()["answers"] == []
    assert act(ADMIN).delete(f"/api/community/posts/{pid}").status_code == 200


def test_open_post_limit(act):
    for _ in range(community.MAX_OPEN_POSTS):
        new_post(act)
    assert act(ASKER).post("/api/community/posts", json=POST).status_code == 409
    assert len(act(ASKER).get("/api/community/posts?which=mine").json()["posts"]) == community.MAX_OPEN_POSTS


@pytest.mark.parametrize("change", [
    {"question": "短"},
    {"time": "2026-03-01 10:30"},
    {"time": "1800-03-01T10:30"},
    {"settings": {**POST["settings"], "longitude": ""}},
    {"settings": {**POST["settings"], "tz": "Mars/Base"}},
])
def test_post_validation(act, change):
    assert act(ASKER).post("/api/community/posts", json={**POST, **change}).status_code == 422


def test_nickname(act):
    me = act(ALICE).get("/api/community/profile").json()
    assert me["nickname"] == community.default_nickname(ALICE) and me["nickname"].startswith("道友")
    assert act(ALICE).put("/api/community/profile", json={"nickname": "a@b"}).status_code == 422
    assert act(ALICE).put("/api/community/profile", json={"nickname": "紫微斗客"}).json()["nickname"] == "紫微斗客"
    pid = new_post(act)["id"]
    assert answer(act, ALICE, pid).json()["answers"][0]["nickname"] == "紫微斗客"


def test_redeem_and_admin_marks_coupon_used(act, client, monkeypatch):
    community._credit(ALICE, "seed", 250)
    assert act(ALICE).post("/api/community/redeem", json={"percent": 30}).status_code == 409
    assert act(ALICE).post("/api/community/redeem", json={"percent": 15}).status_code == 422
    me = act(ALICE).post("/api/community/redeem", json={"percent": 20}).json()
    assert me["points"] == 50 and me["coupons"][0]["percent"] == 20 and not me["coupons"][0]["used"]
    cid = me["coupons"][0]["id"]

    assert act(ALICE).post(f"/api/admin/accounts/{ALICE}/coupons/{cid}/use").status_code == 403
    rows = {r["email"]: r for r in act(ADMIN).get("/api/admin/accounts").json()["accounts"]}
    assert rows[ALICE]["points"] == 50 and rows[ALICE]["coupons"][0]["id"] == cid
    assert act(ADMIN).post(f"/api/admin/accounts/{ALICE}/coupons/{cid}/use").json() == {"ok": True}
    assert act(ADMIN).post(f"/api/admin/accounts/{ALICE}/coupons/{cid}/use").status_code == 409
    assert act(ADMIN).post(f"/api/admin/accounts/{ALICE}/coupons/00000000/use").status_code == 404
    assert act(ALICE).get("/api/community/profile").json()["coupons"][0]["used"]


def test_login_required(client, monkeypatch):
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    assert client.get("/api/community/posts").status_code == 401
