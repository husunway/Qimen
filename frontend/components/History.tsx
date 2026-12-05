"use client";

import { useState } from "react";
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
    : d.toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export function History({ state, onPick, onDelete, onRefresh }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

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
        <button type="button" className="link refresh" onClick={onRefresh}>刷新</button>
      )}
      {state.status === "loading" && <p className="hint" role="status">正在读取……</p>}
      {state.status === "error" && <p className="error" role="alert">{state.error}</p>}
      {state.status === "ready" && state.entries.length === 0 && (
        <p className="hint">还没有保存过的分析。分析完成后点“存入历史”即可保存。</p>
      )}
      {state.status === "ready" && state.entries.length > 0 && (
        <ul>
          {state.entries.map((e) => (
            <li key={e.id}>
              <button type="button" disabled={busy !== null} onClick={() => run(e, onPick)}>
                <b>{e.question || "（无题）"}</b>
                <span className="hint">
                  起局 {e.time.replace("T", " ")} · 保存于 {local(e.savedAt)}
                  {busy === e.id && " · 正在载入……"}
                </span>
              </button>
              <span className="history-links">
                <a href={reportUrl(e.id)} target="_blank" rel="noopener noreferrer">报告页</a>
                <button type="button" className="link" disabled={busy !== null} onClick={() => run(e, onDelete)}>删除</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
