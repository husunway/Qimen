"use client";

import { Fragment, useEffect, useMemo, useState, type FormEvent } from "react";
import { knownSaintDays, type SaintDay } from "@/lib/almanac";
import { festivalEn } from "@/lib/almanacEn";
import {
  NO_TEXTS, RELIGIONS, RELIGION_LABEL, adminFestivals, createFestival, deleteFestival, festivalAI, missingEnglish, noteIn,
  updateFestival, type FestivalInput, type FestivalNote, type NoteTexts, type Religion,
} from "@/lib/festivals";
import { useLang, useT, type Lang } from "@/lib/i18n";

const EMPTY: FestivalInput = { name: "", religion: "other", month: null, day: null, ...NO_TEXTS };
const LUNAR_MONTH = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
const LUNAR_DAY = (d: number) =>
  d === 10 ? "初十" : d === 20 ? "二十" : d === 30 ? "三十" : `${["初", "十", "廿"][Math.floor(d / 10)]}${"一二三四五六七八九"[(d % 10) - 1]}`;
export const lunarDateText = (month: number | null, day: number | null) =>
  month && day ? `${LUNAR_MONTH[month - 1]}月${LUNAR_DAY(day)}` : "";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const monthName = (m: number, lang: Lang) =>
  lang === "zh" ? `${LUNAR_MONTH[m - 1]}月` : lang === "en" ? `${ordinal(m)} month` : `${LUNAR_MONTH[m - 1]}月 ${ordinal(m)} month`;
/** 农历日期：四月初八 / 4th month, day 8 */
const dateLabel = (month: number, day: number, lang: Lang) =>
  lang === "zh" ? lunarDateText(month, day) : lang === "en" ? `${ordinal(month)} month, day ${day}` : `${lunarDateText(month, day)} (${month}/${day})`;

/** 节日的日期：有几说时列出，太多就写“等 n 天” */
function datesText(k: SaintDay, lang: Lang): string {
  const list = k.dates.map((d) => dateLabel(d.month, d.day, lang));
  const sep = lang === "zh" ? "、" : "; ";
  if (list.length <= 3) return list.join(sep);
  return lang === "zh" ? `${list.slice(0, 2).join(sep)} 等 ${list.length} 天` : `${list.slice(0, 2).join(sep)} and ${list.length - 2} more`;
}

const same = (a: NoteTexts, b: NoteTexts) => (Object.keys(NO_TEXTS) as (keyof NoteTexts)[]).every((k) => a[k].trim() === b[k].trim());

/** AI 起草（预填，中英文一起）、校对、翻译成英文：只改输入框里的文字，管理员检查后自己保存；可撤销 */
function AITools({
  name, religion, dates, value, onChange,
}: { name: string; religion: Religion; dates: string; value: NoteTexts; onChange: (v: NoteTexts) => void }) {
  const t = useT();
  const [busy, setBusy] = useState<"draft" | "polish" | "translate" | null>(null);
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null);
  const [undo, setUndo] = useState<NoteTexts | null>(null);
  const empty = Object.values(value).every((x) => !x.trim());
  const hasChinese = !!(value.intro.trim() || value.ritual.trim());

  async function go(mode: "draft" | "polish" | "translate") {
    if (mode === "draft" && !empty && !confirm(t("AI 会以现有文字为基础重写中英文资料，可以撤销。继续？", "The AI will rewrite the Chinese and English text based on what's there. You can undo. Continue?")))
      return;
    // 英文都填了还要翻译：先清空英文再译
    const allEnglish = (!value.intro || value.intro_en) && (!value.ritual || value.ritual_en) && value.name_en;
    if (mode === "translate" && allEnglish && !confirm(t("英文已经填了，重新从中文翻译？可以撤销。", "The English is already filled in. Translate again from the Chinese? You can undo.")))
      return;
    const input = mode === "translate" && allEnglish ? { ...value, name_en: "", intro_en: "", ritual_en: "" } : value;
    setBusy(mode);
    setNote(null);
    try {
      const out = await festivalAI({ mode, name: name.trim(), religion, dates, ...input });
      if (mode === "polish" && same(out, value)) {
        setNote({ text: t("AI 没有发现需要改的地方。", "The AI found nothing to fix."), error: false });
        return;
      }
      setUndo(value);
      onChange(out);
      setNote({
        text: {
          draft: t("AI 草稿（中英文）已填入，请核对内容是否准确，再保存。", "The AI draft (Chinese and English) is filled in. Check it's accurate before saving."),
          polish: t("AI 已校对错字、语法和标点，请检查后保存。", "The AI fixed typos, grammar and punctuation. Review before saving."),
          translate: t("AI 英文译文已填入，请检查后保存。", "The AI's English translation is filled in. Review before saving."),
        }[mode],
        error: false,
      });
    } catch (e) {
      setNote({ text: (e as Error).message, error: true });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="fest-ai">
      <button type="button" className="ai" disabled={busy !== null || name.trim().length < 2} onClick={() => go("draft")}>
        {busy === "draft" ? t("AI 起草中…", "AI drafting…") : empty ? t("AI 起草", "AI draft") : t("AI 重写", "AI rewrite")}
      </button>
      <button type="button" className="ai" disabled={busy !== null || empty} onClick={() => go("polish")}>
        {busy === "polish" ? t("AI 校对中…", "AI proofreading…") : t("AI 校对", "AI proofread")}
      </button>
      <button type="button" className="ai" disabled={busy !== null || !hasChinese} onClick={() => go("translate")}>
        {busy === "translate" ? t("AI 翻译中…", "AI translating…") : t("AI 翻译成英文", "AI translate to English")}
      </button>
      {undo && (
        <button
          type="button"
          className="link"
          disabled={busy !== null}
          onClick={() => {
            onChange(undo);
            setUndo(null);
            setNote(null);
          }}
        >
          {t("撤销 AI 修改", "Undo AI changes")}
        </button>
      )}
      {note && (
        <p className={note.error ? "error" : "hint"} role={note.error ? "alert" : "status"}>
          {note.text}
        </p>
      )}
    </div>
  );
}

type Status = "all" | "filled" | "empty";
type Msg = { text: string; error: boolean; where: string } | null;

/** 管理页：列出历法库的佛、道、儒节日，逐个写简介和仪轨（中英文）；另可加历法库没有的节日 */
export default function AdminFestivals() {
  const t = useT();
  const lang = useLang();
  const [items, setItems] = useState<FestivalNote[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const known = useMemo(() => knownSaintDays(), []);
  const knownNames = useMemo(() => new Set(known.map((k) => k.name)), [known]);

  // 三教节日列表的筛选与正在编辑的一项
  const [religion, setReligion] = useState<Religion | "all">("all");
  const [majorOnly, setMajorOnly] = useState(true);
  const [status, setStatus] = useState<Status>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<NoteTexts>(NO_TEXTS);

  // 其他节日（历法库没有的）的表单
  const [form, setForm] = useState<FestivalInput>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    adminFestivals().then(
      (r) => live && setItems(r.festivals),
      (e: Error) => live && setMsg({ text: e.message, error: true, where: "top" }),
    );
    return () => {
      live = false;
    };
  }, []);

  const noteByName = useMemo(() => new Map((items ?? []).map((n) => [n.name, n])), [items]);
  const custom = (items ?? []).filter((n) => !knownNames.has(n.name));
  const lacking = (items ?? []).filter((n) => missingEnglish({ ...EMPTY, ...n }));
  /** 节日名：中文、对照、英文 */
  const nameOf = (zh: string) => {
    const en = noteByName.get(zh)?.name_en || festivalEn(zh);
    return !en || lang === "zh" ? zh : lang === "en" ? en : `${zh} ${en}`;
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = (k: SaintDay) =>
      !q || k.name.includes(q) || (noteByName.get(k.name)?.name_en || festivalEn(k.name) || "").toLowerCase().includes(q);
    return known
      .filter((k) => (religion === "all" || k.religion === religion) && (!majorOnly || k.major) && matches(k))
      .filter((k) => status === "all" || (status === "filled") === noteByName.has(k.name))
      .sort((a, b) => a.month - b.month || a.day - b.day || a.name.localeCompare(b.name, "zh"));
  }, [known, religion, majorOnly, status, query, noteByName]);
  const filledCount = known.filter((k) => noteByName.has(k.name)).length;

  /** 保存后提示：英文没能自动翻译时说明 */
  const savedText = (done: string, saved: unknown) =>
    (saved as { english_missing?: boolean } | null)?.english_missing
      ? `${done} ${t("英文没能自动翻译（AI 未启用或出错），英文版暂时显示中文；可点“AI 翻译成英文”或自己填写。", "The English couldn't be translated automatically (AI not enabled or failed); the English version shows the Chinese for now. Use “AI translate to English” or fill it in yourself.")}`
      : done;

  async function run(action: () => Promise<unknown>, done: string, where: string) {
    setBusy(true);
    setMsg(null);
    try {
      const saved = await action();
      setItems((await adminFestivals()).festivals);
      setMsg({ text: savedText(done, saved), error: false, where });
      return true;
    } catch (e) {
      setMsg({ text: (e as Error).message, error: true, where });
      return false;
    } finally {
      setBusy(false);
    }
  }

  /** 缺英文的资料逐条重存，服务器会用 AI 补上英文 */
  async function fillAllEnglish() {
    if (!confirm(t(`用 AI 为 ${lacking.length} 条资料补上英文？每条约需十几秒。`, `Use AI to add English to ${lacking.length} entries? Each takes about 10–20 seconds.`))) return;
    setBusy(true);
    setMsg(null);
    let failed = 0;
    try {
      for (const [i, n] of lacking.entries()) {
        setProgress(t(`正在翻译 ${i + 1}/${lacking.length}：${n.name}`, `Translating ${i + 1}/${lacking.length}: ${n.name_en || n.name}`));
        try {
          const body: FestivalInput = {
            name: n.name, religion: n.religion, month: n.month, day: n.day, intro: n.intro, ritual: n.ritual,
            name_en: n.name_en || festivalEn(n.name) || "", intro_en: n.intro_en ?? "", ritual_en: n.ritual_en ?? "",
          };
          const saved = await updateFestival(n.id, body);
          if (saved.english_missing) failed++;
        } catch {
          failed++;
        }
      }
      setItems((await adminFestivals()).festivals);
      setMsg({
        text: failed
          ? t(`完成，${failed} 条没能翻译，请稍后再试或手动填写。`, `Done; ${failed} couldn't be translated. Try again later or fill them in yourself.`)
          : t("已全部补上英文。", "English added to all entries."),
        error: failed > 0,
        where: "top",
      });
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  function openEditor(k: SaintDay) {
    const n = noteByName.get(k.name);
    setOpen(k.name);
    setDraft({
      intro: n?.intro ?? "",
      ritual: n?.ritual ?? "",
      // 英文名默认用万年历的译名
      name_en: n?.name_en || festivalEn(k.name) || "",
      intro_en: n?.intro_en ?? "",
      ritual_en: n?.ritual_en ?? "",
    });
    setMsg(null);
  }

  async function saveKnown(event: FormEvent, k: SaintDay) {
    event.preventDefault();
    const n = noteByName.get(k.name);
    const texts = Object.fromEntries(Object.entries(draft).map(([key, v]) => [key, v.trim()])) as NoteTexts;
    if (!texts.intro && !texts.ritual && !texts.intro_en && !texts.ritual_en) {
      // 都清空：已有资料的就删掉
      if (n && confirm(t(`简介和仪轨都空了，删除“${k.name}”的资料？`, `All fields are empty. Delete the notes for ${nameOf(k.name)}?`)))
        if (await run(() => deleteFestival(n.id), t(`已删除“${k.name}”的资料。`, `Deleted the notes for ${nameOf(k.name)}.`), k.name)) setOpen(null);
      if (!n) setOpen(null);
      return;
    }
    if (!texts.intro && !texts.ritual) {
      setMsg({ text: t("请至少填写中文的简介或仪轨。", "Please fill in at least the Chinese introduction or rituals."), error: true, where: k.name });
      return;
    }
    // 历法库的节日按名字配对，不另存日期（有的节日有几个日期）
    const body: FestivalInput = { name: k.name, religion: k.religion, month: null, day: null, ...texts };
    const ok = await run(
      () => (n ? updateFestival(n.id, body) : createFestival(body)),
      t(`已保存“${k.name}”。`, `Saved ${nameOf(k.name)}.`),
      k.name,
    );
    if (ok) setOpen(null);
  }

  // ---- 其他节日 ----
  const formWarning = (() => {
    const name = form.name.trim();
    if (!name) return "";
    if (knownNames.has(name)) return t("这个节日在上面的三教节日列表里，请在那里填写。", "This festival is in the list above; fill it in there.");
    if (!form.month) return t("请填上农历日期，否则万年历上不会显示。", "Give a lunar date, or it won't show on the calendar.");
    return "";
  })();

  async function submitCustom(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(
      Object.entries(form).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v]),
    ) as FestivalInput;
    const ok = await run(
      () => (editing ? updateFestival(editing, body) : createFestival(body)),
      editing ? t(`已保存“${body.name}”。`, `Saved ${body.name_en || body.name}.`) : t(`已加入“${body.name}”。`, `Added ${body.name_en || body.name}.`),
      "custom",
    );
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function editCustom(n: FestivalNote) {
    setEditing(n.id);
    setForm({
      name: n.name, religion: n.religion, month: n.month, day: n.day,
      intro: n.intro, ritual: n.ritual, name_en: n.name_en ?? "", intro_en: n.intro_en ?? "", ritual_en: n.ritual_en ?? "",
    });
    setMsg(null);
    document.getElementById("fest-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const num = (v: string) => (v ? Number(v) : null);
  const relName = (r: Religion) => t(RELIGION_LABEL[r][0], RELIGION_LABEL[r][1]);
  const message = (where: string) =>
    msg?.where === where && (
      <p className={msg.error ? "error" : "hint"} role={msg.error ? "alert" : "status"}>
        {msg.text}
      </p>
    );
  const area = (value: NoteTexts, change: (v: NoteTexts) => void, key: keyof NoteTexts, label: string, placeholder: string) => (
    <label className="field">
      {label}
      <textarea rows={3} maxLength={3000} value={value[key]} onChange={(e) => change({ ...value, [key]: e.target.value })} placeholder={placeholder} />
    </label>
  );
  const textareas = (value: NoteTexts, change: (v: NoteTexts) => void) => (
    <>
      {area(value, change, "intro", t("简介（中文）", "Introduction (Chinese)"), t("这个节日纪念什么、由来、意义", "What the festival commemorates, its origin and meaning"))}
      {area(value, change, "ritual", t("仪轨（中文）", "Rituals (Chinese)"), t("当天的供养、诵经、持斋、礼拜等做法", "Offerings, chanting, fasting and other observances on the day"))}
      <fieldset className="fest-en">
        <legend>{t("英文版", "English version")}</legend>
        <label className="field">
          {t("英文名", "English name")}
          <input maxLength={120} value={value.name_en} onChange={(e) => change({ ...value, name_en: e.target.value })} placeholder="Birthday of …" />
        </label>
        {area(value, change, "intro_en", t("简介（英文）", "Introduction (English)"), t("留空时保存会由 AI 自动翻译", "Leave empty and the AI translates it when you save"))}
        {area(value, change, "ritual_en", t("仪轨（英文）", "Rituals (English)"), t("留空时保存会由 AI 自动翻译", "Leave empty and the AI translates it when you save"))}
      </fieldset>
    </>
  );
  const preview = (n: FestivalNote) => {
    const text = noteIn(n, lang);
    return (
      <>
        {text.intro && <p>{text.intro}</p>}
        {text.ritual && (
          <p>
            <b>{t("仪轨：", "Rituals: ")}</b>
            {text.ritual}
          </p>
        )}
        {missingEnglish({ ...EMPTY, ...n }) && <p className="hint warn">{t("缺英文", "No English yet")}</p>}
      </>
    );
  };
  const textsOf = (f: FestivalInput): NoteTexts => ({ intro: f.intro, ritual: f.ritual, name_en: f.name_en, intro_en: f.intro_en, ritual_en: f.ritual_en });

  return (
    <>
      <h2>{t("三教节日", "Buddhist, Taoist and Confucian festivals")}</h2>
      <p className="hint">
        {t(
          `万年历收录的佛、道、儒节日，按农历日期排列。点“填写”写简介和仪轨，万年历上该节日当天就能看到。英文版用英文栏，留空时保存会由 AI 自动翻译。已填 ${filledCount} / ${known.length}。`,
          `The calendar's Buddhist, Taoist and Confucian festivals, by lunar date. Click “Write” to add an introduction and rituals; the calendar shows them on the day. The English version uses the English fields; if they're empty when you save, the AI translates them. Filled in: ${filledCount} / ${known.length}.`,
        )}
      </p>
      {lacking.length > 0 && (
        <p className="hint warn">
          {t(`${lacking.length} 条资料缺英文，英文版暂时显示中文。`, `${lacking.length} entries have no English yet; the English version shows the Chinese for now.`)}{" "}
          <button type="button" className="link" disabled={busy} onClick={fillAllEnglish}>
            {t("用 AI 补全英文", "Add English with AI")}
          </button>
        </p>
      )}
      {progress && (
        <p className="hint" role="status">
          {progress}
        </p>
      )}
      {message("top")}

      <div className="fest-filter">
        <select aria-label={t("宗教", "Religion")} value={religion} onChange={(e) => setReligion(e.target.value as Religion | "all")}>
          <option value="all">{t("全部宗教", "All religions")}</option>
          {(["buddhist", "taoist", "confucian"] as Religion[]).map((r) => (
            <option key={r} value={r}>
              {relName(r)}
            </option>
          ))}
        </select>
        <select aria-label={t("填写情况", "Status")} value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          <option value="all">{t("已填和未填", "Filled or not")}</option>
          <option value="empty">{t("未填", "Not filled")}</option>
          <option value="filled">{t("已填", "Filled")}</option>
        </select>
        <input type="search" aria-label={t("搜索名字", "Search names")} placeholder={t("搜索名字", "Search names")} value={query} onChange={(e) => setQuery(e.target.value)} />
        <label className="check">
          <input type="checkbox" checked={majorOnly} onChange={(e) => setMajorOnly(e.target.checked)} />
          {t("只看主要节日（万年历默认显示的）", "Main festivals only (shown on the calendar by default)")}
        </label>
      </div>
      <p className="hint" aria-live="polite">
        {t(`共 ${shown.length} 个`, `${shown.length} shown`)}
      </p>

      {items !== null && (
        <ul className="fest-known">
          {shown.map((k, i) => {
            const n = noteByName.get(k.name);
            const head = i === 0 || k.month !== shown[i - 1].month;
            return (
              <Fragment key={k.name}>
                {head && <li className="fest-month">{monthName(k.month, lang)}</li>}
                <li className={n ? "filled" : ""}>
                  <div className="fest-title">
                    <span className="fest-date">{datesText(k, lang)}</span>
                    <b>{nameOf(k.name)}</b>
                    <span className={`fest-rel ${k.religion}`}>{relName(k.religion)}</span>
                    {!k.major && <span className="hint">{t("次要", "minor")}</span>}
                    <span className="fest-ops">
                      {n && <span className="fest-done">{t("已填", "Filled")}</span>}
                      {open !== k.name && (
                        <button type="button" className="link" disabled={busy} onClick={() => openEditor(k)}>
                          {n ? t("编辑", "Edit") : t("填写", "Write")}
                        </button>
                      )}
                    </span>
                  </div>
                  {open === k.name ? (
                    <form className="fest-form" onSubmit={(e) => saveKnown(e, k)}>
                      <AITools
                        name={k.name}
                        religion={k.religion}
                        dates={k.dates.map((x) => lunarDateText(x.month, x.day)).join("、")}
                        value={draft}
                        onChange={setDraft}
                      />
                      {textareas(draft, setDraft)}
                      <div className="fest-actions">
                        <button type="submit" disabled={busy}>
                          {busy ? t("保存中…", "Saving…") : t("保存", "Save")}
                        </button>
                        <button type="button" className="link" onClick={() => setOpen(null)}>
                          {t("取消", "Cancel")}
                        </button>
                        {n && (
                          <button
                            type="button"
                            className="link"
                            disabled={busy}
                            onClick={async () => {
                              if (!confirm(t(`删除“${k.name}”的资料？`, `Delete the notes for ${nameOf(k.name)}?`))) return;
                              if (await run(() => deleteFestival(n.id), t(`已删除“${k.name}”的资料。`, `Deleted the notes for ${nameOf(k.name)}.`), k.name))
                                setOpen(null);
                            }}
                          >
                            {t("删除资料", "Delete notes")}
                          </button>
                        )}
                      </div>
                    </form>
                  ) : (
                    n && <div className="fest-preview">{preview(n)}</div>
                  )}
                  {message(k.name)}
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}

      <h2>{t("其他宗教节日", "Other religious festivals")}</h2>
      <p className="hint">
        {t(
          "万年历里没有的节日（如其他宗教或地方的节日）在这里加入，填上农历日期，每年那天就会显示。",
          "Add festivals the calendar doesn't have (e.g. other religions or local festivals) here with a lunar date; they show on that date every year.",
        )}
      </p>
      <form id="fest-form" className="fest-form" onSubmit={submitCustom}>
        <label className="field">
          {t("节日名字（中文）", "Festival name (Chinese)")}
          <input required minLength={2} maxLength={40} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        {formWarning && <p className="hint warn">{formWarning}</p>}
        <div className="fest-row">
          <label className="field">
            {t("宗教", "Religion")}
            <select value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value as Religion })}>
              {RELIGIONS.map((r) => (
                <option key={r} value={r}>
                  {relName(r)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("农历月", "Lunar month")}
            <select value={form.month ?? ""} onChange={(e) => setForm({ ...form, month: num(e.target.value) })}>
              <option value="">—</option>
              {LUNAR_MONTH.map((m, i) => (
                <option key={m} value={i + 1}>
                  {monthName(i + 1, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("农历日", "Lunar day")}
            <select value={form.day ?? ""} onChange={(e) => setForm({ ...form, day: num(e.target.value) })}>
              <option value="">—</option>
              {Array.from({ length: 30 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {lang === "zh" ? LUNAR_DAY(i + 1) : lang === "en" ? `Day ${i + 1}` : `${LUNAR_DAY(i + 1)} (${i + 1})`}
                </option>
              ))}
            </select>
          </label>
        </div>
        <AITools
          name={form.name}
          religion={form.religion}
          dates={lunarDateText(form.month, form.day)}
          value={textsOf(form)}
          onChange={(v) => setForm((f) => ({ ...f, ...v }))}
        />
        {textareas(textsOf(form), (v) => setForm({ ...form, ...v }))}
        <div className="fest-actions">
          <button type="submit" disabled={busy}>
            {busy ? t("保存中…", "Saving…") : editing ? t("保存修改", "Save changes") : t("加入", "Add")}
          </button>
          {editing && (
            <button
              type="button"
              className="link"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY);
              }}
            >
              {t("取消编辑", "Cancel")}
            </button>
          )}
        </div>
      </form>
      {message("custom")}

      {custom.length > 0 && (
        <ul className="fest-list">
          {custom.map((n) => (
            <li key={n.id}>
              <div className="fest-title">
                <b>{noteIn(n, lang).name}</b>
                <span className="hint">
                  {relName(n.religion)}
                  {n.month && n.day && ` · ${t("农历", "lunar")} ${dateLabel(n.month, n.day, lang)}`}
                </span>
                <span className="fest-ops">
                  <button type="button" className="link" disabled={busy} onClick={() => editCustom(n)}>
                    {t("编辑", "Edit")}
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      confirm(t(`删除“${n.name}”的资料？`, `Delete the notes for ${n.name_en || n.name}?`)) &&
                      run(() => deleteFestival(n.id), t(`已删除“${n.name}”。`, `Deleted ${n.name_en || n.name}.`), "custom")
                    }
                  >
                    {t("删除", "Delete")}
                  </button>
                </span>
              </div>
              {!n.month && <p className="hint warn">{t("没有农历日期，万年历上不会显示。", "No lunar date, so it won't show on the calendar.")}</p>}
              {preview(n)}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
