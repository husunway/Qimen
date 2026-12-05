"""阴盘奇门排盘引擎（转盘，天禽寄坤二宫）。

compute()      由公历时间起局
build_plate()  由阴阳遁、局数和时柱直接布盘，不涉及历法
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from typing import Literal
from zoneinfo import ZoneInfo

from lunar_python import Solar

from .gua import Gua, hexagram
from .solar_time import SolarTime, true_solar_time

# 节气表用固定的东八区，不能用 Asia/Shanghai（历史上有夏令时）
BEIJING = timezone(timedelta(hours=8))

Dun = Literal["阳", "阴"]
YearBy = Literal["lichun", "lunar"]

GAN = "甲乙丙丁戊己庚辛壬癸"
ZHI = "子丑寅卯辰巳午未申酉戌亥"

# 三奇六仪的布局顺序；前六个也依次是六旬的旬首（甲子戊、甲戌己……）
YI_QI = "戊己庚辛壬癸丁丙乙"

# 外圈八宫，从坎宫起顺时针。星、门按各自本宫与之对齐。
RING = (1, 8, 3, 4, 9, 2, 7, 6)
STARS = ("天蓬", "天任", "天冲", "天辅", "天英", "天芮", "天柱", "天心")
GATES = ("休门", "生门", "伤门", "杜门", "景门", "死门", "惊门", "开门")
GODS = ("值符", "腾蛇", "太阴", "六合", "白虎", "玄武", "九地", "九天")

PALACE_NAMES = {1: "坎", 2: "坤", 3: "震", 4: "巽", 6: "乾", 7: "兑", 8: "艮", 9: "离"}
ZHI_PALACE = dict(zip(ZHI, (1, 8, 8, 3, 4, 4, 9, 2, 2, 7, 6, 6)))

# 四害中的击刑、入墓、门迫（空亡随时柱而定）
JI_XING = {"戊": 3, "己": 2, "庚": 8, "辛": 9, "壬": 4, "癸": 4}
RU_MU = {"乙": 6, "丙": 6, "戊": 6, "丁": 8, "己": 8, "庚": 8, "辛": 4, "壬": 4, "癸": 2}
MEN_PO = {
    "休门": (9,), "生门": (1,), "死门": (1,), "伤门": (2, 8),
    "杜门": (2, 8), "景门": (6, 7), "惊门": (3, 4), "开门": (3, 4),
}

# 冬至（含）到夏至（不含）为阳遁
YANG_TERMS = frozenset(
    "冬至 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种".split()
)


@dataclass(frozen=True)
class Palace:
    palace: int
    name: str
    god: str
    star: str
    with_qin: bool  # 天禽随天芮同宫
    gate: str
    heaven: list[str]
    earth: list[str]
    hidden: list[str]
    kong: bool
    horse: bool
    ji_xing: list[str]  # 本宫天盘干中击刑的干
    ru_mu: list[str]  # 本宫天盘干中入墓的干
    men_po: bool
    gua: Gua  # 星的本宫为上卦，门的本宫为下卦


@dataclass(frozen=True)
class Plate:
    dun: Dun
    ju: int
    xun_shou: str
    zhi_fu: str
    zhi_fu_palace: int
    zhi_shi: str
    zhi_shi_palace: int
    kong: list[str]
    horse: str
    center: str  # 中五宫地盘干
    palaces: list[Palace]  # 八宫，从坎宫起顺时针


@dataclass(frozen=True)
class Pillars:
    year: str
    month: str
    day: str
    hour: str


@dataclass(frozen=True)
class LunarDate:
    year: str
    month: int  # 闰月为负数
    day: int
    text: str


@dataclass(frozen=True)
class SolarTerm:
    name: str
    time: str  # 北京时间


@dataclass(frozen=True)
class Chart:
    solar_time: SolarTime | None  # 未启用真太阳时则为空
    pillars: Pillars
    lunar: LunarDate
    ju_terms: list[int]  # 年支序数、农历月、农历日、时支序数
    prev_term: SolarTerm
    next_term: SolarTerm
    plate: Plate


def ganzhi_index(ganzhi: str) -> int:
    """干支在六十甲子中的序号，甲子为 0。"""
    for i in range(60):
        if GAN[i % 10] + ZHI[i % 12] == ganzhi:
            return i
    raise ValueError(f"无效干支：{ganzhi}")


def _wrap9(n: int) -> int:
    return (n - 1) % 9 + 1


def _ring_index(palace: int) -> int:
    return RING.index(2 if palace == 5 else palace)


def _fly(first_stem: str, start: int, step: int) -> dict[int, str]:
    """从 start 宫起，按三奇六仪顺序飞布九宫；step 为 1（阳顺）或 -1（阴逆）。"""
    offset = YI_QI.index(first_stem)
    return {_wrap9(start + i * step): YI_QI[(offset + i) % 9] for i in range(9)}


def _lodged(stems: dict[int, str], palace: int) -> list[str]:
    """某宫的干；坤宫带上寄宫的中五宫干。"""
    return [stems[2], stems[5]] if palace == 2 else [stems[palace]]


def build_plate(dun: Dun, ju: int, hour_index: int, with_hidden: bool = True) -> Plate:
    """with_hidden=False 时不排隐干（阳盘）。"""
    step = 1 if dun == "阳" else -1
    earth = _fly("戊", ju, step)
    palace_of = {stem: palace for palace, stem in earth.items()}

    xun, since_xun = divmod(hour_index, 10)
    lead_stem = YI_QI[xun]
    # 甲遁于六仪之下，甲时以旬首代替时干
    hour_stem = GAN[since_xun] if since_xun else lead_stem

    lead_palace = palace_of[lead_stem]
    gate_palace = _wrap9(lead_palace + since_xun * step)
    lead_ring = _ring_index(lead_palace)
    hour_ring = _ring_index(palace_of[hour_stem])
    gate_ring = _ring_index(gate_palace)

    # 隐干：时干加在值使门所落之宫，其余随地盘干顺时针转一圈。
    # 若值使恰落时干本宫（含所有甲时），转出来与地盘完全相同，
    # 改为时干入中宫，阳顺阴逆飞布；时干本就在中宫时，改用坤宫地盘干入中。
    hidden_fly = None
    if hour_ring == gate_ring:
        hidden_fly = _fly(earth[2] if hour_stem == earth[5] else hour_stem, 5, step)

    first_kong = (10 - xun * 2) % 12
    kong = [ZHI[first_kong], ZHI[first_kong + 1]]
    kong_palaces = {ZHI_PALACE[z] for z in kong}
    # 申子辰马在寅，巳酉丑马在亥，寅午戌马在申，亥卯未马在巳
    horse = "寅亥申巳"[hour_index % 12 % 4]

    palaces = []
    for i, palace in enumerate(RING):
        star_from = (i - hour_ring + lead_ring) % 8
        heaven = _lodged(earth, RING[star_from])
        gate = GATES[(i - gate_ring + lead_ring) % 8]
        if not with_hidden:
            hidden = []
        elif hidden_fly:
            hidden = _lodged(hidden_fly, palace)
        else:
            hidden = _lodged(earth, RING[(i - gate_ring + hour_ring) % 8])
        palaces.append(Palace(
            palace=palace,
            name=PALACE_NAMES[palace],
            god=GODS[(i - hour_ring) * step % 8],
            star=STARS[star_from],
            with_qin=RING[star_from] == 2,
            gate=gate,
            heaven=heaven,
            earth=_lodged(earth, palace),
            hidden=hidden,
            kong=palace in kong_palaces,
            horse=ZHI_PALACE[horse] == palace,
            ji_xing=[s for s in heaven if JI_XING.get(s) == palace],
            ru_mu=[s for s in heaven if RU_MU.get(s) == palace],
            men_po=palace in MEN_PO[gate],
            gua=hexagram(
                upper=PALACE_NAMES[RING[star_from]],
                lower=PALACE_NAMES[RING[GATES.index(gate)]],
            ),
        ))

    return Plate(
        dun=dun,
        ju=ju,
        xun_shou="甲" + ZHI[-xun * 2 % 12] + lead_stem,
        zhi_fu="天禽" if lead_palace == 5 else STARS[lead_ring],
        zhi_fu_palace=RING[hour_ring],
        zhi_shi=GATES[lead_ring],
        zhi_shi_palace=RING[gate_ring],
        kong=kong,
        horse=horse,
        center=earth[5],
        palaces=palaces,
    )


def _lunar(t: datetime):
    return Solar.fromYmdHms(t.year, t.month, t.day, t.hour, t.minute, t.second).getLunar()


@dataclass(frozen=True)
class Moment:
    """阴盘、阳盘共用的历法部分。"""
    solar_time: SolarTime | None
    local_time: datetime  # 定日时所用的当地时间（真太阳时或钟表时间）
    day_date: date  # 日柱所属的日期：子初换日时 23 点后算次日
    pillars: Pillars
    lunar: LunarDate
    lunar_day: object  # lunar_python 的 Lunar，农历日按 day_date
    prev_term: SolarTerm  # 按节气交接的绝对时刻
    next_term: SolarTerm


def moment(
    time: datetime,
    longitude: float | None = None,
    tz: str = "Asia/Shanghai",
    day_start: Literal[0, 23] = 23,
) -> Moment:
    """年柱、月柱、节气取决于节气的绝对时刻；日柱、时柱、农历日取当地时间。

    time       当地钟表时间，不带时区
    longitude  东经为正；给出则当地时间按真太阳时计，None 则直接用钟表时间
    tz         钟表时间所在的 IANA 时区，夏令时自动处理
    day_start  23 = 子初换日；0 = 零点换日（日柱与农历日一致处理）
    """
    instant = time.replace(tzinfo=ZoneInfo(tz))
    solar_time = None if longitude is None else true_solar_time(instant, longitude)
    local_time = time if solar_time is None else solar_time.time

    season = _lunar(instant.astimezone(BEIJING))
    local = _lunar(local_time)
    late_zi = day_start == 23 and local_time.hour == 23
    day_date = local_time.date() + timedelta(days=1 if late_zi else 0)
    lunar_day = _lunar(local_time + timedelta(days=1)) if late_zi else local

    prev_term, next_term = season.getPrevJieQi(), season.getNextJieQi()
    return Moment(
        solar_time=solar_time,
        local_time=local_time,
        day_date=day_date,
        pillars=Pillars(
            year=season.getYearInGanZhiExact(),
            month=season.getMonthInGanZhiExact(),
            day=local.getDayInGanZhiExact() if day_start == 23 else local.getDayInGanZhiExact2(),
            hour=local.getTimeInGanZhi(),
        ),
        lunar=LunarDate(
            year=lunar_day.getYearInGanZhi(),
            month=lunar_day.getMonth(),
            day=lunar_day.getDay(),
            text=f"{lunar_day.getMonthInChinese()}月{lunar_day.getDayInChinese()}",
        ),
        lunar_day=lunar_day,
        prev_term=SolarTerm(prev_term.getName(), prev_term.getSolar().toYmdHms()),
        next_term=SolarTerm(next_term.getName(), next_term.getSolar().toYmdHms()),
    )


def compute(
    time: datetime,
    longitude: float | None = None,
    tz: str = "Asia/Shanghai",
    day_start: Literal[0, 23] = 23,
    year_by: YearBy = "lichun",
) -> Chart:
    """阴盘起局。参数见 moment()；year_by 为定局用的年支：lichun = 立春换年；lunar = 正月初一换年。"""
    m = moment(time, longitude, tz, day_start)
    pillars, lunar_day = m.pillars, m.lunar_day

    # 阴盘定局：(年支序数 + 农历月 + 农历日 + 时支序数) ÷ 9 取余，余 0 作 9。闰月按本月月数。
    year_zhi = lunar_day.getYearZhi() if year_by == "lunar" else pillars.year[1]
    ju_terms = [
        ZHI.index(year_zhi) + 1,
        abs(lunar_day.getMonth()),
        lunar_day.getDay(),
        ZHI.index(pillars.hour[1]) + 1,
    ]
    dun: Dun = "阳" if m.prev_term.name in YANG_TERMS else "阴"

    return Chart(
        solar_time=m.solar_time,
        pillars=pillars,
        lunar=m.lunar,
        ju_terms=ju_terms,
        prev_term=m.prev_term,
        next_term=m.next_term,
        plate=build_plate(dun, _wrap9(sum(ju_terms)), ganzhi_index(pillars.hour)),
    )
