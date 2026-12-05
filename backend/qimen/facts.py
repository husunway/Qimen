"""断局所需的事实：四害清单、各干落宫、旺衰、干支日历。能算准的都在这里算，不交给 AI。"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from lunar_python import Solar

from .yinpan import (
    GAN, GATES, JI_XING, PALACE_NAMES, RING, RU_MU, STARS, YI_QI, ZHI,
    Chart, Palace, Plate, ganzhi_index,
)

PALACE_ELEMENTS = {1: "水", 2: "土", 3: "木", 4: "木", 6: "金", 7: "金", 8: "土", 9: "火"}
ZHI_ELEMENTS = dict(zip(ZHI, "水土木木土火火土金金土水"))
# 五行相生的顺序：后一个为前一个所生，隔一个为所克
CYCLE = "木火土金水"

# 星、门按五行入墓。土的墓库各家分歧较大，不判。
ELEMENT_TOMB = {"木": 2, "火": 6, "金": 8, "水": 4}

CALENDAR_DAYS = 60


@dataclass(frozen=True)
class Harm:
    palace: str
    kind: str  # 空亡、入墓、击刑、门迫
    subject: str


def label(palace: int) -> str:
    return f"{PALACE_NAMES[palace]}{palace}"


def star_element(star: str) -> str:
    return PALACE_ELEMENTS[RING[STARS.index(star)]]


def gate_element(gate: str) -> str:
    return PALACE_ELEMENTS[RING[GATES.index(gate)]]


def list_harms(plate: Plate) -> list[Harm]:
    harms = []
    for p in plate.palaces:
        where = label(p.palace)
        layers = (("天盘", p.heaven), ("地盘", p.earth), ("隐干", p.hidden))
        if p.kong:
            harms.append(Harm(where, "空亡", (
                f"{p.star}、{p.gate}、{p.god}、天盘{''.join(p.heaven)}、地盘{''.join(p.earth)}落空"
            )))
        for layer, stems in layers:
            harms += [Harm(where, "入墓", layer + s) for s in stems if RU_MU.get(s) == p.palace]
        for name, element in ((p.star, star_element(p.star)), (p.gate, gate_element(p.gate))):
            if ELEMENT_TOMB.get(element) == p.palace:
                harms.append(Harm(where, "入墓", name))
        for layer, stems in layers:
            harms += [Harm(where, "击刑", layer + s) for s in stems if JI_XING.get(s) == p.palace]
        if p.men_po:
            harms.append(Harm(where, "门迫", p.gate))
    return harms


def gate_relation(p: Palace) -> str:
    gate, palace = CYCLE.index(gate_element(p.gate)), CYCLE.index(PALACE_ELEMENTS[p.palace])
    return ("门宫比和", "门生宫", "门迫（门克宫）", "门制（宫克门）", "宫生门")[(palace - gate) % 5]


def strengths(month_zhi: str) -> dict[str, str]:
    """五行在月令中的旺相休囚死。"""
    month = CYCLE.index(ZHI_ELEMENTS[month_zhi])
    return {e: "旺相死囚休"[(i - month) % 5] for i, e in enumerate(CYCLE)}


def visible_stem(ganzhi: str) -> str:
    """甲遁于六仪之下，以旬首代替。"""
    return YI_QI[ganzhi_index(ganzhi) // 10] if ganzhi[0] == "甲" else ganzhi[0]


def locate(plate: Plate, stem: str) -> str:
    heaven = next(p.palace for p in plate.palaces if stem in p.heaven)
    earth = next(p.palace for p in plate.palaces if stem in p.earth)
    hidden = next(p.palace for p in plate.palaces if stem in p.hidden)
    return f"天盘{stem}在{label(heaven)}，地盘{stem}在{label(earth)}，隐干{stem}在{label(hidden)}"


def year_ganzhi(year: int) -> str:
    return GAN[(year - 4) % 10] + ZHI[(year - 4) % 12]


def _calendar(start: datetime) -> list[str]:
    lines = []
    for i in range(CALENDAR_DAYS):
        day = start + timedelta(days=i)
        lunar = Solar.fromYmd(day.year, day.month, day.day).getLunar()
        lines.append(f"{day:%Y-%m-%d}{lunar.getDayInGanZhi()}")
    return lines


def _months(start: datetime) -> list[str]:
    lines = []
    lunar = Solar.fromYmd(start.year, start.month, start.day).getLunar()
    for _ in range(12):
        term = lunar.getNextJie()
        solar = term.getSolar()
        # 交节次日的月柱即该节所起之月
        lunar = solar.next(1).getLunar()
        lines.append(f"{solar.toYmd()}{term.getName()}起{lunar.getMonthInGanZhiExact()}月")
    return lines


def describe(
    chart: Chart,
    local_time: datetime,
    birth_year: int | None = None,
    other_birth_year: int | None = None,
) -> str:
    """盘面资料，Markdown 格式。local_time 为起局的当地钟表时间。"""
    plate, pillars = chart.plate, chart.pillars
    out = ["# 盘面资料", "", "## 起局信息", ""]
    out.append(f"- 公历：{local_time:%Y-%m-%d %H:%M}（当地钟表时间）")
    if chart.solar_time:
        out.append(f"- 真太阳时：{chart.solar_time.time:%Y-%m-%d %H:%M}（据此定日时）")
    out += [
        f"- 农历：{chart.lunar.year}年{chart.lunar.text}",
        f"- 四柱：{pillars.year}年 {pillars.month}月 {pillars.day}日 {pillars.hour}时",
        f"- 局数：{plate.dun}遁{plate.ju}局",
        f"- 节气：{chart.prev_term.name}后，{chart.next_term.name}前",
        f"- 旬首：{plate.xun_shou}；值符：{plate.zhi_fu}落{label(plate.zhi_fu_palace)}；"
        f"值使：{plate.zhi_shi}落{label(plate.zhi_shi_palace)}",
        f"- 时旬空：{''.join(plate.kong)}；马星：{plate.horse}",
        f"- 中五宫地盘干：{plate.center}，寄坤2",
        "",
        "## 九宫",
        "",
        "| 宫 | 宫五行 | 八神 | 九星 | 八门 | 天盘干 | 地盘干 | 隐干 | 门宫关系 | 空亡 | 马星 | 星门成卦 |",
        "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    ]
    for p in sorted(plate.palaces, key=lambda p: p.palace):
        out.append("| " + " | ".join([
            label(p.palace), PALACE_ELEMENTS[p.palace], p.god,
            p.star + ("（天禽同宫）" if p.with_qin else ""), p.gate,
            "".join(p.heaven), "".join(p.earth), "".join(p.hidden),
            gate_relation(p), "空" if p.kong else "", "马" if p.horse else "", p.gua.full_name,
        ]) + " |")

    out += ["", "## 各干落宫", ""]
    subjects = [
        ("年干", pillars.year), ("月干", pillars.month), ("日干", pillars.day), ("时干", pillars.hour),
    ]
    if birth_year:
        subjects.append(("求测人年命", year_ganzhi(birth_year)))
    if other_birth_year:
        subjects.append(("对方年命", year_ganzhi(other_birth_year)))
    for name, ganzhi in subjects:
        stem = visible_stem(ganzhi)
        note = f"，甲遁于{stem}" if ganzhi[0] == "甲" else ""
        out.append(f"- {name}（{ganzhi}{note}）：{locate(plate, stem)}")

    harms = list_harms(plate)
    out += ["", f"## 四害清单（共 {len(harms)} 条，完整）", ""]
    for kind in ("空亡", "入墓", "击刑", "门迫"):
        items = [f"{h.palace}宫 {h.subject}" for h in harms if h.kind == kind]
        out.append(f"- {kind}（{len(items)} 条）：{'；'.join(items) or '本盘无'}")

    month_zhi = pillars.month[1]
    out += [
        "",
        f"## 月令旺衰（{month_zhi}月）",
        "",
        "、".join(f"{e}{s}" for e, s in strengths(month_zhi).items()),
        "",
        f"## 起局日起 {CALENDAR_DAYS} 天的日干支",
        "",
        "，".join(_calendar(local_time)),
        "",
        "## 此后十二个月",
        "",
        "，".join(_months(local_time)),
    ]
    return "\n".join(out)
