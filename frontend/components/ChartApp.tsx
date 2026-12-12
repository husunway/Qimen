"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { fetchAccount } from "@/lib/account";
import { TABS, type Tab } from "@/lib/tabs";
import { tr, useT } from "@/lib/i18n";
import { loadSettings, nowIn, saveSettings } from "@/lib/settings";
import { useApi } from "@/lib/useApi";
import { chartUrl, type Chart, type ChuxingGate, type ChuxingPlan, type RemedyReport, type Settings, type YangChart } from "@/lib/yinpan";
import { AnalysisPanel } from "./AnalysisPanel";
import { Chuxing } from "./Chuxing";
import { Community } from "./Community";
import { JigeLesson } from "./JigeGuide";
import { Learn } from "./Learn";
import { PaipanGuide } from "./PaipanGuide";
import type { Auth } from "./AuthGate";
import { PlaceFields } from "./PlaceFields";
import { PlateGrid } from "./PlateGrid";
import { PlateView } from "./PlateView";
import { RemedyList } from "./RemedyList";
import { Summary, yangJu, yinJu } from "./Summary";

type Query = { time: string; settings: Settings };

// 万年历带着整套黄历数据，单独打包，打开时才加载（联网时会提前下载，断网也能用）
const loadCalendar = () => import("./Calendar");
const Calendar = dynamic(loadCalendar, { ssr: false, loading: () => <p className="hint">{tr("正在载入万年历……", "Loading the calendar…")}</p> });

export type { Tab };

const ALL_TABS: Tab[] = TABS.map(([id]) => id);
const TABS_KEY = "qimen.tabs"; // 上次取到的可用功能页，打开时先按它显示，免得闪一下

function cachedTabs(): Tab[] {
  try {
    const saved = JSON.parse(localStorage.getItem(TABS_KEY) ?? "null");
    if (Array.isArray(saved)) {
      const tabs = ALL_TABS.filter((id) => saved.includes(id));
      if (tabs.length) return tabs;
    }
  } catch {
    // 存的不是 JSON，当作没存
  }
  return ALL_TABS;
}

const isTab = (s: string): s is Tab => TABS.some(([t]) => t === s);

// 用 UTC 做加减，避免所在时区的夏令时造成跳时
function shiftHours(time: string, hours: number): string {
  return new Date(Date.parse(`${time}:00Z`) + hours * 3600_000).toISOString().slice(0, 16);
}

const LEARN_PAGES = [
  ["paipan", "阴盘排盘", "Casting a Yin chart"],
  ["yongshen", "用神分析", "Reading the signifiers"],
  ["jige", "出行吉格", "Travel patterns"],
] as const;
type LearnPage = (typeof LEARN_PAGES)[number][0];

export function ChartApp({ auth }: { auth: Auth }) {
  // 时间、时区、已存设置和网址里的菜单只有浏览器知道，挂载后再填
  const [query, setQuery] = useState<Query | null>(null);
  const [tab, setTabState] = useState<Tab>("yin");
  const [gate, setGate] = useState<ChuxingGate>("开"); // 出行诀用哪个门
  const [learnPage, setLearnPage] = useState<LearnPage>("paipan");
  // 订阅能用的功能页（管理员在管理页设定）；服务器也会拒绝没开的功能
  const [allowed, setAllowed] = useState<Tab[]>(ALL_TABS);
  const t = useT();
  const signedIn = !!auth.user;

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const settings = loadSettings();
      setQuery({ settings, time: nowIn(settings.tz) });
      const hash = location.hash.slice(1);
      if (isTab(hash)) setTabState(hash);
      setAllowed(cachedTabs());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!signedIn) return; // 本机开发不用登录，全部能用
    let cancelled = false;
    fetchAccount()
      .then((s) => {
        const tabs = ALL_TABS.filter((id) => s.tabs?.includes(id) ?? true);
        if (cancelled || !tabs.length) return;
        localStorage.setItem(TABS_KEY, JSON.stringify(tabs));
        setAllowed(tabs);
      })
      .catch(() => undefined); // 取不到就按上次的显示
    return () => {
      cancelled = true;
    };
  }, [signedIn]);

  // 当前页不在订阅里时换到第一个能用的
  const current: Tab = allowed.includes(tab) ? tab : allowed[0];
  useEffect(() => {
    if (query && current !== tab) history.replaceState(null, "", `#${current}`);
  }, [query, current, tab]);

  // 提前下载万年历，让 Service Worker 缓存住，断网也能打开
  useEffect(() => {
    const id = setTimeout(() => void loadCalendar().catch(() => undefined), 3000);
    return () => clearTimeout(id);
  }, []);

  function setTab(next: Tab) {
    const to = allowed.includes(next) ? next : allowed[0];
    setTabState(to);
    history.replaceState(null, "", `#${to}`);
  }

  const longitudeMissing =
    query !== null && query.settings.trueSolar && query.settings.longitude.trim() === "";
  const ready = query !== null && !longitudeMissing;
  const url = (path: string, on: boolean) => (ready && on ? chartUrl(path, query.time, query.settings) : null);

  // 阴盘总是要排（化解、AI 分析都用它）；阳盘和化解只在打开时才请求
  const yin = useApi<Chart>(url("/api/yinpan", true));
  const yang = useApi<YangChart>(url("/api/yangpan", current === "yang"));
  const remedy = useApi<RemedyReport>(url("/api/yinpan/remedies", current === "remedy"));
  const chuxingUrl = url("/api/chuxing", current === "chuxing");
  const chuxing = useApi<ChuxingPlan>(chuxingUrl && `${chuxingUrl}&gate=${encodeURIComponent(gate)}`);

  if (!query) return null;
  const { time, settings } = query;

  const setTime = (next: string) => setQuery({ settings, time: next });
  // 学习页的例题：2025-03-18 17:00 北京，真太阳时。只换当前的盘，不改存下的默认地点
  const openExample = () => {
    const next = { ...settings, city: "北京", longitude: "116.41", tz: "Asia/Shanghai", trueSolar: true };
    setQuery({ time: "2025-03-18T17:00", settings: next });
    setTab("yin");
    scrollTo({ top: 0 });
  };
  function update(patch: Partial<Settings>) {
    const next = { ...settings, ...patch };
    saveSettings(next);
    setQuery({ time, settings: next });
  }

  const usesChart = current !== "history" && current !== "learn" && current !== "calendar" && current !== "community";
  const error = longitudeMissing
    ? t("请填写经度，或关闭真太阳时。", "Enter a longitude, or turn off true solar time.")
    : current === "yang"
      ? yang.error
      : current === "remedy"
        ? yin.error || remedy.error
        : current === "chuxing"
          ? chuxing.error
        : usesChart
          ? yin.error
          : "";
  const yinChart = yin.error ? null : yin.data;

  return (
    <>
      <nav className="tabs" aria-label={t("功能", "Sections")}>
        {TABS.filter(([id]) => allowed.includes(id)).map(([id, zh, en]) => (
          <button
            key={id}
            type="button"
            className={id === current ? "active" : ""}
            aria-current={id === current ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {t(zh, en)}
          </button>
        ))}
      </nav>

      {usesChart && (
        <div className="controls">
          <label className="field">
            {t("起局时间（当地钟表时间）", "Chart time (local clock time)")}
            <input
              type="datetime-local"
              min="1900-01-01T00:00"
              max="2100-12-31T23:59"
              value={time}
              onChange={(e) => e.target.value && setTime(e.target.value)}
            />
          </label>
          <div className="buttons">
            <button type="button" onClick={() => setTime(shiftHours(time, -2))}>{t("上一时辰", "Previous hour")}</button>
            <button type="button" onClick={() => setTime(nowIn(settings.tz))}>{t("现在", "Now")}</button>
            <button type="button" onClick={() => setTime(shiftHours(time, 2))}>{t("下一时辰", "Next hour")}</button>
          </div>
          <PlaceFields settings={settings} onChange={update} />
        </div>
      )}

      {error && <p className="error" role="alert">{error}</p>}

      {current === "learn" && (
        <>
          <div className="cx-gates learn-pages" role="radiogroup" aria-label={t("学习内容", "Lessons")}>
            {LEARN_PAGES.map(([id, zh, en]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={learnPage === id}
                className={learnPage === id ? "active" : ""}
                onClick={() => setLearnPage(id)}
              >
                {t(zh, en)}
              </button>
            ))}
          </div>
          {learnPage === "paipan" && <PaipanGuide onOpenExample={openExample} />}
          {learnPage === "yongshen" && <Learn onOpenExample={openExample} />}
          {learnPage === "jige" && (
            <JigeLesson
              onOpenChuxing={() => {
                setTab("chuxing");
                scrollTo({ top: 0 });
              }}
            />
          )}
        </>
      )}

      {current === "yin" && yinChart && !error && (
        <>
          <Summary chart={yinChart} ju={yinJu(yinChart)} />
          <PlateView plate={yinChart.plate} withHidden />
        </>
      )}

      {current === "yang" && yang.data && !error && (
        <>
          <Summary chart={yang.data} ju={yangJu(yang.data)} />
          <PlateView plate={yang.data.plate} withHidden={false} />
        </>
      )}

      {current === "remedy" && yinChart && !error && (
        <>
          <Summary chart={yinChart} ju={yinJu(yinChart)} />
          <PlateGrid plate={yinChart.plate} markHarms />
          {remedy.data && <RemedyList report={remedy.data} />}
        </>
      )}

      {current === "calendar" && (
        <Calendar
          onPick={(t) => {
            setTime(t);
            setTab("yin");
            scrollTo({ top: 0 });
          }}
        />
      )}

      {current === "community" &&
        (auth.storage && auth.user ? (
          <Community
            time={time}
            settings={settings}
            onOpen={(t, s) => {
              // 只换当前的盘，不改存下的默认地点
              setQuery({ time: t, settings: { ...settings, ...s } });
              setTab("yin");
              scrollTo({ top: 0 });
            }}
          />
        ) : (
          <p className="hint">{t("求测社区需要登录，并且服务器配置了存储才能使用。", "The community needs you to sign in, and the server must have storage configured.")}</p>
        ))}

      {current === "chuxing" && chuxing.data && !error && (
        <Chuxing
          plan={chuxing.data}
          gate={gate}
          onGate={setGate}
          tz={settings.tz}
          time={time}
          urlFor={(g) => chuxingUrl && `${chuxingUrl}&gate=${encodeURIComponent(g)}`}
          onPick={(t) => {
            setTime(t);
            scrollTo({ top: 0 });
          }}
        />
      )}

      {!longitudeMissing && (
        <AnalysisPanel
          auth={auth}
          tab={current}
          chart={yinChart}
          time={time}
          settings={settings}
          onLoad={(t, s) => {
            // 旧记录里没有后来新增的设置项，用当前的补上
            setQuery({ time: t, settings: { ...settings, ...s } });
            setTab("ai");
          }}
        />
      )}

      {usesChart && (
        <details>
          <summary>{t("排盘设置", "Chart settings")}</summary>
          <label className="field">
            {t("换日", "Day change")}
            <select
              value={settings.dayStart}
              onChange={(e) => update({ dayStart: e.target.value as Settings["dayStart"] })}
            >
              <option value="23">{t("子初换日（23:00）", "At the start of the Zi hour (23:00)")}</option>
              <option value="0">{t("零点换日（0:00）", "At midnight (0:00)")}</option>
            </select>
          </label>
          <label className="field">
            {t("阴盘定局所用年支", "Year branch for the Yin chart Ju")}
            <select
              value={settings.yearBy}
              onChange={(e) => update({ yearBy: e.target.value as Settings["yearBy"] })}
            >
              <option value="lichun">{t("立春换年", "New year at Start of Spring")}</option>
              <option value="lunar">{t("正月初一换年", "New year on Lunar New Year's Day")}</option>
            </select>
          </label>
          <label className="field">
            {t("阳盘定局法", "Yang chart Ju method")}
            <select
              value={settings.yangMethod}
              onChange={(e) => update({ yangMethod: e.target.value as Settings["yangMethod"] })}
            >
              <option value="chaibu">{t("拆补法（按节气交接时刻）", "Chai Bu (by the exact solar-term time)")}</option>
              <option value="zhirun">{t("置闰法（超神接气，芒种大雪置闰）", "Zhi Run (leap cycles at Grain in Ear and Major Snow)")}</option>
            </select>
          </label>
          <p>
            {t(
              "启用真太阳时后，日柱、时柱、农历日和换日都按真太阳时；年柱、月柱和节气按交接的实际时刻。转盘，天禽寄坤二宫。阴盘按年支、农历月日、时支之和定局，排隐干；阳盘按节气三元定局，不排隐干。盘上击刑、入墓只标天盘干，化解页列出全部四害。",
              "With true solar time on, the day and hour pillars, the lunar day and the day change use true solar time; the year and month pillars and solar terms use the exact moment of each term. Rotating plate; the Qin star lodges in Kun palace 2. The Yin chart sets its Ju from the year branch, lunar month and day, and hour branch, and shows hidden stems; the Yang chart sets its Ju by solar term and Yuan, without hidden stems. The plate marks punishment and tomb only for heaven-plate stems; the Remedies tab lists all four harms.",
            )}
          </p>
        </details>
      )}
    </>
  );
}
