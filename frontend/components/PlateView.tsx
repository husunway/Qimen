"use client";

import { useState } from "react";
import type { Plate } from "@/lib/yinpan";
import { GuaGrid } from "./GuaGrid";
import { HomeGrid } from "./HomeGrid";
import { PlateGrid } from "./PlateGrid";

type Props = {
  plate: Plate;
  withHidden: boolean;
  /** 给有四害的宫加底色（化解页、分析报告用） */
  markHarms?: boolean;
  /** 盘下的图例；报告里另有说明，不要 */
  legend?: boolean;
};

/** 九宫盘，可一键切换到原始宫位、宫位卦象 */
export function PlateView({ plate, withHidden, markHarms = false, legend = true }: Props) {
  const [view, setView] = useState<"chart" | "home" | "gua">("chart");

  return (
    <>
      <div className="buttons plate-toggles">
        <button type="button" className="toggle" onClick={() => setView(view === "home" ? "chart" : "home")}>
          {view === "home" ? "返回排盘" : "查看原始宫位"}
        </button>
        <button type="button" className="toggle" onClick={() => setView(view === "gua" ? "chart" : "gua")}>
          {view === "gua" ? "返回排盘" : "查看宫位卦象"}
        </button>
      </div>
      {view === "home" && <HomeGrid />}
      {view === "gua" && <GuaGrid plate={plate} />}
      {view === "chart" && (
        <>
          <PlateGrid plate={plate} markHarms={markHarms} />
          {legend && (
            <div className="legend">
              <p>
                {withHidden
                  ? "每宫左列为八神、天盘干、地盘干，右列为隐干、九星、八门。"
                  : "每宫左列为八神、天盘干、地盘干，右列为九星、八门。"}
              </p>
              <ul>
                <li><b className="harm">刑</b>击刑</li>
                <li><b className="harm">墓</b>入墓</li>
                <li><b className="tag">迫</b>门迫</li>
                <li><b className="tag">空</b>时空亡</li>
                <li><b className="tag horse">马</b>马星</li>
              </ul>
            </div>
          )}
        </>
      )}
    </>
  );
}
