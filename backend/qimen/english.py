"""英文版：把英文句子里残留的中文术语换成英文，与前端 lib/english.ts 同一套规则。

中英对照版的英文句子里写「休 Rest gate」「A void (空亡) means」这种带中文注释的写法；英文版用这里转换：
- 中文术语后面紧跟它的英文，去掉中文；
- 全是中文的括号注释整个去掉；
- 其余中文术语按词表换成英文，干支连写成「Jia-Zi」。
"""

import re
from functools import cache

GATE_EN = {"开": "Open", "休": "Rest", "生": "Life", "伤": "Injury", "杜": "Block", "景": "View", "死": "Death", "惊": "Fear"}
STAR_EN = {"天蓬": "Peng", "天任": "Ren", "天冲": "Chong", "天辅": "Fu", "天英": "Ying", "天芮": "Rui", "天柱": "Zhu", "天心": "Xin", "天禽": "Qin"}
GOD_EN = {"值符": "Chief", "腾蛇": "Serpent", "太阴": "Moon", "六合": "Harmony", "白虎": "Tiger", "玄武": "Tortoise",
          "九地": "Earth", "九天": "Heaven", "勾陈": "Hook", "朱雀": "Phoenix"}
PALACE_EN = {"坎": "Kan", "坤": "Kun", "震": "Zhen", "巽": "Xun", "中": "Center", "乾": "Qian", "兑": "Dui", "艮": "Gen", "离": "Li"}
ELEMENT_EN = {"木": "Wood", "火": "Fire", "土": "Earth", "金": "Metal", "水": "Water"}
STEM_PINYIN = dict(zip("甲乙丙丁戊己庚辛壬癸", "Jia Yi Bing Ding Wu Ji Geng Xin Ren Gui".split()))
BRANCH_PINYIN = dict(zip("子丑寅卯辰巳午未申酉戌亥", "Zi Chou Yin Mao Chen Si Wu Wei Shen You Xu Hai".split()))
DIRECTION_EN = {"正北": "north", "正南": "south", "正东": "east", "正西": "west", "东北": "northeast", "东南": "southeast",
                "西北": "northwest", "西南": "southwest"}
TERMS = {
    "天盘": "heaven", "地盘": "earth", "隐干": "hidden", "落空": "void",
    "空亡": "void", "入墓": "tomb", "击刑": "punishment", "门迫": "oppressed gate", "马星": "horse star",
    "填实": "fills the void", "冲实": "clashes the void", "冲墓": "opens the tomb", "合解": "combination resolves it",
    "阴盘": "Yin chart", "阳盘": "Yang chart", "立春": "Start of Spring", "奇门遁甲": "Qi Men Dun Jia",
}

_CJK = re.compile(r"[\u3400-\u9fff]")
_STEMS = set(STEM_PINYIN.values())
_BRANCHES = set(BRANCH_PINYIN.values())


@cache
def _dictionary() -> tuple[dict[str, tuple[str, list[str]]], re.Pattern]:
    d: dict[str, tuple[str, list[str]]] = {}

    def add(zh: str, en: str, *alt: str) -> None:
        d.setdefault(zh, (en, [en, *alt]))

    for k, v in GATE_EN.items():
        add(f"{k}门", f"{v} gate", v)
    for k, v in STAR_EN.items():
        add(k, f"{v} star", v)
    add("芮禽", "Rui-Qin")
    for k, v in GOD_EN.items():
        add(k, v)
    for k, v in DIRECTION_EN.items():
        add(k, v)
    for k, v in TERMS.items():
        add(k, v)
    for table in (PALACE_EN, ELEMENT_EN, STEM_PINYIN, BRANCH_PINYIN):
        for k, v in table.items():
            add(k, v)
    for k, v in GATE_EN.items():
        add(k, v, f"{v} gate")
    pattern = re.compile("|".join(re.escape(k) for k in sorted(d, key=len, reverse=True)))
    return d, pattern


def has_cjk(s: str) -> bool:
    return bool(_CJK.search(s))


def to_english(s: str) -> str:
    if not _CJK.search(s):
        return s
    d, pattern = _dictionary()
    out = re.sub(r"\s*[（(][\u3400-\u9fff、，,\s/·]+[)）]", "", s)

    def sub(m: re.Match) -> str:
        zh = m.group(0)
        en, alt = d[zh]
        rest = m.string[m.end():]
        after = rest.lstrip()
        if rest[:1].isspace() and any(after.lower().startswith(a.lower()) for a in alt):
            return "\0"
        # 前面紧挨着它的英文（“Thriving 旺”）：去掉中文
        before = re.search(r"(\w[\w-]*)\s+$", m.string[: m.start()])
        if before and any(before[1].lower().startswith(a.lower().split(" ")[0]) for a in alt):
            return "\5"
        # “生门 (Life gate: profit)” → “Life gate (profit)”
        paren = re.match(r"\s*\(([^():]+)(:\s*|\))", rest)
        if paren and any(paren[1].strip().lower() == a.lower() for a in alt):
            return f"\1{paren[1].strip()}" + ("\2" if paren[2] == ")" else "\3")
        return f"\x04{en}\x06"

    out = pattern.sub(sub, out)
    out = re.sub(r"\x00\s+", "", out)
    out = re.sub(r"\s*\x05", "", out)
    out = re.sub(r"\x02\s*\([^)]*\)", "", out)
    out = re.sub(r"\x03\s*\([^:]*:\s*", " (", out)
    out = out.replace("\x01", "")
    out = re.sub(
        r"\x04([A-Z][a-z]+)\x06\x04([A-Z][a-z]+)\x06",
        lambda m: f"\x04{m[1]}-{m[2]}\x06" if m[1] in _STEMS and m[2] in _BRANCHES else m[0],
        out,
    )
    # 术语（\x04…\x06）和前后的英文、相邻的术语之间补空格；挨着引号、括号的不补
    out = out.replace("\x06\x04", " ")
    out = re.sub(r"([\w)])\x04", r"\1 ", out)
    out = re.sub(r"\x06([\w(])", r" \1", out)
    out = re.sub(r"[\x04\x06]", "", out)
    lead = s[: len(s) - len(s.lstrip())]
    tail = s[len(s.rstrip()):]
    for zh, en in (("，", ", "), ("、", ", "), ("；", "; "), ("：", ": "), ("。", ". "), ("（", " ("), ("）", ")"),
                   ("“", '"'), ("”", '"')):
        out = out.replace(zh, en)
    out = re.sub(r" {2,}", " ", out)
    out = re.sub(r"(\w) / (\w)", r"\1/\2", out)
    out = re.sub(r" +([,.;:!?)])", r"\1", out)
    out = re.sub(r"\( +", "(", out)
    return lead + out.strip() + tail
