"use client";

import { CHUXING_GATES, type ChuxingGate, type ChuxingHour, type ChuxingPlan } from "@/lib/yinpan";

const METHOD_NAMES = { chaibu: "拆补法", zhirun: "置闰法" } as const;
const GATE_PALACES = { 开: "坎、艮、坤、兑", 休: "乾、兑、震、巽", 生: "离、乾、兑" } as const;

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

function Detail({ h }: { h: ChuxingHour }) {
  return (
    <div className="cx-detail">
      <p className="hint">
        {h.gate}门落{h.gua}宫 · {h.star} · {h.god} · 天盘{h.stems[0]}、地盘{h.stems[1]}
      </p>
      {h.patterns.length > 0 && (
        <dl className="cx-patterns">
          {h.patterns.map((p) => (
            <div key={p.name}>
              <dt>{p.name}</dt>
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
}: {
  plan: ChuxingPlan;
  gate: ChuxingGate;
  onGate: (gate: ChuxingGate) => void;
  onPick: (time: string) => void;
}) {
  const { current } = plan;
  const upcoming = plan.days.flatMap((d) => d.hours).find((h) => h.good && h.time > current.time);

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
            {g}门出行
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
          <Detail h={current} />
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
                <Detail h={h} />
                <button type="button" className="link" onClick={() => onPick(h.time)}>
                  以这个时辰起局
                </button>
              </details>
            ))}
          </div>
        );
      })}

      <p className="hint">
        按阳盘（{METHOD_NAMES[plan.method]}）取{plan.gate}门所落之宫：只取宫生门、门生宫或比和（{plan.gate}门为
        {GATE_PALACES[plan.gate]}），门迫、宫克门、伏吟、反吟不取；该宫空亡、击刑、临白虎、五不遇时也不取。评分底分
        40，吉星（天辅、天心、天任）、吉神（值符、太阴、六合、九天）各加 20，天盘、地盘为乙丙丁戊各加 10。以上规则由《开门、休门、生门出行诀》的
        95 个实例反推（原文按置闰法排盘，可在下方“排盘设置”切换），为传统术数参考。
      </p>
    </section>
  );
}
