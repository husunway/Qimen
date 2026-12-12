"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ACCOUNT_CHANGED, fetchAccount, type AccountStatus } from "@/lib/account";
import { tr, useLang, useT } from "@/lib/i18n";

const used = (n: number, limit: number | null) => (limit === null ? `${n}${tr("（不限）", " (unlimited)")}` : `${n}/${limit}`);

/** 页头下的一行：订阅、本月 AI 用量、已存记录数；管理员多一个“管理”入口 */
export function AccountBar() {
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const t = useT();
  const lang = useLang(); // 订阅名由后端按语言给，换语言时重取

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
  }, [lang]);

  if (!status || status.plan === "local") return null;
  return (
    <p className="account-bar">
      <span className="plan-badge" data-plan={status.plan}>
        {status.plan_name}
      </span>
      <span>{t("本月 AI 分析", "AI analyses this month")} {used(status.ai_used, status.ai_limit)}</span>
      <span>{t("已存", "Saved")} {used(status.records_used, status.records_limit)}</span>
      {status.admin && <Link href="/admin">{t("管理", "Admin")}</Link>}
    </p>
  );
}
