"use client";

import { PALACE_BEARING, startCompass, stopCompass, useCompass } from "@/lib/compass";
import { useLang, useT } from "@/lib/i18n";
import { cellIn } from "@/lib/terms";

const LABELS: [number, string, string][] = [
  [1, "坎 北", "Kan N"], [8, "艮", "Gen"], [3, "震 东", "Zhen E"], [4, "巽", "Xun"],
  [9, "离 南", "Li S"], [2, "坤", "Kun"], [7, "兑 西", "Dui W"], [6, "乾", "Qian"],
];

/** 指南针：红色箭头指向吉方；手机平放、转身让箭头朝向正前方即是 */
export function Compass({ palace, direction }: { palace: number; direction: string }) {
  const compass = useCompass();
  const t = useT();
  const lang = useLang();
  const bearing = PALACE_BEARING[palace];
  const live = compass.status === "on";
  const heading = live ? compass.heading : 0;
  const turn = ((bearing - heading + 540) % 360) - 180; // 正为向右

  return (
    <div className="compass">
      <svg viewBox="-100 -100 200 200" role="img" aria-label={t(`${direction}，方位角 ${bearing}°`, `${direction}, bearing ${bearing}°`)}>
        <g style={{ transform: `rotate(${-heading}deg)`, transition: live ? "transform 0.2s linear" : undefined }}>
          <circle r="92" className="compass-ring" />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1="-92" x2="0" y2="-84" className="compass-tick" transform={`rotate(${i * 45 + 22.5})`} />
          ))}
          {LABELS.map(([p, zh, en]) => {
            const a = (PALACE_BEARING[p] * Math.PI) / 180;
            return (
              <text
                key={p}
                x={Math.sin(a) * 70}
                y={-Math.cos(a) * 70}
                className={p === palace ? "compass-label target" : "compass-label"}
                transform={`rotate(${heading} ${Math.sin(a) * 70} ${-Math.cos(a) * 70})`}
              >
                {cellIn(lang, zh, en)}
              </text>
            );
          })}
          <g transform={`rotate(${bearing})`}>
            <path d="M0 -58 L9 -36 L3 -36 L3 0 L-3 0 L-3 -36 L-9 -36 Z" className="compass-arrow" />
          </g>
        </g>
        {live && <path d="M0 -99 L6 -90 L-6 -90 Z" className="compass-front" />}
        <circle r="4" className="compass-hub" />
      </svg>
      <div className="compass-text">
        {live ? (
          <p>
            {Math.abs(turn) <= 10
              ? t(`已对准${direction}，朝前走即是。`, `You're facing ${direction}. Walk straight ahead.`)
              : t(
                  `${turn > 0 ? "向右" : "向左"}转约 ${Math.round(Math.abs(turn))}°，让红色箭头朝向正前方（顶端小三角）。`,
                  `Turn ${turn > 0 ? "right" : "left"} about ${Math.round(Math.abs(turn))}° until the red arrow points straight ahead (the small triangle at the top).`,
                )}
          </p>
        ) : (
          <p className="hint">
            {compass.status === "denied"
              ? t("没有取得方向传感器权限，请在系统设置里允许后重试。图中上方为北。", "No permission for the motion sensor. Allow it in system settings and try again. North is at the top.")
              : compass.status === "unsupported"
                ? t("这台设备没有指南针，图中上方为北。", "This device has no compass. North is at the top.")
                : compass.status === "waiting"
                  ? t("正在读取指南针……", "Reading the compass…")
                  : t(`吉方：${direction}（方位角 ${bearing}°）。图中上方为北。`, `Lucky direction: ${direction} (bearing ${bearing}°). North is at the top.`)}
          </p>
        )}
        {live || compass.status === "waiting" ? (
          <button type="button" onClick={() => stopCompass()}>{t("关闭指南针", "Turn off compass")}</button>
        ) : (
          <button type="button" onClick={() => void startCompass()}>{t("🧭 开启指南针", "🧭 Turn on compass")}</button>
        )}
        <p className="hint">{t("手机平放、远离磁铁和金属。指南针指的是磁北，在中国与正北相差约 5°～10°，不影响判断八方。", "Hold the phone flat, away from magnets and metal. The compass shows magnetic north, which differs from true north by a few degrees; that doesn't matter for the eight directions.")}</p>
      </div>
    </div>
  );
}
