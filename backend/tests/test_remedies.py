import re
from datetime import datetime, timedelta

from fastapi.testclient import TestClient

from qimen import remedies
from qimen.api import app
from qimen.facts import list_harms
from qimen.yinpan import ZHI, ZHI_PALACE, compute, moment

TIME = datetime(2019, 5, 2, 9, 9)
PLACE = {"longitude": -79.42, "tz": "America/Toronto"}


def build(time=TIME, place=PLACE):
    recompute = lambda t: compute(t, **place)  # noqa: E731
    return remedies.build(recompute(time), time, moment(time, **place).day_date, recompute)


def test_every_harm_has_a_remedy():
    report = build()
    assert report.total_harms == len(list_harms(compute(TIME, **PLACE).plate)) == 10
    assert sum(len(r.subjects) for r in report.remedies) == report.total_harms
    assert all(r.principle and r.image and r.action for r in report.remedies)


def test_timings_have_the_right_branches():
    for r in build().remedies:
        for t in r.days + r.hours:
            z = re.search(r"（.(.)[日时]）", t.when).group(1)
            if r.kind == "空亡":
                voids = [v for v in ("戌", "亥") if ZHI_PALACE[v] == int(r.palace[-1])]
                assert (t.why, z in voids) in (("填实", True), ("冲实", False))
                assert z in voids or remedies.chong(z) in voids
            elif r.kind == "入墓":
                assert remedies.chong(z) == remedies.TOMB_ZHI[int(r.palace[-1])] and t.why == "冲墓"
            elif r.kind == "击刑":
                assert t.why == "合解"


def test_hours_are_converted_to_clock_time():
    """多伦多 09:09 的真太阳时是 07:54（辰时 07:00–09:00），换回钟表时间约 08:14 起。"""
    empty = next(r for r in build().remedies if r.kind == "空亡")
    first = empty.hours[0]
    assert first.when.startswith("05-02 08:14–10:14（戊辰时）") and first.why == "冲实"


def test_gate_free_hours_really_free():
    for r in build().remedies:
        if r.kind != "门迫":
            continue
        assert r.hours and not r.days
        gate = r.subjects[0]
        for t in r.hours:
            start = datetime.strptime("2019-" + t.when[:11], "%Y-%m-%d %H:%M")
            plate = compute(start + timedelta(hours=1), **PLACE).plate
            assert not next(p for p in plate.palaces if p.gate == gate).men_po


def test_api_and_zero_hour_day_start():
    client = TestClient(app)
    q = "time=2019-05-02T09:09&longitude=-79.42&tz=America/Toronto"
    body = client.get(f"/api/yinpan/remedies?{q}").json()
    assert body["total_harms"] == 10 and "子初" in body["note"]
    assert "零点" in client.get(f"/api/yinpan/remedies?{q}&day_start=0").json()["note"]
    assert client.get("/api/yinpan/remedies?time=2019-05-02T09:09").status_code == 422


def test_many_charts_build():
    for i in range(0, 24 * 40, 7):
        report = build(TIME + timedelta(hours=i), {"longitude": 116.4, "tz": "Asia/Shanghai"})
        assert sum(len(r.subjects) for r in report.remedies) == report.total_harms
    assert len(ZHI) == 12
