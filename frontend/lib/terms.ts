/** 英文版说明文字里用到的术语译名。盘面本身仍用中文。 */

export const GATE_EN: Record<string, string> = {
  开: "Open", 休: "Rest", 生: "Life", 伤: "Injury", 杜: "Block", 景: "View", 死: "Death", 惊: "Fear",
};

export const STAR_EN: Record<string, string> = {
  天蓬: "Peng", 天任: "Ren", 天冲: "Chong", 天辅: "Fu", 天英: "Ying", 天芮: "Rui", 天柱: "Zhu", 天心: "Xin", 天禽: "Qin",
};

export const GOD_EN: Record<string, string> = {
  值符: "Chief", 腾蛇: "Serpent", 太阴: "Moon", 六合: "Harmony", 白虎: "Tiger", 玄武: "Tortoise", 九地: "Earth", 九天: "Heaven",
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

/** 「开」→「开 Open」，查不到就原样 */
export const gloss = (zh: string, table: Record<string, string>) => (table[zh] ? `${zh} ${table[zh]}` : zh);

/** 门名带不带「门」字都能查：开 / 开门 → 开门 Open */
export const gateName = (g: string) => {
  const k = g.replace("门", "");
  return GATE_EN[k] ? `${k}门 ${GATE_EN[k]}` : g;
};

/** 八门、九星、八神、宫名统一查 */
export function term(zh: string): string {
  const k = zh.replace(/门$/, "");
  const en = GATE_EN[k] && zh.length <= 2 ? `${GATE_EN[k]} gate` : STAR_EN[zh] ?? GOD_EN[zh] ?? PALACE_EN[zh] ?? ELEMENT_EN[zh];
  return en ? `${zh} ${en}` : zh;
}
