"use client";

import { PALACE_BEARING, startCompass, stopCompass, useCompass } from "@/lib/compass";

const LABELS: [number, string][] = [
  [1, "坎 北"], [8, "艮"], [3, "震 东"], [4, "巽"], [9, "离 南"], [2, "坤"], [7, "兑 西"], [6, "乾"],
];

/** 指南针：红色箭头指向吉方；手机平放、转身让箭头朝向正前方即是 */
export function Compass({ palace, direction }: { palace: number; direction: string }) {
  const compass = useCompass();
  const bearing = PALACE_BEARING[palace];
  const live = compass.status === "on";
  const heading = live ? compass.heading : 0;
  const turn = ((bearing - heading + 540) % 360) - 180; // 正为向右

  return (
    <div className="compass">
      <svg viewBox="-100 -100 200 200" role="img" aria-label={`${direction}，方位角 ${bearing}°`}>
        <g style={{ transform: `rotate(${-heading}deg)`, transition: live ? "transform 0.2s linear" : undefined }}>
          <circle r="92" className="compass-ring" />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="0" y1="-92" x2="0" y2="-84" className="compass-tick" transform={`rotate(${i * 45 + 22.5})`} />
          ))}
          {LABELS.map(([p, text]) => {
            const a = (PALACE_BEARING[p] * Math.PI) / 180;
            return (
              <text
                key={p}
                x={Math.sin(a) * 70}
                y={-Math.cos(a) * 70}
                className={p === palace ? "compass-label target" : "compass-label"}
                transform={`rotate(${heading} ${Math.sin(a) * 70} ${-Math.cos(a) * 70})`}
              >
                {text}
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
              ? `已对准${direction}，朝前走即是。`
              : `${turn > 0 ? "向右" : "向左"}转约 ${Math.round(Math.abs(turn))}°，让红色箭头朝向正前方（顶端小三角）。`}
          </p>
        ) : (
          <p className="hint">
            {compass.status === "denied"
              ? "没有取得方向传感器权限，请在系统设置里允许后重试。图中上方为北。"
              : compass.status === "unsupported"
                ? "这台设备没有指南针，图中上方为北。"
                : compass.status === "waiting"
                  ? "正在读取指南针……"
                  : `吉方：${direction}（方位角 ${bearing}°）。图中上方为北。`}
          </p>
        )}
        {live || compass.status === "waiting" ? (
          <button type="button" onClick={() => stopCompass()}>关闭指南针</button>
        ) : (
          <button type="button" onClick={() => void startCompass()}>🧭 开启指南针</button>
        )}
        <p className="hint">手机平放、远离磁铁和金属。指南针指的是磁北，在中国与正北相差约 5°～10°，不影响判断八方。</p>
      </div>
    </div>
  );
}
