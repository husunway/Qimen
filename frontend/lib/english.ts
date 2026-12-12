/**
 * 英文版：把英文句子里残留的中文术语换成英文。
 * 中英对照版的英文句子里常写「开门 Open gate」「A void (空亡) means」这种带中文注释的写法；英文版用这里转换：
 * - 中文术语后面紧跟它的英文（「开门 Open gate」「生门 (Life gate: profit)」），去掉中文；
 * - 全是中文的括号注释（「(空亡)」）整个去掉；
 * - 其余中文术语按词表换成英文，干支连写成「Jia-Zi」。
 * 词表外的汉字原样保留，测试会扫出来（scripts 见 tests/english.test.ts）。
 */

import { ALMANAC_EN } from "./almanacEn.ts";
import {
  BRANCH_PINYIN, ELEMENT_EN, GATE_EN, GOD_EN, HEXAGRAM_EN, PALACE_EN, SOLAR_TERM_EN, STAR_EN, STEM_PINYIN, ZODIAC_EN,
} from "./terms.ts";

type Entry = { en: string; alt: string[] };

const CJK = /[㐀-鿿]/;
export const hasCjk = (s: string) => CJK.test(s);

let dict: Map<string, Entry> | null = null;
let keys: RegExp | null = null;

function add(d: Map<string, Entry>, zh: string, en: string, ...alt: string[]) {
  const had = d.get(zh);
  if (had) had.alt.push(en, ...alt);
  else d.set(zh, { en, alt: [en, ...alt] });
}

function build() {
  const d = new Map<string, Entry>();
  // 先放长词，同一个中文先放的优先
  for (const [k, v] of Object.entries(GATE_EN)) {
    add(d, `${k}门`, `${v} gate`, v);
  }
  for (const [k, v] of Object.entries(STAR_EN)) add(d, k, `${v} star`, v, `Tian${v.toLowerCase()}`);
  add(d, "芮禽", "Rui-Qin");
  for (const [k, v] of Object.entries(GOD_EN)) add(d, k, v);
  for (const [k, v] of Object.entries(SOLAR_TERM_EN)) add(d, k, v);
  for (const [k, v] of Object.entries(PALACE_EN)) {
    for (const [n, cn] of Object.entries({ 1: "一", 2: "二", 3: "三", 4: "四", 5: "五", 6: "六", 7: "七", 8: "八", 9: "九" })) {
      add(d, `${k}${cn}宫`, `${v} palace ${n}`);
    }
    add(d, `${k}宫`, `${v} palace`);
  }
  for (const table of extra) for (const [zh, en] of Object.entries(table)) add(d, zh, en);
  for (const [zh, en] of Object.entries(TERMS)) add(d, zh, en);
  for (const [zh, en] of Object.entries(ALMANAC_EN)) add(d, zh, en);
  for (const [k, v] of Object.entries(HEXAGRAM_EN)) if (k.length > 1) add(d, k, v);
  for (const [k, v] of Object.entries(GATE_EN)) add(d, k, v, `${v} gate`);
  for (const [k, v] of Object.entries(PALACE_EN)) add(d, k, v);
  for (const [k, v] of Object.entries(ELEMENT_EN)) add(d, k, v);
  for (const [k, v] of Object.entries(STEM_PINYIN)) add(d, k, v);
  for (const [k, v] of Object.entries(BRANCH_PINYIN)) add(d, k, v);
  for (const [k, v] of Object.entries(ZODIAC_EN)) add(d, k, v);
  for (const [zh, alts] of Object.entries(EXTRA_ALT)) d.get(zh)?.alt.push(...alts);
  dict = d;
  const sorted = [...d.keys()].sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  keys = new RegExp(sorted.join("|"), "g");
}

/** 奇门行文常见的术语；黄历的在 almanacEn.ts */
const TERMS: Record<string, string> = {
  // 格局与典籍（学习页、出行吉格）
  青龙返首: "Green Dragon Turns Its Head",
  飞鸟跌穴: "Bird Drops into Its Nest",
  谋事能成: "Plans Succeed",
  天乙会合: "Heavenly Union",
  太白入荧: "Venus Enters Mars",
  荧入太白: "Mars Enters Venus",
  白虎猖狂: "Rampant Tiger",
  太白逢星: "Venus Meets the Star",
  五鼠遁: "Wu Shu Dun",
  升殿: "ascending the hall",
  乙奇: "Yi Wonder",
  丙奇: "Bing Wonder",
  丁奇: "Ding Wonder",
  烟波钓叟歌: "Song of the Old Angler",
  遁甲演义: "Elaborations on Dun Jia",
  奇门法窍: "Qi Men Fa Qiao",
  太常: "Taichang",
  权怡: "Quanyi",
  欢怡: "Huanyi",
  天芮禽: "Rui-Qin star",
  禽: "Qin",
  地: "earth",
  隐: "hidden",
  空: "void",
  奇门遁甲: "Qi Men Dun Jia",
  奇门: "Qi Men",
  阴盘: "Yin chart",
  阳盘: "Yang chart",
  阳遁: "Yang Dun",
  阴遁: "Yin Dun",
  天盘: "heaven plate",
  地盘: "earth plate",
  人盘: "human plate",
  神盘: "deity plate",
  天盘干: "heaven-plate stem",
  地盘干: "earth-plate stem",
  隐干: "hidden stem",
  八神: "deities",
  九星: "stars",
  八门: "gates",
  九宫: "nine palaces",
  天干: "heavenly stems",
  地支: "earthly branches",
  干支: "stems and branches",
  五行: "five elements",
  旬首: "Xun Shou",
  值使: "Duty Gate",
  空亡: "void",
  时空亡: "hour void",
  入墓: "tomb",
  击刑: "punishment",
  门迫: "oppressed gate",
  马星: "horse star",
  驿马: "horse star",
  四害: "four harms",
  用神: "signifier",
  三奇: "three wonders",
  六仪: "six instruments",
  乙丙丁: "Yi, Bing and Ding",
  符头: "Fu Tou",
  超神: "Chao Shen",
  接气: "Jie Qi",
  正授: "Zheng Shou",
  拆补: "Chai Bu",
  置闰: "Zhi Run",
  转盘: "rotating plate",
  飞盘: "flying plate",
  寄坤: "lodges in Kun",
  三元: "three cycles",
  上元: "upper cycle",
  中元: "middle cycle",
  下元: "lower cycle",
  真太阳时: "true solar time",
  年柱: "year pillar",
  月柱: "month pillar",
  日柱: "day pillar",
  时柱: "hour pillar",
  日干: "day stem",
  时干: "hour stem",
  年干: "year stem",
  时辰: "double hour",
  局: "Ju",
  宫: "palace",
  旺相: "thriving",
  休囚: "weak",
  生: "Life",
  克: "controls",
  吉: "lucky",
  凶: "unlucky",
  中五宫: "Center palace 5",
  中5: "Center 5",
  天乙: "Tianyi",
  太乙: "Taiyi",
  天乙贵人: "Noble",
  贵人: "Noble",
  出行诀: "travel formula",
  吉格: "lucky pattern",
  凶格: "unlucky pattern",
  格局: "pattern",
  奇仪: "wonders and instruments",
  反吟: "Fan Yin (reversal)",
  伏吟: "Fu Yin (stagnation)",
  六甲: "six Jia",
  遁甲: "Dun Jia",
  阳: "Yang",
  阴: "Yin",
  旺: "thriving",
  相: "strong",
  囚: "trapped",
  年命: "birth-year stem",
  格: "combination",
};

/** 一字多义的术语：前面紧挨着以这些英文开头的词时，去掉中文（如「Resting 休」「Dead 死」） */
const EXTRA_ALT: Record<string, string[]> = { 休: ["resting"], 死: ["dead"], 生: ["life", "feeds"], 开: ["open"] };

/** 其他模块的词表（如出行诀的吉格名）在这里登记 */
const extra: Record<string, string>[] = [];
export function addTerms(table: Record<string, string>) {
  extra.push(table);
  dict = null;
}

/** 一段英文里的中文术语换成英文（见文件头） */
export function toEnglish(s: string): string {
  if (!CJK.test(s)) return s;
  if (!dict) build();
  let out = s;
  // 全是中文的括号注释：去掉
  out = out.replace(/\s*[（(][㐀-鿿、，,\s/·]+[)）]/g, "");
  out = out.replace(keys!, (zh, offset: number, whole: string) => {
    const e = dict!.get(zh)!;
    const rest = whole.slice(offset + zh.length);
    // 后面紧跟它的英文：去掉中文
    const after = rest.replace(/^\s+/, "");
    if (e.alt.some((a) => after.toLowerCase().startsWith(a.toLowerCase()) && /^\s/.test(rest))) return "\u0000";
    // 前面紧挨着它的英文（「Thriving 旺」「Resting 休」）：去掉中文
    const before = /(\w[\w-]*)\s+$/.exec(whole.slice(0, offset));
    if (before && e.alt.some((a) => before[1].toLowerCase().startsWith(a.toLowerCase().split(" ")[0]))) return "\u0005";
    // 「生门 (Life gate: profit)」→「Life gate (profit)」
    const paren = /^\s*\(([^():]+)(:\s*|\))/.exec(rest);
    if (paren && e.alt.some((a) => paren[1].trim().toLowerCase() === a.toLowerCase())) {
      const shown = paren[1].trim();
      return paren[2] === ")" ? `\u0001${shown}\u0002` : `\u0001${shown}\u0003`;
    }
    return `\u0004${e.en}\u0006`;
  });
  out = out
    .replace(/\u0000\s+/g, "")
    .replace(/\s*\u0005/g, "")
    .replace(/\u0002\s*\([^)]*\)/g, "")
    .replace(/\u0003\s*\([^:]*:\s*/g, " (")
    .replace(/\u0001/g, "")
    // 干支连写：Jia Zi → Jia-Zi（两个拼音之间原本没有空格）
    .replace(/\u0004([A-Z][a-z]+)\u0006\u0004([A-Z][a-z]+)\u0006/g, (m, a: string, b: string) =>
      STEM_SET.has(a) && BRANCH_SET.has(b) ? `\u0004${a}-${b}\u0006` : m,
    )
    // 术语（\u0004…\u0006）和前后的英文、相邻的术语之间补空格；挨着引号、括号的不补
    .replace(/\u0006\u0004/g, " ")
    .replace(/([\w)])\u0004/g, "$1 ")
    .replace(/\u0006([\w(])/g, " $1")
    .replace(/[\u0004\u0006]/g, "");
  return punct(out, s);
}

const STEM_SET = new Set(Object.values(STEM_PINYIN));
const BRANCH_SET = new Set(Object.values(BRANCH_PINYIN));

/** 中文标点换成英文标点；首尾空白照旧 */
function punct(s: string, original: string): string {
  const lead = /^\s*/.exec(original)![0];
  const tail = /\s*$/.exec(original)![0];
  const body = s
    .trim()
    .replace(/，/g, ", ")
    .replace(/、/g, ", ")
    .replace(/；/g, "; ")
    .replace(/：/g, ": ")
    .replace(/。/g, ". ")
    .replace(/！/g, "! ")
    .replace(/？/g, "? ")
    .replace(/（/g, " (")
    .replace(/）/g, ")")
    .replace(/“|”/g, '"')
    .replace(/‘|’/g, "'")
    .replace(/ {2,}/g, " ")
    .replace(/(\w) \/ (\w)/g, "$1/$2")
    .replace(/ +([,.;:!?)])/g, "$1")
    .replace(/\( +/g, "(")
    .trim();
  return lead + body + tail;
}
