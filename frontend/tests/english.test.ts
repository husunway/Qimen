/** 英文版：万年历里出现的每个词都有英文，toEnglish 不留汉字（npm run test:engine 一并运行） */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayDetail, knownSaintDays } from "../lib/almanac.ts";
import {
  chongEn, directionEn, festivalEn, NAYIN_EN, PENGZU_EN, POSITION_EN, SPIRIT_EN, taiShenEn, TIANSHEN_EN,
  XINGZUO_EN, xiuEn, YIJI_EN, ZHAI_EN, ZHIXING_EN,
} from "../lib/almanacEn.ts";
import { toEnglish } from "../lib/english.ts";
import { SOLAR_TERM_EN, ZODIAC_EN } from "../lib/terms.ts";

const CJK = /[㐀-鿿]/;

/** 2020～2031 逐日走一遍，按栏收集出现过的值 */
function collect() {
  const seen: Record<string, Set<string>> = {};
  const put = (k: string, ...xs: string[]) => xs.forEach((x) => (seen[k] ??= new Set()).add(x));
  for (let t = Date.UTC(2020, 0, 1); t < Date.UTC(2032, 0, 1); t += 86_400_000) {
    const d = dayDetail(new Date(t).toISOString().slice(0, 10));
    put("xingZuo", d.xingZuo);
    put("zodiac", d.shengXiao);
    put("naYin", d.naYin);
    put("term", d.nextTerm.name, ...(d.term ? [d.term] : []));
    put("tianShen", d.tianShen, ...d.hours.map((h) => h.tianShen));
    put("zhiXing", d.zhiXing);
    put("xiu", d.xiu.name);
    put("yiji", ...d.yi, ...d.ji, ...d.hours.flatMap((h) => [...h.yi, ...h.ji]));
    put("chong", d.chong, ...d.hours.map((h) => h.chong));
    put("sha", d.sha, ...d.hours.map((h) => h.sha));
    put("pengZu", ...d.pengZu);
    put("spirit", ...d.jiShen, ...d.xiongSha);
    put("position", ...d.positions.map((p) => p.label));
    put("positionDir", ...d.positions.map((p) => p.value));
    put("taiShen", d.taiShen);
    put("zhai", ...d.zhai);
    const f = d.festivals;
    put("festival", ...f.common, ...f.other, ...f.buddhist, ...f.taoist, ...f.confucian, ...f.buddhistAll, ...f.taoistAll);
    if (d.holiday) put("festival", d.holiday.name);
  }
  return seen;
}

const seen = collect();

const CHECKS: [string, (x: string) => string | undefined][] = [
  ["xingZuo", (x) => XINGZUO_EN[x]],
  ["zodiac", (x) => ZODIAC_EN[x]],
  ["naYin", (x) => NAYIN_EN[x]],
  ["term", (x) => SOLAR_TERM_EN[x]],
  ["tianShen", (x) => TIANSHEN_EN[x]],
  ["zhiXing", (x) => ZHIXING_EN[x]],
  ["xiu", xiuEn],
  ["yiji", (x) => YIJI_EN[x]],
  ["chong", chongEn],
  ["sha", directionEn],
  ["pengZu", (x) => PENGZU_EN[x]],
  ["spirit", (x) => SPIRIT_EN[x]],
  ["position", (x) => POSITION_EN[x]],
  ["positionDir", directionEn],
  ["taiShen", taiShenEn],
  ["zhai", (x) => ZHAI_EN[x]],
  ["festival", festivalEn],
];

for (const [field, en] of CHECKS) {
  test(`万年历「${field}」每个值都有英文`, () => {
    assert.ok(seen[field]?.size, `没收集到 ${field}`);
    const missing = [...seen[field]].filter((x) => {
      const e = en(x);
      return !e || CJK.test(e);
    });
    assert.deepEqual(missing, []);
  });
}

test("管理页列出的三教节日都有英文名", () => {
  const missing = knownSaintDays().map((s) => s.name).filter((x) => !festivalEn(x) || CJK.test(festivalEn(x)!));
  assert.deepEqual(missing, []);
});

test("toEnglish 去掉中文、并好术语", () => {
  assert.equal(toEnglish("A void (空亡) means"), "A void means");
  assert.equal(toEnglish("生门 (Life gate: profit)"), "Life gate (profit)");
  assert.equal(toEnglish("天盘甲、地盘子"), "heaven plate Jia, earth plate Zi");
  assert.equal(toEnglish("甲子"), "Jia-Zi");
  assert.equal(toEnglish("  no Chinese "), "  no Chinese ");
  for (const x of [...seen.yiji, ...seen.spirit, ...seen.tianShen, ...seen.naYin]) assert.ok(!CJK.test(toEnglish(x)), x);
});

test("英文版的悬停说明没有汉字", async () => {
  const { tipFor, spiritFallback } = await import("../lib/almanacTips.ts");
  const bad: string[] = [];
  const check = (x: string | undefined, what: string) => x && CJK.test(x) && bad.push(`${what}: ${x.slice(0, 60)}`);
  const concepts = ["值星", "民俗", "节气", "黄道", "黑道", "佛历", "佛教", "儒家", "农历", "冲煞", "凶煞", "吉神", "宜", "忌", "干支",
    "彭祖百忌", "斋日", "方位", "时辰", "生肖", "纳音", "胎神", "道历", "道教", "班", "休", ...seen.position];
  for (const c of concepts) check(tipFor("concept", c, "en"), c);
  for (const x of seen.yiji) check(tipFor("activity", x, "en"), x);
  for (const x of seen.tianShen) check(tipFor("tianShen", x, "en"), x);
  for (const x of seen.zhiXing) check(tipFor("zhiXing", x, "en"), x);
  for (const x of [...seen.festival, ...seen.term]) check(tipFor("festival", x, "en"), x);
  for (const x of seen.zhai) check(tipFor("zhai", x, "en"), x);
  for (const x of seen.xiu) check(tipFor("xiu", x, "en", "吉"), x);
  for (const x of seen.spirit) {
    check(tipFor("spirit", x, "en"), x);
    check(spiritFallback(true, x, "en"), x);
  }
  assert.deepEqual(bad, []);
});

test("早先存的节日资料没有英文栏时，英文版不出错也不显示中文", async () => {
  const { noteIn } = await import("../lib/festivals.ts");
  const old = { id: "x", updated: "", name: "太乙救苦天尊圣诞", religion: "taoist", month: 11, day: 11, intro: "简介", ritual: "仪轨" };
  const en = noteIn(old as never, "en");
  assert.equal(en.intro, "");
  assert.equal(en.ritual, "");
  assert.equal(en.untranslated, true);
  assert.ok(!CJK.test(en.name));
  assert.equal(noteIn(old as never, "bi").intro, "简介");
});
