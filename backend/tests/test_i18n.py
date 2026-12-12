"""三种语言：cookie qimen-lang=en 只用英文，bi 中英对照，其余用中文。"""

from fastapi.testclient import TestClient

from qimen.api import app

QUERY = "time=2025-03-18T17:00&tz=Asia/Shanghai&longitude=116.41"


def get(path, lang=None):
    client = TestClient(app)
    if lang:
        client.cookies.set("qimen-lang", lang)
    return client.get(path)


def test_errors_follow_language():
    assert get("/api/yinpan?time=1800-01-01T00:00").json()["detail"] == "仅支持 1900 至 2100 年"
    assert get("/api/yinpan?time=1800-01-01T00:00", "en").json()["detail"] == "Only years 1900 to 2100 are supported"
    assert get("/api/yinpan?time=1800-01-01T00:00", "fr").json()["detail"] == "仅支持 1900 至 2100 年"


def test_remedies_in_english():
    zh = get(f"/api/yinpan/remedies?{QUERY}").json()
    en = get(f"/api/yinpan/remedies?{QUERY}", "en").json()
    assert len(zh["remedies"]) == len(en["remedies"]) > 0
    first = en["remedies"][0]
    assert first["kind"] == zh["remedies"][0]["kind"]  # 类型名保持中文，前端据此配色
    assert first["direction"] == "southeast" and first["principle"].startswith("A void means")
    assert en["note"].startswith("Hours are local clock time")
    assert "时辰为当地钟表时间" in zh["note"]


def test_chart_data_stays_chinese():
    en = get(f"/api/yinpan?{QUERY}", "en").json()
    assert en["plate"]["dun"] == "阳" and en["pillars"]["hour"] == "丙申"


def test_ai_prompt_asks_for_english_only_in_english():
    from qimen import i18n
    from qimen.analysis import build_prompt

    assert "# 输出语言" not in build_prompt("facts", "问题", None, False)
    token = i18n.LANG.set("en")
    try:
        prompt = build_prompt("facts", "Will it work?", None, False)
    finally:
        i18n.LANG.reset(token)
    assert "# 输出语言" in prompt and "## 6. Remedies" in prompt


def test_bilingual_shows_both():
    assert get("/api/yinpan?time=1800-01-01T00:00", "bi").json()["detail"] == "仅支持 1900 至 2100 年\nOnly years 1900 to 2100 are supported"
    bi = get(f"/api/yinpan/remedies?{QUERY}", "bi").json()
    assert "时辰为当地钟表时间" in bi["note"] and "Hours are local clock time" in bi["note"]


def test_english_has_no_chinese():
    import re

    en = get(f"/api/yinpan/remedies?{QUERY}", "en").json()
    for r in en["remedies"]:
        text = [r["principle"], r["image"], r["action"], *r["subjects"]] + [t["why"] for t in r["hours"] + r["days"]]
        assert not any(re.search(r"[㐀-鿿]", x) for x in text), text


def test_to_english():
    from qimen.english import to_english

    assert to_english("A void (空亡) means") == "A void means"
    assert to_english("生门 (Life gate: profit)") == "Life gate (profit)"
    assert to_english("天盘甲、地盘子") == "heaven Jia, earth Zi"
    assert to_english("甲子") == "Jia-Zi"
    assert to_english("no Chinese") == "no Chinese"
