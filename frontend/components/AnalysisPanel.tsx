"use client";

import { useEffect, useRef, useState } from "react";
import { AnalysisError, streamAnalysis, type Asker } from "@/lib/analysis";
import { fetchClientId, isFresh, loadSession, saveSession, type Session } from "@/lib/auth";
import type { Chart, Settings } from "@/lib/yinpan";
import { GoogleLogin } from "./GoogleLogin";
import { Report } from "./Report";

type Props = { chart: Chart | null; time: string; settings: Settings };

export type ReportData = {
  chart: Chart;
  time: string;
  question: string;
  text: string;
  status: "running" | "done" | "error";
  error: string;
};

const EMPTY: Asker = { question: "", gender: "", birthYear: "", otherBirthYear: "" };
const currentYear = new Date().getFullYear();

export function AnalysisPanel({ chart, time, settings }: Props) {
  const [asker, setAsker] = useState<Asker>(EMPTY);
  // undefined：还在读配置；null：本机开发，不需要登录
  const [clientId, setClientId] = useState<string | null | undefined>(undefined);
  const [session, setSession] = useState<Session | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchClientId()
      .then((id) => {
        if (cancelled) return;
        setSession(loadSession());
        setClientId(id);
      })
      .catch(() => !cancelled && setClientId(null));
    return () => {
      cancelled = true;
    };
  }, []);

  const changeSession = (s: Session | null) => {
    saveSession(s);
    setSession(s);
  };
  const needLogin = clientId !== null && !isFresh(session);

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

    const base: ReportData = { chart, time, question: asker.question.trim(), text: "", status: "running", error: "" };
    setReport(base);
    let text = "";
    const finish = (status: ReportData["status"], error = "") => setReport({ ...base, text, status, error });
    try {
      for await (const event of streamAnalysis(time, settings, { ...asker, question: base.question }, clientId ? session!.token : null, abort.signal)) {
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
      if (e instanceof AnalysisError && e.status === 401) changeSession(null);
      finish("error", e instanceof TypeError ? "网络连接失败，请重试。" : (e as Error).message);
    }
  }

  return (
    <>
      <section className="ask" aria-label="AI 分析">
        <h2>AI 分析</h2>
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
        {clientId && <GoogleLogin clientId={clientId} session={session} onChange={changeSession} />}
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

      {report && <Report data={report} elapsed={elapsed} />}
    </>
  );
}
