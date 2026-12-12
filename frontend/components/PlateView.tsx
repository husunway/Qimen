"use client";

import { useState } from "react";
import { useLang, useT } from "@/lib/i18n";
import { cellIn } from "@/lib/terms";
import type { Plate } from "@/lib/yinpan";
import { GuaGrid } from "./GuaGrid";
import { HomeGrid } from "./HomeGrid";
import { PlateGrid, TAGS } from "./PlateGrid";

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
  const t = useT();
  const lang = useLang();
  const tag = (k: keyof typeof TAGS) => cellIn(lang, TAGS[k][0], TAGS[k][1]);

  return (
    <>
      <div className="buttons plate-toggles">
        <button type="button" className="toggle" onClick={() => setView(view === "home" ? "chart" : "home")}>
          {view === "home" ? t("返回排盘", "Back to chart") : t("查看原始宫位", "Original palaces")}
        </button>
        <button type="button" className="toggle" onClick={() => setView(view === "gua" ? "chart" : "gua")}>
          {view === "gua" ? t("返回排盘", "Back to chart") : t("查看宫位卦象", "Palace hexagrams")}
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
                  ? t(
                      "每宫左列为八神、天盘干、地盘干，右列为隐干、九星、八门。",
                      "In each palace, the left column shows the deity, heaven-plate stem and earth-plate stem; the right column shows the hidden stem, star and gate.",
                    )
                  : t(
                      "每宫左列为八神、天盘干、地盘干，右列为九星、八门。",
                      "In each palace, the left column shows the deity, heaven-plate stem and earth-plate stem; the right column shows the star and gate.",
                    )}
              </p>
              <ul>
                <li><b className="harm">{tag("刑")}</b>{t("击刑", "Punishment")}</li>
                <li><b className="harm">{tag("墓")}</b>{t("入墓", "Tomb")}</li>
                <li><b className="tag">{tag("迫")}</b>{t("门迫", "Gate oppressed")}</li>
                <li><b className="tag">{tag("空")}</b>{t("时空亡", "Hour void")}</li>
                <li><b className="tag horse">{tag("马")}</b>{t("马星", "Horse star")}</li>
              </ul>
            </div>
          )}
        </>
      )}
    </>
  );
}
