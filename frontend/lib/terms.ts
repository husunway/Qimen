/**
 * 奇门与历法术语的英文译名。
 * 中英对照版：术语保留中文，旁注英文；英文版：只用英文（拼音或意译），不出现汉字。
 */

import type { Lang } from "./i18n.ts";

// 不从 i18n 引入函数：i18n → english → almanacEn → terms 会成环
const hasEn = (lang: Lang) => lang !== "zh";
const hasZh = (lang: Lang) => lang !== "en";

export const GATE_EN: Record<string, string> = {
  开: "Open", 休: "Rest", 生: "Life", 伤: "Injury", 杜: "Block", 景: "View", 死: "Death", 惊: "Fear",
};

export const STAR_EN: Record<string, string> = {
  天蓬: "Peng", 天任: "Ren", 天冲: "Chong", 天辅: "Fu", 天英: "Ying", 天芮: "Rui", 天柱: "Zhu", 天心: "Xin", 天禽: "Qin",
};

export const GOD_EN: Record<string, string> = {
  值符: "Chief", 腾蛇: "Serpent", 太阴: "Moon", 六合: "Harmony", 白虎: "Tiger", 玄武: "Tortoise", 九地: "Earth", 九天: "Heaven",
  勾陈: "Hook", 朱雀: "Phoenix",
};

export const PALACE_EN: Record<string, string> = {
  坎: "Kan", 坤: "Kun", 震: "Zhen", 巽: "Xun", 中: "Center", 乾: "Qian", 兑: "Dui", 艮: "Gen", 离: "Li",
};

export const ELEMENT_EN: Record<string, string> = { 木: "Wood", 火: "Fire", 土: "Earth", 金: "Metal", 水: "Water" };

export const DIRECTION_EN: Record<string, string> = {
  北: "N", 南: "S", 东: "E", 西: "W", 东北: "NE", 东南: "SE", 西北: "NW", 西南: "SW", 中: "Center",
  北方: "north", 南方: "south", 东方: "east", 西方: "west", 东北方: "northeast", 东南方: "southeast", 西北方: "northwest", 西南方: "southwest",
  正北: "north", 正南: "south", 正东: "east", 正西: "west",
};

export const STEM_PINYIN: Record<string, string> = {
  甲: "Jia", 乙: "Yi", 丙: "Bing", 丁: "Ding", 戊: "Wu", 己: "Ji", 庚: "Geng", 辛: "Xin", 壬: "Ren", 癸: "Gui",
};

export const BRANCH_PINYIN: Record<string, string> = {
  子: "Zi", 丑: "Chou", 寅: "Yin", 卯: "Mao", 辰: "Chen", 巳: "Si", 午: "Wu", 未: "Wei", 申: "Shen", 酉: "You", 戌: "Xu", 亥: "Hai",
};

export const ZODIAC_EN: Record<string, string> = {
  鼠: "Rat", 牛: "Ox", 虎: "Tiger", 兔: "Rabbit", 龙: "Dragon", 蛇: "Snake", 马: "Horse", 羊: "Goat", 猴: "Monkey", 鸡: "Rooster", 狗: "Dog", 猪: "Pig",
};

export const SOLAR_TERM_EN: Record<string, string> = {
  小寒: "Minor Cold", 大寒: "Major Cold", 立春: "Start of Spring", 雨水: "Rain Water", 惊蛰: "Awakening of Insects", 春分: "Spring Equinox",
  清明: "Clear and Bright", 谷雨: "Grain Rain", 立夏: "Start of Summer", 小满: "Grain Buds", 芒种: "Grain in Ear", 夏至: "Summer Solstice",
  小暑: "Minor Heat", 大暑: "Major Heat", 立秋: "Start of Autumn", 处暑: "End of Heat", 白露: "White Dew", 秋分: "Autumn Equinox",
  寒露: "Cold Dew", 霜降: "Frost's Descent", 立冬: "Start of Winter", 小雪: "Minor Snow", 大雪: "Major Snow", 冬至: "Winter Solstice",
};

/** 六十四卦：卦名的英文（卫礼贤译法） */
export const HEXAGRAM_EN: Record<string, string> = {
  乾: "The Creative", 坤: "The Receptive", 屯: "Difficulty at the Beginning", 蒙: "Youthful Folly", 需: "Waiting", 讼: "Conflict",
  师: "The Army", 比: "Holding Together", 小畜: "Small Taming", 履: "Treading", 泰: "Peace", 否: "Standstill", 同人: "Fellowship",
  大有: "Great Possession", 谦: "Modesty", 豫: "Enthusiasm", 随: "Following", 蛊: "Work on the Decayed", 临: "Approach",
  观: "Contemplation", 噬嗑: "Biting Through", 贲: "Grace", 剥: "Splitting Apart", 复: "Return", 无妄: "Innocence",
  大畜: "Great Taming", 颐: "Nourishment", 大过: "Great Exceeding", 坎: "The Abysmal", 离: "The Clinging", 咸: "Influence",
  恒: "Duration", 遁: "Retreat", 大壮: "Great Power", 晋: "Progress", 明夷: "Darkening of the Light", 家人: "The Family",
  睽: "Opposition", 蹇: "Obstruction", 解: "Deliverance", 损: "Decrease", 益: "Increase", 夬: "Breakthrough", 姤: "Coming to Meet",
  萃: "Gathering", 升: "Pushing Upward", 困: "Oppression", 井: "The Well", 革: "Revolution", 鼎: "The Cauldron", 震: "The Arousing",
  艮: "Keeping Still", 渐: "Development", 归妹: "The Marrying Maiden", 丰: "Abundance", 旅: "The Wanderer", 巽: "The Gentle",
  兑: "The Joyous", 涣: "Dispersion", 节: "Limitation", 中孚: "Inner Truth", 小过: "Small Exceeding", 既济: "After Completion",
  未济: "Before Completion",
};

export const IMAGE_EN: Record<string, string> = { 天: "Heaven", 泽: "Lake", 火: "Fire", 雷: "Thunder", 风: "Wind", 水: "Water", 山: "Mountain", 地: "Earth" };

/** 天地否 → Heaven over Earth: Standstill；乾为天 → Heaven doubled: The Creative */
export function hexagramEn(full: string): string {
  const m = /^(.+)为(.)$/.exec(full);
  if (m) return `${IMAGE_EN[m[2]] ?? m[2]} doubled: ${HEXAGRAM_EN[m[1]] ?? m[1]}`;
  const name = full.slice(2);
  return `${IMAGE_EN[full[0]] ?? full[0]} over ${IMAGE_EN[full[1]] ?? full[1]}: ${HEXAGRAM_EN[name] ?? name}`;
}

const LUNAR_MONTH_EN: Record<string, string> = {
  正: "1st", 一: "1st", 二: "2nd", 三: "3rd", 四: "4th", 五: "5th", 六: "6th", 七: "7th", 八: "8th", 九: "9th", 十: "10th", 冬: "11th", 十一: "11th", 腊: "12th", 十二: "12th",
};
const DAY_DIGIT: Record<string, number> = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };

/** 初五 → 5，廿三 → 23，三十 → 30 */
export function lunarDayNumber(d: string): number | null {
  if (d.startsWith("初")) return d === "初十" ? 10 : (DAY_DIGIT[d[1]] ?? null);
  if (d === "二十") return 20;
  if (d === "三十") return 30;
  if (d.startsWith("十")) return 10 + (DAY_DIGIT[d[1]] ?? 0);
  if (d.startsWith("廿")) return 20 + (DAY_DIGIT[d[1]] ?? 0);
  if (d.startsWith("卅")) return 30 + (DAY_DIGIT[d[1]] ?? 0);
  return null;
}

/** 闰四月初五 → leap 4th month, day 5；冬月廿三 → 11th month, day 23 */
export function lunarDateEn(text: string): string {
  const m = /^(闰)?(.{1,2})月(.{2})$/.exec(text);
  if (!m) return text;
  const month = LUNAR_MONTH_EN[m[2]];
  const day = lunarDayNumber(m[3]);
  if (!month || day === null) return text;
  return `${m[1] ? "leap " : ""}${month} month, day ${day}`;
}

/** 丙午 → Bing-Wu */
export const ganzhiEn = (gz: string) =>
  [...gz].every((c) => STEM_PINYIN[c] || BRANCH_PINYIN[c]) ? [...gz].map((c) => STEM_PINYIN[c] ?? BRANCH_PINYIN[c]).join("-") : gz;

/** 门名带不带「门」字都能查：开 / 开门 → Open gate */
export const gateEn = (g: string) => {
  const k = g.replace(/门$/, "");
  return GATE_EN[k] ? `${GATE_EN[k]} gate` : g;
};

/** 九星：天蓬 → Peng star；芮禽 → Rui-Qin */
export const starEn = (s: string) => (s === "芮禽" ? "Rui-Qin" : STAR_EN[s] ? `${STAR_EN[s]} star` : s);

const PLAIN: Record<string, string> = {
  ...STEM_PINYIN, ...BRANCH_PINYIN, ...STAR_EN, ...GOD_EN, ...ELEMENT_EN, ...SOLAR_TERM_EN,
  芮禽: "Rui-Qin", 阳遁: "Yang Dun", 阴遁: "Yin Dun", 上元: "upper cycle", 中元: "middle cycle", 下元: "lower cycle",
  击刑: "punishment", 入墓: "tomb", 门迫: "gate oppressed", 空亡: "void", 马星: "horse star", 旬首: "Xun Shou", 值使: "Duty Gate",
};

/**
 * 一个术语：中文版原样；中英对照「开门 Open gate」；英文版「Open gate」。
 * 查不到的原样返回。
 */
export function termIn(lang: Lang, zh: string): string {
  const en = termEnglish(zh);
  if (!en || !hasEn(lang)) return zh;
  return hasZh(lang) ? `${zh} ${en}` : en;
}

/** 术语的英文；查不到为 undefined */
export function termEnglish(zh: string): string | undefined {
  if (/^.门$/.test(zh) || (zh.length === 1 && GATE_EN[zh] && !STEM_PINYIN[zh])) return gateEn(zh);
  if (STAR_EN[zh] || zh === "芮禽") return starEn(zh);
  if (PALACE_EN[zh]) return PALACE_EN[zh];
  const p = /^(.)(\d)宫?$/.exec(zh);
  if (p && PALACE_EN[p[1]]) return `${PALACE_EN[p[1]]} ${p[2]}`;
  if (PLAIN[zh]) return PLAIN[zh];
  if (/^..$/.test(zh) && ganzhiEn(zh) !== zh) return ganzhiEn(zh);
  return undefined;
}

/** 盘里的格子：地方小，中文版和对照版都只写中文，英文版写英文 */
export const cellIn = (lang: Lang, zh: string, en: string) => (hasZh(lang) ? zh : en);

/** 宫名：坎1 → Kan 1 */
export const palaceEn = (name: string, n: number | string) => `${PALACE_EN[name] ?? name} ${n}`;

/** 「开」→「开 Open」，查不到就原样（对照版行文里第一次出现时用） */
export const gloss = (zh: string, table: Record<string, string>) => (table[zh] ? `${zh} ${table[zh]}` : zh);

/** 门名带不带「门」字都能查：开 / 开门 → 开门 Open */
export const gateName = (g: string) => {
  const k = g.replace("门", "");
  return GATE_EN[k] ? `${k}门 ${GATE_EN[k]}` : g;
};

/** 八门、九星、八神、宫名统一查（对照版） */
export function term(zh: string): string {
  const k = zh.replace(/门$/, "");
  const en = GATE_EN[k] && zh.length <= 2 ? `${GATE_EN[k]} gate` : STAR_EN[zh] ?? GOD_EN[zh] ?? PALACE_EN[zh] ?? ELEMENT_EN[zh];
  return en ? `${zh} ${en}` : zh;
}

/**
 * 行文用的标记：「[开门|Open gate]」中文版写「开门」，对照版写「开门 Open gate」，英文版写「Open gate」。
 * 「[开门|]」只在有中文时出现，「[|gate]」只在有英文时出现。
 */
export function mark(lang: Lang, s: string): string {
  return s.replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, zh: string, en: string) => {
    if (lang === "zh") return zh;
    if (lang === "en") return en;
    return zh && en ? `${zh} ${en}` : zh || en;
  });
}
