"""奇门出行诀：逐条对照《开门/休门/生门出行诀》的实例（阳盘置闰法、北京钟表时间），实例见 chuxing_cases。"""

from datetime import datetime

import pytest
from fastapi.testclient import TestClient

from qimen import api, chuxing, yangpan

from chuxing_cases import FULL_DAYS, ROWS

PLACE = {"longitude": None, "tz": "Asia/Shanghai", "day_start": 23}


def hour_at(t: str, gate: str = "开") -> chuxing.Hour:
    time = datetime.fromisoformat(t)
    return chuxing.evaluate(yangpan.compute(time, method="zhirun", **PLACE), time, gate)


@pytest.mark.parametrize("row", ROWS)
def test_matches_published_hours(row):
    t, gate, pillar, direction, stems, score, patterns, deity = row.split()
    h = hour_at(t, gate)
    assert h.good and h.reasons == []
    assert (h.hour, h.direction, h.stems, h.score) == (pillar, direction, stems, int(score))
    expected = [] if patterns == "-" else patterns.replace("用映", "月映").split(",")
    assert [p.name for p in h.patterns] == expected
    assert h.deity.startswith(deity)


@pytest.mark.parametrize("gate", FULL_DAYS)
def test_only_published_hours_are_good(gate):
    """原文整天列出的日子里，列出的正是全部可取的时辰。"""
    days = FULL_DAYS[gate]
    listed = sorted(r.split()[0] for r in ROWS if r.split()[1] == gate and r[:10] in days)
    good = []
    for d in days:
        p = chuxing.plan(datetime.fromisoformat(d), PLACE, 1, gate)
        good += [h.time for day in p.days for h in day.hours if h.good]
    assert good == listed


@pytest.mark.parametrize("t, reason, gate", [
    ("2026-09-25T04:00", "门迫", "开"),                 # 开门落震
    ("2026-09-25T20:00", "宫克门", "开"),               # 开门落离
    ("2026-09-26T04:00", "开门伏吟", "开"),             # 开门落乾
    ("2026-09-25T22:00", "空亡", "开"),
    ("2026-09-25T16:00", "击刑", "开"),
    ("2026-09-25T18:00", "白虎", "开"),
    ("2026-10-02T02:00", "五不遇时", "开"),             # 己日乙丑时
    ("2026-09-24T20:00", "生门反吟", "生"),        # 生门落坤
    ("2026-09-19T06:00", "宫克门", "休"),          # 休门落艮
])
def test_rejected_hours_say_why(t, reason, gate):
    h = hour_at(t, gate)
    assert not h.good and h.score is None and any(reason in r for r in h.reasons)


def test_rituals_follow_the_source():
    h = hour_at("2026-10-01T18:00")
    assert h.seal == "乙丁未" and h.gua == "兑"
    assert h.static.startswith("在家中的西方放一杯水，祈请【如意轮观音】")
    assert h.dynamic[0] == "首先走到或面向兑宫（西方）、心中冥想【观音菩萨或护佑之神】降临到兑宫"
    assert h.dynamic[2] == "丙丁——在此方位；用有柄的杯子喝点水后，点香祈福，念佛号"
    assert h.dynamic[3] == "如能在该宫位烧一张兑宫符更快加速好运来临"
    h = hour_at("2026-09-24T16:00", "休")
    assert h.static.startswith("在家中的西北方放一杯水，祈请【准提佛母】") and h.seal == "丁未辰"
    assert h.dynamic[1] == "因休门——到【西北方】用剑指写一个【休】字及坐下来休息一下"
    assert hour_at("2026-09-25T04:00", "生").dynamic[1].endswith("写一个【生】字及拿打火机生火一下")
    assert chuxing._action("庚", "庚").startswith("念金刚经")
    assert chuxing._action("戊", "乙") == "把钱包里的钱拿出来数一数，再双手合十祈福、念佛号"


def test_jingmen_follows_the_same_rules():
    """景门原文没有实例：宫位按门宫生克推出，取震巽坤艮。"""
    allowed = [p for p in chuxing.PALACES if chuxing.palace_verdict("景", p) is None]
    assert sorted(allowed) == [2, 3, 4, 8]
    assert chuxing.palace_verdict("景", 9) == "景门伏吟"
    assert chuxing.palace_verdict("景", 1) == "宫克门"
    assert chuxing.palace_verdict("景", 6) == "门迫"
    p = chuxing.plan(datetime(2026, 9, 19), PLACE, 7, "景")
    good = [h for d in p.days for h in d.hours if h.good]
    assert good and all(h.palace in allowed and h.gate == "景" for h in good)
    assert good[0].static.find("【文殊菩萨】") > 0 and "写一个【景】字" in good[0].dynamic[1]


@pytest.mark.parametrize("gate, palaces", [
    ("伤", [1, 4, 9]), ("杜", [1, 3, 9]), ("死", [6, 7, 9]), ("惊", [1, 2, 6, 8]),
])
def test_other_gates_follow_the_same_rules(gate, palaces):
    assert sorted(p for p in chuxing.PALACES if chuxing.palace_verdict(gate, p) is None) == palaces
    p = chuxing.plan(datetime(2026, 9, 19), PLACE, 7, gate)
    good = [h for d in p.days for h in d.hours if h.good]
    assert good and all(h.palace in palaces for h in good)
    h = good[0]
    assert h.hint.startswith(f"{gate}门宜") and f"落{h.gua}宫（{h.direction}）" in h.hint
    assert f"写一个【{gate}】字" in h.dynamic[1]


def test_hint_names_gate_and_palace():
    h = hour_at("2026-10-01T18:00")
    assert h.hint == "开门宜开业开张、求职上任、拜见贵人、洽谈合作；落兑宫（西方），利口才社交、宴请聚会、收款结账。"


def test_wu_bu_yu():
    assert chuxing.wu_bu_yu("己", "乙") and chuxing.wu_bu_yu("甲", "庚")
    assert not chuxing.wu_bu_yu("甲", "辛")  # 阴阳不同


def test_plan_covers_twelve_hours_with_true_solar_time():
    place = {"longitude": 87.6, "tz": "Asia/Shanghai", "day_start": 23}  # 乌鲁木齐，真太阳时慢两个多小时
    p = chuxing.plan(datetime(2026, 9, 25, 12), place, 2)
    for day in p.days:
        assert [h.hour[1] for h in day.hours] == list("子丑寅卯辰巳午未申酉戌亥")
    assert p.days[0].hours[0].range == "23:00～01:00"


def test_endpoint(monkeypatch):
    for name in ("GOOGLE_CLIENT_ID", "APPLE_CLIENT_ID", "MICROSOFT_CLIENT_ID", "VERCEL"):
        monkeypatch.delenv(name, raising=False)
    client = TestClient(api.app)
    res = client.get("/api/chuxing", params={
        "time": "2026-10-01T17:30", "true_solar": False, "method": "chaibu", "days": 2,  # 定局法参数不起作用
    })
    assert res.status_code == 200
    body = res.json()
    assert body["current"]["score"] == 100 and len(body["days"]) == 2
    assert client.get("/api/chuxing", params={"time": "2026-10-01T17:30", "true_solar": False, "days": 9}).status_code == 422
