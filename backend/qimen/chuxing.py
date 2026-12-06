"""奇门出行诀（八门出行）：按阳盘找该门所落的宫，选吉时吉方，列吉格、评分，并给出静态/动态的开运做法。

出行诀属阳盘置闰法，不随排盘设置的定局法。
规则由《开门出行诀》《休门出行诀》《生门出行诀》的 95 个时辰实例反推，
并用原文整天列出的 27 天（开门 13 天、休门 7 天、生门 7 天）里没列出的时辰核对过排除条件：

- 门与宫：只取宫生门、门生宫或比和；门克宫（门迫）、宫克门、伏吟（落本宫）、反吟（落对宫）不取。
  开门取坎艮坤兑，休门取乾兑震巽，生门取离乾兑，景门取震巽坤艮，
  伤门取坎离巽，杜门取坎离震，死门取离乾兑，惊门取坤艮坎乾。
- 原文只有开、休、生三门的实例。景、伤、杜、死、惊五门的宫位、排除、评分、吉格按同样的规则套用，
  它们静态祈请的神明、第 2 步动作，以及八门八宫的提示（Gate.use、PALACE_USES）是按八门八宫的类象补写的。
- 排除：该宫空亡、天盘干击刑、临白虎、五不遇时（时干克日干，阴阳相同）。九地不排除。
- 评分：底分 40；天辅、天心、天任 +20；值符、太阴、六合、九天 +20；
  天盘干为乙丙丁戊 +10；地盘干为乙丙丁戊 +10。最高 100。宫中有两个干时只看第一个。
- 吉格见 _patterns；神明随八神，四害化解的字随宫，静态祈请的神明和第 2 步随门。
"""

from dataclasses import dataclass
from datetime import date, datetime, timedelta
from typing import Literal
from zoneinfo import ZoneInfo

from . import yangpan
from .solar_time import true_solar_time
from .yinpan import GAN, ZHI, Palace

GateName = Literal["开", "休", "生", "景", "伤", "杜", "死", "惊"]
METHOD: yangpan.Method = "zhirun"  # 出行诀属阳盘置闰法，不随排盘设置

PALACES = {
    1: ("坎", "北方", "水"), 2: ("坤", "西南方", "土"), 3: ("震", "东方", "木"), 4: ("巽", "东南方", "木"),
    6: ("乾", "西北方", "金"), 7: ("兑", "西方", "金"), 8: ("艮", "东北方", "土"), 9: ("离", "南方", "火"),
}


@dataclass(frozen=True)
class Gate:
    home: int  # 本宫
    element: str
    static: str  # 静态祈请的神明
    act: str  # 动态第 2 步：用剑指写字后做的动作
    use: str  # 这个门适合做的事


GATES: dict[str, Gate] = {
    "开": Gate(6, "金", "如意轮观音", "将窗户打开一下", "开业开张、求职上任、拜见贵人、洽谈合作"),
    "休": Gate(1, "水", "准提佛母", "坐下来休息一下", "拜访贵人、调解和好、婚恋交友、休养安居"),
    "生": Gate(8, "土", "大黑天财神", "拿打火机生火一下", "求财经商、买卖签约、置业营造、投资开张"),
    # 以下五门原文没有，神明、动作按各门类象补写
    "景": Gate(9, "火", "文殊菩萨", "把灯打开照亮一下", "考试面试、文书策划、宣传演讲、求名"),
    "伤": Gate(3, "木", "药师佛", "伸展手脚活动一下筋骨", "讨债追款、比赛竞技、索回失物；不宜求财谈和"),
    "杜": Gate(4, "木", "普贤菩萨", "把门关上静坐一下", "保密筹划、躲避是非、闭关学习；不宜张扬求名"),
    "死": Gate(2, "土", "地藏王菩萨", "把旧物收拾整理一下", "了结旧事、清理断舍、吊丧祭祀；不宜喜庆开张"),
    "惊": Gate(7, "金", "金刚手菩萨", "拍拍手或摇一摇铃铛", "诉讼辩论、揭发维权、催办提醒；不宜婚嫁求财"),
}

# 门落该宫时，这个方位还利什么
PALACE_USES = {
    1: "利沟通流通、出主意、水边或交通相关的事",
    2: "利房地产、长期合作、向年长女性求助",
    3: "利起步行动、开拓新局、运动出发",
    4: "利传播营销、商贸往来、远行谈判",
    6: "利见领导长官、办公务、向年长男性求助",
    7: "利口才社交、宴请聚会、收款结账",
    8: "利置业储蓄、学习进修、守成稳进",
    9: "利曝光展示、文书证件、考试求名",
}

GOOD_STARS = {"天辅", "天心", "天任"}
GOOD_GODS = {"值符", "太阴", "六合", "九天"}
QI = "乙丙丁"

DEITIES = {
    "值符": "大日如来或五方佛部或玉皇上帝",
    "腾蛇": "不动明王或五大明王部或女娲娘娘",
    "太阴": "观音菩萨或护佑之神",
    "六合": "爱染明王或欢喜天或合和之神或月老星君",
    "九地": "地藏王菩萨或坚牢地神或土地公",
    "玄武": "毗沙门天王或护法天王或玄天上帝",
    "九天": "摩利支天或天部诸神或九天玄女",
}

# 用剑指在该方位写的字，化解该方四害
SEALS = {1: "乙丁巳亥", 2: "乙丁申丑", 3: "乙丁辰丑", 4: "乙丁戊戌", 6: "丁未辰", 7: "乙丁未", 8: "乙戊未", 9: "乙丁丑未"}

# 原文有的照录；升殿、重诈、玉女守门、龙遁、神遁的说明按古籍通行解释补写
MEANINGS = {
    "三奇八门": "求财求利，求名求贵。",
    "日奇得使": "求职，入宅，纠纷和解。",
    "月奇得使": "求职，入宅，纠纷和解。",
    "星奇得使": "求职，入宅，纠纷和解。",
    "乙奇升殿": "奇临旺地，求名求财、谋事顺遂。",
    "丙奇升殿": "奇临旺地，求名求财、谋事顺遂。",
    "丁奇升殿": "奇临旺地，求名求财、谋事顺遂。",
    "真诈": "开市买卖，旅游，诸事皆吉。",
    "休诈": "祈福求财，交易合作。",
    "重诈": "求财进益，诸事皆吉。",
    "日照门闾": "宴会喜乐，家庭和乐。",
    "月映当门": "妇运显彰，家庭和乐。",
    "玉女守门": "宴会婚姻、和合之事，家庭和乐。",
    "龙遁": "谋事隐秘，利水上行事、祈福。",
    "神遁": "祈福祭神，谋事得神助。",
    "相佐": "求贵访谈、求才交易、娱乐远行、建筑购物。",
    "欢怡": "求贵访谈、求才交易、娱乐远行、建筑购物。",
    "三胜宫": "谈判交涉，百战百胜。",
    "五不击": "利于计划谋事，贵人相助。",
}

# 三奇得使：乙加己辛、丙加戊庚、丁加壬癸（甲戌己、甲午辛；甲子戊、甲申庚；甲辰壬、甲寅癸）
DE_SHI = {"乙": ("日奇得使", "己辛"), "丙": ("月奇得使", "戊庚"), "丁": ("星奇得使", "壬癸")}
# 三奇升殿：乙临震、丙临离、丁临兑
SHENG_DIAN = {"乙": 3, "丙": 9, "丁": 7}
# 值使门加地盘三奇
MEN = {"乙": "日照门闾", "丙": "月映当门", "丁": "玉女守门"}
ZHA = {"太阴": "真诈", "六合": "休诈", "九地": "重诈"}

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
    "丙戊": "可用红色有柄之圆型杯子喝水、拿出钱包数数钱",
    "丁戊": "拿出钱包数钱多数几遍或点香祈福均可",
    "丁乙": "点香祈福或打电话聊天都可",
    "癸丁": "走动走动及点香祈福后再去上厕所",
    "壬戊": "带着钱包拿出钱来数一数再喝点矿泉水",
    "己戊": "念财神咒(嗡、臧巴拉、札令札耶、梭阿哈)",
    "戊己": "念财神咒(嗡、臧巴拉、札令札耶、梭哈)",
    "己庚": "念金刚经或金刚(光)神咒",
    "癸丙": "喝醋或酒或饮料、再走向浴室用热水洗洗脸及手",
    "丙乙": "用有柄的杯子喝点水后，吃一些圆形饼干",
    "庚乙": "手拿金刚经，前后左右走动走动完成这个意象",
    "癸庚": "在走动中念金刚经或金刚(光)神咒",
    "己己": "跟亲人说说好话或祈福都可以增加好气场",
    "戊丙": "拿出钱包数数钞票及吃点圆型饼干",
    "乙庚": "手拿金刚经或金光神咒翻一翻或念一念",
    "丁丙": "点香祈福，念佛号",
    "丁丁": "点香祈福，念佛号",
    "乙癸": "喝点酒或醋或茶或饮品，慢慢喝完",
    "癸己": "喝茶、喝醋、然后去上个厕所",
    "乙己": "写字或看书或打坐或念念佛号都 ok",
    "乙壬": "做个建身操然后到浴室擦擦脸，洗洗手",
    "辛壬": "走动中念心经、喝热开水完成这个意象",
    "丙辛": "用有柄的杯子喝点水后，念心经祈福",
    "辛己": "念心经、吃或喝点辛辣食物均可",
    "丁己": "点香祈福、抽烟、讲电话等都可以",
    "丁壬": "走动走动，然后点香祈福就会心想事成",
    "丁辛": "点香祈福念心经(六字大明咒)",
    "己丁": "点香祈福、抽烟、讲电话均可",
    "壬壬": "走动走动、喝些矿泉水完成这个意象",
    "丙壬": "用有柄的杯子，喝点水、再祈福",
    "庚壬": "在走动中念金刚经或金刚(光)神咒",
    "壬丙": "拿个有柄红色茶杯喝矿泉水",
    "戊辛": "从钱包拿出钱来数一数再念心经",
    "乙戊": "从皮包中拿出钱来在手上数几次",
    "辛戊": "带着钱包数数钱然后念一遍心经",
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


def palace_verdict(gate: str, palace: int) -> str | None:
    """门落该宫不取的原因；可取时为 None。"""
    g = GATES[gate]
    if palace == g.home:
        return f"{gate}门伏吟"
    e = PALACES[palace][2]
    if KE[g.element] == e:
        return "门迫"
    if KE[e] == g.element:
        return "宫克门"
    if palace == 10 - g.home:
        return f"{gate}门反吟"
    return None


@dataclass(frozen=True)
class Hour:
    hour: str  # 时柱，如 辛丑
    range: str  # 时辰的钟点，如 01:00～03:00（启用真太阳时则为真太阳时）
    time: str  # 起局所用的当地钟表时间
    gate: str  # 八门之一，如 开
    hint: str  # 这个时辰、这个方位适合做的事
    palace: int  # 该门所落宫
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


def _patterns(gate: str, p: Palace, plate, heaven: str) -> list[str]:
    """吉格，按原文的先后排列。天盘只看第一个干，地盘看全部（坤宫寄干）。"""
    earth = p.earth
    qi = heaven in QI
    zhi_shi = plate.zhi_shi_palace == p.palace
    out = []
    if qi:
        out.append("三奇八门")
        name, partners = DE_SHI[heaven]
        if any(e in partners for e in earth):
            out.append(name)
        if SHENG_DIAN[heaven] == p.palace:
            out.append(f"{heaven}奇升殿")
        if p.god in ZHA:
            out.append(ZHA[p.god])
    if zhi_shi:  # 值使门加地盘乙丙丁
        out += [MEN[e] for e in earth if e in MEN]
    if heaven == "乙" and p.palace == 1:
        out.append("龙遁")
    if heaven == "丙" and p.god == "九天" and gate == "生":
        out.append("神遁")
    if p.god == "值符" and any(e in QI for e in earth):  # 天上值符加地盘三奇
        out.append("相佐")
    if qi and plate.xun_shou[2] in earth:  # 天盘三奇加地盘旬首（地下值符）
        out.append("欢怡")
    if p.god in ("值符", "九天") or gate == "生":  # 值符、九天、生门所在
        out.append("三胜宫")
    if p.god in ("值符", "九天", "九地") or gate == "生" or zhi_shi:
        out.append("五不击")
    return out


def evaluate(chart: yangpan.YangChart, time: datetime, gate: GateName = "开") -> Hour:
    plate = chart.plate
    p = next(x for x in plate.palaces if x.gate.startswith(gate))
    heaven, earth = p.heaven[0], p.earth[0]
    day_stem, hour_stem = chart.pillars.day[0], chart.pillars.hour[0]
    branch = ZHI.index(chart.pillars.hour[1])
    start = (branch * 2 + 23) % 24
    gua, direction, _ = PALACES[p.palace]

    reasons = []
    if verdict := palace_verdict(gate, p.palace):
        reasons.append(f"{gate}门落{gua}宫，{verdict}")
    if p.kong:
        reasons.append(f"{gate}门宫空亡")
    if p.ji_xing:
        reasons.append(f"天盘{''.join(p.ji_xing)}击刑")
    if p.god == "白虎":
        reasons.append("临白虎")
    if wu_bu_yu(day_stem, hour_stem):
        reasons.append(f"五不遇时（时干{hour_stem}克日干{day_stem}）")
    good = not reasons

    hour = dict(
        hour=chart.pillars.hour,
        range=f"{start:02d}:00～{(start + 2) % 24:02d}:00",
        time=time.isoformat(timespec="minutes"),
        gate=gate, palace=p.palace, gua=gua, direction=direction,
        hint=f"{gate}门宜{GATES[gate].use}；落{gua}宫（{direction}），{PALACE_USES[p.palace]}。",
        good=good, reasons=reasons,
        stems=heaven + earth, star=p.star, god=p.god,
    )
    if not good:
        return Hour(**hour, score=None, patterns=[], deity=None, seal=None, static=None, dynamic=[])

    score = 40
    score += 20 if p.star in GOOD_STARS else 0
    score += 20 if p.god in GOOD_GODS else 0
    score += 10 if heaven in QI + "戊" else 0
    score += 10 if earth in QI + "戊" else 0
    deity = DEITIES[p.god]
    g = GATES[gate]
    return Hour(
        **hour,
        score=score,
        patterns=[Pattern(n, MEANINGS[n]) for n in _patterns(gate, p, plate, heaven)],
        deity=deity,
        seal=SEALS[p.palace],
        static=(
            f"在家中的{direction}放一杯水，祈请【{g.static}】赐福、加持能量，约 15 分钟后，"
            "再慢慢喝下，在喝水同时可冥想心中想达成的愿望。"
        ),
        dynamic=[
            f"首先走到或面向{gua}宫（{direction}）、心中冥想【{deity}】降临到{gua}宫",
            f"因{gate}门——到【{direction}】用剑指写一个【{gate}】字及{g.act}",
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
    gate: str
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


def plan(time: datetime, place: dict, days: int, gate: GateName = "开") -> Plan:
    """time 所在时辰的结果，以及从 time 所在日起 days 天的十二时辰。"""
    chart = yangpan.compute(time, method=METHOD, **place)
    local = chart.solar_time.time if chart.solar_time else time
    first: date = local.date()
    out = []
    for i in range(days):
        d = first + timedelta(days=i)
        hours = []
        for k in range(12):
            # 每个时辰取正中：子时取当日 0 点（子初换日、零点换日都属当日），丑时 2 点……
            at = _clock(datetime(d.year, d.month, d.day) + timedelta(hours=2 * k), place)
            hours.append(evaluate(yangpan.compute(at, method=METHOD, **place), at, gate))
        c = yangpan.compute(_clock(datetime(d.year, d.month, d.day, 12), place), method=METHOD, **place)
        out.append(Day(
            date=d.isoformat(),
            lunar=c.lunar.text,
            pillars=f"{c.pillars.year}/{c.pillars.month}/{c.pillars.day}",
            hours=hours,
        ))
    return Plan(gate=gate, current=evaluate(chart, time, gate), days=out)
