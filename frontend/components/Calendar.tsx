"use client";

import { Fragment, useState, type ReactNode } from "react";
import {
  ACTIVITIES,
  dayDetail,
  findDays,
  monthCells,
  shortSaint,
  todayIso,
  yijiLabel,
  type DayCell,
  type DayDetail,
  type GoodDay,
} from "@/lib/almanac";
import { useAlmanac } from "@/lib/almanacSource";
import { spiritFallback, tipFor } from "@/lib/almanacTips";
import Tip from "./Tip";
import { RELIGION_LABEL, notesForDay, type FestivalNote, type Religion } from "@/lib/festivals";
import { useApi } from "@/lib/useApi";
import { useLang } from "@/lib/i18n";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];
const WEEK_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekdayEn = (iso: string) => WEEK_EN[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];

function useI18n() {
  const en = useLang() === "en";
  return { en, t: (zh: string, e: string) => (en ? e : zh) };
}
const YEARS = Array.from({ length: 201 }, (_, i) => 1900 + i);

function Chips({ items, kind, tip }: { items: string[]; kind?: string; tip?: (x: string) => string | undefined }) {
  return (
    <span className="al-chips">
      {items.map((x) => (
        <span key={x} className={`al-chip ${kind ?? ""}`}>
          <Tip text={tip?.(x)}>{x}</Tip>
        </span>
      ))}
    </span>
  );
}

/** 概念标签：点或悬停看解释 */
function Concept({ term, children }: { term: string; children: ReactNode }) {
  const { en } = useI18n();
  return <Tip text={tipFor("concept", term, en)}>{children}</Tip>;
}

/** 一串宜忌事项，每项可看解释 */
function Acts({ items }: { items: string[] }) {
  const { en } = useI18n();
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={x}>
          {i > 0 && (en ? ", " : " ")}
          <Tip text={tipFor("activity", x, en)}>{yijiLabel(x, en)}</Tip>
        </Fragment>
      ))}
    </>
  );
}

/** 一串吉神或凶煞，每项可看解释 */
function Spirits({ items, lucky }: { items: string[]; lucky: boolean }) {
  const { en } = useI18n();
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={x}>
          {i > 0 && " "}
          <Tip text={x === "无" ? undefined : (tipFor("spirit", x, en) ?? spiritFallback(lucky, x, en))}>{x}</Tip>
        </Fragment>
      ))}
    </>
  );
}

const SAINT_KEY: Record<string, string> = { fo: "佛教", dao: "道教", ru: "儒家", other: "其他宗教" };

/** 管理员写的节日资料；取不到（断网、未登录）时为空，万年历照常 */
function useFestivalNotes(): FestivalNote[] {
  return useApi<{ festivals: FestivalNote[] }>("/api/festivals").data?.festivals ?? [];
}

const short = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n)}…` : s);

function Detail({ d, notes, onPick }: { d: DayDetail; notes: FestivalNote[]; onPick: (time: string) => void }) {
  const { en, t } = useI18n();
  const f = d.festivals;
  // 管理员写过资料的节日：同名的附上资料，按农历日期加进来的放进对应宗教一栏
  const dayNotes = notesForDay(d.date, [...f.common, ...f.other, ...f.buddhist, ...f.buddhistAll, ...f.taoist, ...f.taoistAll, ...f.confucian], notes);
  const noteOf = (name: string) => dayNotes.find((n) => n.name === name);
  const withNotes = (r: Religion, list: string[]) => [
    ...list,
    ...dayNotes.filter((n) => n.religion === r && !list.includes(n.name)).map((n) => n.name),
  ];
  const saints: [string, string[], string][] = [
    [t("佛教", "Buddhist"), withNotes("buddhist", f.buddhist), "fo"],
    [t("道教", "Taoist"), withNotes("taoist", f.taoist), "dao"],
    [t("儒家", "Confucian"), withNotes("confucian", f.confucian), "ru"],
    [t("其他宗教", "Other religions"), withNotes("other", []).filter((x) => !f.common.includes(x) && !f.other.includes(x)), "other"],
  ];
  const shown = saints.flatMap(([, x]) => x);
  const extraBuddhist = f.buddhistAll.filter((x) => !shown.includes(x));
  const extraTaoist = f.taoistAll.filter((x) => !shown.includes(x));
  const noteTip = (x: string) => {
    const n = noteOf(x);
    return n ? short(n.intro || n.ritual) : undefined;
  };

  return (
    <article className="al-detail" aria-label={t(`${d.date} 黄历`, `${d.date} almanac`)}>
      <header className="al-head">
        <div className="al-big">{Number(d.date.slice(8))}</div>
        <div>
          <p className="al-date">
            {d.date} {en ? weekdayEn(d.date) : d.week}{" "}
            {d.holiday && (
              <span className={`al-hol ${d.holiday.work ? "work" : ""}`}>
                <Concept term={d.holiday.work ? "班" : "休"}>{d.holiday.work ? t("班", "work") : t("休", "off")}</Concept>
              </span>
            )}
          </p>
          <p className="al-lunar">
            <Concept term="农历">{t("农历", "Lunar")}</Concept>
            {en && " "}
            {d.lunarText.slice(d.lunarText.indexOf("年") + 1)}
          </p>
          <p className="hint">
            <Concept term="干支">
              {d.ganzhi.year}年 {d.ganzhi.month}月 {d.ganzhi.day}日
            </Concept>{" "}
            · <Concept term="生肖">{t("属", "zodiac ")}{d.shengXiao}</Concept> · <Concept term="纳音">{d.naYin}</Concept>
          </p>
          <p className="hint">
            <Concept term="佛历">{d.fotoYear}</Concept> · <Concept term="道历">{d.taoYear}</Concept> · {d.xingZuo}
          </p>
        </div>
      </header>

      <p className="al-shen">
        <span className={`al-badge ${d.huangdao ? "good" : "bad"}`}>
          <Tip text={`${tipFor("tianShen", d.tianShen, en) ?? ""} ${tipFor("concept", d.huangdao ? "黄道" : "黑道", en)}`}>
            {d.tianShen}
            {d.huangdao ? t("黄道", "黄道 auspicious") : t("黑道", "黑道 inauspicious")}
          </Tip>
        </span>
        <span>
          <Tip text={`${tipFor("zhiXing", d.zhiXing, en)} ${tipFor("concept", "值星", en)}`}>{d.zhiXing}日</Tip>
        </span>
        <span>
          <Tip text={tipFor("xiu", d.xiu.name, en, d.xiu.luck)}>
            {d.xiu.name}（{d.xiu.luck}）
          </Tip>
        </span>
        <span>
          <Tip text={`${tipFor("festival", d.term || d.nextTerm.name, en)} ${tipFor("concept", "节气", en)}`}>
            {d.term
              ? t(`今日${d.term}`, `solar term ${d.term} today`)
              : t(`距${d.nextTerm.name}${d.nextTerm.days}天`, `${d.nextTerm.days} day${d.nextTerm.days === 1 ? "" : "s"} to ${d.nextTerm.name}`)}
          </Tip>
        </span>
      </p>

      <div className="al-yiji">
        <section className="yi">
          <h4>
            <Concept term="宜">宜</Concept>
          </h4>
          <p>
            <Acts items={d.yi} />
          </p>
        </section>
        <section className="ji">
          <h4>
            <Concept term="忌">忌</Concept>
          </h4>
          <p>
            <Acts items={d.ji} />
          </p>
        </section>
      </div>

      {(f.common.length > 0 || f.other.length > 0 || saints.some(([, x]) => x.length) || d.zhai.length > 0 || d.holiday) && (
        <dl className="al-fest">
          {(f.common.length > 0 || d.holiday) && (
            <div>
              <dt>{t("节日", "Festivals")}</dt>
              <dd>
                <Chips
                  items={[...new Set([...f.common, ...(d.holiday && !d.holiday.work ? [d.holiday.name] : [])])]}
                  tip={(x) => tipFor("festival", x, en)}
                />
                {d.holiday?.work && <span className="hint">{t(`（${d.holiday.name}调休上班）`, ` (make-up workday for ${d.holiday.name})`)}</span>}
              </dd>
            </div>
          )}
          {saints.map(
            ([label, items, kind]) =>
              items.length > 0 && (
                <div key={label}>
                  <dt>
                    <Concept term={SAINT_KEY[kind]}>{label}</Concept>
                  </dt>
                  <dd>
                    <Chips items={items} kind={kind} tip={noteTip} />
                  </dd>
                </div>
              ),
          )}
          {d.zhai.length > 0 && (
            <div>
              <dt>
                <Concept term="斋日">{t("斋日", "Fast days")}</Concept>
              </dt>
              <dd>
                <Chips items={d.zhai} tip={(x) => tipFor("zhai", x, en)} />
              </dd>
            </div>
          )}
          {f.other.length > 0 && (
            <div>
              <dt>
                <Concept term="民俗">{t("民俗", "Folk")}</Concept>
              </dt>
              <dd>
                <Chips items={f.other} tip={(x) => tipFor("festival", x, en) ?? tipFor("concept", "民俗", en)} />
              </dd>
            </div>
          )}
        </dl>
      )}
      {(extraBuddhist.length > 0 || extraTaoist.length > 0) && (
        <details className="al-more">
          <summary>
            {t("其他神诞、会日", "Other saints' days")} ({extraBuddhist.length + extraTaoist.length})
          </summary>
          {extraBuddhist.length > 0 && <p>{t("佛历：", "Buddhist: ")}{extraBuddhist.join("、")}</p>}
          {extraTaoist.length > 0 && <p>{t("道历：", "Taoist: ")}{extraTaoist.join("、")}</p>}
        </details>
      )}
      {dayNotes.length > 0 && (
        <section className="al-notes" aria-label={t("节日介绍", "About today's festivals")}>
          {dayNotes.map((n) => (
            <article key={n.id}>
              <h4>
                {n.name} <span className="hint">{t(RELIGION_LABEL[n.religion][0], RELIGION_LABEL[n.religion][1])}</span>
              </h4>
              {n.intro && <p>{n.intro}</p>}
              {n.ritual && (
                <p>
                  <b>{t("仪轨：", "Rituals: ")}</b>
                  {n.ritual}
                </p>
              )}
            </article>
          ))}
        </section>
      )}

      <dl className="al-info">
        <div>
          <dt>
            <Concept term="冲煞">{t("冲煞", "Clash")}</Concept>
          </dt>
          <dd>
            冲{d.chong} 煞{d.sha}
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="彭祖百忌">{t("彭祖百忌", "Peng Zu taboos")}</Concept>
          </dt>
          <dd>
            {d.pengZu[0]}　{d.pengZu[1]}
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="吉神">{t("吉神宜趋", "Lucky spirits")}</Concept>
          </dt>
          <dd>
            <Spirits items={d.jiShen} lucky />
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="凶煞">{t("凶煞宜忌", "Baleful spirits")}</Concept>
          </dt>
          <dd>
            <Spirits items={d.xiongSha} lucky={false} />
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="方位">{t("方位", "Directions")}</Concept>
          </dt>
          <dd>
            {d.positions.map((p, i) => (
              <Fragment key={p.label}>
                {i > 0 && "　"}
                <Concept term={p.label}>{p.label}</Concept>
                {p.value}
              </Fragment>
            ))}
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="胎神">{t("胎神", "Fetal spirit")}</Concept>
          </dt>
          <dd>{d.taiShen}</dd>
        </div>
      </dl>

      <h4>
        <Concept term="时辰">{t("时辰吉凶", "Hours")}</Concept>
      </h4>
      <div className="al-hours">
        {d.hours.map((h) => (
          <details key={h.name} className={h.lucky ? "good" : "bad"}>
            <summary>
              <b>{h.name}</b>
              <span className="hint">{h.range}</span>
              <span>{h.ganzhi}</span>
              <span>
                {h.tianShen}
                {h.lucky ? t("吉", "吉 good") : t("凶", "凶 bad")}
              </span>
            </summary>
            <p>
              {t("宜：", "Good for: ")}
              <Acts items={h.yi} />
              <br />
              {t("忌：", "Avoid: ")}
              <Acts items={h.ji} />
              <br />
              冲{h.chong} 煞{h.sha}
            </p>
          </details>
        ))}
      </div>
      <p>
        <button type="button" className="link" onClick={() => onPick(`${d.date}T12:00`)}>
          {t("以这一天午时起局排盘", "Cast a chart for noon on this day")}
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
  const notes = useFestivalNotes();
  const { en, t } = useI18n();

  // 默认本机计算；配置了独立万年历服务时经 /api/almanac 取（见 lib/almanacSource.ts）
  const cells =
    useAlmanac(
      `month/${view.y}/${view.m}?today=${today}`,
      () => monthCells(view.y, view.m, today),
      (b: { cells: DayCell[] }) => b.cells,
    ) ?? [];
  const detail = useAlmanac(`day/${selected}`, () => dayDetail(selected));
  const found =
    useAlmanac(
      searching
        ? `good-days?${new URLSearchParams({ activity, from: today, days: String(range), huangdao: String(onlyHuangdao) })}`
        : null,
      () => findDays(activity, today, range, onlyHuangdao),
      (b: { results: GoodDay[] }) => b.results,
    ) ?? [];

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
    <section className="almanac" aria-label={t("农历万年历", "Lunar calendar")}>
      <div className="al-nav">
        <button type="button" onClick={() => go(-1)} aria-label={t("上个月", "Previous month")}>
          ‹
        </button>
        <select value={view.y} onChange={(e) => setView({ ...view, y: Number(e.target.value) })} aria-label={t("年", "Year")}>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}{t("年", "")}
            </option>
          ))}
        </select>
        <select value={view.m} onChange={(e) => setView({ ...view, m: Number(e.target.value) })} aria-label={t("月", "Month")}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {en ? new Date(Date.UTC(2000, i, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" }) : `${i + 1}月`}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => go(1)} aria-label={t("下个月", "Next month")}>
          ›
        </button>
        <button type="button" onClick={() => pick(today)}>
          {t("今天", "Today")}
        </button>
      </div>

      <div className="al-grid" role="grid" aria-label={t(`${view.y}年${view.m}月`, `${view.y}-${String(view.m).padStart(2, "0")}`)}>
        {WEEK.map((w, i) => (
          <div key={w} className="al-week" role="columnheader">
            {en ? WEEK_EN[i] : w}
          </div>
        ))}
        {cells.map((c) => {
          // 管理员按农历日期加的节日（名字配对的已在历法库的节日里）
          const added = notesForDay(c.date, [], notes);
          const has = (r: Religion) => added.some((n) => n.religion === r);
          const marks = [
            (c.festivals.buddhist.length > 0 || has("buddhist")) && "fo",
            (c.festivals.taoist.length > 0 || has("taoist")) && "dao",
            (c.festivals.confucian.length > 0 || has("confucian")) && "ru",
          ].filter(Boolean) as string[];
          const [label, labelKind] =
            c.labelKind === "lunar" && added[0] ? [shortSaint(added[0].name), "saint"] : [c.label, c.labelKind];
          return (
            <button
              key={c.date}
              type="button"
              role="gridcell"
              aria-selected={c.date === selected}
              className={["al-cell", c.inMonth ? "" : "out", c.today ? "today" : "", c.date === selected ? "sel" : ""].join(" ")}
              onClick={() => pick(c.date)}
            >
              {c.holiday && (
                <span className={`al-hol ${c.holiday.work ? "work" : ""}`}>{c.holiday.work ? t("班", "W") : t("休", "H")}</span>
              )}
              <span className="al-day">{c.day}</span>
              <span className={`al-label ${labelKind}`}>{label}</span>
              <span className="al-marks">
                {c.huangdao && <i className="hd" title={t("黄道日", "Auspicious (黄道) day")} />}
                {marks.map((m) => (
                  <i key={m} className={m} />
                ))}
              </span>
            </button>
          );
        })}
      </div>
      <p className="al-legend hint">
        <span><i className="hd" /><Concept term="黄道">{t("黄道日", "Auspicious day")}</Concept></span>
        <span><i className="fo" /><Concept term="佛教">{t("佛教", "Buddhist")}</Concept></span>
        <span><i className="dao" /><Concept term="道教">{t("道教", "Taoist")}</Concept></span>
        <span><i className="ru" /><Concept term="儒家">{t("儒家", "Confucian")}</Concept></span>
        <span>{t("休/班：法定假日与调休", "H/W: China public holiday / make-up workday")}</span>
      </p>

      {detail && <Detail d={detail} notes={notes} onPick={onPick} />}

      <h2>{t("择日", "Pick a date")}</h2>
      <div className="al-find">
        <label className="field">
          {t("要做的事", "Activity")}
          <select
            value={activity}
            onChange={(e) => {
              setActivity(e.target.value);
              setSearching(true);
            }}
          >
            {ACTIVITIES.map((a) => (
              <option key={a} value={a}>
                {yijiLabel(a, en)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("范围", "Range")}
          <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
            {[30, 90, 180, 365].map((n) => (
              <option key={n} value={n}>
                {t(`今天起 ${n} 天`, `Next ${n} days`)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={onlyHuangdao} onChange={(e) => setOnlyHuangdao(e.target.checked)} />
          {t("只看黄道日", "Auspicious (黄道) days only")}
        </label>
        <button type="button" onClick={() => setSearching(true)}>
          {t("查找吉日", "Find good days")}
        </button>
      </div>
      <p className="hint">{tipFor("activity", activity, en)}</p>
      {searching && (
        <>
          <p className="hint">
            {found.length
              ? t(`共 ${found.length} 天宜${activity}且不忌：`, `${found.length} days good for ${yijiLabel(activity, true)} and not to avoid:`)
              : t(
                  `这段时间没有宜${activity}${onlyHuangdao ? "的黄道日" : "的日子"}。`,
                  `No ${onlyHuangdao ? "auspicious " : ""}days in this range are good for ${yijiLabel(activity, true)}.`,
                )}
          </p>
          <ul className="al-found">
            {found.map((g) => (
              <li key={g.date}>
                <button type="button" className="link" onClick={() => pick(g.date)}>
                  {g.date} {en ? weekdayEn(g.date) : g.week}
                </button>{" "}
                {t("农历", "lunar ")}
                {g.lunar} ·{" "}
                <Tip text={`${tipFor("tianShen", g.tianShen, en) ?? ""} ${tipFor("concept", g.huangdao ? "黄道" : "黑道", en)}`}>
                  {g.tianShen}
                  {g.huangdao ? "黄道" : "黑道"}
                </Tip>{" "}
                · <Tip text={tipFor("zhiXing", g.zhiXing, en)}>{g.zhiXing}日</Tip> · 冲{g.chong}
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="hint">
        {t(
          "宜忌、黄道黑道、建除、星宿、神煞、方位、时辰吉凶与节日数据均来自开源历法库 lunar-javascript（老黄历），本站未作改动。佛教节日取其“佛教纪念日”表；道教节日取其道教节日表中的主要圣诞，其余神诞、会日收在“其他神诞、会日”里；儒家取其所收至圣先师孔子诞辰（八月廿七、冬月初四两说）与讳辰（二月十八）。法定假日数据随库更新，较远的年份可能没有。择日为“宜”中有此事且“忌”中没有。以上为传统民俗参考。",
          "The almanac data (good-for and avoid lists, auspicious and inauspicious days, the twelve day officers, lunar mansions, spirits, directions, hourly luck and festivals) comes unchanged from the open-source calendar library lunar-javascript. Almanac terms stay in Chinese, with English glosses for common activities. Buddhist festivals come from its Buddhist memorial days; Taoist festivals are the main saints' days from its Taoist list, with the rest under “Other saints' days”; the Confucian days are Confucius's birthday (two traditions: 8th month 27th and 11th month 4th) and death day (2nd month 18th). Public holidays are China's and follow the library; distant years may lack them. A good date is one where the activity is in “good for” and not in “avoid”. Traditional folk custom, for reference only.",
        )}
      </p>
    </section>
  );
}
