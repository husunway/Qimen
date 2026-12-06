"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACCOUNT_CHANGED, fetchAccount, type AccountStatus } from "@/lib/account";

const used = (n: number, limit: number | null) => (limit === null ? `${n}（不限）` : `${n}/${limit}`);

/** 页头下的一行：订阅、本月 AI 用量、已存记录数；管理员多一个“管理”入口 */
export function AccountBar() {
  const [status, setStatus] = useState<AccountStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchAccount()
        .then((s) => !cancelled && setStatus(s))
        .catch(() => undefined); // 只是显示用量，取不到就不显示
    load();
    window.addEventListener(ACCOUNT_CHANGED, load);
    return () => {
      cancelled = true;
      window.removeEventListener(ACCOUNT_CHANGED, load);
    };
  }, []);

  if (!status || status.plan === "local") return null;
  return (
    <p className="account-bar">
      <span className="plan-badge" data-plan={status.plan}>
        {status.plan_name}
      </span>
      <span>本月 AI 分析 {used(status.ai_used, status.ai_limit)}</span>
      <span>已存 {used(status.records_used, status.records_limit)}</span>
      {status.admin && <Link href="/admin">管理</Link>}
    </p>
  );
}
