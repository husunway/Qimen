import { ELEMENTS, HOME_PALACES, LIFE_STAGES } from "@/lib/palaces";

// 数字为宫位；外圈为十二地支和方位，上下两行竖排，空串用来占位对齐
const ROWS: (number | string[])[][] = [
  [["", "SE"], ["巳", ""], ["午", "S"], ["未", ""], ["", "SW"]],
  [["辰"], 4, 9, 2, ["申"]],
  [["卯", "E"], 3, 5, 7, ["W", "酉"]],
  [["寅"], 8, 1, 6, ["戌"]],
  [["NE", ""], ["", "丑"], ["N", "子"], ["", "亥"], ["NW", ""]],
];

function HomeCell({ n }: { n: number }) {
  const p = HOME_PALACES[n];
  return (
    <div className="home-cell" role="group" aria-label={`${p.name}${n}宫`}>
      <div className="home-gods">{p.gods.map((g) => <span key={g}>{g}</span>)}</div>
      <div className="home-stems">
        {p.stems.map((s) => <span key={s} className={ELEMENTS[s]}>{s}</span>)}
      </div>
      <div className={`home-name ${ELEMENTS[p.element]}`}>
        {n !== 5 && (
          <>
            <span>{p.name}{n}</span>
            <span>{p.element}</span>
          </>
        )}
      </div>
      <div className="home-star">
        <span>{p.star}</span>
        <b>{p.gate}</b>
      </div>
    </div>
  );
}

/** 原始宫位盘 */
export function HomeGrid() {
  return (
    <>
      <section className="home-board" aria-label="原始宫位盘">
        <ol className="life-stages" aria-label="十二长生">
          {LIFE_STAGES.map((s) => <li key={s}>{s}</li>)}
        </ol>
        <div className="home">
          {ROWS.flatMap((row, r) =>
            row.map((item) =>
              typeof item === "number" ? (
                <HomeCell key={item} n={item} />
              ) : (
                <div key={item.join("")} className={r === 0 || r === 4 ? "home-edge stacked" : "home-edge"}>
                  {item.map((t) => <span key={t}>{t}</span>)}
                </div>
              ),
            ),
          )}
        </div>
      </section>
      <div className="legend">
        <p>原始宫位，不随时间变化。每宫上方为八神，左为天干，中为卦宫与五行，右为九星、八门。</p>
      </div>
    </>
  );
}
