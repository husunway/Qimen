/** 前端的功能页名单和后端 accounts.TABS 一致（管理员按它设定每种订阅能用哪些） */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { TABS } from "../lib/tabs.ts";

test("功能页名单前后端一致", () => {
  const py = readFileSync(new URL("../../backend/qimen/accounts.py", import.meta.url), "utf-8");
  const line = py.match(/^TABS: tuple\[str, \.\.\.\] = \((.*)\)$/m);
  assert.ok(line, "accounts.py 里找不到 TABS");
  const backend = [...line[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  assert.deepEqual(TABS.map(([id]) => id), backend);
});
