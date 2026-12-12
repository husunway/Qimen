/**
 * 农历万年历：黄道黑道、建除、二十八宿、宜忌、冲煞、吉神凶煞、方位、十二时辰吉凶，以及传统节日和三教圣诞。
 * 全部取自开源历法库 lunar-javascript（6tail，老黄历数据），本文件不自编任何宜忌或节日日期，
 * 只决定哪些条目算“主要”节日。纯本机计算，断网也能用。
 */
import lunar from "lunar-javascript";
import type { Lunar } from "lunar-javascript";

// lunar-javascript 的佛历、道历、节假日接口不在 lib/lunar-javascript.d.ts 里，这里就地声明用到的部分
type Named = { getName(): string };
type FotoDay = {
  getOtherFestivals(): string[];
  getFestivals(): (Named & { isEveryMonth(): boolean; getResult(): string })[];
  getYearInChinese(): string;
  isDayZhaiShuoWang(): boolean;
  isDayZhaiTen(): boolean;
  isDayZhaiGuanYin(): boolean;
  isDayYangGong(): boolean;
};
type TaoDay = { getFestivals(): Named[]; getYearInChinese(): string };
type LunarTime = {
  getGanZhi(): string;
  getTianShen(): string;
  getTianShenType(): string;
  getTianShenLuck(): string;
  getMinHm(): string;
  getMaxHm(): string;
  getYi(): string[];
  getJi(): string[];
  getChongDesc(): string;
  getSha(): string;
};
type FullLunar = Lunar & {
  getYearInGanZhiByLiChun(): string;
  getMonthInGanZhi(): string;
  getYearShengXiaoByLiChun(): string;
  getYearInChinese(): string;
  getDayNaYin(): string;
  getDayTianShen(): string;
  getDayTianShenType(): string;
  getDayTianShenLuck(): string;
  getZhiXing(): string;
  getXiu(): string;
  getZheng(): string;
  getAnimal(): string;
  getXiuLuck(): string;
  getDayYi(): string[];
  getDayJi(): string[];
  getDayChongDesc(): string;
  getDaySha(): string;
  getPengZuGan(): string;
  getPengZuZhi(): string;
  getDayJiShen(): string[];
  getDayXiongSha(): string[];
  getDayPositionXiDesc(): string;
  getDayPositionFuDesc(): string;
  getDayPositionCaiDesc(): string;
  getDayPositionYangGuiDesc(): string;
  getDayPositionYinGuiDesc(): string;
  getDayPositionTai(): string;
  getJieQi(): string;
  getFestivals(): string[];
  getOtherFestivals(): string[];
  getTimes(): LunarTime[];
};
type FullSolar = {
  getLunar(): FullLunar;
  getFestivals(): string[];
  getWeekInChinese(): string;
  getXingZuo(): string;
};
const L = lunar as unknown as {
  Solar: { fromYmd(y: number, m: number, d: number): FullSolar };
  Foto: { fromLunar(l: Lunar): FotoDay };
  Tao: { fromLunar(l: Lunar): TaoDay };
  HolidayUtil: { getHoliday(y: number, m: number, d: number): (Named & { isWork(): boolean }) | null };
};

/** 道教节日表里的主要圣诞（名称与 lunar-javascript 的道教节日表一致） */
const TAO_MAJOR = new Set([
  "玉皇上帝圣诞",
  "上元天官圣诞",
  "老祖天师圣诞",
  "文昌梓潼帝君圣诞",
  "太清道德天尊(太上老君)圣诞",
  "玄天上帝圣诞",
  "天师张大真人圣诞",
  "财神赵公元帅圣诞",
  "天后妈祖圣诞",
  "东岳大帝圣诞",
  "吕祖纯阳祖师圣诞",
  "灵宝天尊圣诞",
  "张天师圣诞",
  "关圣帝君圣诞",
  "中元地官大帝圣诞",
  "王母娘娘圣诞",
  "太阴星君诞",
  "斗姥元君圣诞",
  "下元水官大帝圣诞",
  "太乙救苦天尊圣诞",
  "元始天尊圣诞",
]);

/** 儒家：lunar-javascript 佛教节日表中收录的孔子诞辰、讳辰（八月廿七、冬月初四两说并存） */
const RU = ["至圣先师孔子诞", "至圣先师孔子讳辰"];

export type Festivals = {
  /** 传统节日、节气、公历节日 */
  common: string[];
  buddhist: string[];
  taoist: string[];
  confucian: string[];
};

export type Holiday = { name: string; work: boolean } | null;

export type DayCell = {
  date: string; // 2026-05-24
  day: number;
  inMonth: boolean;
  today: boolean;
  /** 格子里第二行：节日、节气，或农历日（初一显示月份） */
  label: string;
  labelKind: "festival" | "term" | "saint" | "lunar";
  huangdao: boolean;
  festivals: Festivals;
  holiday: Holiday;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
const ymd = (iso: string) => iso.split("-").map(Number) as [number, number, number];

export function todayIso(): string {
  const now = new Date();
  return isoOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function festivalsOf(s: FullSolar, l: FullLunar): Festivals {
  const foto = L.Foto.fromLunar(l);
  const tao = L.Tao.fromLunar(l);
  const fotoAll = foto.getFestivals().map((f) => f.getName());
  const term = l.getJieQi();
  return {
    common: [...l.getFestivals(), ...(term ? [term] : []), ...s.getFestivals()],
    buddhist: foto.getOtherFestivals(),
    taoist: tao.getFestivals().map((f) => f.getName()).filter((n) => TAO_MAJOR.has(n)),
    confucian: fotoAll.filter((n) => RU.includes(n)),
  };
}

function holidayOf(y: number, m: number, d: number): Holiday {
  const h = L.HolidayUtil.getHoliday(y, m, d);
  return h ? { name: h.getName(), work: h.isWork() } : null;
}

/** 某月的日历格子，从周一起排，补齐前后月份到整周 */
export function monthCells(year: number, month: number, today = todayIso()): DayCell[] {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const lead = (first.getUTCDay() + 6) % 7; // 周一为 0
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const total = Math.ceil((lead + days) / 7) * 7;
  const cells: DayCell[] = [];
  for (let i = 0; i < total; i++) {
    const t = new Date(Date.UTC(year, month - 1, 1 + i - lead));
    const y = t.getUTCFullYear();
    const m = t.getUTCMonth() + 1;
    const d = t.getUTCDate();
    const s = L.Solar.fromYmd(y, m, d);
    const l = s.getLunar();
    const festivals = festivalsOf(s, l);
    const term = l.getJieQi();
    const traditional = l.getFestivals()[0] ?? s.getFestivals()[0];
    const saint = festivals.buddhist[0] ?? festivals.taoist[0] ?? festivals.confucian[0];
    let label: string;
    let labelKind: DayCell["labelKind"];
    if (traditional) [label, labelKind] = [traditional, "festival"];
    else if (term) [label, labelKind] = [term, "term"];
    else if (saint) [label, labelKind] = [shortSaint(saint), "saint"];
    else
      [label, labelKind] = [l.getDay() === 1 ? `${l.getMonthInChinese()}月` : l.getDayInChinese(), "lunar"];
    const iso = isoOf(y, m, d);
    cells.push({
      date: iso,
      day: d,
      inMonth: m === month,
      today: iso === today,
      label,
      labelKind,
      huangdao: l.getDayTianShenType() === "黄道",
      festivals,
      holiday: holidayOf(y, m, d),
    });
  }
  return cells;
}

/** 格子里放不下全名：去掉“圣诞”等字尾，取前四字 */
export function shortSaint(name: string): string {
  return name.replace(/\(.*?\)/g, "").replace(/(圣诞|诞)$/, "").slice(0, 4);
}

export type HourLuck = {
  name: string; // 子时
  range: string;
  ganzhi: string;
  tianShen: string;
  huangdao: boolean;
  lucky: boolean;
  yi: string[];
  ji: string[];
  chong: string;
  sha: string;
};

export type DayDetail = {
  date: string;
  week: string;
  xingZuo: string;
  lunarText: string; // 二〇二六年四月初八
  ganzhi: { year: string; month: string; day: string };
  shengXiao: string;
  naYin: string;
  fotoYear: string;
  taoYear: string;
  term: string; // 当天交节的节气
  nextTerm: { name: string; date: string; days: number };
  tianShen: string;
  huangdao: boolean;
  zhiXing: string; // 建除十二值星
  xiu: { name: string; luck: string };
  yi: string[];
  ji: string[];
  chong: string;
  sha: string;
  pengZu: [string, string];
  jiShen: string[];
  xiongSha: string[];
  positions: { label: string; value: string }[];
  taiShen: string;
  festivals: Festivals & { other: string[]; buddhistAll: string[]; taoistAll: string[] };
  zhai: string[]; // 斋日
  holiday: Holiday;
  hours: HourLuck[];
};

const ZHI = "子丑寅卯辰巳午未申酉戌亥";

export function dayDetail(iso: string): DayDetail {
  const [y, m, d] = ymd(iso);
  const s = L.Solar.fromYmd(y, m, d);
  const l = s.getLunar();
  const foto = L.Foto.fromLunar(l);
  const tao = L.Tao.fromLunar(l);
  const next = l.getNextJieQi();
  const ns = next.getSolar();
  const nextIso = isoOf(ns.getYear(), ns.getMonth(), ns.getDay());
  const zhai = [
    foto.isDayZhaiShuoWang() && "朔望斋",
    foto.isDayZhaiTen() && "十斋日",
    foto.isDayZhaiGuanYin() && "观音斋",
    foto.isDayYangGong() && "杨公忌",
  ].filter((x): x is string => !!x);

  // getTimes 有 13 个：早子（0 点）到晚子（23 点）；黄历通常列早子到亥，晚子与次日早子同属一时辰
  const hours = l.getTimes().slice(0, 12).map((t, i) => ({
    name: `${ZHI[i]}时`,
    range: `${t.getMinHm()}～${t.getMaxHm()}`,
    ganzhi: t.getGanZhi(),
    tianShen: t.getTianShen(),
    huangdao: t.getTianShenType() === "黄道",
    lucky: t.getTianShenLuck() === "吉",
    yi: t.getYi(),
    ji: t.getJi(),
    chong: t.getChongDesc(),
    sha: t.getSha(),
  }));
  hours[0].range = "23:00～00:59";

  return {
    date: iso,
    week: `星期${s.getWeekInChinese()}`,
    xingZuo: `${s.getXingZuo()}座`,
    lunarText: `${l.getYearInChinese()}年${l.getMonth() < 0 ? "闰" : ""}${l.getMonthInChinese()}月${l.getDayInChinese()}`,
    ganzhi: { year: l.getYearInGanZhiByLiChun(), month: l.getMonthInGanZhi(), day: l.getDayInGanZhi() },
    shengXiao: l.getYearShengXiaoByLiChun(),
    naYin: l.getDayNaYin(),
    fotoYear: `佛历${foto.getYearInChinese()}年`,
    taoYear: `道历${tao.getYearInChinese()}年`,
    term: l.getJieQi(),
    nextTerm: {
      name: next.getName(),
      date: nextIso,
      days: Math.round((Date.parse(nextIso) - Date.parse(iso)) / 86_400_000),
    },
    tianShen: l.getDayTianShen(),
    huangdao: l.getDayTianShenType() === "黄道",
    zhiXing: l.getZhiXing(),
    xiu: { name: `${l.getXiu()}${l.getZheng()}${l.getAnimal()}`, luck: l.getXiuLuck() },
    yi: l.getDayYi(),
    ji: l.getDayJi(),
    chong: l.getDayChongDesc(),
    sha: l.getDaySha(),
    pengZu: [l.getPengZuGan(), l.getPengZuZhi()],
    jiShen: l.getDayJiShen(),
    xiongSha: l.getDayXiongSha(),
    positions: [
      { label: "喜神", value: l.getDayPositionXiDesc() },
      { label: "福神", value: l.getDayPositionFuDesc() },
      { label: "财神", value: l.getDayPositionCaiDesc() },
      { label: "阳贵人", value: l.getDayPositionYangGuiDesc() },
      { label: "阴贵人", value: l.getDayPositionYinGuiDesc() },
    ],
    taiShen: l.getDayPositionTai(),
    festivals: {
      ...festivalsOf(s, l),
      other: [...l.getOtherFestivals()],
      buddhistAll: foto.getFestivals().filter((f) => !f.isEveryMonth()).map((f) => f.getName()),
      taoistAll: tao.getFestivals().map((f) => f.getName()),
    },
    zhai,
    holiday: holidayOf(y, m, d),
    hours,
  };
}

/** 某天的农历月、日；闰月 leap 为 true */
export function lunarMonthDay(iso: string): { month: number; day: number; leap: boolean } {
  const [y, m, d] = ymd(iso);
  const l = L.Solar.fromYmd(y, m, d).getLunar();
  return { month: Math.abs(l.getMonth()), day: l.getDay(), leap: l.getMonth() < 0 };
}

export type SaintDay = {
  name: string;
  religion: "buddhist" | "taoist" | "confucian";
  /** 万年历默认显示在佛、道、儒一栏的主要节日；其余收在“其他神诞、会日” */
  major: boolean;
  month: number; // 第一个日期
  day: number;
  /** 有的节日有两说，如孔子诞辰八月廿七、冬月初四 */
  dates: { month: number; day: number }[];
};

let saintDays: SaintDay[] | null = null;

/** 历法库收录的佛、道、儒每年一次的节日及其农历日期，按日期排（管理页列出来写简介、仪轨用） */
export function knownSaintDays(): SaintDay[] {
  if (saintDays) return saintDays;
  const out = new Map<string, SaintDay>();
  const add = (name: string, religion: SaintDay["religion"], major: boolean, month: number, day: number) => {
    const had = out.get(name);
    if (!had) out.set(name, { name, religion, major, month, day, dates: [{ month, day }] });
    else {
      had.major ||= major;
      if (!had.dates.some((x) => x.month === month && x.day === day)) had.dates.push({ month, day });
    }
  };
  // 农历丙午年（2026-02-17 至 2027-02-05）逐日走一遍，闰月跳过
  for (let t = Date.UTC(2026, 1, 17); t <= Date.UTC(2027, 1, 5); t += 86_400_000) {
    const d = new Date(t);
    const l = L.Solar.fromYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()).getLunar() as FullLunar;
    if (l.getMonth() < 0) continue;
    const [m, day] = [l.getMonth(), l.getDay()];
    const foto = L.Foto.fromLunar(l);
    // “佛教纪念日”表（万年历默认显示的）与完整佛历节日表的名字有时不同，如“释迦牟尼佛圣诞”与“释迦牟尼佛诞”
    for (const name of foto.getOtherFestivals()) add(name, "buddhist", true, m, day);
    for (const f of foto.getFestivals()) {
      if (f.isEveryMonth()) continue;
      const ru = RU.includes(f.getName());
      add(f.getName(), ru ? "confucian" : "buddhist", ru, m, day);
    }
    for (const f of L.Tao.fromLunar(l).getFestivals()) add(f.getName(), "taoist", TAO_MAJOR.has(f.getName()), m, day);
  }
  saintDays = [...out.values()];
  return saintDays;
}

/** 择日常用事项（都是 lunar-javascript 宜忌里用的词） */
export const ACTIVITIES = [
  "嫁娶", "纳采", "订盟", "祭祀", "祈福", "求嗣", "开光", "出行", "赴任", "入学",
  "开市", "立券", "交易", "纳财", "动土", "修造", "上梁", "入宅", "移徙", "安床",
  "作灶", "栽种", "求医", "沐浴", "理发", "会亲友", "安葬", "破土",
] as const;

export type GoodDay = { date: string; week: string; lunar: string; tianShen: string; huangdao: boolean; zhiXing: string; chong: string };

/**
 * 从 from 起 days 天内“宜”某事且不“忌”它的日子；onlyHuangdao 时只取黄道日。
 * “诸事不宜”的日子不取。
 */
export function findDays(activity: string, from: string, days: number, onlyHuangdao: boolean): GoodDay[] {
  const [y, m, d] = ymd(from);
  const out: GoodDay[] = [];
  for (let i = 0; i < days; i++) {
    const t = new Date(Date.UTC(y, m - 1, d + i));
    const s = L.Solar.fromYmd(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    const l = s.getLunar();
    const yi = l.getDayYi();
    const ji = l.getDayJi();
    const huangdao = l.getDayTianShenType() === "黄道";
    if (!yi.includes(activity) || ji.includes(activity) || ji.includes("诸事不宜")) continue;
    if (onlyHuangdao && !huangdao) continue;
    out.push({
      date: isoOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()),
      week: `周${s.getWeekInChinese()}`,
      lunar: `${l.getMonth() < 0 ? "闰" : ""}${l.getMonthInChinese()}月${l.getDayInChinese()}`,
      tianShen: l.getDayTianShen(),
      huangdao,
      zhiXing: l.getZhiXing(),
      chong: l.getDayChongDesc(),
    });
  }
  return out;
}

/** 英文版：常见宜忌事项的意思；黄历用语本身保留中文 */
export const YIJI_EN: Record<string, string> = {
  嫁娶: "wedding", 纳采: "betrothal gifts", 订盟: "engagement", 祭祀: "offerings", 祈福: "praying for blessings",
  求嗣: "praying for children", 开光: "consecration", 出行: "travel", 赴任: "taking up a post", 入学: "starting school",
  开市: "opening a business", 立券: "signing contracts", 交易: "trading", 纳财: "receiving money", 动土: "breaking ground",
  修造: "building and repairs", 上梁: "raising the ridge beam", 入宅: "moving in", 移徙: "moving house", 安床: "placing a bed",
  作灶: "building a stove", 栽种: "planting", 求医: "seeing a doctor", 沐浴: "bathing", 理发: "haircut",
  会亲友: "visiting family and friends", 安葬: "burial", 破土: "breaking ground for a grave", 诸事不宜: "nothing advisable",
  解除: "clearing away", 扫舍: "cleaning the house", 余事勿取: "nothing else", 馀事勿取: "nothing else", 出火: "moving the hearth", 拆卸: "demolition",
  竖柱: "raising pillars", 开仓: "opening the granary", 出货财: "shipping goods", 纳畜: "buying livestock", 牧养: "raising animals",
  捕捉: "trapping", 畋猎: "hunting", 结网: "net making", 取渔: "fishing", 伐木: "felling trees", 修坟: "repairing graves",
  启钻: "exhumation", 入殓: "encoffining", 除服: "ending mourning", 成服: "beginning mourning", 移柩: "moving a coffin",
  谢土: "thanking the earth", 开池: "digging a pond", 开渠: "digging a channel", 穿井: "digging a well", 造仓: "building a granary",
  造屋: "building a house", 盖屋: "roofing", 起基: "laying foundations", 定磉: "setting pillar bases", 安门: "hanging doors",
  修门: "repairing doors", 平治道涂: "road repair", 筑堤: "building dikes", 补垣: "mending walls", 塞穴: "blocking holes",
  斋醮: "Taoist rites", 塑绘: "making statues and paintings", 裁衣: "tailoring", 冠笄: "coming-of-age rite", 问名: "asking names (betrothal)",
  安机械: "installing machinery", 经络: "weaving", 酝酿: "brewing", 进人口: "taking on people", 分居: "separating households",
  词讼: "lawsuits", 置产: "buying property", 合帐: "settling accounts", 开柱眼: "drilling post holes", 掘井: "digging a well",
  治病: "treating illness", 针灸: "acupuncture", 雕刻: "carving", 归宁: "visiting parents", 求财: "seeking wealth",
};

/** 「嫁娶」→「嫁娶 wedding」，查不到原样 */
export const yijiLabel = (x: string, en: boolean) => (en && YIJI_EN[x] ? `${x} ${YIJI_EN[x]}` : x);
