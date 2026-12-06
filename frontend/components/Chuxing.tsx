"use client";

import { useState } from "react";
import { downloadIcs, googleCalendarUrl, hourSpan } from "@/lib/calendar";
import { Compass } from "./Compass";
import { JigeGuide, JIGE_ANCHOR, showJige } from "./JigeGuide";
import { CHUXING_GATES, type ChuxingGate, type ChuxingHour, type ChuxingPlan } from "@/lib/yinpan";

const GATE_PALACES = {
  开: "坎、艮、坤、兑",
  休: "乾、兑、震、巽",
  生: "离、乾、兑",
  景: "震、巽、坤、艮",
  伤: "坎、离、巽",
  杜: "坎、离、震",
  死: "离、乾、兑",
  惊: "坤、艮、坎、乾",
} as const;
const SOURCED = ["开", "休", "生"]; // 原文有实例的门

function Head({ h }: { h: ChuxingHour }) {
  return (
    <>
      <span className="cx-hour">
        {h.hour}时 <span className="hint">{h.range}</span>
      </span>
      {h.score !== null && <span className="cx-score">{h.score} 分</span>}
      {h.good && <span className="cx-dir">{h.direction}</span>}
    </>
  );
}

const REMIND_CHOICES = [0, 10, 15, 30, 60];

/** 提醒设置：提前几分钟，各卡片共用 */
type Remind = { tz: string; minutes: number };

function Detail({ h, remind }: { h: ChuxingHour; remind: Remind }) {
  return (
    <div className="cx-detail">
      <p className="cx-hint">{h.hint}</p>
      <Compass palace={h.palace} direction={h.direction} />
      <p className="cx-remind">
        <button
          type="button"
          onClick={() => downloadIcs([h], remind.tz, remind.minutes, `吉时-${h.time.slice(0, 10)}-${h.hour}`)}
        >
          📅 加入日历（{remind.minutes ? `提前 ${remind.minutes} 分钟提醒` : "开始时提醒"}）
        </button>
        <a href={googleCalendarUrl(h, remind.tz)} target="_blank" rel="noopener noreferrer">
          加到 Google 日历
        </a>
      </p>
      <p className="hint">
        {h.gate}门落{h.gua}宫 · {h.star} · {h.god} · 天盘{h.stems[0]}、地盘{h.stems[1]}
      </p>
      {h.patterns.length > 0 && (
        <dl className="cx-patterns">
          {h.patterns.map((p) => (
            <div key={p.name}>
              <dt>
                {JIGE_ANCHOR[p.name] ? (
                  <button type="button" className="link" onClick={() => showJige(p.name)}>
                    {p.name}
                  </button>
                ) : (
                  p.name
                )}
              </dt>
              <dd>{p.meaning}</dd>
            </div>
          ))}
        </dl>
      )}
      <h4>静态（不用出门，做内勤工作）</h4>
      <p>{h.static}</p>
      <h4>动态（需要出门，做外勤工作）</h4>
      <ol>
        {h.dynamic.map((step, i) => (
          <li key={i}>
            {step}
            {i === 0 && (
              <p className="cx-seal">
                请用剑指向{h.direction}写 <b>{h.seal}</b>（就可将{h.direction}四害化解）
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** 奇门出行诀：当前时辰该门的吉方，以及之后几天的吉时一览 */
export function Chuxing({
  plan,
  gate,
  onGate,
  onPick,
  tz,
}: {
  plan: ChuxingPlan;
  gate: ChuxingGate;
  onGate: (gate: ChuxingGate) => void;
  onPick: (time: string) => void;
  /** 钟表时间所在时区，用于日历提醒 */
  tz: string;
}) {
  const { current } = plan;
  const all = plan.days.flatMap((d) => d.hours);
  const upcoming = all.find((h) => h.good && h.time > current.time);
  // 当前时辰的 time 是起局时间而非时辰正中；日历按一览里同一时辰的正中算起止
  const currentForCalendar = { ...current, time: all.find((h) => h.hour === current.hour)?.time ?? current.time };
  const [minutes, setMinutes] = useState(15);
  const remind: Remind = { tz, minutes };
  // 还没过去的吉时（时辰结束前都算）
  const [now] = useState(() => Date.now());
  const future = all.filter((h) => h.good && hourSpan(h, tz).end > now);

  return (
    <section className="chuxing" aria-label="奇门出行诀">
      <div className="cx-gates" role="radiogroup" aria-label="出行用门">
        {CHUXING_GATES.map((g) => (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={g === gate}
            className={g === gate ? "active" : ""}
            onClick={() => onGate(g)}
          >
            {g}门
          </button>
        ))}
        {plan.gate !== gate && <span className="hint">正在排{gate}门……</span>}
      </div>
      <h2>当前时辰</h2>
      <article className={`cx-card ${current.good ? "good" : "bad"}`}>
        <header>
          <Head h={current} />
        </header>
        {current.good ? (
          <Detail h={currentForCalendar} remind={remind} />
        ) : (
          <div className="cx-detail">
            <p>此时辰不宜用{plan.gate}门出行：{current.reasons.join("；")}。</p>
            {upcoming && (
              <p>
                下一个吉时：
                <button type="button" className="link" onClick={() => onPick(upcoming.time)}>
                  {upcoming.time.slice(5, 10).replace("-", "月")}日 {upcoming.hour}时（{upcoming.range}）{upcoming.direction}，
                  {upcoming.score} 分
                </button>
              </p>
            )}
          </div>
        )}
      </article>

      <h2>吉时一览</h2>
      <div className="cx-remind">
        <label className="field">
          日历提醒
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {REMIND_CHOICES.map((m) => (
              <option key={m} value={m}>
                {m ? `提前 ${m} 分钟` : "时辰开始时"}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          disabled={future.length === 0}
          onClick={() => downloadIcs(future, tz, minutes, `${plan.gate}门吉时`)}
        >
          📅 以下 {future.length} 个吉时全部加入日历
        </button>
      </div>
      <p className="hint">
        下载的日历文件在手机上打开即可加入系统日历，到时由日历准时通知，不需要开着本应用、也不需要联网。
      </p>
      {plan.days.map((day) => {
        const good = day.hours.filter((h) => h.good);
        return (
          <div key={day.date} className="cx-day">
            <h3>
              {day.date}（{day.lunar}） <span className="hint">{day.pillars}</span>
            </h3>
            {good.length === 0 && <p className="hint">这一天没有适合{plan.gate}门出行的时辰。</p>}
            {good.map((h) => (
              <details key={h.time} className="cx-card good">
                <summary>
                  <Head h={h} />
                  {h.patterns.length > 0 && (
                    <span className="cx-tags">{h.patterns.map((p) => p.name).join(" · ")}</span>
                  )}
                </summary>
                <Detail h={h} remind={remind} />
                <button type="button" className="link" onClick={() => onPick(h.time)}>
                  以这个时辰起局
                </button>
              </details>
            ))}
          </div>
        );
      })}

      <JigeGuide />

      <p className="hint">
        出行诀属阳盘置闰法（不随“排盘设置”的定局法）。取{plan.gate}门所落之宫：只取宫生门、门生宫或比和（{plan.gate}门为
        {GATE_PALACES[plan.gate]}），门迫、宫克门、伏吟、反吟不取；该宫空亡、击刑、临白虎、五不遇时也不取。评分底分
        40，吉星（天辅、天心、天任）、吉神（值符、太阴、六合、九天）各加 20，天盘、地盘为乙丙丁戊各加 10。以上规则由《开门、休门、生门出行诀》的
        95 个实例反推；{SOURCED.includes(plan.gate) ? "" : `原文没有${plan.gate}门的实例，按同样的规则套用，祈请的神明和动作为按类象补写。`}伤、杜、死、惊为凶门，宜做提示里那类事，不宜一般求财求吉。以上为传统术数参考。
      </p>
    </section>
  );
}
