"use client";

import { useState } from "react";
import { CITIES, CITY_GROUPS } from "@/lib/cities";
import type { Settings } from "@/lib/yinpan";

type Props = { settings: Settings; onChange: (patch: Partial<Settings>) => void };

export function PlaceFields({ settings, onChange }: Props) {
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState("");

  function pickCity(name: string) {
    const city = CITIES.find((c) => c.name === name);
    onChange(city ? { city: name, longitude: String(city.longitude), tz: city.tz } : { city: "" });
  }

  function locate() {
    if (!navigator.geolocation) {
      setLocateError("浏览器不支持定位，请手动填写经度。");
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
            ? "没有定位权限：请在浏览器或系统设置里允许本站使用位置，或手动选择城市。"
            : "暂时无法取得位置，请稍后重试或手动选择城市。",
        );
      },
      { timeout: 15_000, maximumAge: 10 * 60_000 },
    );
  }

  return (
    <div className="place">
      <label className="field">
        地点
        <select value={settings.city} onChange={(e) => pickCity(e.target.value)}>
          <option value="">自定义</option>
          {CITY_GROUPS.map((g) => (
            <optgroup key={g.label} label={g.label}>
              {g.cities.map((c) => <option key={c.name}>{c.name}</option>)}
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
        真太阳时
      </label>
      {settings.city === "" && (
        <>
          <label className="field">
            经度（西经为负）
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
            时区
            <select value={settings.tz} onChange={(e) => onChange({ tz: e.target.value })}>
              {[...new Set([settings.tz, ...Intl.supportedValuesOf("timeZone")])].map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </select>
          </label>
        </>
      )}
      <button type="button" className="locate" onClick={locate} disabled={locating}>
        {locating ? "定位中…" : "📍 定位"}
      </button>
      {locateError && <p className="error" role="alert">{locateError}</p>}
    </div>
  );
}
