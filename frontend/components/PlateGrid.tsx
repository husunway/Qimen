import { tr } from "@/lib/i18n";
import { ELEMENTS, LAYOUT } from "@/lib/palaces";
import type { Palace, Plate } from "@/lib/yinpan";

function Stems({ stems }: { stems: string[] }) {
  return stems.map((s) => <span key={s} className={ELEMENTS[s]}>{s}</span>);
}

function Cell({ p, mark }: { p: Palace; mark: boolean }) {
  const harmed = mark && (p.kong || p.men_po || p.ji_xing.length > 0 || p.ru_mu.length > 0);
  return (
    <div className={harmed ? "cell harmed" : "cell"} role="group" aria-label={tr(`${p.name}${p.palace}宫`, `${p.name} palace ${p.palace}`)}>
      <span className="god">{p.god}</span>
      <span className="hidden-stem" title={tr("隐干", "Hidden stem")}><Stems stems={p.hidden} /></span>

      <span className="stem" title={tr("天盘干", "Heaven-plate stem")}>
        {p.heaven.map((s) => (
          <span key={s} className={ELEMENTS[s]}>
            {s}
            <span className="harms">
              {p.ji_xing.includes(s) && <b title={tr(`${s}击刑`, `${s} punishment`)}>刑</b>}
              {p.ru_mu.includes(s) && <b title={tr(`${s}入墓`, `${s} in tomb`)}>墓</b>}
            </span>
          </span>
        ))}
      </span>
      <span className="star">{p.with_qin ? "芮禽" : p.star}</span>

      <span className="stem" title={tr("地盘干", "Earth-plate stem")}><Stems stems={p.earth} /></span>
      <span className="gate">
        {p.men_po && <b className="tag" title={tr("门迫", "Gate oppressed")}>迫</b>}
        {p.gate}
      </span>

      <span className="palace-name">{p.name}{p.palace}</span>
      <span className="marks">
        {p.kong && <b className="tag" title={tr("时空亡", "Hour void")}>空</b>}
        {p.horse && <b className="tag horse" title={tr("马星", "Horse star")}>马</b>}
      </span>
    </div>
  );
}

/** markHarms：给有空亡、天盘干击刑入墓、门迫的宫加底色 */
export function PlateGrid({ plate, markHarms = false }: { plate: Plate; markHarms?: boolean }) {
  const byPalace = new Map(plate.palaces.map((p) => [p.palace, p]));
  return (
    <section className="plate" aria-label={tr("九宫盘", "Nine-palace chart")}>
      {LAYOUT.map((n) => {
        const p = byPalace.get(n);
        return p ? (
          <Cell key={n} p={p} mark={markHarms} />
        ) : (
          <div key={n} className="cell center" role="group" aria-label={tr("中5宫", "Center palace 5")}>
            <span className="stem"><Stems stems={[plate.center]} /></span>
            <span className="palace-name">中5</span>
          </div>
        );
      })}
    </section>
  );
}
