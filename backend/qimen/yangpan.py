"""阳盘奇门（时家转盘）排盘：按节气三元定局，拆补法或置闰法；布盘与阴盘相同，不排隐干。"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal

from lunar_python import Solar

from .solar_time import SolarTime
from .yinpan import (
    YANG_TERMS, Dun, LunarDate, Pillars, Plate, SolarTerm, build_plate, ganzhi_index, moment,
)

Method = Literal["chaibu", "zhirun"]

# 从冬至起的二十四节气
TERMS = (
    "冬至 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 "
    "夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪"
).split()

# 各节气上、中、下三元的局数
JU_TABLE = dict(zip(TERMS, (
    (1, 7, 4), (2, 8, 5), (3, 9, 6), (8, 5, 2), (9, 6, 3), (1, 7, 4),
    (3, 9, 6), (4, 1, 7), (5, 2, 8), (4, 1, 7), (5, 2, 8), (6, 3, 9),
    (9, 3, 6), (8, 2, 5), (7, 1, 4), (2, 5, 8), (1, 4, 7), (9, 3, 6),
    (7, 1, 4), (6, 9, 3), (5, 8, 2), (6, 9, 3), (5, 8, 2), (4, 7, 1),
)))
YUAN = ("上元", "中元", "下元")

# 置闰法：上元符头早于冬至、夏至超过九天，就在其前的大雪、芒种置闰
SUPER_LIMIT_DAYS = 9

_EPOCH = date(2000, 1, 1)
_EPOCH_INDEX = ganzhi_index(Solar.fromYmd(2000, 1, 1).getLunar().getDayInGanZhi())


def day_index(d: date) -> int:
    """某日日柱在六十甲子中的序号。"""
    return (_EPOCH_INDEX + (d - _EPOCH).days) % 60


def _date(solar) -> date:
    return date(solar.getYear(), solar.getMonth(), solar.getDay())


def _terms_from(start: date, count: int) -> list[tuple[str, date]]:
    """从 start 当天起（含）依次的 count 个节气及其交接日（北京时间）。"""
    out = []
    lunar = Solar.fromYmd(start.year, start.month, start.day).getLunar()
    while len(out) < count:
        term = lunar.getNextJieQi()
        out.append((term.getName(), _date(term.getSolar())))
        lunar = term.getSolar().next(1).getLunar()
    return out


def _solstices(year: int) -> list[tuple[str, date]]:
    out = []
    for y in (year - 1, year, year + 1):
        for month in (6, 12):
            out += _terms_from(date(y, month, 10), 1)
    assert [name for name, _ in out] == ["夏至", "冬至"] * 3
    return out


def _anchor(solstice: date) -> date:
    """冬至、夏至所用上元的符头日：前一个上元符头不超过九天即超神用之，否则置闰后用下一个。"""
    before = solstice - timedelta(days=day_index(solstice) % 15)
    return before if (solstice - before).days <= SUPER_LIMIT_DAYS else before + timedelta(days=15)


@dataclass(frozen=True)
class JuInfo:
    method: Method
    term: str  # 定局所用节气
    yuan: str
    fu_tou: str  # 本元符头（甲或己日）
    fu_tou_date: str
    term_date: str  # 该节气的交接日（北京时间）
    # 置闰法：该节气上元符头比节气早几天，正为超神、负为接气、0 为正授；拆补法为 None
    lead_days: int | None
    run: bool  # 置闰法的闰局（重复芒种或大雪）


@dataclass(frozen=True)
class YangChart:
    solar_time: SolarTime | None
    pillars: Pillars
    lunar: LunarDate
    prev_term: SolarTerm
    next_term: SolarTerm
    ju_info: JuInfo
    plate: Plate


def _zhirun(day: date) -> tuple[str, date, int, bool]:
    """置闰法：返回定局节气、其交接日、超神天数、是否闰局。"""
    block = day - timedelta(days=day_index(day) % 15)  # 本旬上元符头
    candidates = [(name, _anchor(d), d) for name, d in _solstices(day.year)]
    name, anchor, solstice = max((c for c in candidates if c[1] <= block), key=lambda c: c[1])
    k = (block - anchor).days // 15
    if k > 12:
        raise RuntimeError(f"置闰计算异常：{day} 距 {name} 上元 {k} 个三元")
    run = k == 12
    position = min(k, 11)
    term, term_date = _terms_from(solstice, position + 1)[position]
    assert term == TERMS[TERMS.index(name) + position]
    lead = (term_date - (anchor + timedelta(days=15 * position))).days
    return term, term_date, lead, run


def compute(
    time: datetime,
    longitude: float | None = None,
    tz: str = "Asia/Shanghai",
    day_start: Literal[0, 23] = 23,
    method: Method = "chaibu",
) -> YangChart:
    m = moment(time, longitude, tz, day_start)
    d = ganzhi_index(m.pillars.day)
    assert day_index(m.day_date) == d
    since_fu_tou = d % 5
    yuan = d % 15 // 5

    if method == "chaibu":
        # 拆补法：节气按交接时刻，元按日柱符头
        term = m.prev_term.name
        term_date = m.prev_term.time[:10]
        lead, run = None, False
    else:
        term, day, lead, run = _zhirun(m.day_date)
        term_date = day.isoformat()

    dun: Dun = "阳" if term in YANG_TERMS else "阴"
    fu_tou = d - since_fu_tou
    return YangChart(
        solar_time=m.solar_time,
        pillars=m.pillars,
        lunar=m.lunar,
        prev_term=m.prev_term,
        next_term=m.next_term,
        ju_info=JuInfo(
            method=method,
            term=term,
            yuan=YUAN[yuan],
            fu_tou="甲乙丙丁戊己庚辛壬癸"[fu_tou % 10] + "子丑寅卯辰巳午未申酉戌亥"[fu_tou % 12],
            fu_tou_date=(m.day_date - timedelta(days=since_fu_tou)).isoformat(),
            term_date=term_date,
            lead_days=lead,
            run=run,
        ),
        plate=build_plate(dun, JU_TABLE[term][yuan], ganzhi_index(m.pillars.hour), with_hidden=False),
    )
