"""
农历万年历：黄道黑道、建除、二十八宿、宜忌、冲煞、吉神凶煞、方位、十二时辰吉凶，以及传统节日和三教圣诞。

与前端 frontend/lib/almanac.ts 一一对应（字段名相同，便于前端直接换用），数据全部取自
lunar_python（6tail，lunar-javascript 的 Python 版，同一套老黄历数据），本文件不自编宜忌或节日日期。
"""
from __future__ import annotations

import re
from datetime import date, timedelta

from lunar_python import Foto, Solar, Tao
from lunar_python.util import HolidayUtil

# 道教节日表里的主要圣诞（名称与 lunar_python 的道教节日表一致）
TAO_MAJOR = frozenset([
    "玉皇上帝圣诞", "上元天官圣诞", "老祖天师圣诞", "文昌梓潼帝君圣诞", "太清道德天尊(太上老君)圣诞",
    "玄天上帝圣诞", "天师张大真人圣诞", "财神赵公元帅圣诞", "天后妈祖圣诞", "东岳大帝圣诞",
    "吕祖纯阳祖师圣诞", "灵宝天尊圣诞", "张天师圣诞", "关圣帝君圣诞", "中元地官大帝圣诞",
    "王母娘娘圣诞", "太阴星君诞", "斗姥元君圣诞", "下元水官大帝圣诞", "太乙救苦天尊圣诞", "元始天尊圣诞",
])

# 儒家：佛教节日表中收录的孔子诞辰、讳辰
RU = ("至圣先师孔子诞", "至圣先师孔子讳辰")

ZHI = "子丑寅卯辰巳午未申酉戌亥"

# 择日常用事项（都是黄历宜忌里用的词）
ACTIVITIES = (
    "嫁娶", "纳采", "订盟", "祭祀", "祈福", "求嗣", "开光", "出行", "赴任", "入学",
    "开市", "立券", "交易", "纳财", "动土", "修造", "上梁", "入宅", "移徙", "安床",
    "作灶", "栽种", "求医", "沐浴", "理发", "会亲友", "安葬", "破土",
)

# 宜忌事项的英文意思；黄历用语本身保留中文
YIJI_EN = {
    "嫁娶": "wedding", "纳采": "betrothal gifts", "订盟": "engagement", "祭祀": "offerings",
    "祈福": "praying for blessings", "求嗣": "praying for children", "开光": "consecration", "出行": "travel",
    "赴任": "taking up a post", "入学": "starting school", "开市": "opening a business", "立券": "signing contracts",
    "交易": "trading", "纳财": "receiving money", "动土": "breaking ground", "修造": "building and repairs",
    "上梁": "raising the ridge beam", "入宅": "moving in", "移徙": "moving house", "安床": "placing a bed",
    "作灶": "building a stove", "栽种": "planting", "求医": "seeing a doctor", "沐浴": "bathing", "理发": "haircut",
    "会亲友": "visiting family and friends", "安葬": "burial", "破土": "breaking ground for a grave",
    "诸事不宜": "nothing advisable", "解除": "clearing away", "扫舍": "cleaning the house",
    "余事勿取": "nothing else", "馀事勿取": "nothing else", "出火": "moving the hearth", "拆卸": "demolition",
    "竖柱": "raising pillars", "开仓": "opening the granary", "出货财": "shipping goods", "纳畜": "buying livestock",
    "牧养": "raising animals", "捕捉": "trapping", "畋猎": "hunting", "结网": "net making", "取渔": "fishing",
    "伐木": "felling trees", "修坟": "repairing graves", "启钻": "exhumation", "入殓": "encoffining",
    "除服": "ending mourning", "成服": "beginning mourning", "移柩": "moving a coffin", "谢土": "thanking the earth",
    "开池": "digging a pond", "开渠": "digging a channel", "穿井": "digging a well", "造仓": "building a granary",
    "造屋": "building a house", "盖屋": "roofing", "起基": "laying foundations", "定磉": "setting pillar bases",
    "安门": "hanging doors", "修门": "repairing doors", "平治道涂": "road repair", "筑堤": "building dikes",
    "补垣": "mending walls", "塞穴": "blocking holes", "斋醮": "Taoist rites", "塑绘": "making statues and paintings",
    "裁衣": "tailoring", "冠笄": "coming-of-age rite", "问名": "asking names (betrothal)",
    "安机械": "installing machinery", "经络": "weaving", "酝酿": "brewing", "进人口": "taking on people",
    "分居": "separating households", "词讼": "lawsuits", "置产": "buying property", "合帐": "settling accounts",
    "开柱眼": "drilling post holes", "掘井": "digging a well", "治病": "treating illness", "针灸": "acupuncture",
    "雕刻": "carving", "归宁": "visiting parents", "求财": "seeking wealth",
}

# 与前端万年历一致；法定节假日只有历法库收录的年份才有
MIN_YEAR, MAX_YEAR = 1900, 2100


def iso(d: date) -> str:
    return d.isoformat()


def _solar(d: date):
    return Solar.fromYmd(d.year, d.month, d.day)


def _festivals(s, l) -> dict:
    foto = Foto.fromLunar(l)
    tao = Tao.fromLunar(l)
    term = l.getJieQi()
    foto_all = [f.getName() for f in foto.getFestivals()]
    return {
        "common": [*l.getFestivals(), *([term] if term else []), *s.getFestivals()],
        "buddhist": list(foto.getOtherFestivals()),
        "taoist": [n for n in (f.getName() for f in tao.getFestivals()) if n in TAO_MAJOR],
        "confucian": [n for n in foto_all if n in RU],
    }


def _holiday(d: date) -> dict | None:
    h = HolidayUtil.getHoliday(d.year, d.month, d.day)
    return {"name": h.getName(), "work": bool(h.isWork())} if h else None


def _short_saint(name: str) -> str:
    """格子里放不下全名：去掉括号和“圣诞”等字尾，取前四字"""
    name = re.sub(r"\(.*?\)", "", name)
    name = re.sub(r"(圣诞|诞)$", "", name)
    return name[:4]


def _lunar_md(l) -> str:
    return f"{'闰' if l.getMonth() < 0 else ''}{l.getMonthInChinese()}月{l.getDayInChinese()}"


def month_cells(year: int, month: int, today: date | None = None) -> list[dict]:
    """某月的日历格子，从周一起排，补齐前后月份到整周"""
    first = date(year, month, 1)
    lead = first.weekday()  # 周一为 0
    nxt = date(year + (month == 12), month % 12 + 1, 1)
    days = (nxt - first).days
    total = -(-(lead + days) // 7) * 7
    cells = []
    for i in range(total):
        d = first + timedelta(days=i - lead)
        s = _solar(d)
        l = s.getLunar()
        festivals = _festivals(s, l)
        term = l.getJieQi()
        traditional = (l.getFestivals() or s.getFestivals() or [None])[0]
        saint = (festivals["buddhist"] or festivals["taoist"] or festivals["confucian"] or [None])[0]
        if traditional:
            label, kind = traditional, "festival"
        elif term:
            label, kind = term, "term"
        elif saint:
            label, kind = _short_saint(saint), "saint"
        else:
            label = f"{l.getMonthInChinese()}月" if l.getDay() == 1 else l.getDayInChinese()
            kind = "lunar"
        cells.append({
            "date": iso(d),
            "day": d.day,
            "inMonth": d.month == month,
            "today": d == today,
            "label": label,
            "labelKind": kind,
            "huangdao": l.getDayTianShenType() == "黄道",
            "festivals": festivals,
            "holiday": _holiday(d),
        })
    return cells


def day_detail(d: date) -> dict:
    s = _solar(d)
    l = s.getLunar()
    foto = Foto.fromLunar(l)
    tao = Tao.fromLunar(l)
    nxt = l.getNextJieQi()
    ns = nxt.getSolar()
    next_date = date(ns.getYear(), ns.getMonth(), ns.getDay())
    zhai = [name for ok, name in (
        (foto.isDayZhaiShuoWang(), "朔望斋"),
        (foto.isDayZhaiTen(), "十斋日"),
        (foto.isDayZhaiGuanYin(), "观音斋"),
        (foto.isDayYangGong(), "杨公忌"),
    ) if ok]

    # getTimes 有 13 个：早子（0 点）到晚子（23 点）；黄历通常列早子到亥，晚子与次日早子同属一时辰
    hours = [{
        "name": f"{ZHI[i]}时",
        "range": f"{t.getMinHm()}～{t.getMaxHm()}",
        "ganzhi": t.getGanZhi(),
        "tianShen": t.getTianShen(),
        "huangdao": t.getTianShenType() == "黄道",
        "lucky": t.getTianShenLuck() == "吉",
        "yi": list(t.getYi()),
        "ji": list(t.getJi()),
        "chong": t.getChongDesc(),
        "sha": t.getSha(),
    } for i, t in enumerate(l.getTimes()[:12])]
    hours[0]["range"] = "23:00～00:59"

    return {
        "date": iso(d),
        "week": f"星期{s.getWeekInChinese()}",
        "xingZuo": f"{s.getXingZuo()}座",
        "lunarText": f"{l.getYearInChinese()}年{_lunar_md(l)}",
        "ganzhi": {"year": l.getYearInGanZhiByLiChun(), "month": l.getMonthInGanZhi(), "day": l.getDayInGanZhi()},
        "shengXiao": l.getYearShengXiaoByLiChun(),
        "naYin": l.getDayNaYin(),
        "fotoYear": f"佛历{foto.getYearInChinese()}年",
        "taoYear": f"道历{tao.getYearInChinese()}年",
        "term": l.getJieQi(),
        "nextTerm": {"name": nxt.getName(), "date": iso(next_date), "days": (next_date - d).days},
        "tianShen": l.getDayTianShen(),
        "huangdao": l.getDayTianShenType() == "黄道",
        "zhiXing": l.getZhiXing(),
        "xiu": {"name": f"{l.getXiu()}{l.getZheng()}{l.getAnimal()}", "luck": l.getXiuLuck()},
        "yi": list(l.getDayYi()),
        "ji": list(l.getDayJi()),
        "chong": l.getDayChongDesc(),
        "sha": l.getDaySha(),
        "pengZu": [l.getPengZuGan(), l.getPengZuZhi()],
        "jiShen": list(l.getDayJiShen()),
        "xiongSha": list(l.getDayXiongSha()),
        "positions": [
            {"label": "喜神", "value": l.getDayPositionXiDesc()},
            {"label": "福神", "value": l.getDayPositionFuDesc()},
            {"label": "财神", "value": l.getDayPositionCaiDesc()},
            {"label": "阳贵人", "value": l.getDayPositionYangGuiDesc()},
            {"label": "阴贵人", "value": l.getDayPositionYinGuiDesc()},
        ],
        "taiShen": l.getDayPositionTai(),
        "festivals": {
            **_festivals(s, l),
            "other": list(l.getOtherFestivals()),
            "buddhistAll": [f.getName() for f in foto.getFestivals() if not f.isEveryMonth()],
            "taoistAll": [f.getName() for f in tao.getFestivals()],
        },
        "zhai": zhai,
        "holiday": _holiday(d),
        "hours": hours,
    }


def find_days(activity: str, start: date, days: int, only_huangdao: bool) -> list[dict]:
    """从 start 起 days 天内“宜”某事且不“忌”它的日子；“诸事不宜”的日子不取"""
    out = []
    for i in range(days):
        d = start + timedelta(days=i)
        s = _solar(d)
        l = s.getLunar()
        yi, ji = l.getDayYi(), l.getDayJi()
        huangdao = l.getDayTianShenType() == "黄道"
        if activity not in yi or activity in ji or "诸事不宜" in ji:
            continue
        if only_huangdao and not huangdao:
            continue
        out.append({
            "date": iso(d),
            "week": f"周{s.getWeekInChinese()}",
            "lunar": _lunar_md(l),
            "tianShen": l.getDayTianShen(),
            "huangdao": huangdao,
            "zhiXing": l.getZhiXing(),
            "chong": l.getDayChongDesc(),
        })
    return out
