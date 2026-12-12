"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { knownSaintDays } from "@/lib/almanac";
import {
  RELIGIONS, RELIGION_LABEL, adminFestivals, createFestival, deleteFestival, updateFestival,
  type FestivalInput, type FestivalNote, type Religion,
} from "@/lib/festivals";
import { useT } from "@/lib/i18n";

const EMPTY: FestivalInput = { name: "", religion: "buddhist", month: null, day: null, ritual: "", intro: "" };
const LUNAR_MONTH = ["正", "二", "三", "四", "五", "六", "七", "八", "九", "十", "冬", "腊"];
const LUNAR_DAY = (d: number) =>
  d === 10 ? "初十" : d === 20 ? "二十" : d === 30 ? "三十" : `${["初", "十", "廿"][Math.floor(d / 10)]}${"一二三四五六七八九"[(d % 10) - 1]}`;
export const lunarDateText = (month: number | null, day: number | null) =>
  month && day ? `${LUNAR_MONTH[month - 1]}月${LUNAR_DAY(day)}` : "";

/** 管理页：宗教节日的名字、仪轨和简介 */
export default function AdminFestivals() {
  const t = useT();
  const [items, setItems] = useState<FestivalNote[] | null>(null);
  const [form, setForm] = useState<FestivalInput>(EMPTY);
  const [editing, setEditing] = useState<string | null>(null); // 正在编辑的 id；null 为新增
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const known = useMemo(() => knownSaintDays(), []);
  /** 没填日期、名字又不是历法库里的宗教节日：万年历上多半显示不出来 */
  const unplaced = (name: string, month: number | null) => !month && name.trim() !== "" && !known.some((k) => k.name === name.trim());
  const warning = t(
    "万年历里没有叫这个名字的宗教节日。请从建议里选名字，或填上农历日期，否则不会显示。",
    "The calendar has no religious festival by this name. Pick a name from the suggestions or give a lunar date, or it won't show.",
  );

  useEffect(() => {
    let live = true;
    adminFestivals().then(
      (r) => live && setItems(r.festivals),
      (e: Error) => live && setError(e.message),
    );
    return () => {
      live = false;
    };
  }, []);

  /** 选了历法库已有的节日名，自动带出宗教和农历日期 */
  function setName(name: string) {
    const k = known.find((x) => x.name === name);
    setForm((f) => (k && !editing ? { ...f, name, religion: k.religion, month: k.month, day: k.day } : { ...f, name }));
  }

  async function run(action: () => Promise<unknown>, done: string) {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      await action();
      setItems((await adminFestivals()).festivals);
      setSaved(done);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = { ...form, name: form.name.trim(), ritual: form.ritual.trim(), intro: form.intro.trim() };
    const ok = await run(
      () => (editing ? updateFestival(editing, body) : createFestival(body)),
      editing ? t(`已保存“${body.name}”。`, `Saved ${body.name}.`) : t(`已加入“${body.name}”。`, `Added ${body.name}.`),
    );
    if (ok) {
      setForm(EMPTY);
      setEditing(null);
    }
  }

  function edit(n: FestivalNote) {
    setEditing(n.id);
    setForm({ name: n.name, religion: n.religion, month: n.month, day: n.day, ritual: n.ritual, intro: n.intro });
    setSaved("");
    document.getElementById("fest-form")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const num = (v: string) => (v ? Number(v) : null);

  return (
    <>
      <h2>{t("宗教节日", "Religious festivals")}</h2>
      <p className="hint">
        {t(
          "为佛、道、儒等宗教节日写简介和仪轨，万年历上该节日当天可以看到。名字与万年历已有的节日相同时（可从下拉建议里选），资料附在那个节日上；填了农历月日的，即使万年历原来没有，也会在每年那天显示。",
          "Write an introduction and the rituals for Buddhist, Taoist, Confucian and other religious festivals; the calendar shows them on the festival's day. If the name matches a festival the calendar already has (pick from the suggestions), the notes attach to it. With a lunar month and day, it also shows on that date every year even if the calendar didn't list it.",
        )}
      </p>

      <form id="fest-form" className="fest-form" onSubmit={submit}>
        <label className="field">
          {t("节日名字", "Festival name")}
          <input
            required
            minLength={2}
            maxLength={40}
            list="fest-known"
            value={form.name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("如：释迦牟尼佛圣诞", "e.g. 释迦牟尼佛圣诞")}
          />
          <datalist id="fest-known">
            {known.map((k) => (
              <option key={k.name} value={k.name}>
                {t(RELIGION_LABEL[k.religion][0], RELIGION_LABEL[k.religion][1])} · {lunarDateText(k.month, k.day)}
              </option>
            ))}
          </datalist>
        </label>
        {unplaced(form.name, form.month) && <p className="hint warn">{warning}</p>}
        <div className="fest-row">
          <label className="field">
            {t("宗教", "Religion")}
            <select value={form.religion} onChange={(e) => setForm({ ...form, religion: e.target.value as Religion })}>
              {RELIGIONS.map((r) => (
                <option key={r} value={r}>
                  {t(RELIGION_LABEL[r][0], RELIGION_LABEL[r][1])}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            {t("农历月（可不填）", "Lunar month (optional)")}
            <select value={form.month ?? ""} onChange={(e) => setForm({ ...form, month: num(e.target.value) })}>
              <option value="">—</option>
              {LUNAR_MONTH.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}月{t("", ` (${i + 1})`)}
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
                  {LUNAR_DAY(i + 1)}
                  {t("", ` (${i + 1})`)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="field">
          {t("简介", "Introduction")}
          <textarea
            rows={4}
            maxLength={3000}
            value={form.intro}
            onChange={(e) => setForm({ ...form, intro: e.target.value })}
            placeholder={t("这个节日纪念什么、由来、意义", "What the festival commemorates, its origin and meaning")}
          />
        </label>
        <label className="field">
          {t("仪轨", "Rituals")}
          <textarea
            rows={4}
            maxLength={3000}
            value={form.ritual}
            onChange={(e) => setForm({ ...form, ritual: e.target.value })}
            placeholder={t("当天的供养、诵经、持斋、礼拜等做法", "Offerings, chanting, fasting and other observances on the day")}
          />
        </label>
        <div className="fest-actions">
          <button type="submit" disabled={busy}>
            {editing ? t("保存修改", "Save changes") : t("加入", "Add")}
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
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="hint" role="status">
          {saved}
        </p>
      )}

      {items === null ? (
        !error && <p className="hint">{t("读取中…", "Loading…")}</p>
      ) : items.length === 0 ? (
        <p className="hint">{t("还没有节日资料。", "No festival notes yet.")}</p>
      ) : (
        <ul className="fest-list">
          {items.map((n) => (
            <li key={n.id} aria-busy={busy}>
              <div className="fest-title">
                <b>{n.name}</b>
                <span className="hint">
                  {t(RELIGION_LABEL[n.religion][0], RELIGION_LABEL[n.religion][1])}
                  {n.month && ` · ${t("农历", "lunar ")}${lunarDateText(n.month, n.day)}`}
                </span>
                <span className="fest-ops">
                  <button type="button" className="link" disabled={busy} onClick={() => edit(n)}>
                    {t("编辑", "Edit")}
                  </button>
                  <button
                    type="button"
                    className="link"
                    disabled={busy}
                    onClick={() =>
                      confirm(t(`删除“${n.name}”的资料？`, `Delete the notes for ${n.name}?`)) &&
                      run(() => deleteFestival(n.id), t(`已删除“${n.name}”。`, `Deleted ${n.name}.`))
                    }
                  >
                    {t("删除", "Delete")}
                  </button>
                </span>
              </div>
              {unplaced(n.name, n.month) && <p className="hint warn">{warning}</p>}
              {n.intro && <p>{n.intro}</p>}
              {n.ritual && (
                <p>
                  <b>{t("仪轨：", "Rituals: ")}</b>
                  {n.ritual}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
