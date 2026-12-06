"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisError, reportHtml, reportName, streamAnalysis, type Asker } from "@/lib/analysis";
import { signedOut } from "@/lib/auth";
import { authorize, DriveError, FOLDER_NAME, prepareDrive, syncToDrive, type SyncResult } from "@/lib/drive";
import { deleteRecord, listRecords, loadRecord, RecordError, saveRecord, type HistoryEntry } from "@/lib/records";
import type { Chart, Settings } from "@/lib/yinpan";
import type { Auth } from "./AuthGate";
import type { Tab } from "./ChartApp";
import { History } from "./History";
import { Report } from "./Report";

type Props = {
  auth: Auth;
  /** 一直挂载以保留报告和登录状态，只在 AI 分析、历史两个菜单下显示内容 */
  tab: Tab;
  chart: Chart | null;
  time: string;
  settings: Settings;
  /** 载入历史时把上方的盘切到那条记录的时间和排盘设置 */
  onLoad: (time: string, settings: Settings) => void;
};

/** 存入历史的状态；id 是存好后的记录 */
export type SaveState = { status: "saving" | "saved" | "error"; id?: string; error?: string };

export type ReportData = {
  chart: Chart;
  time: string;
  settings: Settings;
  asker: Asker;
  question: string;
  text: string;
  status: "running" | "done" | "error";
  error: string;
  saved?: SaveState;
};

type HistoryState =
  | { status: "loading" }
  | { status: "ready"; entries: HistoryEntry[] }
  | { status: "error"; error: string };

const recordMessage = (e: unknown) => (e instanceof RecordError ? e.message : "历史记录出错，请稍后再试。");

const EMPTY: Asker = { question: "", gender: "", birthYear: "", otherBirthYear: "" };
const currentYear = new Date().getFullYear();

export function AnalysisPanel({ auth, tab, chart, time, settings, onLoad }: Props) {
  const [asker, setAsker] = useState<Asker>(EMPTY);
  const [report, setReport] = useState<ReportData | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const controller = useRef<AbortController | null>(null);
  const reportNode = useRef<HTMLElement>(null);

  // 能进到这里就已经登录（或本机没配置登录）；历史记录按账号分开存，本机不登录时存在 local 下
  const canStore = auth.storage;
  // 用 Google 登录的才能同步到 Google Drive
  const driveClient = auth.user?.provider === "google" ? auth.providers.google : undefined;
  const [drive, setDrive] = useState<
    | { status: "running"; done: number; total: number | null }
    | { status: "done"; result: SyncResult }
    | { status: "error"; error: string }
    | null
  >(null);
  const expired = (e: unknown) => {
    if (e instanceof RecordError && e.status === 401) signedOut();
  };

  const running = report?.status === "running";
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const id = setInterval(() => setElapsed(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => () => controller.current?.abort(), []);

  const update = (patch: Partial<Asker>) => setAsker({ ...asker, ...patch });
  const validYear = (s: string) => !s.trim() || (Number.isInteger(Number(s)) && +s >= 1900 && +s <= currentYear);
  const invalid =
    asker.question.trim().length < 2
      ? "请先写下要问的事。"
      : !validYear(asker.birthYear) || !validYear(asker.otherBirthYear)
        ? `出生年请填 1900 至 ${currentYear} 之间的四位数。`
        : "";

  async function start() {
    if (!chart || invalid) return;
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setElapsed(0);

    const question = asker.question.trim();
    const base: ReportData = {
      chart, time, settings, asker: { ...asker, question }, question, text: "", status: "running", error: "",
    };
    setReport(base);
    let text = "";
    const finish = (status: ReportData["status"], error = "") => setReport({ ...base, text, status, error });
    try {
      for await (const event of streamAnalysis(time, settings, base.asker, abort.signal)) {
        if (event.type === "text") {
          text += event.text;
          setReport({ ...base, text });
        } else if (event.type === "done") {
          return finish("done");
        } else if (event.type === "error") {
          return finish("error", event.message);
        }
      }
      finish("error", "连接中断，分析没有完成，请重试。");
    } catch (e) {
      if (abort.signal.aborted) return finish("error", "已停止。");
      if (e instanceof AnalysisError && e.status === 401) signedOut();
      finish("error", e instanceof TypeError ? "网络连接失败，请重试。" : (e as Error).message);
    }
  }

  async function save() {
    if (!canStore || !report || report.status !== "done" || !reportNode.current) return;
    const current = report;
    const name = reportName(current.time, current.question);
    const html = reportHtml(reportNode.current, name);
    setReport({ ...current, saved: { status: "saving" } });
    try {
      const id = await saveRecord(
        { time: current.time, settings: current.settings, asker: current.asker, chart: current.chart, text: current.text },
        html,
        name,
      );
      setReport((r) => (r === null || r.text !== current.text ? r : { ...r, saved: { status: "saved", id } }));
      setHistory(null); // 下次打开历史时重读
    } catch (e) {
      expired(e);
      setReport((r) => (r === null || r.text !== current.text ? r : { ...r, saved: { status: "error", error: recordMessage(e) } }));
    }
  }

  async function openHistory() {
    if (!canStore) return;
    setHistory({ status: "loading" });
    try {
      setHistory({ status: "ready", entries: await listRecords() });
    } catch (e) {
      expired(e);
      setHistory({ status: "error", error: recordMessage(e) });
    }
  }

  // 打开历史页时自动读取
  const shouldLoad = tab === "history" && canStore && history === null;
  useEffect(() => {
    if (shouldLoad) void openHistory();
  });

  // 授权窗口要在点击时同步弹出，先把 Google 脚本加载好
  const showDrive = tab === "history" && canStore && !!driveClient;
  useEffect(() => {
    if (showDrive) void prepareDrive();
  }, [showDrive]);

  async function syncDrive() {
    if (!driveClient || history?.status !== "ready" || drive?.status === "running") return;
    const entries = history.entries;
    setDrive({ status: "running", done: 0, total: null });
    try {
      const access = await authorize(driveClient, auth.user?.email);
      const result = await syncToDrive(access, entries, (done, total) => setDrive({ status: "running", done, total }));
      setDrive({ status: "done", result });
    } catch (e) {
      setDrive({ status: "error", error: e instanceof DriveError ? e.message : "同步失败，请重试。" });
    }
  }

  async function load(entry: HistoryEntry) {
    try {
      const saved = await loadRecord(entry.id);
      controller.current?.abort();
      setAsker(saved.asker);
      setReport({
        chart: saved.chart, time: saved.time, settings: saved.settings, asker: saved.asker,
        question: saved.asker.question, text: saved.text, status: "done", error: "",
        saved: { status: "saved", id: entry.id },
      });
      onLoad(saved.time, saved.settings);
      requestAnimationFrame(() => reportNode.current?.scrollIntoView({ behavior: "smooth" }));
    } catch (e) {
      expired(e);
      setHistory({ status: "error", error: recordMessage(e) });
    }
  }

  async function remove(entry: HistoryEntry) {
    if (!confirm(`删除这条记录？\n${entry.question}`)) return;
    try {
      await deleteRecord(entry.id);
      setHistory((h) => (h?.status === "ready" ? { ...h, entries: h.entries.filter((e) => e.id !== entry.id) } : h));
      setReport((r) => (r?.saved?.id === entry.id ? { ...r, saved: undefined } : r));
    } catch (e) {
      expired(e);
      setHistory({ status: "error", error: recordMessage(e) });
    }
  }


  if (tab === "history") {
    return (
      <section className="history" aria-label="历史记录">
        <h2>历史记录</h2>
        {!canStore && <p className="hint">服务器还没有配置历史记录存储。</p>}
        {canStore && (
          <>
            <p className="hint">你保存过的分析。点一条即可恢复当时的盘、问题和分析。</p>
            {driveClient && history?.status === "ready" && history.entries.length > 0 && (
              <div className="drive-sync">
                <button type="button" onClick={syncDrive} disabled={drive?.status === "running"}>
                  一键同步到 Google Drive
                </button>
                <span className="hint" role="status">
                  {drive?.status === "running" &&
                    (drive.total === null ? "正在连接 Google Drive……" : `正在上传 ${drive.done}/${drive.total}……`)}
                  {drive?.status === "done" && (
                    <>
                      {drive.result.uploaded > 0
                        ? `已上传 ${drive.result.uploaded} 条`
                        : "没有新记录要上传"}
                      {drive.result.already > 0 && `，${drive.result.already} 条之前已同步`}
                      {" · "}
                      <a href={drive.result.folderUrl} target="_blank" rel="noopener noreferrer">
                        打开“{FOLDER_NAME}”文件夹
                      </a>
                    </>
                  )}
                  {!drive && `把报告页存进你 Google Drive 的“${FOLDER_NAME}”文件夹，已同步的不会重复上传。`}
                </span>
                {drive?.status === "error" && <p className="error" role="alert">{drive.error}</p>}
              </div>
            )}
            <History state={history ?? { status: "loading" }} onPick={load} onDelete={remove} onRefresh={openHistory} />
          </>
        )}
      </section>
    );
  }
  if (tab !== "ai") return null;

  return (
    <>
      <section className="ask" aria-label="AI 分析">
        <h2>AI 分析（阴盘）</h2>
        <label className="field">
          所问之事
          <textarea
            rows={3}
            maxLength={1000}
            placeholder="例如：下个月去面试的那家公司，能否录用？"
            value={asker.question}
            onChange={(e) => update({ question: e.target.value })}
          />
        </label>
        <div className="ask-row">
          <label className="field">
            性别
            <select value={asker.gender} onChange={(e) => update({ gender: e.target.value as Asker["gender"] })}>
              <option value="">不填</option>
              <option>男</option>
              <option>女</option>
            </select>
          </label>
          <label className="field">
            出生年
            <input inputMode="numeric" placeholder="如 1984" value={asker.birthYear} onChange={(e) => update({ birthYear: e.target.value })} />
          </label>
          <label className="field">
            对方出生年
            <input inputMode="numeric" placeholder="可不填" value={asker.otherBirthYear} onChange={(e) => update({ otherBirthYear: e.target.value })} />
          </label>
        </div>
        <p className="hint">
          用当前的盘分析。出生年以立春为界，立春前出生的填上一年。问题和盘面会发送给 Anthropic 的 Claude 处理，结论只作传统术数参考。
        </p>
        {running ? (
          <button type="button" className="primary" onClick={() => controller.current?.abort()}>
            停止（已 {elapsed} 秒）
          </button>
        ) : (
          <button type="button" className="primary" disabled={!chart || !!invalid} onClick={start}>
            开始分析
          </button>
        )}
        {asker.question && invalid && <p className="hint">{invalid}</p>}
      </section>

      {report && (
        <Report
          ref={reportNode}
          data={report}
          elapsed={elapsed}
          onSave={canStore ? save : undefined}
        />
      )}
    </>
  );
}
