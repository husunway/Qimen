"""阴盘四害的化解：按常用原则逐条给出择时、方位、象法和行事建议，全部由程序推算，不调用 AI。

空亡：填实或冲实——等该地支的日、时到来，或用对冲之支冲起。
入墓：冲墓——用与墓库相冲的日、时、方位打开墓库。
击刑：以合解刑——用与受刑地支相合的日、时化解。
门迫：五行通关——门克宫，取门所生、又能生宫的五行调和。
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from .facts import CYCLE, PALACE_ELEMENTS, gate_element, label, list_harms
from .yinpan import JI_XING, ZHI, ZHI_PALACE, Chart, ganzhi_index
from .i18n import is_en, tr

DIRECTIONS = {1: "正北", 8: "东北", 3: "正东", 4: "东南", 9: "正南", 2: "西南", 7: "正西", 6: "西北"}
ZHI_DIRECTIONS = dict(zip(ZHI, "正北 东北 东北 正东 东南 东南 正南 西南 西南 正西 西北 西北".split()))

# 墓库：乾6戌（火土）、艮8丑（金）、巽4辰（水）、坤2未（木）
TOMB_ZHI = {6: "戌", 8: "丑", 4: "辰", 2: "未"}
# 击刑：六仪所代表的甲旬之支刑宫支
XING_ZHI = {"戊": ("子", "卯"), "己": ("戌", "未"), "庚": ("申", "寅"), "辛": ("午", "午"), "壬": ("辰", "辰"), "癸": ("寅", "巳")}
LIU_HE = dict(zip("子丑寅卯辰巳午未申酉戌亥", "丑子亥戌酉申未午巳辰卯寅"))

OBJECTS = {
    "木": "绿植、木制品或青绿色物件",
    "火": "灯具、蜡烛或红紫色物件",
    "土": "陶瓷、石头或黄褐色物件",
    "金": "金属器物或白色、金色物件",
    "水": "鱼缸、流水摆件或黑蓝色物件",
}

OBJECTS_EN = {
    "木": "plants, wooden things or green items",
    "火": "lamps, candles or red/purple items",
    "土": "ceramics, stones or yellow/brown items",
    "金": "metal objects or white/gold items",
    "水": "a fish tank, a water feature or black/blue items",
}
DIR_EN = {"正北": "north", "东北": "northeast", "正东": "east", "东南": "southeast",
          "正南": "south", "西南": "southwest", "正西": "west", "西北": "northwest"}
ELEMENT_EN = {"木": "Wood", "火": "Fire", "土": "Earth", "金": "Metal", "水": "Water"}
WHY_EN = {"填实": "fills the void", "冲实": "clashes the void", "冲墓": "opens the tomb", "合解": "combination resolves it"}


def _subject(s: str) -> str:
    """四害涉及的对象，如 天盘戊、天蓬、休门、天盘乙丙落空"""
    if not is_en():
        return s
    for zh, en in (("天盘", "heaven "), ("地盘", "earth "), ("隐干", "hidden "), ("、", ", "), ("落空", " void")):
        s = s.replace(zh, en)
    return s


def _why(why: str) -> str:
    return tr(why, f"{why} ({WHY_EN[why]})") if why in WHY_EN else why


DAYS_AHEAD = 30
HOURS_AHEAD = 18  # 三十六小时内的时辰
SHOW = 3


def chong(z: str) -> str:
    return ZHI[(ZHI.index(z) + 6) % 12]


@dataclass(frozen=True)
class Timing:
    when: str  # 2019-05-04（辛丑日） 或 05-02 13:02–15:02（未时）
    why: str  # 填实、冲实、冲墓、合解


@dataclass(frozen=True)
class Remedy:
    palace: str
    direction: str
    kind: str
    subjects: list[str]
    principle: str
    days: list[Timing]
    hours: list[Timing]
    image: str  # 象法
    action: str  # 行事


@dataclass(frozen=True)
class RemedyReport:
    total_harms: int
    remedies: list[Remedy]
    note: str


class _Clock:
    """把真太阳时的时辰换算成当地钟表时间，并列出未来的日、时。"""

    def __init__(self, chart: Chart, clock_time: datetime, day_date: date):
        solar = chart.solar_time.time if chart.solar_time else clock_time
        self.offset = solar - clock_time  # 真太阳时比钟表快多少
        self.day_date = day_date
        self.day_index = ganzhi_index(chart.pillars.day)
        # 当前时辰的起点（真太阳时）：子时从 23 点起
        start_hour = (solar.hour + 1) // 2 * 2 - 1
        self.hour_start = solar.replace(minute=0, second=0, microsecond=0) + timedelta(
            hours=start_hour - solar.hour
        )
        self.hour_index = ganzhi_index(chart.pillars.hour)

    def days(self, wanted: dict[str, str]) -> list[Timing]:
        out = []
        for i in range(DAYS_AHEAD):
            idx = (self.day_index + i) % 60
            z = ZHI[idx % 12]
            if z in wanted:
                d = self.day_date + timedelta(days=i)
                out.append(Timing(tr(f"{d:%Y-%m-%d}（{_ganzhi(idx)}日）", f"{d:%Y-%m-%d} ({_ganzhi(idx)} day)"), _why(wanted[z])))
        return out[:SHOW]

    def hours(self, wanted: dict[str, str]) -> list[Timing]:
        out = []
        for i in range(HOURS_AHEAD):
            idx = (self.hour_index + i) % 60
            z = ZHI[idx % 12]
            if z in wanted:
                start = self.hour_start + timedelta(hours=2 * i) - self.offset
                end = start + timedelta(hours=2)
                out.append(Timing(_hour_text(start, end, idx), _why(wanted[z])))
        return out[:SHOW]

    def gate_free_hours(self, gate: str, recompute: Callable[[datetime], Chart]) -> list[Timing]:
        """之后的时辰里，这个门不受迫的时辰。门迫随每个时辰的盘而变，只能逐个起局。"""
        out = []
        for i in range(1, HOURS_AHEAD):
            start = self.hour_start + timedelta(hours=2 * i) - self.offset
            # 取时辰中点起局，避开换算误差
            plate = recompute(start + timedelta(hours=1)).plate
            p = next(p for p in plate.palaces if p.gate == gate)
            if not p.men_po:
                idx = (self.hour_index + i) % 60
                end = start + timedelta(hours=2)
                out.append(Timing(
                    _hour_text(start, end, idx),
                    tr(f"{gate}落{label(p.palace)}不迫", f"{gate} in {label(p.palace)}, not oppressed"),
                ))
            if len(out) == SHOW:
                break
        return out


def _hour_text(start: datetime, end: datetime, idx: int) -> str:
    return tr(f"{start:%m-%d %H:%M}–{end:%H:%M}（{_ganzhi(idx)}时）", f"{start:%m-%d %H:%M}–{end:%H:%M} ({_ganzhi(idx)} hour)")


def _ganzhi(idx: int) -> str:
    return "甲乙丙丁戊己庚辛壬癸"[idx % 10] + ZHI[idx % 12]


def _palace_number(text: str) -> int:
    return int(text[-1])


def build(
    chart: Chart,
    clock_time: datetime,
    day_date: date,
    recompute: Callable[[datetime], Chart],
    zi_day: bool = True,
) -> RemedyReport:
    """clock_time 为起局的当地钟表时间；day_date 为日柱所属日期；
    recompute 按同样的地点和设置为另一个钟表时间起局；zi_day 为子初（23 点）换日。"""
    clock = _Clock(chart, clock_time, day_date)
    harms = list_harms(chart.plate)
    palaces = {p.palace: p for p in chart.plate.palaces}

    groups: dict[tuple[str, str], list[str]] = {}
    for h in harms:
        groups.setdefault((h.kind, h.palace), []).append(h.subject)

    order = {"空亡": 0, "入墓": 1, "击刑": 2, "门迫": 3}
    remedies = []
    for (kind, where), subjects in sorted(groups.items(), key=lambda g: (order[g[0][0]], g[0][1][-1])):
        n = _palace_number(where)
        direction = DIRECTIONS[n]
        element = PALACE_ELEMENTS[n]
        d_en = DIR_EN[direction]

        if kind == "空亡":
            voids = [z for z in chart.plate.kong if ZHI_PALACE[z] == n]
            wanted = {z: "填实" for z in voids} | {chong(z): "冲实" for z in voids}
            v, c = '、'.join(voids), '、'.join(chong(z) for z in voids)
            principle = tr(
                f"空亡主虚而不实。{v}空，逢{v}日时填实，逢{c}日时冲实。",
                f"A void (空亡) means things are empty and unreal. {'/'.join(voids)} {'are' if len(voids) > 1 else 'is'} void; "
                f"a {'/'.join(voids)} day or hour fills it, a {'/'.join(chong(z) for z in voids)} day or hour clashes it into being.",
            )
            image = tr(f"在{direction}方摆放实物（宜{OBJECTS[element]}），以实填空。",
                       f"Place something solid in the {d_en} ({OBJECTS_EN[element]}) to fill the emptiness.")
            action = tr("此宫所主之事先做铺垫、不要急于定案，等填实或冲实之期再落实。",
                        "Prepare the ground for this palace's affairs but don't settle them yet; finalize when the void is filled or clashed.")
        elif kind == "入墓":
            tomb = TOMB_ZHI[n]
            opener = chong(tomb)
            wanted = {opener: "冲墓"}
            principle = tr(
                f"入墓主闭塞、受困、看不清。{where}为{tomb}库，逢{opener}日时冲开墓库。",
                f"A tomb (入墓) means being blocked, trapped or unable to see clearly. {where} is the {tomb} tomb; a {opener} day or hour clashes it open.",
            )
            image = tr(
                f"清理{direction}方杂物、打开门窗保持通透；需要行动时向{ZHI_DIRECTIONS[opener]}方（{opener}方）去。",
                f"Clear clutter in the {d_en} and open doors and windows; when you need to act, head {DIR_EN[ZHI_DIRECTIONS[opener]]} (the {opener} direction).",
            )
            action = tr("先把信息问清、把卡住的环节理顺，待冲墓之期再推进。",
                        "First get the facts straight and untangle what is stuck; push ahead when the tomb is clashed open.")
        elif kind == "击刑":
            stems = sorted({s[-1] for s in subjects if s[-1] in JI_XING})
            pairs = [XING_ZHI[s] for s in stems]
            punished = sorted({victim for _, victim in pairs})
            wanted = {LIU_HE[z]: "合解" for z in punished}
            desc = tr(
                "、".join(f"{s}（{a}刑{b}）" if a != b else f"{s}（{a}自刑）" for s, (a, b) in zip(stems, pairs)),
                ", ".join(f"{s} ({a} punishes {b})" if a != b else f"{s} ({a} self-punishment)" for s, (a, b) in zip(stems, pairs)),
            )
            principle = tr(
                f"击刑主伤灾、刑罚、争执。{desc}，刑者以合解之，逢{'、'.join(wanted)}日时相合。",
                f"A punishment (击刑) means injury, penalties and disputes. {desc}; a punishment is resolved by combination, on a {'/'.join(wanted)} day or hour.",
            )
            image = tr(f"{direction}方不放刀剪、尖锐金属，可摆放圆润柔和之物缓和刑冲。",
                       f"Keep knives, scissors and sharp metal out of the {d_en}; round, soft objects there ease the clash.")
            action = tr("避免与人硬碰、签约诉讼尽量避开此时此方，凡事留余地。",
                        "Avoid head-on confrontations; keep contracts and lawsuits away from this time and direction, and leave yourself room.")
        else:  # 门迫
            p = palaces[n]
            gate_e = gate_element(p.gate)
            bridge = CYCLE[(CYCLE.index(gate_e) + 1) % 5]
            wanted = {}
            principle = tr(
                f"门迫主事受压、不顺。{p.gate}属{gate_e}，克{where}宫{element}，取{bridge}通关：{gate_e}生{bridge}、{bridge}生{element}。",
                f"An oppressed gate (门迫) means affairs are pressed and don't go smoothly. {p.gate} is {ELEMENT_EN[gate_e]}, which controls {where} palace's {ELEMENT_EN[element]}; "
                f"{ELEMENT_EN[bridge]} bridges them: {ELEMENT_EN[gate_e]} feeds {ELEMENT_EN[bridge]}, {ELEMENT_EN[bridge]} feeds {ELEMENT_EN[element]}.",
            )
            image = tr(f"在{direction}方摆放{OBJECTS[bridge]}，使{gate_e}{bridge}{element}相生。",
                       f"Place {OBJECTS_EN[bridge]} in the {d_en} so {ELEMENT_EN[gate_e]}, {ELEMENT_EN[bridge]} and {ELEMENT_EN[element]} feed each other.")
            action = tr(f"要用{p.gate}办事，改到{p.gate}不受迫的时辰（见下）。",
                        f"To act through {p.gate}, move to an hour when {p.gate} isn't oppressed (below).")

        remedies.append(Remedy(
            palace=where,
            direction=tr(direction, d_en),
            kind=kind,
            subjects=[_subject(s) for s in subjects],
            principle=principle,
            days=clock.days(wanted) if wanted else [],
            hours=clock.hours(wanted) if wanted else clock.gate_free_hours(palaces[n].gate, recompute),
            image=image,
            action=action,
        ))

    note = tr("时辰为当地钟表时间", "Hours are local clock time") + (
        tr("，已按真太阳时换算", ", converted from true solar time") if chart.solar_time else "")
    note += tr("；日以子初（23 点）换日。", "; days change at 23:00.") if zi_day else tr("；日以零点换日。", "; days change at midnight.")
    return RemedyReport(total_harms=len(harms), remedies=remedies, note=note)
