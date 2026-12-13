"use client";

import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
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
import {
  NAYIN_EN, PENGZU_EN, POSITION_EN, SPIRIT_EN, TIANSHEN_EN, XINGZUO_EN, ZHAI_EN, ZHIXING_EN,
  chineseDigits, chongEn, directionEn, festivalEn, hourEn, lunarMonthNumber, saintShortEn, taiShenEn, xiuEn,
} from "@/lib/almanacEn";
import { spiritFallback, tipFor } from "@/lib/almanacTips";
import Tip from "./Tip";
import { RELIGION_LABEL, noteIn, notesForDay, translateFestival, type FestivalNote, type Religion } from "@/lib/festivals";
import { useApi } from "@/lib/useApi";
import { useLang, useT, type Lang } from "@/lib/i18n";
import { SOLAR_TERM_EN, ZODIAC_EN, ganzhiEn, lunarDateEn, lunarDayNumber } from "@/lib/terms";

const WEEK = ["一", "二", "三", "四", "五", "六", "日"];
const WEEK_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekdayEn = (iso: string) => WEEK_EN[(new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7];

/** 黄历名目：中文版原样；对照版「中文 English」；英文版只写英文。查不到英文的原样 */
const named = (lang: Lang, zh: string, en: string | undefined) =>
  !en || lang === "zh" ? zh : lang === "en" ? en : `${zh} ${en}`;

function useI18n() {
  const lang = useLang();
  const t = useT();
  /** 一个黄历名目，见 named */
  const n = (zh: string, en: string | undefined) => named(lang, zh, en);
  return { lang, en: lang === "en", t, n };
}
const YEARS = Array.from({ length: 201 }, (_, i) => 1900 + i);

function Chips({ items, kind, tip, label }: { items: string[]; kind?: string; tip?: (x: string) => string | undefined; label: (x: string) => string }) {
  return (
    <span className="al-chips">
      {items.map((x) => (
        <span key={x} className={`al-chip ${kind ?? ""}`}>
          <Tip text={tip?.(x)}>{label(x)}</Tip>
        </span>
      ))}
    </span>
  );
}

/** 概念标签：点或悬停看解释 */
function Concept({ term, children }: { term: string; children: ReactNode }) {
  const { lang } = useI18n();
  return <Tip text={tipFor("concept", term, lang)}>{children}</Tip>;
}

/** 一串宜忌事项，每项可看解释 */
function Acts({ items }: { items: string[] }) {
  const { lang } = useI18n();
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={x}>
          <span className="nowrap">
            <Tip text={tipFor("activity", x, lang)}>{yijiLabel(x, lang)}</Tip>
            {i < items.length - 1 && lang !== "zh" && ","}
          </span>
          {i < items.length - 1 && " "}
        </Fragment>
      ))}
    </>
  );
}

/** 一串吉神或凶煞，每项可看解释 */
function Spirits({ items, lucky }: { items: string[]; lucky: boolean }) {
  const { lang, n } = useI18n();
  return (
    <>
      {items.map((x, i) => (
        <Fragment key={x}>
          <span className="nowrap">
            <Tip text={x === "无" ? undefined : (tipFor("spirit", x, lang) ?? spiritFallback(lucky, x, lang))}>{n(x, SPIRIT_EN[x])}</Tip>
            {i < items.length - 1 && lang !== "zh" && ","}
          </span>
          {i < items.length - 1 && " "}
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

const tried = new Set<string>(); // 这次打开页面已请求翻译过的资料，每条只试一次

/** 英文、对照版里还没英文的资料：请服务器当场翻译，译好用 onDone 换上。返回翻译失败的资料 id */
function useTranslateNotes(notes: FestivalNote[], lang: Lang, onDone: (note: FestivalNote) => void): Set<string> {
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const key = lang === "zh" ? "" : notes.filter((x) => noteIn(x, lang).untranslated && !tried.has(x.id)).map((x) => x.id).join(",");
  useEffect(() => {
    for (const id of key ? key.split(",") : []) {
      tried.add(id);
      translateFestival(id)
        .then((r) => onDone(r.festival))
        .catch(() => setFailed((s) => new Set(s).add(id)));
    }
  }, [key, onDone]);
  return failed;
}

const short = (s: string | undefined, n = 160) => (!s ? "" : s.length > n ? `${s.slice(0, n)}…` : s);

/** 冲煞：冲(甲子)鼠 煞北 → Clash Rat (Jia-Zi), sha north */
function clashText(lang: Lang, chong: string, sha: string) {
  const zh = `冲${chong} 煞${sha}`;
  const en = `clash ${chongEn(chong)}, sha ${directionEn(sha)}`;
  return lang === "zh" ? zh : lang === "en" ? en.replace(/^c/, "C") : `${zh}（${en}）`;
}

/** 黄道 / 黑道 */
const dayKind = (lang: Lang, huangdao: boolean) => named(lang, huangdao ? "黄道" : "黑道", huangdao ? "auspicious" : "inauspicious");

type DetailProps = { d: DayDetail; notes: FestivalNote[]; onPick: (time: string) => void; onEnglish: (note: FestivalNote) => void };

function Detail({ d, notes, onPick, onEnglish }: DetailProps) {
  const { lang, en, t, n } = useI18n();
  const f = d.festivals;
  // 管理员写过资料的节日：同名的附上资料，按农历日期加进来的放进对应宗教一栏
  const dayNotes = notesForDay(d.date, [...f.common, ...f.other, ...f.buddhist, ...f.buddhistAll, ...f.taoist, ...f.taoistAll, ...f.confucian], notes);
  const noteOf = (name: string) => dayNotes.find((x) => x.name === name);
  const failed = useTranslateNotes(dayNotes, lang, onEnglish);
  const withNotes = (r: Religion, list: string[]) => [
    ...list,
    ...dayNotes.filter((x) => x.religion === r && !list.includes(x.name)).map((x) => x.name),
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
    const note = noteOf(x);
    if (!note) return undefined;
    const text = noteIn(note, lang);
    return short(text.intro || text.ritual, lang === "bi" ? 320 : 160);
  };
  /** 节日名：管理员写了英文名的用它，否则查表 */
  const festName = (x: string) => n(x, noteOf(x)?.name_en || festivalEn(x));
  const lunarDay = d.lunarText.slice(d.lunarText.indexOf("年") + 1);
  const { year, month, day } = d.ganzhi;

  return (
    <article className="al-detail" aria-label={t(`${d.date} 黄历`, `${d.date} almanac`)}>
      <header className="al-head">
        <div className="al-big">{Number(d.date.slice(8))}</div>
        <div>
          <p className="al-date">
            {d.date} {n(d.week, weekdayEn(d.date))}{" "}
            {d.holiday && (
              <span className={`al-hol ${d.holiday.work ? "work" : ""}`}>
                <Concept term={d.holiday.work ? "班" : "休"}>{d.holiday.work ? t("班", "work") : t("休", "off")}</Concept>
              </span>
            )}
          </p>
          <p className="al-lunar">
            <Concept term="农历">{t("农历", "Lunar")}</Concept> {n(lunarDay, lunarDateEn(lunarDay))}
          </p>
          <p className="hint">
            <Concept term="干支">
              {en
                ? `${ganzhiEn(year)} year, ${ganzhiEn(month)} month, ${ganzhiEn(day)} day`
                : `${year}年 ${month}月 ${day}日${lang === "bi" ? ` (${ganzhiEn(year)}, ${ganzhiEn(month)}, ${ganzhiEn(day)})` : ""}`}
            </Concept>{" "}
            · <Concept term="生肖">{t("属", "zodiac ")}{n(d.shengXiao, ZODIAC_EN[d.shengXiao])}</Concept> ·{" "}
            <Concept term="纳音">{n(d.naYin, NAYIN_EN[d.naYin])}</Concept>
          </p>
          <p className="hint">
            <Concept term="佛历">{n(d.fotoYear, `Buddhist era ${chineseDigits(d.fotoYear.replace(/^佛历|年$/g, ""))}`)}</Concept> ·{" "}
            <Concept term="道历">{n(d.taoYear, `Taoist era ${chineseDigits(d.taoYear.replace(/^道历|年$/g, ""))}`)}</Concept> ·{" "}
            {n(d.xingZuo, XINGZUO_EN[d.xingZuo])}
          </p>
        </div>
      </header>

      <p className="al-shen">
        <span className={`al-badge ${d.huangdao ? "good" : "bad"}`}>
          <Tip text={`${tipFor("tianShen", d.tianShen, lang) ?? ""} ${tipFor("concept", d.huangdao ? "黄道" : "黑道", lang)}`}>
            {n(d.tianShen, TIANSHEN_EN[d.tianShen])} {dayKind(lang, d.huangdao)}
          </Tip>
        </span>
        <span>
          <Tip text={`${tipFor("zhiXing", d.zhiXing, lang)} ${tipFor("concept", "值星", lang)}`}>
            {n(`${d.zhiXing}日`, ZHIXING_EN[d.zhiXing] && `${ZHIXING_EN[d.zhiXing]} day`)}
          </Tip>
        </span>
        <span>
          <Tip text={tipFor("xiu", d.xiu.name, lang, d.xiu.luck)}>
            {n(`${d.xiu.name}（${d.xiu.luck}）`, `${xiuEn(d.xiu.name)} (${d.xiu.luck === "吉" ? "lucky" : "unlucky"})`)}
          </Tip>
        </span>
        <span>
          <Tip text={`${tipFor("festival", d.term || d.nextTerm.name, lang)} ${tipFor("concept", "节气", lang)}`}>
            {d.term
              ? t(`今日${d.term}`, `${SOLAR_TERM_EN[d.term]} today`)
              : t(
                  `距${d.nextTerm.name}${d.nextTerm.days}天`,
                  `${d.nextTerm.days} day${d.nextTerm.days === 1 ? "" : "s"} to ${SOLAR_TERM_EN[d.nextTerm.name] ?? d.nextTerm.name}`,
                )}
          </Tip>
        </span>
      </p>

      <div className="al-yiji">
        <section className="yi">
          <h4>
            <Concept term="宜">{en ? "Good" : "宜"}</Concept>
          </h4>
          <p>
            <Acts items={d.yi} />
          </p>
        </section>
        <section className="ji">
          <h4>
            <Concept term="忌">{en ? "Avoid" : "忌"}</Concept>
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
                  tip={(x) => tipFor("festival", x, lang)}
                  label={festName}
                />
                {d.holiday?.work && (
                  <span className="hint">
                    {t(`（${d.holiday.name}调休上班）`, ` (make-up workday for ${festivalEn(d.holiday.name) ?? d.holiday.name})`)}
                  </span>
                )}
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
                    <Chips items={items} kind={kind} tip={noteTip} label={festName} />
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
                <Chips items={d.zhai} tip={(x) => tipFor("zhai", x, lang)} label={(x) => n(x, ZHAI_EN[x])} />
              </dd>
            </div>
          )}
          {f.other.length > 0 && (
            <div>
              <dt>
                <Concept term="民俗">{t("民俗", "Folk")}</Concept>
              </dt>
              <dd>
                <Chips items={f.other} tip={(x) => tipFor("festival", x, lang) ?? tipFor("concept", "民俗", lang)} label={festName} />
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
          {extraBuddhist.length > 0 && <p>{t("佛历：", "Buddhist: ")}{extraBuddhist.map(festName).join(lang === "zh" ? "、" : "; ")}</p>}
          {extraTaoist.length > 0 && <p>{t("道历：", "Taoist: ")}{extraTaoist.map(festName).join(lang === "zh" ? "、" : "; ")}</p>}
        </details>
      )}
      {dayNotes.length > 0 && (
        <section className="al-notes" aria-label={t("节日介绍", "About today's festivals")}>
          {dayNotes.map((note) => {
            const text = noteIn(note, lang);
            return (
              <article key={note.id}>
                <h4>
                  {text.name} <span className="hint">{t(RELIGION_LABEL[note.religion][0], RELIGION_LABEL[note.religion][1])}</span>
                </h4>
                {text.intro && <p>{text.intro}</p>}
                {text.ritual && (
                  <p>
                    <b>{t("仪轨：", "Rituals: ")}</b>
                    {text.ritual}
                  </p>
                )}
                {text.untranslated && (
                  <p className="hint">
                    {failed.has(note.id)
                      ? t("英文说明暂时还没有。", "The English description isn't available yet.")
                      : t("英文说明正在翻译，请稍候……", "The English description is being translated…")}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}

      <dl className="al-info">
        <div>
          <dt>
            <Concept term="冲煞">{t("冲煞", "Clash")}</Concept>
          </dt>
          <dd>{clashText(lang, d.chong, d.sha)}</dd>
        </div>
        <div>
          <dt>
            <Concept term="彭祖百忌">{t("彭祖百忌", "Peng Zu taboos")}</Concept>
          </dt>
          <dd>
            {lang === "zh" ? (
              `${d.pengZu[0]}　${d.pengZu[1]}`
            ) : (
              <>
                {n(d.pengZu[0], PENGZU_EN[d.pengZu[0]])}
                <br />
                {n(d.pengZu[1], PENGZU_EN[d.pengZu[1]])}
              </>
            )}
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
                {i > 0 && (lang === "zh" ? "　" : "; ")}
                <Concept term={p.label}>{n(p.label, POSITION_EN[p.label])}</Concept>
                {lang === "zh" ? p.value : `: ${n(p.value, directionEn(p.value))}`}
              </Fragment>
            ))}
          </dd>
        </div>
        <div>
          <dt>
            <Concept term="胎神">{t("胎神", "Fetal spirit")}</Concept>
          </dt>
          <dd>{n(d.taiShen, taiShenEn(d.taiShen))}</dd>
        </div>
      </dl>

      <h4>
        <Concept term="时辰">{t("时辰吉凶", "Hours")}</Concept>
      </h4>
      <div className="al-hours">
        {d.hours.map((h) => (
          <details key={h.name} className={h.lucky ? "good" : "bad"}>
            <summary>
              <b>{n(h.name, hourEn(h.name))}</b>
              <span className="hint">{h.range}</span>
              <span>{n(h.ganzhi, ganzhiEn(h.ganzhi))}</span>
              <span>
                {n(h.tianShen, TIANSHEN_EN[h.tianShen])} {n(h.lucky ? "吉" : "凶", h.lucky ? "good" : "bad")}
              </span>
            </summary>
            <p>
              {t("宜：", "Good for: ")}
              <Acts items={h.yi} />
              <br />
              {t("忌：", "Avoid: ")}
              <Acts items={h.ji} />
              <br />
              {clashText(lang, h.chong, h.sha)}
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

/** 格子里的第二行：中文版、对照版写中文（格子小），英文版写英文 */
function cellLabel(c: DayCell, lang: Lang, added: FestivalNote | undefined): [string, string] {
  if (c.labelKind === "lunar" && added) {
    return [lang === "en" ? (added.name_en || saintShortEn(added.name) || added.name) : shortSaint(added.name), "saint"];
  }
  if (lang !== "en") return [c.label, c.labelKind];
  const f = c.festivals;
  switch (c.labelKind) {
    case "festival":
      return [festivalEn(c.label) ?? c.label, c.labelKind];
    case "term":
      return [SOLAR_TERM_EN[c.label] ?? c.label, c.labelKind];
    case "saint": {
      const saint = f.buddhist[0] ?? f.taoist[0] ?? f.confucian[0];
      return [(saint && saintShortEn(saint)) ?? c.label, c.labelKind];
    }
    default: {
      // 初一写月份（Mo 4、Leap 4），其余写农历日
      if (c.label.endsWith("月")) {
        const m = lunarMonthNumber(c.label);
        return [`${c.label.startsWith("闰") ? "Leap" : "Mo"} ${m ?? ""}`, c.labelKind];
      }
      return [String(lunarDayNumber(c.label) ?? c.label), c.labelKind];
    }
  }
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
  const loaded = useFestivalNotes();
  // 当场译好的资料替换列表里的旧版
  const [english, setEnglish] = useState<Record<string, FestivalNote>>({});
  const onEnglish = useCallback((note: FestivalNote) => setEnglish((e) => ({ ...e, [note.id]: note })), []);
  const notes = loaded.map((x) => english[x.id] ?? x);
  const { lang, en, t, n } = useI18n();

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
    const d = new Date(Date.UTC(view.y, view.m - 1 + delta, 1));
    const y = d.getUTCFullYear();
    if (y >= 1900 && y <= 2100) setView({ y, m: d.getUTCMonth() + 1 });
  };
  const pick = (iso: string) => {
    setSelected(iso);
    setView({ y: Number(iso.slice(0, 4)), m: Number(iso.slice(5, 7)) });
  };
  const activityEn = yijiLabel(activity, "en");

  return (
    <section className="almanac" aria-label={t("农历万年历", "Lunar calendar")}>
      <div className="al-nav">
        <button type="button" onClick={() => go(-1)} aria-label={t("上个月", "Previous month")}>
          ‹
        </button>
        <select value={view.y} onChange={(e) => setView({ ...view, y: Number(e.target.value) })} aria-label={t("年", "Year")}>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
              {lang === "zh" ? "年" : ""}
            </option>
          ))}
        </select>
        <select value={view.m} onChange={(e) => setView({ ...view, m: Number(e.target.value) })} aria-label={t("月", "Month")}>
          {Array.from({ length: 12 }, (_, i) => (
            <option key={i} value={i + 1}>
              {lang === "zh" ? `${i + 1}月` : new Date(Date.UTC(2000, i, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" })}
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
          const has = (r: Religion) => added.some((x) => x.religion === r);
          const marks = [
            (c.festivals.buddhist.length > 0 || has("buddhist")) && "fo",
            (c.festivals.taoist.length > 0 || has("taoist")) && "dao",
            (c.festivals.confucian.length > 0 || has("confucian")) && "ru",
          ].filter(Boolean) as string[];
          const [label, labelKind] = cellLabel(c, lang, added[0]);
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
                <span className={`al-hol ${c.holiday.work ? "work" : ""}`}>{c.holiday.work ? (en ? "W" : "班") : en ? "H" : "休"}</span>
              )}
              <span className="al-day">{c.day}</span>
              <span className={`al-label ${labelKind}`}>{label}</span>
              <span className="al-marks">
                {c.huangdao && <i className="hd" title={t("黄道日", "Auspicious day")} />}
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
        <span>{en ? "H/W: China public holiday / make-up workday" : t("休/班：法定假日与调休", "public holiday / make-up workday")}</span>
      </p>

      {detail && <Detail d={detail} notes={notes} onPick={onPick} onEnglish={onEnglish} />}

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
                {yijiLabel(a, lang)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {t("范围", "Range")}
          <select value={range} onChange={(e) => setRange(Number(e.target.value))}>
            {[30, 90, 180, 365].map((x) => (
              <option key={x} value={x}>
                {t(`今天起 ${x} 天`, `Next ${x} days`)}
              </option>
            ))}
          </select>
        </label>
        <label className="check">
          <input type="checkbox" checked={onlyHuangdao} onChange={(e) => setOnlyHuangdao(e.target.checked)} />
          {t("只看黄道日", "Auspicious days only")}
        </label>
        <button type="button" onClick={() => setSearching(true)}>
          {t("查找吉日", "Find good days")}
        </button>
      </div>
      <p className="hint">{tipFor("activity", activity, lang)}</p>
      {searching && (
        <>
          <p className="hint">
            {found.length
              ? t(`共 ${found.length} 天宜${activity}且不忌：`, `${found.length} days good for ${activityEn} and not to avoid:`)
              : t(
                  `这段时间没有宜${activity}${onlyHuangdao ? "的黄道日" : "的日子"}。`,
                  `No ${onlyHuangdao ? "auspicious " : ""}days in this range are good for ${activityEn}.`,
                )}
          </p>
          <ul className="al-found">
            {found.map((g) => (
              <li key={g.date}>
                <button type="button" className="link" onClick={() => pick(g.date)}>
                  {g.date} {n(g.week, weekdayEn(g.date))}
                </button>{" "}
                {t("农历", "lunar")} {n(g.lunar, lunarDateEn(g.lunar))} ·{" "}
                <Tip text={`${tipFor("tianShen", g.tianShen, lang) ?? ""} ${tipFor("concept", g.huangdao ? "黄道" : "黑道", lang)}`}>
                  {n(g.tianShen, TIANSHEN_EN[g.tianShen])} {dayKind(lang, g.huangdao)}
                </Tip>{" "}
                · <Tip text={tipFor("zhiXing", g.zhiXing, lang)}>{n(`${g.zhiXing}日`, ZHIXING_EN[g.zhiXing] && `${ZHIXING_EN[g.zhiXing]} day`)}</Tip> ·{" "}
                {lang === "zh" ? `冲${g.chong}` : `${lang === "bi" ? `冲${g.chong} ` : ""}clash ${chongEn(g.chong)}`}
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="hint">
        {t(
          "宜忌、黄道黑道、建除、星宿、神煞、方位、时辰吉凶与节日数据均来自开源历法库 lunar-javascript（老黄历），本站未作改动。佛教节日取其“佛教纪念日”表；道教节日取其道教节日表中的主要圣诞，其余神诞、会日收在“其他神诞、会日”里；儒家取其所收至圣先师孔子诞辰（八月廿七、冬月初四两说）与讳辰（二月十八）。法定假日数据随库更新，较远的年份可能没有。择日为“宜”中有此事且“忌”中没有。以上为传统民俗参考。",
          "The almanac data (good-for and avoid lists, auspicious and inauspicious days, the twelve day officers, lunar mansions, spirits, directions, hourly luck and festivals) comes unchanged from the open-source calendar library lunar-javascript. The English names are this site's translations; many spirit names are literal renderings. Buddhist festivals come from its Buddhist memorial days; Taoist festivals are the main saints' days from its Taoist list, with the rest under “Other saints' days”; the Confucian days are Confucius's birthday (two traditions: 8th month 27th and 11th month 4th) and death day (2nd month 18th). Public holidays are China's and follow the library; distant years may lack them. A good date is one where the activity is in “good for” and not in “avoid”. Traditional folk custom, for reference only.",
        )}
      </p>
    </section>
  );
}
