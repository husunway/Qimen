"use client";

import { useMemo, useState } from "react";
import { ACTIVITIES, dayDetail, findDays, monthCells, todayIso, type DayDetail } from "@/lib/almanac";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];
const YEARS = Array.from({ length: 201 }, (_, i) => 1900 + i);

function Chips({ items, kind }: { items: string[]; kind?: string }) {
  return (
    <span className="al-chips">
      {items.map((x) => (
        <span key={x} className={`al-chip ${kind ?? ""}`}>
          {x}
        </span>
      ))}
    </span>
  );
}

function Detail({ d, onPick }: { d: DayDetail; onPick: (time: string) => void }) {
  const f = d.festivals;
  const saints: [string, string[], string][] = [
    ["佛教", f.buddhist, "fo"],
    ["道教", f.taoist, "dao"],
    ["儒家", f.confucian, "ru"],
  ];
  const extraBuddhist = f.buddhistAll.filter((x) => !f.buddhist.includes(x) && !f.confucian.includes(x));
  const extraTaoist = f.taoistAll.filter((x) => !f.taoist.includes(x));

  return (
    <article className="al-detail" aria-label={`${d.date} 黄历`}>
      <header className="al-head">
        <div className="al-big">{Number(d.date.slice(8))}</div>
        <div>
          <p className="al-date">
            {d.date} {d.week} {d.holiday && <span className={`al-hol ${d.holiday.work ? "work" : ""}`}>{d.holiday.work ? "班" : "休"}</span>}
          </p>
          <p className="al-lunar">农历{d.lunarText.slice(d.lunarText.indexOf("年") + 1)}</p>
          <p className="hint">
            {d.ganzhi.year}年 {d.ganzhi.month}月 {d.ganzhi.day}日 · 属{d.shengXiao} · {d.naYin}
          </p>
          <p className="hint">
            {d.fotoYear} · {d.taoYear} · {d.xingZuo}
          </p>
        </div>
      </header>

      <p className="al-shen">
        <span className={`al-badge ${d.huangdao ? "good" : "bad"}`}>
          {d.tianShen}
          {d.huangdao ? "黄道" : "黑道"}
        </span>
        <span>{d.zhiXing}日</span>
        <span>
          {d.xiu.name}（{d.xiu.luck}）
        </span>
        <span>
          {d.term ? `今日${d.term}` : `距${d.nextTerm.name}${d.nextTerm.days}天`}
        </span>
      </p>

      <div className="al-yiji">
        <section className="yi">
          <h4>宜</h4>
          <p>{d.yi.join(" ")}</p>
        </section>
        <section className="ji">
          <h4>忌</h4>
          <p>{d.ji.join(" ")}</p>
        </section>
      </div>

      {(f.common.length > 0 || f.other.length > 0 || saints.some(([, x]) => x.length) || d.zhai.length > 0 || d.holiday) && (
        <dl className="al-fest">
          {(f.common.length > 0 || d.holiday) && (
            <div>
              <dt>节日</dt>
              <dd>
                <Chips items={[...new Set([...f.common, ...(d.holiday && !d.holiday.work ? [d.holiday.name] : [])])]} />
                {d.holiday?.work && <span className="hint">（{d.holiday.name}调休上班）</span>}
              </dd>
            </div>
          )}
          {saints.map(
            ([label, items, kind]) =>
              items.length > 0 && (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <Chips items={items} kind={kind} />
                  </dd>
                </div>
              ),
          )}
          {d.zhai.length > 0 && (
            <div>
              <dt>斋日</dt>
              <dd>
                <Chips items={d.zhai} />
              </dd>
            </div>
          )}
          {f.other.length > 0 && (
            <div>
              <dt>民俗</dt>
              <dd>
                <Chips items={f.other} />
              </dd>
            </div>
          )}
        </dl>
      )}
      {(extraBuddhist.length > 0 || extraTaoist.length > 0) && (
        <details className="al-more">
          <summary>其他神诞、会日（{extraBuddhist.length + extraTaoist.length}）</summary>
          {extraBuddhist.length > 0 && <p>佛历：{extraBuddhist.join("、")}</p>}
          {extraTaoist.length > 0 && <p>道历：{extraTaoist.join("、")}</p>}
        </details>
      )}

      <dl className="al-info">
        <div>
          <dt>冲煞</dt>
          <dd>
            冲{d.chong} 煞{d.sha}
          </dd>
        </div>
        <div>
          <dt>彭祖百忌</dt>
          <dd>
            {d.pengZu[0]}　{d.pengZu[1]}
          </dd>
        </div>
        <div>
          <dt>吉神宜趋</dt>
          <dd>{d.jiShen.join(" ")}</dd>
        </div>
        <div>
          <dt>凶煞宜忌</dt>
          <dd>{d.xiongSha.join(" ")}</dd>
        </div>
        <div>
          <dt>方位</dt>
          <dd>{d.positions.map((p) => `${p.label}${p.value}`).join("　")}</dd>
        </div>
        <div>
          <dt>胎神</dt>
          <dd>{d.taiShen}</dd>
        </div>
      </dl>

      <h4>时辰吉凶</h4>
      <div className="al-hours">
        {d.hours.map((h) => (
          <details key={h.name} className={h.lucky ? "good" : "bad"}>
            <summary>
              <b>{h.name}</b>
              <span className="hint">{h.range}</span>
              <span>{h.ganzhi}</span>
              <span>
                {h.tianShen}
                {h.lucky ? "吉" : "凶"}
              </span>
            </summary>
            <p>
              宜：{h.yi.join(" ")}
              <br />
              忌：{h.ji.join(" ")}
              <br />
              冲{h.chong} 煞{h.sha}
            </p>
          </details>
        ))}
      </div>
      <p>
        <button type="button" className="link" onClick={() => onPick(`${d.date}T12:00`)}>
          以这一天午时起局排盘
        </button>
      </p>
    </article>
  );
}

/** 农历万年历：月历、每日黄历（宜忌、神煞、时辰吉凶）、三教圣诞、择日 */
export default function Calendar({ onPick }: { onPick: (time: string) => void }) {
  const [today] = useState(todayIso);
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) }));
  const [activity, setActivity] = useState<string>("嫁娶");
  const [range, setRange] = useState(90);
  const [onlyHuangdao, setOnlyHuangdao] = useState(true);
  const [searching, setSearching] = useState(false);

  const cells = useMemo(() => monthCells(view.y, view.m, today), [view, today]);
  const detail = useMemo(() => dayDetail(selected), [selected]);
  const found = useMemo(
    () => (searching ? findDays(activity, today, range, onlyHuangdao) : []),
    [searching, activity, range, onlyHuangdao, today],
  );

  const go = (delta: number) => {
    const t = new Date(Date.UTC(view.y, view.m - 1 + delta, 1));
    const y = t.getUTCFullYear();
    if (y >= 1900 && y <= 2100) setView({ y, m: t.getUTCMonth() + 1 });
  };
  const pick = (iso: string) => {
    setSelected(iso);
    setView({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) });
  };

  return (
    <section className="almanac" aria-label="农历万年历">
      <div className="al-nav">
        <button type="button" onClick={() => go(-1)} aria-label="上个月">
          ‹
        </button>
        <select value={view.y} onChange={(e) => setView({ ...view, y: Number(e.target.value) })} aria-label="年">
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}年
            </option>
          ))}
        </select>
        <select value={view.m} onChange={(e) => setView({ ...view, m: Number(e.target.value) })} aria-label="月">
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {i + 1}月
            </option>
          ))}
        </select>
        <button type="button" onClick={() => go(1)} aria-label="下个月">
          ›
        </button>
        <button type="button" onClick={() => pick(today)}>
          今天
        </button>
      </div>

      <div className="al-grid" role="grid" aria-label={`${view.y}年${view.m}月`}>
        {WEEK.map((w) => (
          <div key={w} className="al-week" role="columnheader">
            {w}
          </div>
        ))}
        {cells.map((c) => {
          const marks = [
            c.festivals.buddhist.length > 0 && "fo",
            c.festivals.taoist.length > 0 && "dao",
            c.festivals.confucian.length > 0 && "ru",
          ].filter(Boolean) as string[];
          return (
            <button
              key={c.date}
              type="button"
              role="gridcell"
              aria-selected={c.date === selected}
              className={["al-cell", c.inMonth ? "" : "out", c.today ? "today" : "", c.date === selected ? "sel" : ""].join(" ")}
              onClick={() => pick(c.date)}
            >
              {c.holiday && <span className={`al-hol ${c.holiday.work ? "work" : ""}`}>{c.holiday.work ? "班" : "休"}</span>}
              <span className="al-day">{c.day}</span>
              <span className={`al-label ${c.labelKind}`}>{c.label}</span>
              <span className="al-marks">
                {c.huangdao && <i className="hd" title="黄道日" />}
                {marks.map((m) => (
                  <i key={m} className={m} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="al-legend hint">
        <span><i className="hd" />黄道日</span>
        <span><i className="fo" />佛教</span>
        <span><i className="dao" />道教</span>
        <span><i className="ru" />儒家</span>
        <span>休/班：法定假日与调休</span>
      </p>

      <Detail d={detail} onPick={onPick} />

      <h2>择日</h2>
      <div className="al-find">
        <label className="field">
          要做的事
          <select
            value={activity}
            onChange={(e) => {
              setActivity(e.target.value);
              setSearching(true);
            }}
          >
            {ACTIVITIES.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="field">
          范围
          <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
            {[30, 90, 180, 365].map((n) => (
              <option key={n} value={n}>
                今天起 {n} 天
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={onlyHuangdao} onChange={(e) => setOnlyHuangdao(e.target.checked)} />
          只看黄道日
        </label>
        <button type="button" onClick={() => setSearching(true)}>
          查找吉日
        </button>
      </div>
      {searching && (
        <>
          <p className="hint">
            {found.length ? `共 ${found.length} 天宜${activity}且不忌：` : `这段时间没有宜${activity}${onlyHuangdao ? "的黄道日" : "的日子"}。`}
          </p>
          <ul className="al-found">
            {found.map((g) => (
              <li key={g.date}>
                <button type="button" className="link" onClick={() => pick(g.date)}>
                  {g.date} {g.week}
                </button>{" "}
                农历{g.lunar} · {g.tianShen}
                {g.huangdao ? "黄道" : "黑道"} · {g.zhiXing}日 · 冲{g.chong}
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="hint">
        宜忌、黄道黑道、建除、星宿、神煞、方位、时辰吉凶与节日数据均来自开源历法库 lunar-javascript（老黄历），本站未作改动。
        佛教节日取其“佛教纪念日”表；道教节日取其道教节日表中的主要圣诞，其余神诞、会日收在“其他神诞、会日”里；儒家取其所收至圣先师孔子诞辰（八月廿七、冬月初四两说）与讳辰（二月十八）。
        法定假日数据随库更新，较远的年份可能没有。择日为“宜”中有此事且“忌”中没有。以上为传统民俗参考。
      </p>
    </section>
  );
}
