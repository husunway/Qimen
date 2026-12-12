"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisError, reportHtml, reportName, streamAnalysis, type Asker } from "@/lib/analysis";
import { signedOut } from "@/lib/auth";
import { authorize, DriveError, FOLDER_NAME, prepareDrive, syncToDrive, type SyncResult } from "@/lib/drive";
import { deleteRecord, listRecords, loadRecord, RecordError, saveRecord, type HistoryEntry } from "@/lib/records";
import { tr, useT } from "@/lib/i18n";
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

const recordMessage = (e: unknown) =>
  e instanceof RecordError ? e.message : tr("历史记录出错，请稍后再试。", "History error. Please try again later.");

const EMPTY: Asker = { question: "", gender: "", birthYear: "", otherBirthYear: "" };
const currentYear = new Date().getFullYear();

export function AnalysisPanel({ auth, tab, chart, time, settings, onLoad }: Props) {
  const [asker, setAsker] = useState<Asker>(EMPTY);
  const [report, setReport] = useState<ReportData | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const controller = useRef<AbortController | null>(null);
  const reportNode = useRef<HTMLElement>(null);
  const t = useT();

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
      ? t("请先写下要问的事。", "Write down your question first.")
      : !validYear(asker.birthYear) || !validYear(asker.otherBirthYear)
        ? t(`出生年请填 1900 至 ${currentYear} 之间的四位数。`, `Enter a birth year between 1900 and ${currentYear}.`)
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
      finish("error", tr("连接中断，分析没有完成，请重试。", "The connection dropped before the reading finished. Please try again."));
    } catch (e) {
      if (abort.signal.aborted) return finish("error", tr("已停止。", "Stopped."));
      if (e instanceof AnalysisError && e.status === 401) signedOut();
      finish("error", e instanceof TypeError ? tr("网络连接失败，请重试。", "Network error. Please try again.") : (e as Error).message);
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
      setDrive({ status: "error", error: e instanceof DriveError ? e.message : tr("同步失败，请重试。", "Sync failed. Please try again.") });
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
    if (!confirm(`${tr("删除这条记录？", "Delete this record?")}\n${entry.question}`)) return;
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
      <section className="history" aria-label={t("历史记录", "History")}>
        <h2>{t("历史记录", "History")}</h2>
        {!canStore && <p className="hint">{t("服务器还没有配置历史记录存储。", "The server has no history storage configured yet.")}</p>}
        {canStore && (
          <>
            <p className="hint">{t("你保存过的分析。点一条即可恢复当时的盘、问题和分析。", "Readings you have saved. Tap one to restore its chart, question and reading.")}</p>
            {driveClient && history?.status === "ready" && history.entries.length > 0 && (
              <div className="drive-sync">
                <button type="button" onClick={syncDrive} disabled={drive?.status === "running"}>
                  {t("一键同步到 Google Drive", "Sync to Google Drive")}
                </button>
                <span className="hint" role="status">
                  {drive?.status === "running" &&
                    (drive.total === null
                      ? t("正在连接 Google Drive……", "Connecting to Google Drive…")
                      : t(`正在上传 ${drive.done}/${drive.total}……`, `Uploading ${drive.done}/${drive.total}…`))}
                  {drive?.status === "done" && (
                    <>
                      {drive.result.uploaded > 0
                        ? t(`已上传 ${drive.result.uploaded} 条`, `Uploaded ${drive.result.uploaded}`)
                        : t("没有新记录要上传", "Nothing new to upload")}
                      {drive.result.already > 0 && t(`，${drive.result.already} 条之前已同步`, `, ${drive.result.already} already synced`)}
                      {" · "}
                      <a href={drive.result.folderUrl} target="_blank" rel="noopener noreferrer">
                        {t(`打开“${FOLDER_NAME}”文件夹`, `Open the “${FOLDER_NAME}” folder`)}
                      </a>
                    </>
                  )}
                  {!drive &&
                    t(
                      `把报告页存进你 Google Drive 的“${FOLDER_NAME}”文件夹，已同步的不会重复上传。`,
                      `Saves the report pages to the “${FOLDER_NAME}” folder in your Google Drive. Already-synced ones aren't uploaded again.`,
                    )}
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
      <section className="ask" aria-label={t("AI 分析", "AI reading")}>
        <h2>{t("AI 分析（阴盘）", "AI reading (Yin chart)")}</h2>
        <label className="field">
          {t("所问之事", "Your question")}
          <textarea
            rows={3}
            maxLength={1000}
            placeholder={t("例如：下个月去面试的那家公司，能否录用？", "For example: will the company I interview with next month hire me?")}
            value={asker.question}
            onChange={(e) => update({ question: e.target.value })}
          />
        </label>
        <div className="ask-row">
          <label className="field">
            {t("性别", "Gender")}
            <select value={asker.gender} onChange={(e) => update({ gender: e.target.value as Asker["gender"] })}>
              <option value="">{t("不填", "Not given")}</option>
              <option value="男">{t("男", "Male")}</option>
              <option value="女">{t("女", "Female")}</option>
            </select>
          </label>
          <label className="field">
            {t("出生年", "Birth year")}
            <input inputMode="numeric" placeholder={t("如 1984", "e.g. 1984")} value={asker.birthYear} onChange={(e) => update({ birthYear: e.target.value })} />
          </label>
          <label className="field">
            {t("对方出生年", "Other party's birth year")}
            <input inputMode="numeric" placeholder={t("可不填", "Optional")} value={asker.otherBirthYear} onChange={(e) => update({ otherBirthYear: e.target.value })} />
          </label>
        </div>
        <p className="hint">
          {t(
            "用当前的盘分析。出生年以立春为界，立春前出生的填上一年。问题和盘面会发送给 Anthropic 的 Claude 处理，结论只作传统术数参考。",
            "Reads the current chart. The year changes at Start of Spring (around February 4); if you were born before it, enter the previous year. Your question and the chart are sent to Anthropic's Claude. The reading is traditional divination, for reference only.",
          )}
        </p>
        {running ? (
          <button type="button" className="primary" onClick={() => controller.current?.abort()}>
            {t(`停止（已 ${elapsed} 秒）`, `Stop (${elapsed}s)`)}
          </button>
        ) : (
          <button type="button" className="primary" disabled={!chart || !!invalid} onClick={start}>
            {t("开始分析", "Start reading")}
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
