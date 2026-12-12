/**
 * 出行诀结果的英文版。后端和离线引擎都只出中文，英文版在这里按同样的数据重新拼出说明文字。
 * 中英对照版：门名、宫名、干支、星、神仍用中文，后面注英文；英文版（pure）再经 toEnglish 换成英文。
 */

import type { ChuxingHour, ChuxingPattern, ChuxingPlan } from "./yinpan";
import { addTerms, toEnglish } from "./english.ts";
import { DIRECTION_EN, GATE_EN, GOD_EN, PALACE_EN, STEM_PINYIN, BRANCH_PINYIN } from "./terms.ts";

const GATE_USE: Record<string, string> = {
  开: "opening a business, starting a job, meeting important people, negotiating partnerships",
  休: "visiting benefactors, making peace, romance and friendship, rest and settling in",
  生: "seeking wealth, trade, signing deals, property and building, investing",
  景: "exams and interviews, documents and planning, publicity and speeches, seeking recognition",
  伤: "collecting debts, competitions, recovering lost things; not for seeking wealth or peace talks",
  杜: "confidential planning, avoiding trouble, retreats and study; not for publicity or fame",
  死: "closing old matters, clearing out, funerals and offerings; not for celebrations or openings",
  惊: "lawsuits and debates, exposing wrongs and defending rights, chasing things up; not for weddings or wealth",
};

const PALACE_USE: Record<number, string> = {
  1: "good for communication and flow, ideas, and matters near water or transport",
  2: "good for property, long-term partnerships, and asking older women for help",
  3: "good for getting started, breaking new ground, sport and setting out",
  4: "good for promotion and marketing, trade, long trips and negotiation",
  6: "good for seeing leaders, official business, and asking older men for help",
  7: "good for persuasion and socializing, banquets, and collecting payments",
  8: "good for property and saving, study, and steady progress",
  9: "good for visibility and presentation, documents and certificates, exams and recognition",
};

const STATIC_DEITY: Record<string, string> = {
  开: "Cintamanicakra Avalokiteshvara (如意轮观音)",
  休: "Cundi (准提佛母)",
  生: "Mahakala, the wealth deity (大黑天财神)",
  景: "Manjushri (文殊菩萨)",
  伤: "the Medicine Buddha (药师佛)",
  杜: "Samantabhadra (普贤菩萨)",
  死: "Ksitigarbha (地藏王菩萨)",
  惊: "Vajrapani (金刚手菩萨)",
};

const GATE_ACT: Record<string, string> = {
  开: "open a window for a moment",
  休: "sit down and rest for a moment",
  生: "light a lighter for a moment",
  景: "switch on a light for a moment",
  伤: "stretch your arms and legs",
  杜: "close the door and sit quietly for a moment",
  死: "tidy away some old things",
  惊: "clap your hands or ring a bell",
};

const DEITY: Record<string, string> = {
  值符: "Vairocana, the Five Buddha families or the Jade Emperor",
  腾蛇: "Acala, the Five Wisdom Kings or Nüwa",
  太阴: "Guanyin or a protecting deity",
  六合: "Ragaraja, Ganapati, a deity of harmony or the Old Man under the Moon",
  九地: "Ksitigarbha, the earth goddess Prthivi or the Earth God",
  玄武: "Vaisravana, the Dharma-protecting Heavenly Kings or the Dark Warrior (玄天上帝)",
  九天: "Marici, the heavenly devas or the Mysterious Lady of the Nine Heavens",
};

const MEANING: Record<string, string> = {
  三奇八门: "Wealth and profit, fame and rank.",
  日奇得使: "Job seeking, moving house, settling disputes.",
  月奇得使: "Job seeking, moving house, settling disputes.",
  星奇得使: "Job seeking, moving house, settling disputes.",
  乙奇升殿: "The wonder is in its prime: fame, wealth and plans go smoothly.",
  丙奇升殿: "The wonder is in its prime: fame, wealth and plans go smoothly.",
  丁奇升殿: "The wonder is in its prime: fame, wealth and plans go smoothly.",
  真诈: "Opening a market, trade, travel; everything auspicious.",
  休诈: "Prayers for blessings and wealth, deals and cooperation.",
  重诈: "Wealth and gain; everything auspicious.",
  日照门闾: "Banquets and joy, family harmony.",
  月映当门: "Women's fortunes shine, family harmony.",
  玉女守门: "Banquets, marriage and reconciliation, family harmony.",
  龙遁: "Discreet plans, matters on the water, prayers for blessings.",
  神遁: "Prayers and offerings; plans get divine help.",
  相佐: "Seeking favor and interviews, deals, entertainment, long trips, building and shopping.",
  欢怡: "Seeking favor and interviews, deals, entertainment, long trips, building and shopping.",
  三胜宫: "Negotiation; victorious in every contest.",
  五不击: "Good for planning; benefactors help.",
};

export const PATTERN_EN: Record<string, string> = {
  三奇八门: "Three Wonders with a lucky gate",
  日奇得使: "Sun Wonder gets its envoy",
  月奇得使: "Moon Wonder gets its envoy",
  星奇得使: "Star Wonder gets its envoy",
  乙奇升殿: "Yi Wonder ascends the hall",
  丙奇升殿: "Bing Wonder ascends the hall",
  丁奇升殿: "Ding Wonder ascends the hall",
  真诈: "True Deception",
  休诈: "Rest Deception",
  重诈: "Double Deception",
  日照门闾: "Sun shines on the gate",
  月映当门: "Moon reflects at the gate",
  玉女守门: "Jade Maiden guards the gate",
  龙遁: "Dragon Escape",
  神遁: "Spirit Escape",
  相佐: "Mutual Aid",
  欢怡: "Joy",
  三胜宫: "Palace of Three Victories",
  五不击: "Five Unassailable",
};

addTerms(PATTERN_EN);

/** 天盘干＋地盘干对应的动作，原文有的照译 */
const ACTION: Record<string, string> = {
  乙乙: "put your palms together and pray, recite the Buddha's name",
  壬乙: "exercise or walk about, clapping as you go",
  辛辛: "recite the Heart Sutra, focusing on your wish coming true",
  壬丁: "light incense and pray, or recite the Buddha's name as you walk",
  丁庚: "light incense, pray and recite the Diamond Sutra or the Vajra mantra",
  辛癸: "recite the Heart Sutra while walking, and drink hot tea, vinegar or wine",
  己辛: "recite the Heart Sutra, or eat or drink something spicy",
  壬癸: "walk about, and drink some mineral water, tea or red wine",
  癸辛: "recite the Heart Sutra while moving, and drink hot tea, vinegar or wine",
  丙庚: "drink water from a cup with a handle, then recite the Vajra mantra",
  戊丁: "take money out of your wallet and count it, then light incense and pray",
  癸癸: "carry a bottle of red wine or vinegar around and move about",
  壬庚: "recite the Diamond Sutra or the Vajra mantra while walking",
  壬辛: "recite the Heart Sutra while walking, and drink hot water",
  丙丁: "drink water from a cup with a handle, then light incense, pray and recite the Buddha's name",
  乙丙: "hold a round red ball and recite the Buddha's name",
  癸乙: "slowly drink some wine, vinegar, tea or another drink",
  丙戊: "drink water from a round red cup with a handle, then count the money in your wallet",
  丁戊: "count the money in your wallet a few times, or light incense and pray",
  丁乙: "light incense and pray, or chat on the phone",
  癸丁: "walk about, light incense and pray, then go to the bathroom",
  壬戊: "take out your wallet, count the money, then drink some mineral water",
  己戊: "recite the wealth mantra (Om Jambhala Jalendraye Svaha)",
  戊己: "recite the wealth mantra (Om Jambhala Jalendraye Svaha)",
  己庚: "recite the Diamond Sutra or the Vajra mantra",
  癸丙: "drink vinegar, wine or a soft drink, then wash your face and hands with hot water",
  丙乙: "drink water from a cup with a handle, then eat some round biscuits",
  庚乙: "hold the Diamond Sutra and walk back and forth",
  癸庚: "recite the Diamond Sutra or the Vajra mantra while walking",
  己己: "say kind words to family, or pray, to lift the atmosphere",
  戊丙: "count the banknotes in your wallet and eat some round biscuits",
  乙庚: "leaf through or recite the Diamond Sutra or the Vajra mantra",
  丁丙: "light incense, pray and recite the Buddha's name",
  丁丁: "light incense, pray and recite the Buddha's name",
  乙癸: "slowly drink some wine, vinegar, tea or another drink",
  癸己: "drink tea or vinegar, then go to the bathroom",
  乙己: "write, read, meditate or recite the Buddha's name",
  乙壬: "do some light exercise, then wash your face and hands",
  辛壬: "recite the Heart Sutra while walking, and drink hot water",
  丙辛: "drink water from a cup with a handle, then recite the Heart Sutra and pray",
  辛己: "recite the Heart Sutra, and eat or drink something spicy",
  丁己: "light incense and pray, smoke, or talk on the phone",
  丁壬: "walk about, then light incense and pray",
  丁辛: "light incense, pray and recite the Heart Sutra (or Om Mani Padme Hum)",
  己丁: "light incense and pray, smoke, or talk on the phone",
  壬壬: "walk about and drink some mineral water",
  丙壬: "drink some water from a cup with a handle, then pray",
  庚壬: "recite the Diamond Sutra or the Vajra mantra while walking",
  壬丙: "drink mineral water from a red cup with a handle",
  戊辛: "take money out of your wallet and count it, then recite the Heart Sutra",
  乙戊: "take money out of your bag and count it a few times",
  辛戊: "count the money in your wallet, then recite the Heart Sutra once",
};

const STEM_ACTION: Record<string, string> = {
  乙: "put your palms together, pray and recite the Buddha's name",
  丙: "drink some water from a cup with a handle",
  丁: "light incense and pray",
  戊: "take the money out of your wallet and count it",
  己: "eat something",
  庚: "recite the Diamond Sutra or the Vajra mantra",
  辛: "recite the Heart Sutra",
  壬: "walk about",
  癸: "drink some tea, vinegar or wine",
};

function action(heaven: string, earth: string): string {
  if (ACTION[heaven + earth]) return ACTION[heaven + earth];
  if (heaven === earth) return `${STEM_ACTION[heaven]}, holding the thought that your wish will come true`;
  return `${STEM_ACTION[heaven]}, then ${STEM_ACTION[earth]}`;
}

const gateLabel = (g: string) => `${g}门 (${GATE_EN[g]} gate)`;
const palaceLabel = (gua: string) => `${gua} (${PALACE_EN[gua]})`;
const dirWord = (d: string) => DIRECTION_EN[d] ?? d;

/** 不取的原因 */
export function reasonEn(r: string): string {
  let m: RegExpMatchArray | null;
  if ((m = r.match(/^(.)门落(.)宫，(.+)$/))) {
    const [, g, gua, verdict] = m;
    const why =
      verdict === "门迫" ? "the gate oppresses the palace (门迫)"
      : verdict === "宫克门" ? "the palace controls the gate (宫克门)"
      : verdict.endsWith("伏吟") ? "it is in its own palace (伏吟)"
      : verdict.endsWith("反吟") ? "it is in its opposite palace (反吟)"
      : verdict;
    return `${gateLabel(g)} falls in ${palaceLabel(gua)}: ${why}`;
  }
  if ((m = r.match(/^(.)门宫空亡$/))) return `the palace of ${gateLabel(m[1])} is void (空亡)`;
  if ((m = r.match(/^天盘(.+)击刑$/))) return `heaven-plate ${m[1]} is punished (击刑)`;
  if (r === "临白虎") return "with 白虎 (Tiger)";
  if ((m = r.match(/^五不遇时（时干(.)克日干(.)）$/))) return `a Five-Misses hour (五不遇时), as hour stem ${m[1]} controls day stem ${m[2]}`;
  return r;
}

export function patternEn(p: ChuxingPattern): ChuxingPattern {
  return { name: p.name, meaning: MEANING[p.name] ?? p.meaning };
}

const GATE_PINYIN: Record<string, string> = { 开: "kai", 休: "xiu", 生: "sheng", 景: "jing", 伤: "shang", 杜: "du", 死: "si", 惊: "jing" };

/** 符字：乙丁巳亥 → Yi Ding Si Hai */
export const sealEn = (seal: string) => [...seal].map((c) => STEM_PINYIN[c] ?? BRANCH_PINYIN[c] ?? c).join(" ");

/** 整个时辰的说明换成英文；结构化字段（干支、门、宫号等）不变。pure 为英文版：不留汉字 */
export function hourEn(h: ChuxingHour, pure = false): ChuxingHour {
  const out = hourBi(h);
  if (!pure) return out;
  const conv = (s: string) => toEnglish(s);
  return {
    ...out,
    hint: conv(out.hint),
    reasons: out.reasons.map(conv),
    deity: out.deity && conv(out.deity),
    static: out.static && conv(out.static),
    dynamic: h.good
      ? out.dynamic.map((step, i) =>
          i === 1
            ? conv(step.replace(`write the character 【${h.gate}】`, `write the character "${GATE_PINYIN[h.gate]}" (${GATE_EN[h.gate]})`))
            : conv(step),
        )
      : out.dynamic.map(conv),
  };
}

function hourBi(h: ChuxingHour): ChuxingHour {
  const dir = dirWord(h.direction);
  const [heaven, earth] = h.stems;
  const gate = gateLabel(h.gate);
  const place = `${palaceLabel(h.gua)}, ${dir}`;
  const deity = h.deity ? DEITY[h.god] ?? h.deity : null;
  return {
    ...h,
    hint: `${gate} suits ${GATE_USE[h.gate]}. It falls in ${place}: ${PALACE_USE[h.palace]}.`,
    reasons: h.reasons.map(reasonEn),
    patterns: h.patterns.map(patternEn),
    deity,
    static: h.static && (
      `Put a glass of water in the ${dir} part of your home and ask ${STATIC_DEITY[h.gate]} to bless it and charge it with energy. ` +
      "After about 15 minutes, drink it slowly while picturing the wish you want to fulfil."
    ),
    dynamic: h.good
      ? [
          `First walk to or face ${place}, and picture ${deity} (${h.god} ${GOD_EN[h.god] ?? ""}) descending on ${h.gua}.`,
          `Because of ${gate}: go to the ${dir}, write the character 【${h.gate}】 in the air with sword fingers, and ${GATE_ACT[h.gate]}.`,
          `${heaven}${earth}: in this direction, ${action(heaven, earth)}.`,
          `Burning a ${h.gua}-palace talisman there brings good luck faster.`,
          "When you're done, head out on your business toward the recommended direction.",
        ]
      : h.dynamic,
  };
}

export function planEn(plan: ChuxingPlan, pure = false): ChuxingPlan {
  return {
    ...plan,
    current: hourEn(plan.current, pure),
    days: plan.days.map((d) => ({ ...d, hours: d.hours.map((h) => hourEn(h, pure)) })),
  };
}

/** 方位：北 → N */
export const directionEn = (d: string) => DIRECTION_EN[d] ?? d;
