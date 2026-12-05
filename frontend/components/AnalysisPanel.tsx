"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisError, reportHtml, reportName, streamAnalysis, type Asker } from "@/lib/analysis";
import { fetchConfig, fetchMe, type Providers, type User } from "@/lib/auth";
import { deleteRecord, listRecords, loadRecord, RecordError, saveRecord, type HistoryEntry } from "@/lib/records";
import type { Chart, Settings } from "@/lib/yinpan";
import type { Tab } from "./ChartApp";
import { History } from "./History";
import { Login } from "./Login";
import { Report } from "./Report";

type Props = {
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

export function AnalysisPanel({ tab, chart, time, settings, onLoad }: Props) {
  const [asker, setAsker] = useState<Asker>(EMPTY);
  // undefined：还在读配置；{}：没有配置任何登录（本机开发）
  const [providers, setProviders] = useState<Providers | undefined>(undefined);
  const [storage, setStorage] = useState(false);
  const [user, setUserState] = useState<User | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [history, setHistory] = useState<HistoryState | null>(null);
  const controller = useRef<AbortController | null>(null);
  const reportNode = useRef<HTMLElement>(null);

  useEffect(() => {
    let cancelled = false;
    localStorage.removeItem("qimen.google"); // 旧版把 Google 令牌存在这里
    Promise.all([fetchConfig(), fetchMe()])
      .then(([config, me]) => {
        if (cancelled) return;
        setUserState(me);
        setStorage(config.storage);
        setProviders(config.providers);
      })
      .catch(() => !cancelled && setProviders({}));
    return () => {
      cancelled = true;
    };
  }, []);

  const loginEnabled = providers !== undefined && Object.keys(providers).length > 0;
  const needLogin = providers === undefined || (loginEnabled && !user);
  // 历史记录按账号分开存；本机不登录时存在 local 下
  const canStore = storage && !needLogin;
  const setUser = (u: User | null) => {
    setUserState(u);
    setHistory(null); // 换了账号，历史要重新读
  };
  const expired = (e: unknown) => {
    if (e instanceof RecordError && e.status === 401) setUser(null);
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
    if (!chart || invalid || needLogin) return;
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
      if (e instanceof AnalysisError && e.status === 401) setUser(null);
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

  const login = loginEnabled && <Login providers={providers} user={user} onChange={setUser} />;

  if (tab === "history") {
    return (
      <section className="history" aria-label="历史记录">
        <h2>历史记录</h2>
        {providers && !storage && <p className="hint">服务器还没有配置历史记录存储。</p>}
        {storage && login}
        {canStore && (
          <>
            <p className="hint">你保存过的分析。点一条即可恢复当时的盘、问题和分析。</p>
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
        {login}
        <p className="hint">
          用当前的盘分析。出生年以立春为界，立春前出生的填上一年。问题和盘面会发送给 Anthropic 的 Claude 处理，结论只作传统术数参考。
        </p>
        {running ? (
          <button type="button" className="primary" onClick={() => controller.current?.abort()}>
            停止（已 {elapsed} 秒）
          </button>
        ) : (
          <button type="button" className="primary" disabled={!chart || !!invalid || needLogin} onClick={start}>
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
