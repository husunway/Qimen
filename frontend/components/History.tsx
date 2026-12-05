"use client";

import { useState } from "react";
import type { HistoryEntry } from "@/lib/drive";

type Props = {
  state: { status: "loading" } | { status: "ready"; entries: HistoryEntry[] } | { status: "error"; error: string };
  onPick: (entry: HistoryEntry) => Promise<void>;
  onRetry: () => void;
  onClose: () => void;
};

const local = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export function History({ state, onPick, onRetry, onClose }: Props) {
  const [busy, setBusy] = useState<string | null>(null);

  async function pick(entry: HistoryEntry) {
    setBusy(entry.id);
    try {
      await onPick(entry);
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="history" aria-label="历史记录">
      <div className="history-head">
        <h2>历史记录</h2>
        <button type="button" className="link" onClick={onClose}>
          关闭
        </button>
      </div>
      {state.status === "loading" && <p className="hint" role="status">正在读取 Google Drive……</p>}
      {state.status === "error" && (
        <>
          <p className="error" role="alert">{state.error}</p>
          <button type="button" onClick={onRetry}>重试</button>
        </>
      )}
      {state.status === "ready" && state.entries.length === 0 && (
        <p className="hint">Google Drive 里还没有保存过的分析。分析完成后点“存入 Google Drive”即可保存。</p>
      )}
      {state.status === "ready" && state.entries.length > 0 && (
        <ul>
          {state.entries.map((e) => (
            <li key={e.id}>
              <button type="button" disabled={busy !== null} onClick={() => pick(e)}>
                <b>{e.question || "（无题）"}</b>
                <span className="hint">
                  起局 {e.time.replace("T", " ")} · 保存于 {local(e.savedAt)}
                  {busy === e.id && " · 正在载入……"}
                </span>
              </button>
              {e.htmlLink && (
                <a href={e.htmlLink} target="_blank" rel="noopener noreferrer">
                  在 Drive 中打开
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
