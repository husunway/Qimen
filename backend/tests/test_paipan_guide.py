"""“学习 · 阴盘排盘”页（frontend/components/PaipanGuide.tsx）的例题数字都要由程序排出：这里逐项核对。"""

from datetime import datetime

from qimen import yinpan

GUIDE = {  # 宫：八神、九星、天盘干、八门、地盘干、隐干（与 PaipanGuide.tsx 的表一致）
    1: ("太阴", "天英", "戊", "死门", "己", "乙"),
    8: ("六合", "天芮", "庚癸", "惊门", "乙", "辛"),
    3: ("白虎", "天柱", "丙", "开门", "辛", "壬"),
    4: ("玄武", "天心", "丁", "休门", "壬", "戊"),
    9: ("九地", "天蓬", "己", "生门", "戊", "庚癸"),
    2: ("九天", "天任", "乙", "伤门", "庚癸", "丙"),
    7: ("值符", "天冲", "辛", "杜门", "丙", "丁"),
    6: ("腾蛇", "天辅", "壬", "景门", "丁", "己"),
}


def test_paipan_guide_example():
    c = yinpan.compute(datetime(2025, 3, 18, 17, 0), longitude=116.41, tz="Asia/Shanghai", day_start=23)
    assert c.solar_time.time.strftime("%H:%M") == "16:37"
    assert (c.pillars.year, c.pillars.month, c.pillars.day, c.pillars.hour) == ("乙巳", "己卯", "丙戌", "丙申")
    assert c.lunar.text == "二月十九" and c.prev_term.name == "惊蛰" and c.next_term.name == "春分"
    assert c.ju_terms == [6, 2, 19, 9]
    p = c.plate
    assert (p.dun, p.ju, p.xun_shou, p.zhi_fu, p.zhi_shi, p.zhi_fu_palace, p.zhi_shi_palace) == (
        "阳", 9, "甲午辛", "天冲", "伤门", 7, 2,
    )
    assert p.kong == ["辰", "巳"] and p.horse == "寅" and p.center == "癸"
    for x in p.palaces:
        god, star, heaven, gate, earth, hidden = GUIDE[x.palace]
        assert (x.god, x.star, "".join(x.heaven), x.gate, "".join(x.earth), "".join(x.hidden)) == (
            god, star, heaven, gate, earth, hidden,
        ), x.palace
    harms = {x.palace: (x.kong, x.horse, x.ji_xing, x.ru_mu, x.men_po) for x in p.palaces}
    assert [k for k, v in harms.items() if v[0]] == [4]
    assert harms[8][1:4] == (True, ["庚"], ["庚"])
    assert sorted(k for k, v in harms.items() if v[4]) == [1, 2, 3, 6]
