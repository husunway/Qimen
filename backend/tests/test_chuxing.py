"""奇门出行诀：逐条对照《开门出行诀》2026-09-25 至 10-02 的实例（阳盘置闰法、北京钟表时间）。"""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from qimen import api, chuxing, yangpan

PLACE = {"longitude": None, "tz": "Asia/Shanghai", "day_start": 23}

# 时间（取时辰中段）、时柱、方位、两干、分数、吉格、神明开头
LISTED = """
2026-09-25T02:00 辛丑 西南方 乙乙 60 三奇八门 不动明王
2026-09-25T10:00 乙巳 西南方 壬乙 90 日照门闾,相佐,三胜宫,五不击 大日如来
2026-09-26T00:00 壬子 西方 辛辛 40 五不击 不动明王
2026-09-26T06:00 乙卯 西南方 乙乙 80 三奇八门,相佐,欢怡,三胜宫,五不击 大日如来
2026-09-27T02:00 乙丑 西方 壬丁 70 三胜宫,五不击 摩利支天
2026-09-27T08:00 戊辰 北方 辛辛 60 - 爱染明王
2026-09-27T10:00 己巳 西南方 丁庚 50 三奇八门 毗沙门天王
2026-09-27T16:00 壬申 东北方 辛癸 60 - 爱染明王
2026-09-28T20:00 丙戌 西方 壬丁 50 - 不动明王
2026-09-29T00:00 戊子 北方 己辛 60 - 爱染明王
2026-09-29T02:00 己丑 东北方 壬癸 40 - 不动明王
2026-09-29T16:00 丙申 北方 癸辛 80 三胜宫,五不击 摩利支天
2026-09-29T18:00 丁酉 西南方 丙庚 70 三奇八门,月奇得使 不动明王
2026-09-29T20:00 戊戌 西方 戊丁 80 - 毗沙门天王
2026-09-30T02:00 辛丑 东北方 癸癸 80 三胜宫,五不击 摩利支天
2026-09-30T16:00 戊申 北方 癸辛 80 - 爱染明王
2026-09-30T20:00 庚戌 西南方 壬庚 60 相佐,三胜宫,五不击 大日如来
2026-09-30T22:00 辛亥 北方 壬辛 60 三胜宫,五不击 大日如来
2026-10-01T08:00 丙辰 西南方 丙庚 90 三奇八门,月奇得使,真诈 观音菩萨
2026-10-01T18:00 辛酉 西方 丙丁 100 三奇八门,真诈 观音菩萨
2026-10-02T10:00 己巳 北方 辛癸 40 五不击 毗沙门天王
2026-10-02T14:00 辛未 东北方 乙丙 60 三奇八门,月映当门,五不击 不动明王
2026-10-02T16:00 壬申 西方 癸乙 70 日照门闾,三胜宫,五不击 摩利支天
""".strip().splitlines()


def hour_at(t: str) -> chuxing.Hour:
    time = datetime.fromisoformat(t)
    return chuxing.evaluate(yangpan.compute(time, method="zhirun", **PLACE), time)


@pytest.mark.parametrize("row", LISTED)
def test_matches_published_hours(row):
    t, pillar, direction, stems, score, patterns, deity = row.split()
    h = hour_at(t)
    assert h.good and h.reasons == []
    assert (h.hour, h.direction, h.stems, h.score) == (pillar, direction, stems, int(score))
    assert [p.name for p in h.patterns] == ([] if patterns == "-" else patterns.split(","))
    assert h.deity.startswith(deity)


def test_only_published_hours_are_good():
    """原文这八天（09-25 从丑时起）列出的正是全部可取的时辰。"""
    p = chuxing.plan(datetime(2026, 9, 25, 2), PLACE, "zhirun", 8)
    good = [f"{d.date}T{h.time[11:]}" for d in p.days for h in d.hours if h.good]
    good = [g for g in good if "2026-09-25T02:00" <= g <= "2026-10-02T16:00"]
    assert good == [r.split()[0] for r in LISTED]


@pytest.mark.parametrize("t, reason", [
    ("2026-09-25T04:00", "门迫"),                 # 开门落震
    ("2026-09-25T20:00", "宫克门"),               # 开门落离
    ("2026-09-26T04:00", "开门伏吟"),             # 开门落乾
    ("2026-09-25T22:00", "空亡"),
    ("2026-09-25T16:00", "击刑"),
    ("2026-09-25T18:00", "白虎"),
    ("2026-09-26T14:00", "九地"),
    ("2026-10-02T02:00", "五不遇时"),             # 己日乙丑时
])
def test_rejected_hours_say_why(t, reason):
    h = hour_at(t)
    assert not h.good and h.score is None and any(reason in r for r in h.reasons)


def test_rituals_follow_the_source():
    h = hour_at("2026-10-01T18:00")
    assert h.seal == "乙丁未" and h.gua == "兑"
    assert h.static.startswith("在家中的西方放一杯水，祈请【如意轮观音】")
    assert h.dynamic[0] == "首先走到或面向兑宫（西方）、心中冥想【观音菩萨或护佑之神】降临到兑宫"
    assert h.dynamic[2] == "丙丁——在此方位；用有柄的杯子喝点水后，点香祈福，念佛号"
    assert h.dynamic[3] == "如能在该宫位烧一张兑宫符更快加速好运来临"
    assert chuxing._action("庚", "庚").startswith("念金刚经")
    assert chuxing._action("戊", "乙") == "把钱包里的钱拿出来数一数，再双手合十祈福、念佛号"


def test_wu_bu_yu():
    assert chuxing.wu_bu_yu("己", "乙") and chuxing.wu_bu_yu("甲", "庚")
    assert not chuxing.wu_bu_yu("甲", "辛")  # 阴阳不同


def test_plan_covers_twelve_hours_with_true_solar_time():
    place = {"longitude": 87.6, "tz": "Asia/Shanghai", "day_start": 23}  # 乌鲁木齐，真太阳时慢两个多小时
    p = chuxing.plan(datetime(2026, 9, 25, 12), place, "zhirun", 2)
    for day in p.days:
        assert [h.hour[1] for h in day.hours] == list("子丑寅卯辰巳午未申酉戌亥")
    assert p.days[0].hours[0].range == "23:00～01:00"


def test_endpoint(monkeypatch):
    for name in ("GOOGLE_CLIENT_ID", "APPLE_CLIENT_ID", "MICROSOFT_CLIENT_ID", "VERCEL"):
        monkeypatch.delenv(name, raising=False)
    client = TestClient(api.app)
    res = client.get("/api/chuxing", params={
        "time": "2026-10-01T17:30", "true_solar": False, "method": "zhirun", "days": 2,
    })
    assert res.status_code == 200
    body = res.json()
    assert body["current"]["score"] == 100 and len(body["days"]) == 2
    assert client.get("/api/chuxing", params={"time": "2026-10-01T17:30", "true_solar": False, "days": 9}).status_code == 422
