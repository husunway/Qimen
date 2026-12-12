"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  fetchAccount, getPlanTabs, listAccounts, markCouponUsed, removeAccount, savePlanTabs, setPlan,
  type AccountRow, type Plan, type PlanId, type PlanTabs,
} from "@/lib/account";
import { tr, useT } from "@/lib/i18n";
import AdminFestivals from "./AdminFestivals";
import { TABS, type Tab } from "@/lib/tabs";

type Data = { accounts: AccountRow[]; plans: Record<PlanId, Plan> };
type State =
  | { status: "loading" }
  | { status: "denied"; message: string }
  | { status: "ready"; data: Data };

const PLAN_IDS: PlanId[] = ["free", "standard", "premium"];
const PLANS_ZH: Record<PlanId, string> = { free: "免费版", standard: "标准版", premium: "高级版" };
const PLAN_EN: Record<PlanId, string> = { free: "Free", standard: "Standard", premium: "Premium" };

/** 管理员页面：调整每个账号的订阅，添加或删除可以登录的账号。服务器同样只允许管理员。 */
export function Admin() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [error, setError] = useState("");
  const t = useT();
  const planName = (id: PlanId) => t(PLANS_ZH[id], PLAN_EN[id]);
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
          setState({ status: "denied", message: tr("只有管理员可以进入这个页面。", "Only the admin can open this page.") });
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

  if (state.status === "loading") return <h1>{t("管理", "Admin")}</h1>;
  if (state.status === "denied") {
    return (
      <>
        <h1>{t("管理", "Admin")}</h1>
        <p className="error" role="alert">{state.message}</p>
        <p>
          <Link href="/">{t("回到首页", "Back to home")}</Link>
        </p>
      </>
    );
  }

  const { accounts, plans } = state.data;
  return (
    <section className="admin" aria-label={t("管理", "Admin")}>
      <header className="site-head">
        <h1>{t("管理", "Admin")}</h1>
        <Link href="/">{t("回到首页", "Back to home")}</Link>
      </header>

      <h2>{t("订阅", "Plans")}</h2>
      <ul className="plan-list">
        {PLAN_IDS.map((id) => (
          <li key={id}>
            <b>{planName(id)}</b>
            {t(`：每月 AI 分析 ${plans[id].ai} 次，最多存 ${plans[id].records} 条记录`, `: ${plans[id].ai} AI readings a month, up to ${plans[id].records} saved records`)}
          </li>
        ))}
      </ul>

      <PlanTabsEditor planName={planName} />

      <h2>{t("添加账号", "Add an account")}</h2>
      <p className="hint">{t("加进来的邮箱就可以登录。账号已存在时，按这里选的订阅修改。", "Added emails can sign in. If the account exists, its plan changes to the one chosen here.")}</p>
      <form className="admin-add" onSubmit={add}>
        <input
          type="email"
          required
          placeholder={t("邮箱", "Email")}
          aria-label={t("邮箱", "Email")}
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <select aria-label={t("订阅", "Plan")} value={form.plan} onChange={(e) => setForm({ ...form, plan: e.target.value as PlanId })}>
          {PLAN_IDS.map((id) => (
            <option key={id} value={id}>
              {planName(id)}
            </option>
          ))}
        </select>
        <input
          placeholder={t("备注（可不填）", "Note (optional)")}
          aria-label={t("备注", "Note")}
          maxLength={200}
          value={form.note}
          onChange={(e) => setForm({ ...form, note: e.target.value })}
        />
        <button type="submit" disabled={busy !== null}>
          {t("添加", "Add")}
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <h2>{t("账号", "Accounts")} ({accounts.length})</h2>
      {accounts.length === 0 ? (
        <p className="hint">{t("还没有其他账号。管理员本人不受额度限制，不在列表里。", "No other accounts yet. The admin has no limits and isn't listed.")}</p>
      ) : (
        <div className="table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>{t("邮箱", "Email")}</th>
                <th>{t("订阅", "Plan")}</th>
                <th>{t("本月 AI", "AI this month")}</th>
                <th>{t("已存", "Saved")}</th>
                <th>{t("奖励点 / 折扣券", "Points / coupons")}</th>
                <th>{t("备注", "Note")}</th>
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
                      {a.from_env && <span className="hint">{t("（ALLOWED_EMAILS）", " (ALLOWED_EMAILS)")}</span>}
                    </td>
                    <td>
                      <select
                        aria-label={t(`${a.email} 的订阅`, `Plan for ${a.email}`)}
                        value={a.plan}
                        disabled={busy !== null}
                        onChange={(e) => run(a.email, () => setPlan(a.email, e.target.value as PlanId))}
                      >
                        {PLAN_IDS.map((id) => (
                          <option key={id} value={id}>
                            {planName(id)}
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
                          {t(`${c.percent}% 券 ${c.id}`, `${c.percent}% coupon ${c.id}`)}{" "}
                          <button
                            type="button"
                            className="link"
                            disabled={busy !== null}
                            onClick={() =>
                              confirm(t(`已按 ${c.percent}% 折扣给 ${a.email} 升级高级版？券 ${c.id} 将标为已用。`, `Upgraded ${a.email} to Premium at ${c.percent}% off? Coupon ${c.id} will be marked used.`)) &&
                              run(a.email, () => markCouponUsed(a.email, c.id))
                            }
                          >
                            {t("标记已用", "Mark used")}
                          </button>
                        </span>
                      ))}
                    </td>
                    <td>
                      <input
                        aria-label={t(`${a.email} 的备注`, `Note for ${a.email}`)}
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
                            ? t("它在 ALLOWED_EMAILS 名单里，删除后仍能登录，只是用量和备注清零、回到免费版。", " It's in ALLOWED_EMAILS, so it can still sign in; usage and note reset and it returns to Free.")
                            : t("删除后不能再登录（已存的记录保留）。", " It won't be able to sign in (saved records are kept).");
                          if (confirm(`${t(`删除 ${a.email}？`, `Delete ${a.email}?`)}${tail}`)) run(a.email, () => removeAccount(a.email));
                        }}
                      >
                        {t("删除", "Delete")}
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
        {t(
          "用户用求测奖励点兑换的高级版折扣券列在“奖励点 / 折扣券”栏：按折扣价把他升到高级版后，点“标记已用”。AI 次数按北京时间自然月计，每月 1 日清零；分析出错或中途停止的不计。降级后已存超过上限的记录保留，只是不能再存新的。",
          "Premium coupons users redeem with community points appear under “Points / coupons”: after upgrading them at the discount, click “Mark used”. AI readings count by calendar month in Beijing time and reset on the 1st; failed or stopped readings don't count. After a downgrade, records over the limit are kept, but no new ones can be saved.",
        )}
      </p>

      <AdminFestivals />
    </section>
  );
}

/** 每种订阅能用哪些功能页。勾选即保存；服务器同样按这里拒绝没开的功能。 */
function PlanTabsEditor({ planName }: { planName: (id: PlanId) => string }) {
  const t = useT();
  const [tabs, setTabs] = useState<PlanTabs | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getPlanTabs()
      .then((r) => !cancelled && setTabs(r.tabs))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggle(plan: PlanId, tab: Tab, on: boolean) {
    if (!tabs) return;
    const next = { ...tabs, [plan]: on ? [...tabs[plan], tab] : tabs[plan].filter((x) => x !== tab) };
    if (!next[plan].length) {
      setError(t("每种订阅至少要开一个功能页。", "Each plan needs at least one tab."));
      return;
    }
    setSaving(true);
    setError("");
    setTabs(next);
    try {
      setTabs((await savePlanTabs(next)).tabs);
    } catch (e) {
      setTabs(tabs);
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <h2>{t("订阅的功能页", "Tabs per plan")}</h2>
      <p className="hint">
        {t(
          "勾选每种订阅能用的功能页，勾选后立即保存。没开的功能页用户看不到，服务器也会拒绝相应的请求；改动最多一分钟后对所有用户生效。管理员不受限制。",
          "Tick the tabs each plan can use; changes save right away. Users don't see tabs their plan lacks, and the server refuses those requests too. Changes reach every user within a minute. The admin isn't limited.",
        )}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {tabs && (
        <div className="table-wrap">
          <table className="admin-table plan-tabs" aria-busy={saving}>
            <thead>
              <tr>
                <th>{t("功能页", "Tab")}</th>
                {PLAN_IDS.map((id) => (
                  <th key={id}>{planName(id)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {TABS.map(([tab, zh, en]) => (
                <tr key={tab}>
                  <td>{t(zh, en)}</td>
                  {PLAN_IDS.map((id) => (
                    <td key={id}>
                      <input
                        type="checkbox"
                        aria-label={t(`${planName(id)}：${zh}`, `${planName(id)}: ${en}`)}
                        checked={tabs[id].includes(tab)}
                        disabled={saving}
                        onChange={(e) => toggle(id, tab, e.target.checked)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
