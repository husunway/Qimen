"use client";

import type { ChuxingHour, ChuxingPlan } from "@/lib/yinpan";

const METHOD_NAMES = { chaibu: "拆补法", zhirun: "置闰法" } as const;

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
        开门落{h.gua}宫 · {h.star} · {h.god} · 天盘{h.stems[0]}、地盘{h.stems[1]}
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

/** 奇门出行诀：当前时辰的开门吉方，以及之后几天的吉时一览 */
export function Chuxing({ plan, onPick }: { plan: ChuxingPlan; onPick: (time: string) => void }) {
  const { current } = plan;
  const upcoming = plan.days.flatMap((d) => d.hours).find((h) => h.good && h.time > current.time);

  return (
    <section className="chuxing" aria-label="奇门出行诀">
      <h2>当前时辰</h2>
      <article className={`cx-card ${current.good ? "good" : "bad"}`}>
        <header>
          <Head h={current} />
        </header>
        {current.good ? (
          <Detail h={current} />
        ) : (
          <div className="cx-detail">
            <p>此时辰不宜用开门出行：{current.reasons.join("；")}。</p>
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
            {good.length === 0 && <p className="hint">这一天没有适合开门出行的时辰。</p>}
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
        按阳盘（{METHOD_NAMES[plan.method]}）取开门所落之宫：只取坎、艮、坤、兑，开门落震巽门迫、落离宫克门、落乾伏吟不取；
        开门宫空亡、击刑、临白虎或九地、五不遇时也不取。评分底分 40，吉星（天辅、天心、天任）、吉神（值符、太阴、六合、九天）各加
        20，天盘乙丙丁戊、地盘乙丙丁各加 10。《开门出行诀》原文按置闰法排盘，可在下方“排盘设置”切换。以上为传统术数参考。
      </p>
    </section>
  );
}
