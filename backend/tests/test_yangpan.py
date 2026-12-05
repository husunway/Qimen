from datetime import date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from qimen import yangpan
from qimen.api import app
from qimen.yangpan import JU_TABLE, TERMS, compute, day_index
from qimen.yinpan import build_plate, ganzhi_index


def test_ju_table_matches_rhyme():
    """阳遁：冬至惊蛰一七四，小寒二八五，大寒春分三九六，雨水九六三，清明立夏四一七，
    立春八五二，谷雨小满五二八，芒种六三九。阴遁：夏至白露九三六，小暑八二五，大暑秋分七一四，
    立秋二五八，寒露立冬六九三，处暑一四七，霜降小雪五八二，大雪四七一。"""
    rhyme = {
        "冬至 惊蛰": "174", "小寒": "285", "大寒 春分": "396", "雨水": "963", "清明 立夏": "417",
        "立春": "852", "谷雨 小满": "528", "芒种": "639", "夏至 白露": "936", "小暑": "825",
        "大暑 秋分": "714", "立秋": "258", "寒露 立冬": "693", "处暑": "147", "霜降 小雪": "582", "大雪": "471",
    }
    expected = {t: tuple(map(int, ju)) for names, ju in rhyme.items() for t in names.split()}
    assert JU_TABLE == expected and len(TERMS) == 24


def test_day_index_matches_calendar():
    from lunar_python import Solar
    for d in (date(1900, 1, 31), date(1984, 2, 2), date(2019, 5, 2), date(2100, 12, 31)):
        assert day_index(d) == ganzhi_index(Solar.fromYmd(d.year, d.month, d.day).getLunar().getDayInGanZhi())


def test_chaibu_switches_at_term_instant():
    # 2023 夏至：北京时间 06-21 22:57:37
    before = compute(datetime(2023, 6, 21, 22, 57))
    after = compute(datetime(2023, 6, 21, 22, 58))
    assert (before.ju_info.term, before.plate.dun) == ("芒种", "阳")
    assert (after.ju_info.term, after.plate.dun) == ("夏至", "阴")
    # 庚戌日符头己酉（酉为四仲）为上元：芒种上元阳六局，夏至上元阴九局
    assert before.ju_info.yuan == after.ju_info.yuan == "上元" and before.ju_info.fu_tou == "己酉"
    assert (before.plate.ju, after.plate.ju) == (6, 9)


@pytest.mark.parametrize("day, yuan", [("甲子", "上元"), ("己巳", "中元"), ("甲戌", "下元"), ("己卯", "上元"), ("癸亥", "下元")])
def test_yuan_by_fu_tou(day, yuan):
    start = date(2000, 1, 1)
    d = start + timedelta(days=(ganzhi_index(day) - day_index(start)) % 60)
    assert compute(datetime(d.year, d.month, d.day, 12)).ju_info.yuan == yuan


def test_zhirun_2024_leap_daxue():
    """2024 冬至（12-21）前的上元符头己酉在 12-11，相差十日，闰大雪；冬至从 12-26 甲子接气。"""
    for d in (date(2024, 12, 11), date(2024, 12, 25)):
        info = compute(datetime(d.year, d.month, d.day, 12), method="zhirun").ju_info
        assert (info.term, info.run) == ("大雪", True)
    info = compute(datetime(2024, 12, 26, 12), method="zhirun").ju_info
    assert (info.term, info.yuan, info.fu_tou, info.lead_days, info.run) == ("冬至", "上元", "甲子", -5, False)


def test_zhirun_2025_zheng_shou():
    """2025 冬至恰逢甲子日，正授。冬至交接前用拆补仍是大雪，置闰已是冬至。"""
    zhirun = compute(datetime(2025, 12, 21, 10), method="zhirun")
    chaibu = compute(datetime(2025, 12, 21, 10))
    assert (zhirun.ju_info.term, zhirun.ju_info.lead_days, zhirun.plate.dun, zhirun.plate.ju) == ("冬至", 0, "阳", 1)
    assert (chaibu.ju_info.term, chaibu.plate.dun, chaibu.plate.ju) == ("大雪", "阴", 4)


def test_zhirun_sequence_never_skips():
    """逐日推进，节气只按顺序前进一个或在芒种、大雪重复一次（闰），三元依次轮转。"""
    prev = None
    d = date(1990, 1, 1)
    while d < date(2040, 1, 1):
        if day_index(d) % 15 == 0:  # 每个上元符头
            term, _, lead, run = yangpan._zhirun(d)
            if prev:
                step = (TERMS.index(term) - TERMS.index(prev[0])) % 24
                assert step == 1 or (step == 0 and run and term in ("芒种", "大雪")), (d, prev, term)
            assert -6 <= lead <= 14
            prev = (term, run)
        d += timedelta(days=1)


def test_plate_has_no_hidden_stems_and_matches_layout():
    chart = compute(datetime(2019, 5, 2, 9, 9))
    expected = build_plate(chart.plate.dun, chart.plate.ju, ganzhi_index(chart.pillars.hour), with_hidden=False)
    assert chart.plate == expected
    assert all(p.hidden == [] for p in chart.plate.palaces)


def test_api():
    client = TestClient(app)
    q = "time=2019-05-02T09:09&longitude=-79.42&tz=America/Toronto"
    body = client.get(f"/api/yangpan?{q}").json()
    assert body["ju_info"]["method"] == "chaibu" and body["ju_info"]["lead_days"] is None
    assert client.get(f"/api/yangpan?{q}&method=zhirun").json()["ju_info"]["method"] == "zhirun"
    assert client.get(f"/api/yangpan?{q}&method=x").status_code == 422
    assert client.get("/api/yangpan?time=2019-05-02T09:09").status_code == 422  # 缺经度
