/**
 * 离线排盘：backend/qimen 中 solar_time、gua、yinpan、yangpan、chuxing 的逐行移植，结果与后端接口一致。
 * 没有网络时由 lib/offline.ts 调用；frontend/tests/engine.test.ts 用后端生成的样本逐字段核对。
 *
 * 不带时区的“钟表时间”在这里一律用“把墙上时间当作 UTC 的毫秒数”表示（Wall），日期用当天 0 点的 Wall。
 * 本文件只从 lunar-javascript 导入，类型只用 import type，便于 Node 直接运行测试。
 */

import lunar from "lunar-javascript";
import type { Lunar } from "lunar-javascript";
import type { BaseChart, Chart, ChuxingGate, ChuxingHour, ChuxingPlan, Palace, Plate, YangChart } from "./yinpan";

import { toInstant } from "./zone.ts";

export { isTimeZone, toInstant } from "./zone.ts";

const { Solar } = lunar;

type Wall = number;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Python 的 %：结果与除数同号 */
const mod = (a: number, n: number) => ((a % n) + n) % n;
const pad = (n: number, w = 2) => String(n).padStart(w, "0");

const parts = (t: Wall) => {
  const d = new Date(t);
  return {
    y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(),
    h: d.getUTCHours(), mi: d.getUTCMinutes(), s: d.getUTCSeconds(),
  };
};
const isoDate = (t: Wall) => {
  const p = parts(t);
  return `${pad(p.y, 4)}-${pad(p.mo)}-${pad(p.d)}`;
};
const isoSeconds = (t: Wall) => {
  const p = parts(t);
  return `${isoDate(t)}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}`;
};
const isoMinutes = (t: Wall) => isoSeconds(t).slice(0, 16);
const dateOnly = (t: Wall) => Math.floor(t / DAY) * DAY;
const wall = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => Date.UTC(y, mo - 1, d, h, mi, s);

/** 解析 2025-02-08T09:09 或 2025-02-08T09:09:30 */
export function parseWall(text: string): Wall | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = m.slice(1).map((x) => Number(x ?? 0));
  const t = wall(y, mo, d, h, mi, s);
  const p = parts(t);
  return p.y === y && p.mo === mo && p.d === d && p.h === h && p.mi === mi ? t : null;
}

// ---- 真太阳时 ----

const J2000 = Date.UTC(2000, 0, 1, 12);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** 均时差（分钟），Meeus 低精度公式 */
export function equationOfTime(instant: number): number {
  const t = (instant - J2000) / (36525 * DAY);
  const L = rad(mod(280.46646 + 36000.76983 * t, 360));
  const M = rad(357.52911 + 35999.05029 * t);
  const e = 0.016708634 - 0.000042037 * t;
  const y = Math.tan(rad(23.4392911 - 0.0130042 * t) / 2) ** 2;
  return (
    4 *
    ((y * Math.sin(2 * L) -
      2 * e * Math.sin(M) +
      4 * e * y * Math.sin(M) * Math.cos(2 * L) -
      ((y * y) / 2) * Math.sin(4 * L) -
      (5 / 4) * e ** 2 * Math.sin(2 * M)) *
      180) /
    Math.PI
  );
}

type SolarTime = { time: Wall; longitude_minutes: number; equation_minutes: number };

function trueSolarTime(clock: Wall, tz: string, longitude: number): SolarTime {
  const { instant, offset } = toInstant(clock, tz);
  const equation = equationOfTime(instant);
  // Python 的 timedelta 精确到微秒，再去掉不足一秒的部分
  const solar = instant + Math.round((longitude * 4 + equation) * MINUTE * 1000) / 1000;
  return {
    time: Math.floor(solar / 1000) * 1000,
    longitude_minutes: longitude * 4 - offset / MINUTE,
    equation_minutes: equation,
  };
}

// ---- 六十四卦 ----

const TRIGRAMS = "乾兑离震巽坎艮坤";
const IMAGES = "天泽火雷风水山地";
const LINES = ["111", "110", "101", "100", "011", "010", "001", "000"];
const GUA_NAMES: Record<string, string> = {
  乾: "乾 履 同人 无妄 姤 讼 遁 否",
  兑: "夬 兑 革 随 大过 困 咸 萃",
  离: "大有 睽 离 噬嗑 鼎 未济 旅 晋",
  震: "大壮 归妹 丰 震 恒 解 小过 豫",
  巽: "小畜 中孚 家人 益 巽 涣 渐 观",
  坎: "需 节 既济 屯 井 坎 蹇 比",
  艮: "大畜 损 贲 颐 蛊 蒙 艮 剥",
  坤: "泰 临 明夷 复 升 师 谦 坤",
};

function hexagram(upper: string, lower: string): Palace["gua"] {
  const u = TRIGRAMS.indexOf(upper);
  const l = TRIGRAMS.indexOf(lower);
  const name = GUA_NAMES[upper].split(" ")[l];
  const full_name = upper === lower ? `${name}为${IMAGES[u]}` : IMAGES[u] + IMAGES[l] + name;
  return { name, full_name, upper, lower, lines: LINES[l] + LINES[u] };
}

// ---- 布盘（阴盘、阳盘共用） ----

export const GAN = "甲乙丙丁戊己庚辛壬癸";
export const ZHI = "子丑寅卯辰巳午未申酉戌亥";
const YI_QI = "戊己庚辛壬癸丁丙乙";
const RING = [1, 8, 3, 4, 9, 2, 7, 6];
const STARS = ["天蓬", "天任", "天冲", "天辅", "天英", "天芮", "天柱", "天心"];
const GATES = ["休门", "生门", "伤门", "杜门", "景门", "死门", "惊门", "开门"];
const GODS = ["值符", "腾蛇", "太阴", "六合", "白虎", "玄武", "九地", "九天"];
const PALACE_NAMES: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 6: "乾", 7: "兑", 8: "艮", 9: "离" };
const ZHI_PALACE = [1, 8, 8, 3, 4, 4, 9, 2, 2, 7, 6, 6];
const JI_XING: Record<string, number> = { 戊: 3, 己: 2, 庚: 8, 辛: 9, 壬: 4, 癸: 4 };
const RU_MU: Record<string, number> = { 乙: 6, 丙: 6, 戊: 6, 丁: 8, 己: 8, 庚: 8, 辛: 4, 壬: 4, 癸: 2 };
const MEN_PO: Record<string, number[]> = {
  休门: [9], 生门: [1], 死门: [1], 伤门: [2, 8], 杜门: [2, 8], 景门: [6, 7], 惊门: [3, 4], 开门: [3, 4],
};
const YANG_TERMS = new Set("冬至 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种".split(" "));

type Dun = "阳" | "阴";

export function ganzhiIndex(ganzhi: string): number {
  for (let i = 0; i < 60; i++) if (GAN[i % 10] + ZHI[i % 12] === ganzhi) return i;
  throw new Error(`无效干支：${ganzhi}`);
}

const wrap9 = (n: number) => mod(n - 1, 9) + 1;
const ringIndex = (palace: number) => RING.indexOf(palace === 5 ? 2 : palace);

function fly(firstStem: string, start: number, step: number): Record<number, string> {
  const offset = YI_QI.indexOf(firstStem);
  const out: Record<number, string> = {};
  for (let i = 0; i < 9; i++) out[wrap9(start + i * step)] = YI_QI[(offset + i) % 9];
  return out;
}

const lodged = (stems: Record<number, string>, palace: number) =>
  palace === 2 ? [stems[2], stems[5]] : [stems[palace]];

export function buildPlate(dun: Dun, ju: number, hourIndex: number, withHidden = true): Plate {
  const step = dun === "阳" ? 1 : -1;
  const earth = fly("戊", ju, step);
  const palaceOf: Record<string, number> = {};
  for (const [p, s] of Object.entries(earth)) palaceOf[s] = Number(p);

  const xun = Math.floor(hourIndex / 10);
  const sinceXun = hourIndex % 10;
  const leadStem = YI_QI[xun];
  const hourStem = sinceXun ? GAN[sinceXun] : leadStem;

  const leadPalace = palaceOf[leadStem];
  const gatePalace = wrap9(leadPalace + sinceXun * step);
  const leadRing = ringIndex(leadPalace);
  const hourRing = ringIndex(palaceOf[hourStem]);
  const gateRing = ringIndex(gatePalace);

  const hiddenFly = hourRing === gateRing ? fly(hourStem === earth[5] ? earth[2] : hourStem, 5, step) : null;

  const firstKong = mod(10 - xun * 2, 12);
  const kong = [ZHI[firstKong], ZHI[firstKong + 1]];
  const kongPalaces = new Set(kong.map((z) => ZHI_PALACE[ZHI.indexOf(z)]));
  const horse = "寅亥申巳"[(hourIndex % 12) % 4];

  const palaces: Palace[] = RING.map((palace, i) => {
    const starFrom = mod(i - hourRing + leadRing, 8);
    const heaven = lodged(earth, RING[starFrom]);
    const gate = GATES[mod(i - gateRing + leadRing, 8)];
    const hidden = !withHidden
      ? []
      : hiddenFly
        ? lodged(hiddenFly, palace)
        : lodged(earth, RING[mod(i - gateRing + hourRing, 8)]);
    return {
      palace,
      name: PALACE_NAMES[palace],
      god: GODS[mod((i - hourRing) * step, 8)],
      star: STARS[starFrom],
      with_qin: RING[starFrom] === 2,
      gate,
      heaven,
      earth: lodged(earth, palace),
      hidden,
      kong: kongPalaces.has(palace),
      horse: ZHI_PALACE[ZHI.indexOf(horse)] === palace,
      ji_xing: heaven.filter((s) => JI_XING[s] === palace),
      ru_mu: heaven.filter((s) => RU_MU[s] === palace),
      men_po: MEN_PO[gate].includes(palace),
      gua: hexagram(PALACE_NAMES[RING[starFrom]], PALACE_NAMES[RING[GATES.indexOf(gate)]]),
    };
  });

  return {
    dun,
    ju,
    xun_shou: "甲" + ZHI[mod(-xun * 2, 12)] + leadStem,
    zhi_fu: leadPalace === 5 ? "天禽" : STARS[leadRing],
    zhi_fu_palace: RING[hourRing],
    zhi_shi: GATES[leadRing],
    zhi_shi_palace: RING[gateRing],
    kong,
    horse,
    center: earth[5],
    palaces,
  };
}

// ---- 历法 ----

const lunarAt = (t: Wall): Lunar => {
  const p = parts(t);
  return Solar.fromYmdHms(p.y, p.mo, p.d, p.h, p.mi, p.s).getLunar();
};

export type Place = { longitude: number | null; tz: string; day_start: 0 | 23 };

type Moment = Omit<BaseChart, "plate"> & { localTime: Wall; dayDate: Wall; lunarDay: Lunar };

function moment(time: Wall, place: Place): Moment {
  const solar = place.longitude === null ? null : trueSolarTime(time, place.tz, place.longitude);
  const localTime = solar ? solar.time : time;
  const { instant } = toInstant(time, place.tz);

  const season = lunarAt(instant + 8 * HOUR); // 节气按固定的东八区
  const local = lunarAt(localTime);
  const lateZi = place.day_start === 23 && parts(localTime).h === 23;
  const dayDate = dateOnly(localTime) + (lateZi ? DAY : 0);
  const lunarDay = lateZi ? lunarAt(localTime + DAY) : local;

  const prev = season.getPrevJieQi();
  const next = season.getNextJieQi();
  return {
    solar_time: solar && { ...solar, time: isoSeconds(solar.time) },
    localTime,
    dayDate,
    lunarDay,
    pillars: {
      year: season.getYearInGanZhiExact(),
      month: season.getMonthInGanZhiExact(),
      day: place.day_start === 23 ? local.getDayInGanZhiExact() : local.getDayInGanZhiExact2(),
      hour: local.getTimeInGanZhi(),
    },
    lunar: {
      year: lunarDay.getYearInGanZhi(),
      month: lunarDay.getMonth(),
      day: lunarDay.getDay(),
      text: `${lunarDay.getMonthInChinese()}月${lunarDay.getDayInChinese()}`,
    },
    prev_term: { name: prev.getName(), time: prev.getSolar().toYmdHms() },
    next_term: { name: next.getName(), time: next.getSolar().toYmdHms() },
  };
}

const base = (m: Moment) => ({
  solar_time: m.solar_time,
  pillars: m.pillars,
  lunar: m.lunar,
  prev_term: m.prev_term,
  next_term: m.next_term,
});

/** 阴盘起局 */
export function yinpan(time: Wall, place: Place, yearBy: "lichun" | "lunar" = "lichun"): Chart {
  const m = moment(time, place);
  const yearZhi = yearBy === "lunar" ? m.lunarDay.getYearZhi() : m.pillars.year[1];
  const juTerms = [
    ZHI.indexOf(yearZhi) + 1,
    Math.abs(m.lunarDay.getMonth()),
    m.lunarDay.getDay(),
    ZHI.indexOf(m.pillars.hour[1]) + 1,
  ];
  const dun: Dun = YANG_TERMS.has(m.prev_term.name) ? "阳" : "阴";
  return {
    ...base(m),
    ju_terms: juTerms,
    plate: buildPlate(dun, wrap9(juTerms.reduce((a, b) => a + b)), ganzhiIndex(m.pillars.hour)),
  };
}

// ---- 阳盘 ----

export type Method = "chaibu" | "zhirun";

const TERMS = (
  "冬至 小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 " +
  "夏至 小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪"
).split(" ");
const JU_TABLE: number[][] = [
  [1, 7, 4], [2, 8, 5], [3, 9, 6], [8, 5, 2], [9, 6, 3], [1, 7, 4],
  [3, 9, 6], [4, 1, 7], [5, 2, 8], [4, 1, 7], [5, 2, 8], [6, 3, 9],
  [9, 3, 6], [8, 2, 5], [7, 1, 4], [2, 5, 8], [1, 4, 7], [9, 3, 6],
  [7, 1, 4], [6, 9, 3], [5, 8, 2], [6, 9, 3], [5, 8, 2], [4, 7, 1],
];
const YUAN = ["上元", "中元", "下元"];
const SUPER_LIMIT_DAYS = 9;

const EPOCH = wall(2000, 1, 1);
let epochIndex: number | null = null;

function dayIndex(d: Wall): number {
  epochIndex ??= ganzhiIndex(Solar.fromYmd(2000, 1, 1).getLunar().getDayInGanZhi());
  return mod(epochIndex + Math.round((d - EPOCH) / DAY), 60);
}

function termsFrom(start: Wall, count: number): [string, Wall][] {
  const out: [string, Wall][] = [];
  const p = parts(start);
  let l = Solar.fromYmd(p.y, p.mo, p.d).getLunar();
  while (out.length < count) {
    const term = l.getNextJieQi();
    const s = term.getSolar();
    out.push([term.getName(), wall(s.getYear(), s.getMonth(), s.getDay())]);
    l = s.next(1).getLunar();
  }
  return out;
}

function solstices(year: number): [string, Wall][] {
  const out: [string, Wall][] = [];
  for (const y of [year - 1, year, year + 1]) for (const month of [6, 12]) out.push(...termsFrom(wall(y, month, 10), 1));
  return out;
}

function anchor(solstice: Wall): Wall {
  const before = solstice - (dayIndex(solstice) % 15) * DAY;
  return (solstice - before) / DAY <= SUPER_LIMIT_DAYS ? before : before + 15 * DAY;
}

function zhirun(day: Wall): { term: string; termDate: Wall; lead: number; run: boolean } {
  const block = day - (dayIndex(day) % 15) * DAY;
  const candidates = solstices(parts(day).y)
    .map(([name, d]) => ({ name, anchor: anchor(d), solstice: d }))
    .filter((c) => c.anchor <= block);
  const c = candidates.reduce((a, b) => (b.anchor > a.anchor ? b : a));
  const k = Math.floor(Math.round((block - c.anchor) / DAY) / 15);
  if (k > 12) throw new Error(`置闰计算异常：${isoDate(day)} 距 ${c.name} 上元 ${k} 个三元`);
  const position = Math.min(k, 11);
  const [term, termDate] = termsFrom(c.solstice, position + 1)[position];
  const lead = Math.round((termDate - (c.anchor + 15 * position * DAY)) / DAY);
  return { term, termDate, lead, run: k === 12 };
}

export function yangpan(time: Wall, place: Place, method: Method = "chaibu"): YangChart {
  const m = moment(time, place);
  const d = ganzhiIndex(m.pillars.day);
  const sinceFuTou = d % 5;
  const yuan = Math.floor((d % 15) / 5);

  let term: string, termDate: string, lead: number | null, run: boolean;
  if (method === "chaibu") {
    term = m.prev_term.name;
    termDate = m.prev_term.time.slice(0, 10);
    lead = null;
    run = false;
  } else {
    const z = zhirun(m.dayDate);
    term = z.term;
    termDate = isoDate(z.termDate);
    lead = z.lead;
    run = z.run;
  }

  const dun: Dun = YANG_TERMS.has(term) ? "阳" : "阴";
  const fuTou = d - sinceFuTou;
  return {
    ...base(m),
    ju_info: {
      method,
      term,
      yuan: YUAN[yuan],
      fu_tou: GAN[fuTou % 10] + ZHI[fuTou % 12],
      fu_tou_date: isoDate(m.dayDate - sinceFuTou * DAY),
      term_date: termDate,
      lead_days: lead,
      run,
    },
    plate: buildPlate(dun, JU_TABLE[TERMS.indexOf(term)][yuan], ganzhiIndex(m.pillars.hour), false),
  };
}

// ---- 奇门出行诀（与 backend/qimen/chuxing.py 一致，说明见该文件） ----

const CX_METHOD: Method = "zhirun";

const CX_PALACES: Record<number, [string, string, string]> = {
  1: ["坎", "北方", "水"], 2: ["坤", "西南方", "土"], 3: ["震", "东方", "木"], 4: ["巽", "东南方", "木"],
  6: ["乾", "西北方", "金"], 7: ["兑", "西方", "金"], 8: ["艮", "东北方", "土"], 9: ["离", "南方", "火"],
};

type GateInfo = { home: number; element: string; static: string; act: string; use: string };

const CX_GATES: Record<ChuxingGate, GateInfo> = {
  开: { home: 6, element: "金", static: "如意轮观音", act: "将窗户打开一下", use: "开业开张、求职上任、拜见贵人、洽谈合作" },
  休: { home: 1, element: "水", static: "准提佛母", act: "坐下来休息一下", use: "拜访贵人、调解和好、婚恋交友、休养安居" },
  生: { home: 8, element: "土", static: "大黑天财神", act: "拿打火机生火一下", use: "求财经商、买卖签约、置业营造、投资开张" },
  景: { home: 9, element: "火", static: "文殊菩萨", act: "把灯打开照亮一下", use: "考试面试、文书策划、宣传演讲、求名" },
  伤: { home: 3, element: "木", static: "药师佛", act: "伸展手脚活动一下筋骨", use: "讨债追款、比赛竞技、索回失物；不宜求财谈和" },
  杜: { home: 4, element: "木", static: "普贤菩萨", act: "把门关上静坐一下", use: "保密筹划、躲避是非、闭关学习；不宜张扬求名" },
  死: { home: 2, element: "土", static: "地藏王菩萨", act: "把旧物收拾整理一下", use: "了结旧事、清理断舍、吊丧祭祀；不宜喜庆开张" },
  惊: { home: 7, element: "金", static: "金刚手菩萨", act: "拍拍手或摇一摇铃铛", use: "诉讼辩论、揭发维权、催办提醒；不宜婚嫁求财" },
};

const PALACE_USES: Record<number, string> = {
  1: "利沟通流通、出主意、水边或交通相关的事",
  2: "利房地产、长期合作、向年长女性求助",
  3: "利起步行动、开拓新局、运动出发",
  4: "利传播营销、商贸往来、远行谈判",
  6: "利见领导长官、办公务、向年长男性求助",
  7: "利口才社交、宴请聚会、收款结账",
  8: "利置业储蓄、学习进修、守成稳进",
  9: "利曝光展示、文书证件、考试求名",
};

const GOOD_STARS = new Set(["天辅", "天心", "天任"]);
const GOOD_GODS = new Set(["值符", "太阴", "六合", "九天"]);
const QI = "乙丙丁";

const DEITIES: Record<string, string> = {
  值符: "大日如来或五方佛部或玉皇上帝",
  腾蛇: "不动明王或五大明王部或女娲娘娘",
  太阴: "观音菩萨或护佑之神",
  六合: "爱染明王或欢喜天或合和之神或月老星君",
  九地: "地藏王菩萨或坚牢地神或土地公",
  玄武: "毗沙门天王或护法天王或玄天上帝",
  九天: "摩利支天或天部诸神或九天玄女",
};

const SEALS: Record<number, string> = {
  1: "乙丁巳亥", 2: "乙丁申丑", 3: "乙丁辰丑", 4: "乙丁戊戌", 6: "丁未辰", 7: "乙丁未", 8: "乙戊未", 9: "乙丁丑未",
};

const MEANINGS: Record<string, string> = {
  三奇八门: "求财求利，求名求贵。",
  日奇得使: "求职，入宅，纠纷和解。",
  月奇得使: "求职，入宅，纠纷和解。",
  星奇得使: "求职，入宅，纠纷和解。",
  乙奇升殿: "奇临旺地，求名求财、谋事顺遂。",
  丙奇升殿: "奇临旺地，求名求财、谋事顺遂。",
  丁奇升殿: "奇临旺地，求名求财、谋事顺遂。",
  真诈: "开市买卖，旅游，诸事皆吉。",
  休诈: "祈福求财，交易合作。",
  重诈: "求财进益，诸事皆吉。",
  日照门闾: "宴会喜乐，家庭和乐。",
  月映当门: "妇运显彰，家庭和乐。",
  玉女守门: "宴会婚姻、和合之事，家庭和乐。",
  龙遁: "谋事隐秘，利水上行事、祈福。",
  神遁: "祈福祭神，谋事得神助。",
  相佐: "求贵访谈、求才交易、娱乐远行、建筑购物。",
  欢怡: "求贵访谈、求才交易、娱乐远行、建筑购物。",
  三胜宫: "谈判交涉，百战百胜。",
  五不击: "利于计划谋事，贵人相助。",
};

const DE_SHI: Record<string, [string, string]> = { 乙: ["日奇得使", "己辛"], 丙: ["月奇得使", "戊庚"], 丁: ["星奇得使", "壬癸"] };
const SHENG_DIAN: Record<string, number> = { 乙: 3, 丙: 9, 丁: 7 };
const MEN: Record<string, string> = { 乙: "日照门闾", 丙: "月映当门", 丁: "玉女守门" };
const ZHA: Record<string, string> = { 太阴: "真诈", 六合: "休诈", 九地: "重诈" };

const ACTIONS: Record<string, string> = {
  乙乙: "双手合十祈福、拜拜念佛号",
  壬乙: "做运动或走动走动，边走边拍手",
  辛辛: "念心经后【心中想着一定能心想事成】意念要集中",
  壬丁: "点香祈福、也可走动中念佛号都很好",
  丁庚: "点香祈福念金刚经或金刚(光)神咒",
  辛癸: "在走动中念心经、喝热茶或醋或酒",
  己辛: "念心经、或吃或喝点辛辣食物都可以",
  壬癸: "走动走动、喝些矿泉水或茶或红酒",
  癸辛: "在动态中念心经、喝热茶或醋或酒完成这个意象",
  丙庚: "用有柄的杯子喝点水后，念金刚(光)神咒",
  戊丁: "钱包拿出钱来数一数再点支香祈福",
  癸癸: "可拿瓶红酒或醋走来走去、动一动完成这个意象",
  壬庚: "在走动中念金刚经或金刚(光)神咒",
  壬辛: "走动中念心经、喝热开水完成这个意象",
  丙丁: "用有柄的杯子喝点水后，点香祈福，念佛号",
  乙丙: "可拿个红色的圆球念佛号",
  癸乙: "喝点酒或醋或茶或饮品，慢慢喝完",
  丙戊: "可用红色有柄之圆型杯子喝水、拿出钱包数数钱",
  丁戊: "拿出钱包数钱多数几遍或点香祈福均可",
  丁乙: "点香祈福或打电话聊天都可",
  癸丁: "走动走动及点香祈福后再去上厕所",
  壬戊: "带着钱包拿出钱来数一数再喝点矿泉水",
  己戊: "念财神咒(嗡、臧巴拉、札令札耶、梭阿哈)",
  戊己: "念财神咒(嗡、臧巴拉、札令札耶、梭哈)",
  己庚: "念金刚经或金刚(光)神咒",
  癸丙: "喝醋或酒或饮料、再走向浴室用热水洗洗脸及手",
  丙乙: "用有柄的杯子喝点水后，吃一些圆形饼干",
  庚乙: "手拿金刚经，前后左右走动走动完成这个意象",
  癸庚: "在走动中念金刚经或金刚(光)神咒",
  己己: "跟亲人说说好话或祈福都可以增加好气场",
  戊丙: "拿出钱包数数钞票及吃点圆型饼干",
  乙庚: "手拿金刚经或金光神咒翻一翻或念一念",
  丁丙: "点香祈福，念佛号",
  丁丁: "点香祈福，念佛号",
  乙癸: "喝点酒或醋或茶或饮品，慢慢喝完",
  癸己: "喝茶、喝醋、然后去上个厕所",
  乙己: "写字或看书或打坐或念念佛号都 ok",
  乙壬: "做个建身操然后到浴室擦擦脸，洗洗手",
  辛壬: "走动中念心经、喝热开水完成这个意象",
  丙辛: "用有柄的杯子喝点水后，念心经祈福",
  辛己: "念心经、吃或喝点辛辣食物均可",
  丁己: "点香祈福、抽烟、讲电话等都可以",
  丁壬: "走动走动，然后点香祈福就会心想事成",
  丁辛: "点香祈福念心经(六字大明咒)",
  己丁: "点香祈福、抽烟、讲电话均可",
  壬壬: "走动走动、喝些矿泉水完成这个意象",
  丙壬: "用有柄的杯子，喝点水、再祈福",
  庚壬: "在走动中念金刚经或金刚(光)神咒",
  壬丙: "拿个有柄红色茶杯喝矿泉水",
  戊辛: "从钱包拿出钱来数一数再念心经",
  乙戊: "从皮包中拿出钱来在手上数几次",
  辛戊: "带着钱包数数钱然后念一遍心经",
};
const STEM_ACTIONS: Record<string, string> = {
  乙: "双手合十祈福、念佛号",
  丙: "用有柄的杯子喝点水",
  丁: "点香祈福",
  戊: "把钱包里的钱拿出来数一数",
  己: "吃点东西",
  庚: "念金刚经或金刚(光)神咒",
  辛: "念心经",
  壬: "走动走动",
  癸: "喝点茶、醋或酒",
};

const ELEMENT: Record<string, string> = Object.fromEntries([...GAN].map((g, i) => [g, "木木火火土土金金水水"[i]]));
const KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

function action(heaven: string, earth: string): string {
  const a = ACTIONS[heaven + earth];
  if (a) return a;
  if (heaven === earth) return `${STEM_ACTIONS[heaven]}，心中想着一定能心想事成`;
  return `${STEM_ACTIONS[heaven]}，再${STEM_ACTIONS[earth]}`;
}

function wuBuYu(dayStem: string, hourStem: string): boolean {
  const same = GAN.indexOf(dayStem) % 2 === GAN.indexOf(hourStem) % 2;
  return same && KE[ELEMENT[hourStem]] === ELEMENT[dayStem];
}

function palaceVerdict(gate: ChuxingGate, palace: number): string | null {
  const g = CX_GATES[gate];
  if (palace === g.home) return `${gate}门伏吟`;
  const e = CX_PALACES[palace][2];
  if (KE[g.element] === e) return "门迫";
  if (KE[e] === g.element) return "宫克门";
  if (palace === 10 - g.home) return `${gate}门反吟`;
  return null;
}

function patterns(gate: ChuxingGate, p: Palace, plate: Plate, heaven: string): string[] {
  const earth = p.earth;
  const qi = QI.includes(heaven);
  const zhiShi = plate.zhi_shi_palace === p.palace;
  const out: string[] = [];
  if (qi) {
    out.push("三奇八门");
    const [name, partners] = DE_SHI[heaven];
    if (earth.some((e) => partners.includes(e))) out.push(name);
    if (SHENG_DIAN[heaven] === p.palace) out.push(`${heaven}奇升殿`);
    if (p.god in ZHA) out.push(ZHA[p.god]);
  }
  if (zhiShi) for (const e of earth) if (e in MEN) out.push(MEN[e]);
  if (heaven === "乙" && p.palace === 1) out.push("龙遁");
  if (heaven === "丙" && p.god === "九天" && gate === "生") out.push("神遁");
  if (p.god === "值符" && earth.some((e) => QI.includes(e))) out.push("相佐");
  if (qi && earth.includes(plate.xun_shou[2])) out.push("欢怡");
  if (p.god === "值符" || p.god === "九天" || gate === "生") out.push("三胜宫");
  if (["值符", "九天", "九地"].includes(p.god) || gate === "生" || zhiShi) out.push("五不击");
  return out;
}

function evaluate(chart: YangChart, time: Wall, gate: ChuxingGate): ChuxingHour {
  const plate = chart.plate;
  const p = plate.palaces.find((x) => x.gate.startsWith(gate))!;
  const heaven = p.heaven[0];
  const earth = p.earth[0];
  const dayStem = chart.pillars.day[0];
  const hourStem = chart.pillars.hour[0];
  const branch = ZHI.indexOf(chart.pillars.hour[1]);
  const start = (branch * 2 + 23) % 24;
  const [gua, direction] = CX_PALACES[p.palace];

  const reasons: string[] = [];
  const verdict = palaceVerdict(gate, p.palace);
  if (verdict) reasons.push(`${gate}门落${gua}宫，${verdict}`);
  if (p.kong) reasons.push(`${gate}门宫空亡`);
  if (p.ji_xing.length) reasons.push(`天盘${p.ji_xing.join("")}击刑`);
  if (p.god === "白虎") reasons.push("临白虎");
  if (wuBuYu(dayStem, hourStem)) reasons.push(`五不遇时（时干${hourStem}克日干${dayStem}）`);
  const good = reasons.length === 0;

  const hour = {
    hour: chart.pillars.hour,
    range: `${pad(start)}:00～${pad((start + 2) % 24)}:00`,
    time: isoMinutes(time),
    gate,
    palace: p.palace,
    gua,
    direction,
    hint: `${gate}门宜${CX_GATES[gate].use}；落${gua}宫（${direction}），${PALACE_USES[p.palace]}。`,
    good,
    reasons,
    stems: heaven + earth,
    star: p.star,
    god: p.god,
  };
  if (!good) return { ...hour, score: null, patterns: [], deity: null, seal: null, static: null, dynamic: [] };

  let score = 40;
  if (GOOD_STARS.has(p.star)) score += 20;
  if (GOOD_GODS.has(p.god)) score += 20;
  if ((QI + "戊").includes(heaven)) score += 10;
  if ((QI + "戊").includes(earth)) score += 10;
  const deity = DEITIES[p.god];
  const g = CX_GATES[gate];
  return {
    ...hour,
    score,
    patterns: patterns(gate, p, plate, heaven).map((name) => ({ name, meaning: MEANINGS[name] })),
    deity,
    seal: SEALS[p.palace],
    static:
      `在家中的${direction}放一杯水，祈请【${g.static}】赐福、加持能量，约 15 分钟后，` +
      "再慢慢喝下，在喝水同时可冥想心中想达成的愿望。",
    dynamic: [
      `首先走到或面向${gua}宫（${direction}）、心中冥想【${deity}】降临到${gua}宫`,
      `因${gate}门——到【${direction}】用剑指写一个【${gate}】字及${g.act}`,
      `${heaven}${earth}——在此方位；${action(heaven, earth)}`,
      `如能在该宫位烧一张${gua}宫符更快加速好运来临`,
      "做完以上行为风水就可按照建议的最佳方位出门办事",
    ],
  };
}

/** 真太阳时 solar 对应的当地钟表时间 */
function clock(solar: Wall, place: Place): Wall {
  if (place.longitude === null) return solar;
  let c = solar;
  for (let i = 0; i < 2; i++) c = solar - (trueSolarTime(c, place.tz, place.longitude).time - c);
  return Math.floor(c / MINUTE) * MINUTE;
}

export function chuxing(time: Wall, place: Place, days: number, gate: ChuxingGate = "开"): ChuxingPlan {
  const chart = yangpan(time, place, CX_METHOD);
  const local = chart.solar_time ? parseWall(chart.solar_time.time)! : time;
  const first = dateOnly(local);
  const out: ChuxingPlan["days"] = [];
  for (let i = 0; i < days; i++) {
    const d = first + i * DAY;
    const hours: ChuxingHour[] = [];
    for (let k = 0; k < 12; k++) {
      const at = clock(d + 2 * k * HOUR, place);
      hours.push(evaluate(yangpan(at, place, CX_METHOD), at, gate));
    }
    const c = yangpan(clock(d + 12 * HOUR, place), place, CX_METHOD);
    out.push({
      date: isoDate(d),
      lunar: c.lunar.text,
      pillars: `${c.pillars.year}/${c.pillars.month}/${c.pillars.day}`,
      hours,
    });
  }
  return { gate, current: evaluate(chart, time, gate), days: out };
}
