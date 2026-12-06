"""奇门出行诀（开门出行）：按阳盘找开门所落的宫，选吉时吉方，列吉格、评分，并给出静态/动态的开运做法。

规则由《开门出行诀》的 23 个时辰实例反推（2026-09-25 至 10-02，阳盘置闰法），逐条都对得上：

- 只取开门落坎 1、艮 8、坤 2、兑 7：震巽为门迫，离为宫克门，乾为开门伏吟，都不取。
- 排除：开门宫空亡、宫中天盘干击刑、八神为白虎或九地、五不遇时（时干克日干，阴阳相同）。
- 评分：底分 40；天辅、天心、天任 +20；值符、太阴、六合、九天 +20；
  天盘干为乙丙丁戊 +10；地盘干为乙丙丁 +10。最高 100。坤宫寄干只看第一个干。
- 吉格见 _patterns；神明随八神，四害化解的字随宫。
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

from . import yangpan
from .solar_time import true_solar_time
from .yinpan import GAN, ZHI, Palace

GOOD_PALACES = {1: ("坎", "北方"), 8: ("艮", "东北方"), 2: ("坤", "西南方"), 7: ("兑", "西方")}
BAD_PALACES = {3: "门迫", 4: "门迫", 9: "宫克门", 6: "开门伏吟"}

GOOD_STARS = {"天辅", "天心", "天任"}
GOOD_GODS = {"值符", "太阴", "六合", "九天"}
BAD_GODS = {"白虎", "九地"}
QI = "乙丙丁"

DEITIES = {
    "值符": "大日如来或五方佛部或玉皇上帝",
    "腾蛇": "不动明王或五大明王部或女娲娘娘",
    "太阴": "观音菩萨或护佑之神",
    "六合": "爱染明王或欢喜天或合和之神或月老星君",
    "玄武": "毗沙门天王或护法天王或玄天上帝",
    "九天": "摩利支天或天部诸神或九天玄女",
}

# 用剑指在该方位写的字，化解该方四害
SEALS = {1: "乙丁巳亥", 8: "乙戊未", 2: "乙丁申丑", 7: "乙丁未"}

MEANINGS = {
    "三奇八门": "求财求利，求名求贵。",
    "日奇得使": "求职，入宅，纠纷和解。",
    "月奇得使": "求职，入宅，纠纷和解。",
    "星奇得使": "求职，入宅，纠纷和解。",
    "真诈": "开市买卖，旅游，诸事皆吉。",
    "休诈": "祈福求财，交易合作。",
    "相佐": "求贵访谈、求才交易、娱乐远行、建筑购物。",
    "欢怡": "求贵访谈、求才交易、娱乐远行、建筑购物。",
    "三胜宫": "谈判交涉，百战百胜。",
    "五不击": "利于计划谋事，贵人相助。",
    "日照门闾": "宴会喜乐，家庭和乐。",
    "月映当门": "妇运显彰，家庭和乐。",
}

# 三奇得使：乙加己辛、丙加戊庚、丁加壬癸（甲戌己、甲午辛；甲子戊、甲申庚；甲辰壬、甲寅癸）
DE_SHI = {"乙": ("日奇得使", "己辛"), "丙": ("月奇得使", "戊庚"), "丁": ("星奇得使", "壬癸")}

# 第 3 步：天盘干、地盘干组合对应的动作。原文出现过的组合照录，其余按两干的类象拼出
ACTIONS = {
    "乙乙": "双手合十祈福、拜拜念佛号",
    "壬乙": "做运动或走动走动，边走边拍手",
    "辛辛": "念心经后【心中想着一定能心想事成】意念要集中",
    "壬丁": "点香祈福、也可走动中念佛号都很好",
    "丁庚": "点香祈福念金刚经或金刚(光)神咒",
    "辛癸": "在走动中念心经、喝热茶或醋或酒",
    "己辛": "念心经、或吃或喝点辛辣食物都可以",
    "壬癸": "走动走动、喝些矿泉水或茶或红酒",
    "癸辛": "在动态中念心经、喝热茶或醋或酒完成这个意象",
    "丙庚": "用有柄的杯子喝点水后，念金刚(光)神咒",
    "戊丁": "钱包拿出钱来数一数再点支香祈福",
    "癸癸": "可拿瓶红酒或醋走来走去、动一动完成这个意象",
    "壬庚": "在走动中念金刚经或金刚(光)神咒",
    "壬辛": "走动中念心经、喝热开水完成这个意象",
    "丙丁": "用有柄的杯子喝点水后，点香祈福，念佛号",
    "乙丙": "可拿个红色的圆球念佛号",
    "癸乙": "喝点酒或醋或茶或饮品，慢慢喝完",
}
STEM_ACTIONS = {
    "乙": "双手合十祈福、念佛号",
    "丙": "用有柄的杯子喝点水",
    "丁": "点香祈福",
    "戊": "把钱包里的钱拿出来数一数",
    "己": "吃点东西",
    "庚": "念金刚经或金刚(光)神咒",
    "辛": "念心经",
    "壬": "走动走动",
    "癸": "喝点茶、醋或酒",
}

ELEMENT = dict(zip(GAN, "木木火火土土金金水水"))
KE = {"木": "土", "土": "水", "水": "火", "火": "金", "金": "木"}


def _action(heaven: str, earth: str) -> str:
    if action := ACTIONS.get(heaven + earth):
        return action
    if heaven == earth:
        return f"{STEM_ACTIONS[heaven]}，心中想着一定能心想事成"
    return f"{STEM_ACTIONS[heaven]}，再{STEM_ACTIONS[earth]}"


def wu_bu_yu(day_stem: str, hour_stem: str) -> bool:
    """五不遇时：时干克日干，且阴阳相同。"""
    same = GAN.index(day_stem) % 2 == GAN.index(hour_stem) % 2
    return same and KE[ELEMENT[hour_stem]] == ELEMENT[day_stem]


@dataclass(frozen=True)
class Pattern:
    name: str
    meaning: str


@dataclass(frozen=True)
class Hour:
    hour: str  # 时柱，如 辛丑
    range: str  # 时辰的钟点，如 01:00～03:00（启用真太阳时则为真太阳时）
    time: str  # 起局所用的当地钟表时间
    palace: int  # 开门所落宫
    gua: str
    direction: str
    good: bool
    reasons: list[str]  # 不取的原因
    score: int | None
    patterns: list[Pattern]
    stems: str  # 天盘干＋地盘干，如 乙乙
    star: str
    god: str
    deity: str | None
    seal: str | None  # 用剑指在该方位写的字
    static: str | None
    dynamic: list[str]


def _patterns(p: Palace, plate, heaven: str, earth: str) -> list[str]:
    out = []
    qi = heaven in QI
    if qi:
        out.append("三奇八门")
        name, partners = DE_SHI[heaven]
        if earth in partners:
            out.append(name)
        if p.god == "太阴":
            out.append("真诈")
        elif p.god == "六合":
            out.append("休诈")
    if earth == "乙" and heaven != "乙":
        out.append("日照门闾")
    if earth == "丙" and heaven != "丙":
        out.append("月映当门")
    if p.god == "值符":
        if p.palace in (2, 8, 7):  # 宫生门或比和
            out.append("相佐")
        if qi:
            out.append("欢怡")
    if p.god in ("值符", "九天"):
        out.append("三胜宫")
    if p.god in ("值符", "九天") or plate.zhi_shi_palace == p.palace:
        out.append("五不击")
    return out


def evaluate(chart: yangpan.YangChart, time: datetime) -> Hour:
    plate = chart.plate
    p = next(x for x in plate.palaces if x.gate.startswith("开"))
    heaven, earth = p.heaven[0], p.earth[0]
    day_stem, hour_stem = chart.pillars.day[0], chart.pillars.hour[0]
    branch = ZHI.index(chart.pillars.hour[1])
    start = (branch * 2 + 23) % 24
    gua, direction = GOOD_PALACES.get(p.palace, (p.name[0], ""))

    reasons = []
    if p.palace in BAD_PALACES:
        reasons.append(f"开门落{p.name}宫，{BAD_PALACES[p.palace]}")
    if p.kong:
        reasons.append("开门宫空亡")
    if p.ji_xing:
        reasons.append(f"天盘{''.join(p.ji_xing)}击刑")
    if p.god in BAD_GODS:
        reasons.append(f"临{p.god}")
    if wu_bu_yu(day_stem, hour_stem):
        reasons.append(f"五不遇时（时干{hour_stem}克日干{day_stem}）")
    good = not reasons

    hour = dict(
        hour=chart.pillars.hour,
        range=f"{start:02d}:00～{(start + 2) % 24:02d}:00",
        time=time.isoformat(timespec="minutes"),
        palace=p.palace, gua=gua, direction=direction,
        good=good, reasons=reasons,
        stems=heaven + earth, star=p.star, god=p.god,
    )
    if not good:
        return Hour(**hour, score=None, patterns=[], deity=None, seal=None, static=None, dynamic=[])

    score = 40
    score += 20 if p.star in GOOD_STARS else 0
    score += 20 if p.god in GOOD_GODS else 0
    score += 10 if heaven in QI + "戊" else 0
    score += 10 if earth in QI else 0
    deity = DEITIES[p.god]
    return Hour(
        **hour,
        score=score,
        patterns=[Pattern(n, MEANINGS[n]) for n in _patterns(p, plate, heaven, earth)],
        deity=deity,
        seal=SEALS[p.palace],
        static=(
            f"在家中的{direction}放一杯水，祈请【如意轮观音】赐福、加持能量，约 15 分钟后，"
            "再慢慢喝下，在喝水同时可冥想心中想达成的愿望。"
        ),
        dynamic=[
            f"首先走到或面向{gua}宫（{direction}）、心中冥想【{deity}】降临到{gua}宫",
            f"因开门——到【{direction}】用剑指写一个【开】字及将窗户打开一下",
            f"{heaven}{earth}——在此方位；{_action(heaven, earth)}",
            f"如能在该宫位烧一张{gua}宫符更快加速好运来临",
            "做完以上行为风水就可按照建议的最佳方位出门办事",
        ],
    )


@dataclass(frozen=True)
class Day:
    date: str
    lunar: str
    pillars: str  # 年/月/日柱
    hours: list[Hour]  # 十二时辰，从子时起


@dataclass(frozen=True)
class Plan:
    method: yangpan.Method
    current: Hour
    days: list[Day]


def _clock(solar: datetime, place: dict) -> datetime:
    """真太阳时 solar 对应的当地钟表时间（迭代两次即足够精确）。"""
    if place.get("longitude") is None:
        return solar
    tz = ZoneInfo(place["tz"])
    clock = solar
    for _ in range(2):
        offset = true_solar_time(clock.replace(tzinfo=tz), place["longitude"]).time - clock
        clock = solar - offset
    return clock.replace(second=0, microsecond=0)


def plan(time: datetime, place: dict, method: yangpan.Method, days: int) -> Plan:
    """time 所在时辰的结果，以及从 time 所在日起 days 天的十二时辰。"""
    chart = yangpan.compute(time, method=method, **place)
    local = chart.solar_time.time if chart.solar_time else time
    first: date = local.date()
    out = []
    for i in range(days):
        d = first + timedelta(days=i)
        hours = []
        for k in range(12):
            # 每个时辰取正中：子时取当日 0 点（子初换日、零点换日都属当日），丑时 2 点……
            at = _clock(datetime(d.year, d.month, d.day) + timedelta(hours=2 * k), place)
            hours.append(evaluate(yangpan.compute(at, method=method, **place), at))
        c = yangpan.compute(_clock(datetime(d.year, d.month, d.day, 12), place), method=method, **place)
        out.append(Day(
            date=d.isoformat(),
            lunar=c.lunar.text,
            pillars=f"{c.pillars.year}/{c.pillars.month}/{c.pillars.day}",
            hours=hours,
        ))
    return Plan(method=method, current=evaluate(chart, time), days=out)
