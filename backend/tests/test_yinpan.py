"""期望值来自公开实例（出处见 README），不是由本引擎生成的。"""

from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from qimen.api import app
from qimen.solar_time import equation_of_time
from qimen.yinpan import YI_QI, build_plate, compute, ganzhi_index


def cells(plate):
    return {p.palace: p for p in plate.palaces}


def hidden(plate):
    return {n: "".join(p.hidden) for n, p in cells(plate).items()}


def test_published_chart():
    """完整实例盘：阳遁二局，乙巳。"""
    plate = build_plate("阳", 2, ganzhi_index("乙巳"))
    assert (plate.xun_shou, plate.zhi_fu, plate.zhi_fu_palace) == ("甲辰壬", "天心", 1)
    assert (plate.zhi_shi, plate.zhi_shi_palace) == ("开门", 7)
    assert (plate.kong, plate.horse) == (["寅", "卯"], "亥")
    actual = {
        n: " ".join([p.god, p.star, p.gate, "".join(p.heaven), "".join(p.earth), "".join(p.hidden)])
        for n, p in cells(plate).items()
    }
    assert actual == {  # 神 星 门 天盘 地盘 隐干
        4: "六合 天冲 景门 己 庚 戊辛", 9: "白虎 天辅 死门 庚 丙 癸", 2: "玄武 天英 惊门 丙 戊辛 壬",
        3: "太阴 天任 杜门 丁 己 丙", 7: "九地 天芮 开门 戊辛 癸 乙",
        8: "腾蛇 天蓬 伤门 乙 丁 庚", 1: "值符 天心 生门 壬 乙 己", 6: "九天 天柱 休门 癸 壬 丁",
    }


@pytest.mark.parametrize("time, pillars, ju", [
    (datetime(2019, 5, 2, 9, 9), "己亥 戊辰 己亥 己巳", "阳4"),
    (datetime(1980, 3, 22, 10, 0), "庚申 己卯 甲午 己巳", "阳5"),
])
def test_ju(time, pillars, ju):
    c = compute(time)
    assert " ".join([c.pillars.year, c.pillars.month, c.pillars.day, c.pillars.hour]) == pillars
    assert f"{c.plate.dun}{c.plate.ju}" == ju


def test_leap_month_uses_its_own_number():
    c = compute(datetime(2023, 4, 6, 19, 30))  # 闰二月十六
    assert (c.lunar.month, c.ju_terms, c.plate.ju) == (-2, [4, 2, 16, 11], 6)


def test_hidden_stems_fly_from_center():
    # 旬首在中宫：改用坤宫地盘干入中
    assert hidden(build_plate("阴", 8, ganzhi_index("甲午"))) == {
        1: "己", 2: "戊丁", 3: "乙", 4: "丙", 6: "癸", 7: "壬", 8: "辛", 9: "庚"}
    # 旬首不在中宫：旬首入中
    assert hidden(build_plate("阴", 4, ganzhi_index("甲午"))) == {
        1: "丙", 2: "丁辛", 3: "癸", 4: "壬", 6: "庚", 7: "己", 8: "戊", 9: "乙"}


def test_dun_switches_at_solstice_moment():
    # 2024 冬至为北京时间 12-21 17:20
    assert compute(datetime(2024, 12, 21, 17, 10)).plate.dun == "阴"
    assert compute(datetime(2024, 12, 21, 17, 30)).plate.dun == "阳"


def test_day_start():
    late = datetime(2019, 5, 2, 23, 30)
    a, b = compute(late), compute(late, day_start=0)
    assert (a.pillars.day, a.pillars.hour, a.lunar.day) == ("庚子", "丙子", 29)
    assert (b.pillars.day, b.pillars.hour, b.lunar.day) == ("己亥", "丙子", 28)


def test_year_branch_between_new_year_and_lichun():
    t = datetime(2025, 1, 31, 9, 0)  # 春节 1-29，立春 2-3
    assert compute(t).ju_terms[0] == 5
    assert compute(t, year_by="lunar").ju_terms[0] == 6


@pytest.mark.parametrize("dun", ["阳", "阴"])
@pytest.mark.parametrize("ju", range(1, 10))
def test_every_plate_is_well_formed(dun, ju):
    for hour in range(60):
        plate = build_plate(dun, ju, hour)
        ps = plate.palaces
        for field in ("god", "star", "gate"):
            assert len({getattr(p, field) for p in ps}) == 8
        for field in ("heaven", "earth", "hidden"):
            assert sorted(s for p in ps for s in getattr(p, field)) == sorted(YI_QI)
        fu = cells(plate)[plate.zhi_fu_palace]
        assert fu.god == "值符" and plate.xun_shou[2] in fu.heaven
        assert fu.with_qin if plate.zhi_fu == "天禽" else fu.star == plate.zhi_fu
        assert cells(plate)[plate.zhi_shi_palace].gate == plate.zhi_shi
        assert any(p.hidden != p.earth for p in ps)


def test_api():
    client = TestClient(app)
    ok = client.get("/api/yinpan", params={"time": "2019-05-02T09:09", "longitude": 116.41})
    assert ok.status_code == 200
    assert ok.json()["plate"]["ju"] == 3  # 真太阳时 08:57，辰时
    assert ok.json()["solar_time"]["time"].startswith("2019-05-02T08:57")
    clock = client.get("/api/yinpan", params={"time": "2019-05-02T09:09", "true_solar": "false"})
    assert clock.json()["solar_time"] is None
    assert clock.json()["plate"]["ju"] == 4  # 钟表时间 09:09，巳时
    good = {"time": "2019-05-02T09:09", "longitude": 116.41}
    for bad in (
        {"time": "abc"}, {"time": "1800-01-01T00:00"}, {"time": "2019-05-02T09:09Z"},
        {"longitude": 181}, {"longitude": "nan"}, {"tz": "Mars/Base"}, {"tz": "../x"}, {"tz": ""},
    ):
        assert client.get("/api/yinpan", params=good | bad).status_code == 422, bad
    # 默认真太阳时，缺经度要报错而不是悄悄按钟表时间排
    assert client.get("/api/yinpan", params={"time": good["time"]}).status_code == 422


@pytest.mark.parametrize("month, day, minutes", [  # 天文年历中均时差的四个极值
    (2, 11, -14.25), (5, 14, 3.68), (7, 26, -6.5), (11, 3, 16.42),
])
def test_equation_of_time(month, day, minutes):
    t = datetime(2024, month, day, 12, tzinfo=timezone.utc)
    assert equation_of_time(t) == pytest.approx(minutes, abs=0.1)


def test_true_solar_time_changes_hour_and_ju():
    c = compute(datetime(2019, 5, 2, 9, 9), longitude=87.62)  # 乌鲁木齐，约 07:02
    assert (c.solar_time.time.hour, c.solar_time.time.minute) == (7, 2)
    assert (c.pillars.hour, c.ju_terms, c.plate.ju) == ("戊辰", [12, 3, 28, 5], 3)


def test_day_changes_at_23_true_solar_time():
    # 北京 2 月中旬真太阳时比钟表慢约 29 分
    early = compute(datetime(2024, 2, 11, 23, 10), longitude=116.41)
    late = compute(datetime(2024, 2, 11, 23, 40), longitude=116.41)
    assert (early.pillars.hour[1], early.lunar.day) == ("亥", 2)
    assert (late.pillars.hour[1], late.lunar.day) == ("子", 3)
    assert early.pillars.day != late.pillars.day


def test_china_daylight_saving():
    c = compute(datetime(1988, 7, 1, 12, 0), longitude=120)
    assert c.solar_time.longitude_minutes == pytest.approx(-60)


def test_solar_terms_use_absolute_time_overseas():
    # 冬至为北京时间 17:20，即洛杉矶 01:20
    la = {"longitude": -118.24, "tz": "America/Los_Angeles"}
    before, after = compute(datetime(2024, 12, 21, 1, 10), **la), compute(datetime(2024, 12, 21, 1, 30), **la)
    assert (before.plate.dun, after.plate.dun) == ("阴", "阳")
    assert after.pillars.hour[1] == "丑"
