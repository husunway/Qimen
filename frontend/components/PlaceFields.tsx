"use client";

import { useState } from "react";
import { CITIES, CITY_GROUPS, cityLabel } from "@/lib/cities";
import { tr, useLang } from "@/lib/i18n";
import type { Settings } from "@/lib/yinpan";

type Props = { settings: Settings; onChange: (patch: Partial<Settings>) => void };

export function PlaceFields({ settings, onChange }: Props) {
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");
  const lang = useLang();
  const en = lang === "en";
  const t = (zh: string, e: string) => (en ? e : zh);

  function pickCity(name: string) {
    const city = CITIES.find((c) => c.name === name);
    onChange(city ? { city: name, longitude: String(city.longitude), tz: city.tz } : { city: "" });
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocateError(tr("浏览器不支持定位，请手动填写经度。", "This browser can't locate you. Enter the longitude by hand."));
      return;
    }
    setLocating(true);
    setLocateError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        // 手机 GPS 定位：经度用于真太阳时，时区取手机当前时区；打开真太阳时
        onChange({
          city: "",
          longitude: coords.longitude.toFixed(2),
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
          trueSolar: true,
        });
      },
      (err) => {
        setLocating(false);
        setLocateError(
          err.code === err.PERMISSION_DENIED
            ? tr("没有定位权限：请在浏览器或系统设置里允许本站使用位置，或手动选择城市。", "No location permission. Allow this site to use your location in browser or system settings, or pick a city.")
            : tr("暂时无法取得位置，请稍后重试或手动选择城市。", "Couldn't get your location. Try again later or pick a city."),
        );
      },
      { timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  }

  return (
    <div className="place">
      <label className="field">
        {t("地点", "Place")}
        <select value={settings.city} onChange={(e) => pickCity(e.target.value)}>
          <option value="">{t("自定义", "Custom")}</option>
          {CITY_GROUPS.map((g) => (
            <optgroup key={g.label} label={cityLabel(g.label, en)}>
              {g.cities.map((c) => <option key={c.name} value={c.name}>{cityLabel(c.name, en)}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={settings.trueSolar}
          onChange={(e) => onChange({ trueSolar: e.target.checked })}
        />
        {t("真太阳时", "True solar time")}
      </label>
      {settings.city === "" && (
        <>
          <label className="field">
            {t("经度（西经为负）", "Longitude (west is negative)")}
            <input
              type="number"
              min={-180}
              max={180}
              step="any"
              value={settings.longitude}
              onChange={(e) => onChange({ longitude: e.target.value })}
            />
          </label>
          <label className="field">
            {t("时区", "Time zone")}
            <select value={settings.tz} onChange={(e) => onChange({ tz: e.target.value })}>
              {[...new Set([settings.tz, ...Intl.supportedValuesOf("timeZone")])].map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <button type="button" className="locate" onClick={locate} disabled={locating}>
        {locating ? t("定位中…", "Locating…") : t("📍 定位", "📍 Locate")}
      </button>
      {locateError && <p className="error" role="alert">{locateError}</p>}
    </div>
  );
}
