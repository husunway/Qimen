/** 万年历抽查：几个公认的日子（npm run test:engine 一并运行） */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITIES, dayDetail, findDays, monthCells } from "../lib/almanac.ts";

test("2026-05-24 四月初八 释迦牟尼佛圣诞，金匮黄道", () => {
  const d = dayDetail("2026-05-24");
  assert.equal(d.lunarText, "二〇二六年四月初八");
  assert.deepEqual(d.ganzhi, { year: "丙午", month: "癸巳", day: "戊戌" });
  assert.equal(d.tianShen, "金匮");
  assert.ok(d.huangdao);
  assert.ok(d.festivals.buddhist.includes("释迦牟尼佛圣诞"));
  assert.ok(d.yi.includes("嫁娶") && d.ji.includes("开市"));
  assert.equal(d.hours.length, 12);
  assert.equal(d.fotoYear, "佛历二五七〇年");
});

test("三教主要节日", () => {
  assert.ok(dayDetail("2026-02-25").festivals.taoist.includes("玉皇上帝圣诞")); // 正月初九
  assert.ok(dayDetail("2026-04-02").festivals.taoist.includes("太清道德天尊(太上老君)圣诞")); // 二月十五
  assert.ok(dayDetail("2026-10-07").festivals.confucian.includes("至圣先师孔子诞")); // 八月廿七
  assert.ok(dayDetail("2027-01-15").festivals.buddhist.includes("释迦牟尼佛成道")); // 腊月初八
  assert.deepEqual(dayDetail("2026-02-17").festivals.common.slice(0, 1), ["春节"]);
});

test("月历格子与择日", () => {
  const cells = monthCells(2026, 2, "2026-02-17");
  assert.equal(cells.length % 7, 0);
  assert.equal(cells.filter((c) => c.inMonth).length, 28);
  const spring = cells.find((c) => c.date === "2026-02-17")!;
  assert.equal(spring.label, "春节");
  assert.ok(spring.today);
  for (const a of ACTIVITIES) {
    const found = findDays(a, "2026-01-01", 365, false);
    assert.ok(found.length > 0, a);
    for (const g of findDays(a, "2026-01-01", 60, true)) assert.ok(g.huangdao);
  }
});
