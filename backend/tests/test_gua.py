import pytest

from qimen.gua import TRIGRAMS, hexagram
from qimen.yinpan import build_plate, ganzhi_index


@pytest.mark.parametrize("upper, lower, full_name, lines", [
    ("乾", "坤", "天地否", "000111"),
    ("坤", "乾", "地天泰", "111000"),
    ("坎", "离", "水火既济", "101010"),
    ("离", "坎", "火水未济", "010101"),
    ("坎", "震", "水雷屯", "100010"),
    ("艮", "坎", "山水蒙", "010001"),
    ("巽", "兑", "风泽中孚", "110011"),
    ("震", "艮", "雷山小过", "001100"),
    ("乾", "乾", "乾为天", "111111"),
    ("坎", "坎", "坎为水", "010010"),
])
def test_hexagram(upper, lower, full_name, lines):
    gua = hexagram(upper, lower)
    assert (gua.full_name, gua.lines) == (full_name, lines)


def test_all_64_are_distinct():
    all_gua = [hexagram(u, d) for u in TRIGRAMS for d in TRIGRAMS]
    assert len({g.name for g in all_gua}) == len({g.lines for g in all_gua}) == 64


def test_plate_uses_star_above_gate():
    plate = build_plate("阳", 2, ganzhi_index("乙巳"))
    assert {p.palace: (p.star, p.gate, p.gua.full_name) for p in plate.palaces} == {
        1: ("天心", "生门", "天山遁"),
        8: ("天蓬", "伤门", "水雷屯"),
        3: ("天任", "杜门", "山风蛊"),
        4: ("天冲", "景门", "雷火丰"),
        9: ("天辅", "死门", "风地观"),
        2: ("天英", "惊门", "火泽睽"),
        7: ("天芮", "开门", "地天泰"),
        6: ("天柱", "休门", "泽水困"),
    }


def test_tianxin_with_simen_is_pi():
    found = {
        p.gua.full_name
        for hour in range(60) for ju in range(1, 10)
        for p in build_plate("阳", ju, hour).palaces
        if (p.star, p.gate) == ("天心", "死门")
    }
    assert found == {"天地否"}
