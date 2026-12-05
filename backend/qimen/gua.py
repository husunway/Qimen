"""六十四卦。"""

from dataclasses import dataclass

TRIGRAMS = "乾兑离震巽坎艮坤"
IMAGES = dict(zip(TRIGRAMS, "天泽火雷风水山地"))
# 自下而上三爻，1 为阳
LINES = dict(zip(TRIGRAMS, ("111", "110", "101", "100", "011", "010", "001", "000")))

# 行为上卦，列为下卦，均按 TRIGRAMS 的顺序
_NAMES = {
    "乾": "乾 履 同人 无妄 姤 讼 遁 否",
    "兑": "夬 兑 革 随 大过 困 咸 萃",
    "离": "大有 睽 离 噬嗑 鼎 未济 旅 晋",
    "震": "大壮 归妹 丰 震 恒 解 小过 豫",
    "巽": "小畜 中孚 家人 益 巽 涣 渐 观",
    "坎": "需 节 既济 屯 井 坎 蹇 比",
    "艮": "大畜 损 贲 颐 蛊 蒙 艮 剥",
    "坤": "泰 临 明夷 复 升 师 谦 坤",
}


@dataclass(frozen=True)
class Gua:
    name: str  # 否
    full_name: str  # 天地否；八纯卦如 乾为天
    upper: str
    lower: str
    lines: str  # 自下而上六爻，1 为阳


def hexagram(upper: str, lower: str) -> Gua:
    name = _NAMES[upper].split()[TRIGRAMS.index(lower)]
    if upper == lower:
        full_name = f"{name}为{IMAGES[upper]}"
    else:
        full_name = IMAGES[upper] + IMAGES[lower] + name
    return Gua(name, full_name, upper, lower, LINES[lower] + LINES[upper])
