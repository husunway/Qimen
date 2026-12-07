import { useT } from "@/lib/i18n";
import { LAYOUT } from "@/lib/palaces";
import type { Plate } from "@/lib/yinpan";

/** lines 自下而上，1 为阳爻；上下卦之间留出间隔 */
function Figure({ lines }: { lines: string }) {
  return (
    <svg className="gua-figure" viewBox="0 0 40 46" aria-hidden="true">
      {[...lines].map((line, i) => {
        const y = 42 - i * 7 - (i > 2 ? 3 : 0);
        return <path key={i} d={line === "1" ? `M0 ${y}h40` : `M0 ${y}h17M23 ${y}h17`} />;
      })}
    </svg>
  );
}

/** 每宫以九星本宫为上卦、八门本宫为下卦所成的卦 */
export function GuaGrid({ plate }: { plate: Plate }) {
  const byPalace = new Map(plate.palaces.map((p) => [p.palace, p]));
  const t = useT();
  return (
    <>
      <section className="plate" aria-label={t("宫位卦象盘", "Palace hexagrams")}>
        {LAYOUT.map((n) => {
          const p = byPalace.get(n);
          if (!p) {
            return (
              <div key={n} className="cell center">
                <span className="palace-name">中5</span>
              </div>
            );
          }
          return (
            <div key={n} className="gua-cell" role="group" aria-label={t(`${p.name}${n}宫`, `${p.name} palace ${n}`)}>
              <span className="palace-name">{p.name}{n}</span>
              <div className="gua-body">
                <Figure lines={p.gua.lines} />
                <div className="gua-parts">
                  <span>{p.with_qin ? "芮禽" : p.star}</span>
                  <span>{p.gate}</span>
                </div>
              </div>
              <b className="gua-name">{p.gua.full_name}</b>
            </div>
          );
        })}
      </section>
      <div className="legend">
        <p>{t("每宫以九星为上卦、八门为下卦，各取其本宫之卦。天禽随天芮，取坤。", "Each palace forms a hexagram: the upper trigram is the home palace of its star (九星), the lower that of its gate (八门). 天禽 follows 天芮 and takes 坤.")}</p>
      </div>
    </>
  );
}
