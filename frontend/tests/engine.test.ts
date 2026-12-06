/**
 * 离线排盘与后端逐字段核对。先生成样本：
 *   cd backend && .venv/Scripts/python scripts/engine_fixtures.py ../frontend/tests/engine-fixtures.json
 * 再运行：npm run test:engine
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { chuxing, parseWall, yangpan, yinpan, type Method, type Place } from "../lib/engine.ts";
import type { ChuxingGate } from "../lib/yinpan.ts";

type Case = {
  time: string;
  place: Place;
  year_by: "lichun" | "lunar";
  method: Method;
  gate: ChuxingGate;
  yin: unknown;
  yang: unknown;
  chuxing?: unknown;
};

const cases: Case[] = JSON.parse(readFileSync(new URL("./engine-fixtures.json", import.meta.url), "utf8"));

/** 均时差等浮点数允许微小误差，其余必须完全相同 */
function same(actual: unknown, expected: unknown, path = ""): void {
  if (typeof expected === "number" && typeof actual === "number" && !Number.isInteger(expected)) {
    assert.ok(Math.abs(actual - expected) < 1e-6, `${path}: ${actual} != ${expected}`);
    return;
  }
  if (expected && typeof expected === "object" && actual && typeof actual === "object") {
    assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort(), `${path}: keys`);
    for (const k of Object.keys(expected)) {
      same((actual as Record<string, unknown>)[k], (expected as Record<string, unknown>)[k], `${path}.${k}`);
    }
    return;
  }
  assert.equal(actual, expected, path);
}

for (const c of cases) {
  const label = `${c.time} ${c.place.tz} ${c.place.longitude ?? "钟表"} ${c.place.day_start}`;
  const t = parseWall(c.time)!;
  test(`阴盘 ${label} ${c.year_by}`, () => same(yinpan(t, c.place, c.year_by), c.yin));
  test(`阳盘 ${label} ${c.method}`, () => same(yangpan(t, c.place, c.method), c.yang));
  if (c.chuxing) test(`出行 ${label} ${c.gate}`, () => same(chuxing(t, c.place, 1, c.gate), c.chuxing));
}
