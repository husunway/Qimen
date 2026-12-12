import { useLang, useT } from "@/lib/i18n";
import { GATE_EN, cellIn, hexagramEn, palaceEn, starEn } from "@/lib/terms";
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
  const lang = useLang();
  return (
    <>
      <section className="plate" aria-label={t("宫位卦象盘", "Palace hexagrams")}>
        {LAYOUT.map((n) => {
          const p = byPalace.get(n);
          if (!p) {
            return (
              <div key={n} className="cell center">
                <span className="palace-name">{cellIn(lang, "中5", "Center 5")}</span>
              </div>
            );
          }
          return (
            <div key={n} className="gua-cell" role="group" aria-label={t(`${p.name}${n}宫`, `${palaceEn(p.name, n)} palace`)}>
              <span className="palace-name">{cellIn(lang, `${p.name}${n}`, palaceEn(p.name, n))}</span>
              <div className="gua-body">
                <Figure lines={p.gua.lines} />
                <div className="gua-parts">
                  <span>{cellIn(lang, p.with_qin ? "芮禽" : p.star, starEn(p.with_qin ? "芮禽" : p.star).replace(/ star$/, ""))}</span>
                  <span>{cellIn(lang, p.gate, GATE_EN[p.gate] ?? p.gate)}</span>
                </div>
              </div>
              <b className="gua-name">{lang === "zh" ? p.gua.full_name : lang === "bi" ? `${p.gua.full_name} ${hexagramEn(p.gua.full_name).replace(/^.*: /, "")}` : hexagramEn(p.gua.full_name)}</b>
            </div>
          );
        })}
      </section>
      <div className="legend">
        <p>{t("每宫以九星为上卦、八门为下卦，各取其本宫之卦。天禽随天芮，取坤。", "Each palace forms a hexagram: the upper trigram is the home palace of its star, the lower that of its gate. The Qin star follows the Rui star and takes Kun.")}</p>
      </div>
    </>
  );
}
