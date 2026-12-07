"use client";

import { useState } from "react";
import { getLang, useT } from "@/lib/i18n";
import { reportUrl, type HistoryEntry } from "@/lib/records";

type Props = {
  state: { status: "loading" } | { status: "ready"; entries: HistoryEntry[] } | { status: "error"; error: string };
  onPick: (entry: HistoryEntry) => Promise<void>;
  onDelete: (entry: HistoryEntry) => Promise<void>;
  onRefresh: () => void;
};

const local = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString(getLang() === "en" ? "en-CA" : "zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export function History({ state, onPick, onDelete, onRefresh }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const t = useT();

  async function run(entry: HistoryEntry, action: (entry: HistoryEntry) => Promise<void>) {
    setBusy(entry.id);
    try {
      await action(entry);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {state.status !== "loading" && (
        <button type="button" className="link refresh" onClick={onRefresh}>{t("刷新", "Refresh")}</button>
      )}
      {state.status === "loading" && <p className="hint" role="status">{t("正在读取……", "Loading…")}</p>}
      {state.status === "error" && <p className="error" role="alert">{state.error}</p>}
      {state.status === "ready" && state.entries.length === 0 && (
        <p className="hint">{t("还没有保存过的分析。分析完成后点“存入历史”即可保存。", "No saved readings yet. When a reading finishes, tap “Save to history”.")}</p>
      )}
      {state.status === "ready" && state.entries.length > 0 && (
        <ul>
          {state.entries.map((e) => (
            <li key={e.id}>
              <button type="button" disabled={busy !== null} onClick={() => run(e, onPick)}>
                <b>{e.question || t("（无题）", "(untitled)")}</b>
                <span className="hint">
                  {t("起局 ", "Cast ")}{e.time.replace("T", " ")} · {t("保存于 ", "saved ")}{local(e.savedAt)}
                  {busy === e.id && t(" · 正在载入……", " · loading…")}
                </span>
              </button>
              <span className="history-links">
                <a href={reportUrl(e.id)} target="_blank" rel="noopener noreferrer">{t("报告页", "Report")}</a>
                <button type="button" className="link" disabled={busy !== null} onClick={() => run(e, onDelete)}>{t("删除", "Delete")}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
