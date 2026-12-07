"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  fetchAccount, listAccounts, markCouponUsed, removeAccount, setPlan, type AccountRow, type Plan, type PlanId,
} from "@/lib/account";

type Data = { accounts: AccountRow[]; plans: Record<PlanId, Plan> };
type State =
  | { status: "loading" }
  | { status: "denied"; message: string }
  | { status: "ready"; data: Data };

const PLAN_IDS: PlanId[] = ["free", "standard", "premium"];

/** 管理员页面：调整每个账号的订阅，添加或删除可以登录的账号。服务器同样只允许管理员。 */
export function Admin() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // 正在改的邮箱
  const [form, setForm] = useState({ email: "", plan: "free" as PlanId, note: "" });

  const reload = useCallback(async () => {
    try {
      setState({ status: "ready", data: await listAccounts() });
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchAccount()
      .then(async (me) => {
        if (cancelled) return;
        if (!me.admin) {
          setState({ status: "denied", message: "只有管理员可以进入这个页面。" });
          return;
        }
        const data = await listAccounts();
        if (!cancelled) setState({ status: "ready", data });
      })
      .catch((e: Error) => !cancelled && setState({ status: "denied", message: e.message }));
    return () => {
      cancelled = true;
    };
  }, []);

  async function run(email: string, action: () => Promise<unknown>) {
    setBusy(email);
    setError("");
    try {
      await action();
      await reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    const email = form.email.trim().toLowerCase();
    if (!email) return;
    await run(email, () => setPlan(email, form.plan, form.note.trim()));
    setForm({ email: "", plan: "free", note: "" });
  }

  if (state.status === "loading") return <h1>管理</h1>;
  if (state.status === "denied") {
    return (
      <>
        <h1>管理</h1>
        <p className="error" role="alert">{state.message}</p>
        <p>
          <Link href="/">回到首页</Link>
        </p>
      </>
    );
  }

  const { accounts, plans } = state.data;
  return (
    <section className="admin" aria-label="管理">
      <header className="site-head">
        <h1>管理</h1>
        <Link href="/">回到首页</Link>
      </header>

      <h2>订阅</h2>
      <ul className="plan-list">
        {PLAN_IDS.map((id) => (
          <li key={id}>
            <b>{plans[id].name}</b>：每月 AI 分析 {plans[id].ai} 次，最多存 {plans[id].records} 条记录
          </li>
        ))}
      </ul>

      <h2>添加账号</h2>
      <p className="hint">加进来的邮箱就可以登录。账号已存在时，按这里选的订阅修改。</p>
      <form className="admin-add" onSubmit={add}>
        <input
          type="email"
          required
          placeholder="邮箱"
          aria-label="邮箱"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <select aria-label="订阅" value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as PlanId })}>
          {PLAN_IDS.map((id) => (
            <option key={id} value={id}>
              {plans[id].name}
            </option>
          ))}
        </select>
        <input
          placeholder="备注（可不填）"
          aria-label="备注"
          maxLength={200}
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
        />
        <button type="submit" disabled={busy !== null}>
          添加
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <h2>账号（{accounts.length}）</h2>
      {accounts.length === 0 ? (
        <p className="hint">还没有其他账号。管理员本人不受额度限制，不在列表里。</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>邮箱</th>
                <th>订阅</th>
                <th>本月 AI</th>
                <th>已存</th>
                <th>奖励点 / 折扣券</th>
                <th>备注</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => {
                const plan = plans[a.plan];
                return (
                  <tr key={a.email} aria-busy={busy === a.email}>
                    <td>
                      {a.email}
                      {a.from_env && <span className="hint">（ALLOWED_EMAILS）</span>}
                    </td>
                    <td>
                      <select
                        aria-label={`${a.email} 的订阅`}
                        value={a.plan}
                        disabled={busy !== null}
                        onChange={(e) => run(a.email, () => setPlan(a.email, e.target.value as PlanId))}
                      >
                        {PLAN_IDS.map((id) => (
                          <option key={id} value={id}>
                            {plans[id].name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className={a.ai_used >= plan.ai ? "over" : ""}>
                      {a.ai_used}/{plan.ai}
                    </td>
                    <td className={a.records >= plan.records ? "over" : ""}>
                      {a.records}/{plan.records}
                    </td>
                    <td>
                      {a.points}
                      {a.coupons.map((c) => (
                        <span key={c.id} className="coupon">
                          {" "}
                          {c.percent}% 券 {c.id}{" "}
                          <button
                            type="button"
                            className="link"
                            disabled={busy !== null}
                            onClick={() =>
                              confirm(`已按 ${c.percent}% 折扣给 ${a.email} 升级高级版？券 ${c.id} 将标为已用。`) &&
                              run(a.email, () => markCouponUsed(a.email, c.id))
                            }
                          >
                            标记已用
                          </button>
                        </span>
                      ))}
                    </td>
                    <td>
                      <input
                        aria-label={`${a.email} 的备注`}
                        defaultValue={a.note}
                        maxLength={200}
                        disabled={busy !== null}
                        onBlur={(e) => {
                          const note = e.target.value.trim();
                          if (note !== a.note) run(a.email, () => setPlan(a.email, a.plan, note));
                        }}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="link"
                        disabled={busy !== null}
                        onClick={() => {
                          const tail = a.from_env
                            ? "它在 ALLOWED_EMAILS 名单里，删除后仍能登录，只是用量和备注清零、回到免费版。"
                            : "删除后不能再登录（已存的记录保留）。";
                          if (confirm(`删除 ${a.email}？${tail}`)) run(a.email, () => removeAccount(a.email));
                        }}
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="hint">
        用户用求测奖励点兑换的高级版折扣券列在“奖励点 / 折扣券”栏：按折扣价把他升到高级版后，点“标记已用”。AI 次数按北京时间自然月计，每月 1 日清零；分析出错或中途停止的不计。降级后已存超过上限的记录保留，只是不能再存新的。
      </p>
    </section>
  );
}
