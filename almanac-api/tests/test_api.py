from datetime import date

import pytest
from fastapi.testclient import TestClient

from almanac import core
from almanac.api import app

client = TestClient(app)


@pytest.fixture(autouse=True)
def _no_keys(monkeypatch):
    monkeypatch.delenv("ALMANAC_API_KEYS", raising=False)


def test_day_detail():
    r = client.get("/v1/day/2026-12-09")
    assert r.status_code == 200
    d = r.json()
    assert d["lunarText"] == "二〇二六年冬月初一"
    assert d["ganzhi"] == {"year": "丙午", "month": "庚子", "day": "丁巳"}
    assert d["week"] == "星期三"
    assert d["huangdao"] is False and d["tianShen"] == "玄武"
    assert d["ji"] == ["诸事不宜"]
    assert d["nextTerm"] == {"name": "冬至", "date": "2026-12-22", "days": 13}
    assert "朔望斋" in d["zhai"]
    assert len(d["hours"]) == 12 and d["hours"][0]["range"] == "23:00～00:59"
    assert d["hours"][11]["name"] == "亥时"
    assert "immutable" in r.headers["cache-control"]


def test_festivals_and_holiday():
    d = client.get("/v1/day/2026-10-01").json()
    assert d["holiday"] == {"name": "国庆节", "work": False}
    assert "国庆节" in d["festivals"]["common"]
    # 2026 春节是 2 月 17 日
    spring = client.get("/v1/day/2026-02-17").json()
    assert "春节" in spring["festivals"]["common"]


def test_month_grid():
    r = client.get("/v1/month/2026/2", params={"today": "2026-02-17"})
    body = r.json()
    cells = body["cells"]
    assert len(cells) % 7 == 0
    assert date.fromisoformat(cells[0]["date"]).weekday() == 0  # 周一起排
    inmonth = [c for c in cells if c["inMonth"]]
    assert len(inmonth) == 28 and inmonth[0]["date"] == "2026-02-01"
    spring = next(c for c in cells if c["date"] == "2026-02-17")
    assert spring["today"] and spring["label"] == "春节" and spring["labelKind"] == "festival"
    assert sum(c["today"] for c in cells) == 1


def test_month_validation():
    assert client.get("/v1/month/2026/13").status_code == 400
    assert client.get("/v1/month/1899/12").status_code == 400
    assert client.get("/v1/day/2026-02-30").status_code == 422


def test_good_days():
    r = client.get("/v1/good-days", params={"activity": "嫁娶", "from": "2026-12-01", "days": 31})
    res = r.json()["results"]
    assert res
    for g in res:
        d = core.day_detail(date.fromisoformat(g["date"]))
        assert "嫁娶" in d["yi"] and "嫁娶" not in d["ji"]
    only = client.get(
        "/v1/good-days", params={"activity": "嫁娶", "from": "2026-12-01", "days": 31, "huangdao": "true"}
    ).json()["results"]
    assert all(g["huangdao"] for g in only) and len(only) <= len(res)
    assert client.get("/v1/good-days", params={"activity": "嫁娶", "days": 999}).status_code == 422


def test_reference():
    acts = client.get("/v1/activities").json()["activities"]
    assert len(acts) == len(core.ACTIVITIES) and acts[0] == {"name": "嫁娶", "en": "wedding"}
    assert client.get("/v1/glossary").json()["yiji"]["出行"] == "travel"


def test_api_key(monkeypatch):
    monkeypatch.setenv("ALMANAC_API_KEYS", "k1, k2")
    assert client.get("/v1/day/2026-12-09").status_code == 401
    assert client.get("/v1/day/2026-12-09", headers={"X-API-Key": "bad"}).status_code == 401
    assert client.get("/v1/day/2026-12-09", headers={"X-API-Key": "k2"}).status_code == 200
    assert client.get("/v1/day/2026-12-09", headers={"Authorization": "Bearer k1"}).status_code == 200
    assert client.get("/health").status_code == 200  # 健康检查不要密钥


def test_cors(monkeypatch):
    import importlib

    from almanac import api

    monkeypatch.setenv("ALMANAC_ALLOWED_ORIGINS", "https://a.example.com,https://b.example.com")
    try:
        c = TestClient(importlib.reload(api).app)
        ok = c.get("/v1/day/2026-12-09", headers={"Origin": "https://b.example.com"})
        assert ok.headers["access-control-allow-origin"] == "https://b.example.com"
        bad = c.get("/v1/day/2026-12-09", headers={"Origin": "https://evil.example.com"})
        assert "access-control-allow-origin" not in bad.headers
        pre = c.options(
            "/v1/day/2026-12-09",
            headers={"Origin": "https://a.example.com", "Access-Control-Request-Method": "GET",
                     "Access-Control-Request-Headers": "X-API-Key"},
        )
        assert pre.status_code == 200
    finally:
        monkeypatch.delenv("ALMANAC_ALLOWED_ORIGINS")
        importlib.reload(api)
