import type { Palace, Plate } from "@/lib/yinpan";

// 上南下北，左东右西
const LAYOUT = [4, 9, 2, 3, 5, 7, 8, 1, 6];

const ELEMENTS: Record<string, string> = {
  甲: "wood", 乙: "wood", 丙: "fire", 丁: "fire", 戊: "earth",
  己: "earth", 庚: "metal", 辛: "metal", 壬: "water", 癸: "water",
};

function Stems({ stems }: { stems: string[] }) {
  return stems.map((s) => <span key={s} className={ELEMENTS[s]}>{s}</span>);
}

function Cell({ p }: { p: Palace }) {
  return (
    <div className="cell" role="group" aria-label={`${p.name}${p.palace}宫`}>
      <span className="god">{p.god}</span>
      <span className="hidden-stem" title="隐干"><Stems stems={p.hidden} /></span>

      <span className="stem" title="天盘干">
        {p.heaven.map((s) => (
          <span key={s} className={ELEMENTS[s]}>
            {s}
            <span className="harms">
              {p.ji_xing.includes(s) && <b title={`${s}击刑`}>刑</b>}
              {p.ru_mu.includes(s) && <b title={`${s}入墓`}>墓</b>}
            </span>
          </span>
        ))}
      </span>
      <span className="star">{p.with_qin ? "芮禽" : p.star}</span>

      <span className="stem" title="地盘干"><Stems stems={p.earth} /></span>
      <span className="gate">
        {p.men_po && <b className="tag" title="门迫">迫</b>}
        {p.gate}
      </span>

      <span className="palace-name">{p.name}{p.palace}</span>
      <span className="marks">
        {p.kong && <b className="tag" title="时空亡">空</b>}
        {p.horse && <b className="tag horse" title="马星">马</b>}
      </span>
    </div>
  );
}

export function PlateGrid({ plate }: { plate: Plate }) {
  const byPalace = new Map(plate.palaces.map((p) => [p.palace, p]));
  return (
    <section className="plate" aria-label="九宫盘">
      {LAYOUT.map((n) => {
        const p = byPalace.get(n);
        return p ? (
          <Cell key={n} p={p} />
        ) : (
          <div key={n} className="cell center" role="group" aria-label="中5宫">
            <span className="stem"><Stems stems={[plate.center]} /></span>
            <span className="palace-name">中5</span>
          </div>
        );
      })}
    </section>
  );
}
