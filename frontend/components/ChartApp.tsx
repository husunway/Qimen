"use client";

import { useEffect, useState } from "react";
import { loadSettings, nowIn, saveSettings } from "@/lib/settings";
import { fetchChart, type Chart, type Settings } from "@/lib/yinpan";
import { AnalysisPanel } from "./AnalysisPanel";
import { GuaGrid } from "./GuaGrid";
import { HomeGrid } from "./HomeGrid";
import { PlaceFields } from "./PlaceFields";
import { PlateGrid } from "./PlateGrid";
import { Summary } from "./Summary";

type Query = { time: string; settings: Settings };

// 用 UTC 做加减，避免所在时区的夏令时造成跳时
function shiftHours(time: string, hours: number): string {
  return new Date(Date.parse(`${time}:00Z`) + hours * 3600_000).toISOString().slice(0, 16);
}

export function ChartApp() {
  // 时间、时区和已存设置只有浏览器知道，挂载后再填
  const [query, setQuery] = useState<Query | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState<"chart" | "home" | "gua">("chart");

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const settings = loadSettings();
      setQuery({ settings, time: nowIn(settings.tz) });
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const longitudeMissing =
    query !== null && query.settings.trueSolar && query.settings.longitude.trim() === "";

  useEffect(() => {
    if (!query || longitudeMissing) return;
    const controller = new AbortController();
    fetchChart(query.time, query.settings, controller.signal).then(
      (c) => {
        setChart(c);
        setError("");
      },
      (e: Error) => {
        if (controller.signal.aborted) return;
        setChart(null);
        setError(e instanceof TypeError ? "网络连接失败，请重试。" : e.message);
      },
    );
    return () => controller.abort();
  }, [query, longitudeMissing]);

  if (!query) return null;
  const { time, settings } = query;

  const setTime = (next: string) => setQuery({ settings, time: next });
  function update(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    saveSettings(next);
    setQuery({ time, settings: next });
  }

  const message = longitudeMissing ? "请填写经度，或关闭真太阳时。" : error;

  return (
    <>
      <div className="controls">
        <label className="field">
          起局时间（当地钟表时间）
          <input
            type="datetime-local"
            min="1900-01-01T00:00"
            max="2100-12-31T23:59"
            value={time}
            onChange={(e) => e.target.value && setTime(e.target.value)}
          />
        </label>
        <div className="buttons">
          <button type="button" onClick={() => setTime(shiftHours(time, -2))}>上一时辰</button>
          <button type="button" onClick={() => setTime(nowIn(settings.tz))}>现在</button>
          <button type="button" onClick={() => setTime(shiftHours(time, 2))}>下一时辰</button>
        </div>
        <PlaceFields settings={settings} onChange={update} />
      </div>

      {message && <p className="error" role="alert">{message}</p>}

      {chart && !message && (
        <>
          <Summary chart={chart} />
          <div className="buttons">
            <button type="button" className="toggle" onClick={() => setView(view === "home" ? "chart" : "home")}>
              {view === "home" ? "返回排盘" : "查看原始宫位"}
            </button>
            <button type="button" className="toggle" onClick={() => setView(view === "gua" ? "chart" : "gua")}>
              {view === "gua" ? "返回排盘" : "查看宫位卦象"}
            </button>
          </div>
          {view === "home" && <HomeGrid />}
          {view === "gua" && <GuaGrid plate={chart.plate} />}
          {view === "chart" && (
            <>
              <PlateGrid plate={chart.plate} />
              <div className="legend">
                <p>每宫左列为八神、天盘干、地盘干，右列为隐干、九星、八门。</p>
                <ul>
                  <li><b className="harm">刑</b>击刑</li>
                  <li><b className="harm">墓</b>入墓</li>
                  <li><b className="tag">迫</b>门迫</li>
                  <li><b className="tag">空</b>时空亡</li>
                  <li><b className="tag horse">马</b>马星</li>
                </ul>
              </div>
            </>
          )}
        </>
      )}

      {!longitudeMissing && <AnalysisPanel
          chart={error ? null : chart}
          time={time}
          settings={settings}
          onLoad={(t, s) => setQuery({ time: t, settings: s })}
        />}

      <details>
        <summary>排盘方法</summary>
        <label className="field">
          换日
          <select
            value={settings.dayStart}
            onChange={(e) => update({ dayStart: e.target.value as Settings["dayStart"] })}
          >
            <option value="23">子初换日（23:00）</option>
            <option value="0">零点换日（0:00）</option>
          </select>
        </label>
        <label className="field">
          定局所用年支
          <select
            value={settings.yearBy}
            onChange={(e) => update({ yearBy: e.target.value as Settings["yearBy"] })}
          >
            <option value="lichun">立春换年</option>
            <option value="lunar">正月初一换年</option>
          </select>
        </label>
        <p>
          启用真太阳时后，日柱、时柱、农历日和换日都按真太阳时；年柱、月柱、阴阳遁按节气交接的实际时刻。闰月按本月月数定局，天禽寄坤二宫。击刑、入墓只标天盘干。
        </p>
      </details>
    </>
  );
}
