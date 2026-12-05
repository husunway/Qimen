import json
from datetime import datetime
from types import SimpleNamespace

import anthropic
import httpx2
import pytest
from fastapi.testclient import TestClient

from qimen import analysis, api, auth
from tests.test_auth import SECRET, session_cookie
from qimen.facts import (
    describe, gate_relation, list_harms, strengths, visible_stem, year_ganzhi,
)
from qimen.yinpan import GAN, ZHI, build_plate, compute, ganzhi_index

BODY = {
    "chart": {"time": "2019-05-02T09:09", "longitude": -79.42, "tz": "America/Toronto"},
    "question": "今年换工作是否顺利？",
    "gender": "男",
    "birth_year": 1984,
}


# ---- 事实 ----

def test_harms_of_published_chart():
    """阳遁二局乙巳盘（test_yinpan 中的公开实例），四害逐条手工核对。"""
    harms = list_harms(build_plate("阳", 2, ganzhi_index("乙巳")))
    got = {(h.palace, h.kind, h.subject) for h in harms}
    assert len(got) == len(harms)
    assert {x for x in got if x[1] == "空亡"} == {
        ("艮8", "空亡", "天蓬、伤门、腾蛇、天盘乙、地盘丁落空"),
        ("震3", "空亡", "天任、杜门、太阴、天盘丁、地盘己落空"),
    }
    assert {x for x in got if x[1] == "门迫"} == {
        ("艮8", "门迫", "伤门"), ("坎1", "门迫", "生门"),
    }
    assert {x for x in got if x[1] == "击刑"} == {("艮8", "击刑", "隐干庚")}
    assert {x for x in got if x[1] == "入墓"} == {
        ("艮8", "入墓", "地盘丁"), ("艮8", "入墓", "隐干庚"), ("巽4", "入墓", "隐干辛"),
    }


def test_harms_agree_with_plate_flags():
    for dun in ("阳", "阴"):
        for ju in range(1, 10):
            for hour in range(60):
                plate = build_plate(dun, ju, hour)
                harms = list_harms(plate)
                assert sum(h.kind == "门迫" for h in harms) == sum(p.men_po for p in plate.palaces)
                assert sum(h.kind == "空亡" for h in harms) == sum(p.kong for p in plate.palaces)
                for p in plate.palaces:
                    assert ("迫" in gate_relation(p)) == p.men_po


def test_strengths():
    assert strengths("寅") == {"木": "旺", "火": "相", "土": "死", "金": "囚", "水": "休"}
    assert strengths("子") == {"水": "旺", "木": "相", "火": "死", "土": "囚", "金": "休"}


def test_birth_year_stem():
    assert year_ganzhi(1984) == "甲子" and visible_stem("甲子") == "戊"
    assert year_ganzhi(2019) == "己亥" and visible_stem("己亥") == "己"
    assert visible_stem("甲午") == "辛"


def test_describe_calendar_is_continuous():
    time = datetime(2019, 5, 2, 9, 9)
    text = describe(compute(time), time, birth_year=1984)
    assert "2019-05-02己亥，2019-05-03庚子" in text
    assert "2019-05-06立夏起己巳月，2019-06-06芒种起庚午月" in text
    assert "求测人年命（甲子，甲遁于戊）" in text
    assert "对方年命" not in text


# ---- skill ----

def test_skill_loads_rules_and_references():
    skill = analysis.load_skill()
    assert skill.startswith("# 角色")
    for part in ("## 六、化解办法", "# 用神与类象", "# 十干克应"):
        assert part in skill


def test_stem_table_is_complete():
    text = (analysis.SKILL_DIR / "references" / "十干克应.md").read_text("utf-8")
    rows = [[c.strip() for c in line.strip("| \n").split("|")] for line in text.splitlines() if line.startswith("|")]
    header, body = rows[0][1:], rows[2:]
    assert sorted(header) == sorted(r[0] for r in body) == sorted(GAN[1:])
    assert all(len(r) == 10 and all(r) for r in body)


# ---- 接口 ----

class FakeStream:
    def __init__(self, texts, stop_reason="end_turn", error=None):
        self.texts, self.stop_reason, self.error = texts, stop_reason, error

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return False

    @property
    async def text_stream(self):
        for t in self.texts:
            yield t
        if self.error:
            raise self.error

    async def get_final_message(self):
        usage = SimpleNamespace(input_tokens=1, cache_read_input_tokens=0, output_tokens=1)
        return SimpleNamespace(model="m", stop_reason=self.stop_reason, usage=usage)


@pytest.fixture
def post(monkeypatch):
    calls = []

    def run(stream=None, body=BODY, headers=None, cookies=None):
        def fake_client():
            def start(**kwargs):
                calls.append(kwargs)
                return stream
            return SimpleNamespace(beta=SimpleNamespace(messages=SimpleNamespace(stream=start)))

        monkeypatch.setattr(analysis.anthropic, "AsyncAnthropic", fake_client)
        monkeypatch.setattr(analysis.anthropic, "AsyncAnthropicFoundry", lambda **kw: calls.append(kw) or fake_client())
        client = TestClient(api.app, base_url="https://testserver", cookies=cookies)
        res = client.post("/api/yinpan/analysis", json=body, headers=headers)
        events = [json.loads(line) for line in res.text.splitlines()] if res.status_code == 200 else None
        return res, events

    monkeypatch.setenv("ANTHROPIC_API_KEY", "test")
    for name in ("ANTHROPIC_FOUNDRY_API_KEY", "ANTHROPIC_FOUNDRY_BASE_URL", "CLAUDE_MODEL"):
        monkeypatch.delenv(name, raising=False)
    for name in ("GOOGLE_CLIENT_ID", "APPLE_CLIENT_ID", "MICROSOFT_CLIENT_ID", "ALLOWED_EMAILS"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.delenv("VERCEL", raising=False)
    run.calls = calls
    return run


def test_streams_text_then_done(post):
    _, events = post(FakeStream(["## 二、", "用神选取"]))
    assert events == [
        {"type": "text", "text": "## 二、"}, {"type": "text", "text": "用神选取"}, {"type": "done"},
    ]
    prompt = post.calls[0]["messages"][0]["content"]
    assert "今年换工作是否顺利？" in prompt and "阳遁3局" in prompt and "性别：男" in prompt


@pytest.mark.parametrize("stream", [
    FakeStream(["半"], stop_reason="refusal"),
    FakeStream(["半"], stop_reason="max_tokens"),
    FakeStream(["半"], error=anthropic.APIConnectionError(request=httpx2.Request("POST", "http://x"))),
    FakeStream(["半"], error=RuntimeError("boom")),
])
def test_failures_end_with_error_event(post, stream):
    _, events = post(stream)
    assert [e["type"] for e in events] == ["text", "error"]
    assert "boom" not in events[-1]["message"]


def test_heartbeat_while_thinking(post, monkeypatch):
    class Slow(FakeStream):
        async def __aenter__(self):
            await analysis.asyncio.sleep(0.2)
            return self

    monkeypatch.setattr(analysis, "HEARTBEAT_SECONDS", 0.05)
    _, events = post(Slow(["好"]))
    assert events[0] == {"type": "ping"} and events[-1] == {"type": "done"}


def test_login_required_when_a_provider_is_configured(post, monkeypatch):
    """会话 cookie 的签发、核验见 test_auth.py；这里只看分析接口是否把关。"""
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "cid")
    monkeypatch.setenv("SESSION_SECRET", SECRET)
    assert post()[0].status_code == 401
    assert post(cookies={auth.COOKIE: "forged"})[0].status_code == 401
    assert post.calls == []
    cookie = session_cookie(auth.User("husunwayinc@gmail.com", "google"))
    res, events = post(FakeStream(["好"]), cookies={auth.COOKIE: cookie})
    assert res.status_code == 200 and events[-1] == {"type": "done"}


def test_refuses_to_run_open_on_vercel(post, monkeypatch):
    monkeypatch.setenv("VERCEL", "1")
    assert post()[0].status_code == 503
    assert post.calls == []


def test_requires_key_and_valid_input(post, monkeypatch):
    assert post(body=BODY | {"question": " "})[0].status_code == 422
    assert post(body=BODY | {"chart": {"time": "2019-05-02T09:09"}})[0].status_code == 422
    monkeypatch.delenv("ANTHROPIC_API_KEY")
    assert post()[0].status_code == 503


def test_year_ganzhi_matches_calendar():
    assert all(year_ganzhi(y) == compute(datetime(y, 7, 1)).pillars.year for y in range(1900, 2101, 7))
    assert len(ZHI) == 12


def test_uses_foundry_when_configured(post, monkeypatch):
    monkeypatch.setenv("ANTHROPIC_FOUNDRY_API_KEY", "k")
    monkeypatch.setenv("ANTHROPIC_FOUNDRY_BASE_URL", "https://r.services.ai.azure.com/anthropic/v1/messages")
    monkeypatch.setenv("CLAUDE_MODEL", "my-opus")
    _, events = post(FakeStream(["好"]))
    assert events[-1] == {"type": "done"}
    client_args, request = post.calls
    assert client_args == {"base_url": "https://r.services.ai.azure.com/anthropic/"}
    assert request["model"] == "my-opus" and "fallbacks" not in request and "betas" not in request


def test_claude_api_uses_server_side_fallback(post):
    post(FakeStream(["好"]))
    assert post.calls[0]["model"] == "claude-opus-5-5" and post.calls[0]["fallbacks"] == "default"


@pytest.mark.parametrize("link", [
    "https://r.services.ai.azure.com/anthropic",
    "https://r.services.ai.azure.com/anthropic/",
    " https://r.services.ai.azure.com/anthropic/v1/messages ",
])
def test_foundry_link_normalized(link):
    assert analysis.foundry_base_url(link) == "https://r.services.ai.azure.com/anthropic/"
