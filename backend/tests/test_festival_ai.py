"""管理页 AI：起草、校对、翻译节日简介和仪轨，保存时自动补英文。用假的 Claude 客户端，不真的调用 API。"""

import json
from types import SimpleNamespace

import pytest

from qimen import accounts, analysis
from tests.test_storage import box, client, login  # noqa: F401

ADMIN = accounts.ADMIN_EMAIL
BODY = {"mode": "draft", "name": "阿弥陀佛圣诞", "religion": "buddhist", "dates": "冬月十七"}
EMPTY = {"intro": "", "ritual": "", "name_en": "", "intro_en": "", "ritual_en": ""}
REPLY = {
    "intro": "简介草稿", "ritual": "仪轨草稿",
    "name_en": "Birthday of Amitabha Buddha", "intro_en": "Intro draft", "ritual_en": "Ritual draft",
}


@pytest.fixture(autouse=True)
def fresh_cache():
    accounts._cache.clear()
    yield
    accounts._cache.clear()


@pytest.fixture
def ai(client, monkeypatch):
    """ai(reply=..., stop=...) 设定假模型的回答，返回 (发请求的函数, 收到的调用参数)"""
    calls = []
    state = {"reply": REPLY, "stop": "end_turn", "error": None}

    async def create(**kwargs):
        calls.append(kwargs)
        if state["error"]:
            raise state["error"]
        text = state["reply"] if isinstance(state["reply"], str) else json.dumps(state["reply"], ensure_ascii=False)
        return SimpleNamespace(
            model="m", stop_reason=state["stop"], content=[SimpleNamespace(type="text", text=text)],
            usage=SimpleNamespace(input_tokens=1, output_tokens=1),
        )

    fake = lambda **_: SimpleNamespace(messages=SimpleNamespace(create=create))  # noqa: E731
    monkeypatch.setattr(analysis.anthropic, "AsyncAnthropic", fake)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    for name in ("ANTHROPIC_FOUNDRY_API_KEY", "CLAUDE_MODEL"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("ALLOWED_EMAILS", "alice@x.com")
    login(client, monkeypatch, ADMIN)

    def post(body=BODY, **change):
        state.update(change)
        return client.post("/api/admin/festivals/ai", json=body)

    return post, calls


def test_draft_returns_both_languages_and_asks_for_json(ai):
    post, calls = ai
    r = post()
    assert r.status_code == 200, r.text
    assert r.json() == REPLY
    kw = calls[0]
    assert kw["output_config"]["format"]["type"] == "json_schema"
    assert set(kw["output_config"]["format"]["schema"]["required"]) == set(REPLY)
    prompt = kw["messages"][0]["content"]
    assert "阿弥陀佛圣诞" in prompt and "冬月十七" in prompt and "佛教" in prompt and "intro_en" in prompt
    assert "不要编造" in kw["system"] and "英文栏里不要出现汉字" in kw["system"]


def test_draft_builds_on_existing_text(ai):
    post, calls = ai
    post({**BODY, "intro": "已有的简介"})
    assert "已有的简介" in calls[-1]["messages"][0]["content"]


def test_polish_keeps_empty_fields_empty(ai):
    post, calls = ai
    reply = {**EMPTY, "intro": "纪念阿弥陀佛的诞辰。", "ritual": "AI 自己加的", "intro_en": "Fixed."}
    r = post({**BODY, "mode": "polish", "intro": "纪念阿弥陀佛的的诞辰", "intro_en": "Fixd."}, reply=reply)
    assert r.json() == {**EMPTY, "intro": "纪念阿弥陀佛的诞辰。", "intro_en": "Fixed."}
    prompt = calls[-1]["messages"][0]["content"]
    assert "纪念阿弥陀佛的的诞辰" in prompt and "不要改动意思" in prompt
    # 没有文字就不校对，也不调用 AI
    n = len(calls)
    assert post({**BODY, "mode": "polish"}).status_code == 422 and len(calls) == n


def test_translate_fills_only_empty_english(ai):
    post, calls = ai
    body = {**BODY, "mode": "translate", "intro": "纪念阿弥陀佛。", "ritual": "念佛。", "ritual_en": "Mine."}
    reply = {"intro": "改过的中文", "ritual": "x", "name_en": "Amitabha's Birthday", "intro_en": "Honors Amitabha.", "ritual_en": "AI's"}
    r = post(body, reply=reply)
    assert r.json() == {
        "intro": "纪念阿弥陀佛。", "ritual": "念佛。",
        "name_en": "Amitabha's Birthday", "intro_en": "Honors Amitabha.", "ritual_en": "Mine.",
    }
    assert "译成英文" in calls[-1]["messages"][0]["content"]
    # 没有中文就不翻译
    n = len(calls)
    assert post({**BODY, "mode": "translate"}).status_code == 422 and len(calls) == n


def test_saving_translates_missing_english(ai, client, box):  # noqa: F811
    _, calls = ai
    note = {"name": "阿弥陀佛圣诞", "religion": "buddhist", "month": 11, "day": 17, "intro": "纪念阿弥陀佛。", "ritual": ""}
    r = client.post("/api/admin/festivals", json=note)
    assert r.status_code == 200, r.text
    item = r.json()
    assert item["english_missing"] is False
    assert item["name_en"] == REPLY["name_en"] and item["intro_en"] == REPLY["intro_en"] and item["ritual_en"] == ""
    # 英文都有了就不再调用 AI
    n = len(calls)
    edited = client.put(f"/api/admin/festivals/{item['id']}", json={**note, **{k: item[k] for k in ("name_en", "intro_en")}})
    assert edited.json()["english_missing"] is False and len(calls) == n


def test_saving_without_ai_still_saves(ai, client, box, monkeypatch):  # noqa: F811
    _, calls = ai
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    r = client.post("/api/admin/festivals", json={"name": "腊八", "religion": "buddhist", "intro": "腊八。"})
    assert r.status_code == 200 and r.json()["english_missing"] is True and not calls


@pytest.mark.parametrize("change,status", [
    ({"reply": "不是 JSON"}, 502),
    ({"reply": {"intro": "x"}}, 502),
    ({"stop": "max_tokens"}, 502),
    ({"stop": "refusal"}, 422),
])
def test_bad_answers(ai, change, status):
    post, _ = ai
    assert post(**change).status_code == status


def test_api_errors_become_messages(ai):
    import anthropic
    import httpx

    post, _ = ai
    req = httpx.Request("POST", "https://api.anthropic.com/v1/messages")
    r = post(error=anthropic.RateLimitError("busy", response=httpx.Response(429, request=req), body=None))
    assert r.status_code == 429 and "繁忙" in r.json()["detail"]


def test_admin_only_and_needs_key(ai, client, monkeypatch):
    post, calls = ai
    login(client, monkeypatch, "alice@x.com")
    assert post().status_code == 403
    login(client, monkeypatch, ADMIN)
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    assert post().status_code == 503
    assert post({**BODY, "mode": "rewrite"}).status_code == 422
    assert not calls


def test_old_notes_get_translated_on_demand(ai, client, box, monkeypatch):  # noqa: F811
    from qimen import api

    _, calls = ai
    monkeypatch.setattr(api, "_translating", {})
    # 加英文栏之前存的资料：没有英文
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    note = {"name": "阿弥陀佛圣诞", "religion": "buddhist", "month": 11, "day": 17, "intro": "纪念阿弥陀佛。", "ritual": "念佛。"}
    saved = client.post("/api/admin/festivals", json=note).json()
    assert saved["english_missing"] is True
    fid = client.get("/api/festivals").json()["festivals"][0]["id"]
    # AI 没启用：503
    assert client.post(f"/api/festivals/{fid}/english").status_code == 503
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")

    # 列表不再触发翻译
    assert client.get("/api/festivals").json()["festivals"][0]["intro_en"] == "" and not calls
    res = client.post(f"/api/festivals/{fid}/english")
    assert res.status_code == 200, res.text
    item = res.json()["festival"]
    assert (item["name_en"], item["intro_en"], item["ritual_en"]) == (REPLY["name_en"], REPLY["intro_en"], REPLY["ritual_en"])
    assert "editor" not in item
    stored = client.get("/api/festivals").json()["festivals"][0]
    assert stored["intro_en"] == REPLY["intro_en"] and stored["updated"] == saved["updated"] and stored["intro"] == note["intro"]
    # 已有英文就直接返回，不再调用 AI
    assert client.post(f"/api/festivals/{fid}/english").json()["festival"]["intro_en"] == REPLY["intro_en"]
    assert len(calls) == 1
    assert client.post("/api/festivals/ffffffff/english").status_code in (404, 422)


def test_translation_not_repeated_while_running(ai, client, box, monkeypatch):  # noqa: F811
    from qimen import api

    monkeypatch.delenv("ANTHROPIC_API_KEY")
    client.post("/api/admin/festivals", json={"name": "某某圣诞", "religion": "other", "month": 1, "day": 2, "intro": "简介。", "ritual": ""})
    fid = client.get("/api/festivals").json()["festivals"][0]["id"]
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    monkeypatch.setattr(api, "_translating", {fid: api.time.monotonic()})
    assert client.post(f"/api/festivals/{fid}/english").status_code == 429
