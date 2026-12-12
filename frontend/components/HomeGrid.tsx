import { useLang, useT } from "@/lib/i18n";
import { BRANCH_PINYIN, ELEMENT_EN, GATE_EN, GOD_EN, STEM_PINYIN, cellIn, palaceEn, starEn } from "@/lib/terms";
import { ELEMENTS, HOME_PALACES } from "@/lib/palaces";

// 数字为宫位，外圈为十二地支，四角留空
const CELLS = [
  "", "巳", "午", "未", "",
  "辰", 4, 9, 2, "申",
  "卯", 3, 5, 7, "酉",
  "寅", 8, 1, 6, "戌",
  "", "丑", "子", "亥", "",
];

function HomeCell({ n }: { n: number }) {
  const p = HOME_PALACES[n];
  const t = useT();
  const lang = useLang();
  return (
    <div className="home-cell" role="group" aria-label={t(`${p.name}${n}宫`, `${palaceEn(p.name, n)} palace`)}>
      <div className="home-gods">{p.gods.map((g) => <span key={g}>{cellIn(lang, g, GOD_EN[g] ?? g)}</span>)}</div>
      <div className="home-stems">
        {p.stems.map((s) => <span key={s} className={ELEMENTS[s]}>{cellIn(lang, s, STEM_PINYIN[s] ?? s)}</span>)}
      </div>
      <div className={`home-name ${ELEMENTS[p.element]}`}>
        {n !== 5 && (
          <>
            <span>{cellIn(lang, `${p.name}${n}`, palaceEn(p.name, n))}</span>
            <span>{cellIn(lang, p.element, ELEMENT_EN[p.element])}</span>
          </>
        )}
      </div>
      <div className="home-star">
        <span>{cellIn(lang, p.star, starEn(p.star).replace(/ star$/, ""))}</span>
        <b>{p.gate && cellIn(lang, p.gate, GATE_EN[p.gate])}</b>
      </div>
    </div>
  );
}

/** 原始宫位盘 */
export function HomeGrid() {
  const t = useT();
  const lang = useLang();
  return (
    <>
      <section className="home" aria-label={t("原始宫位盘", "Original palaces")}>
        {CELLS.map((item, i) =>
          typeof item === "number" ? (
            <HomeCell key={i} n={item} />
          ) : (
            <div key={i} className="home-edge">{item && cellIn(lang, item, BRANCH_PINYIN[item])}</div>
          ),
        )}
      </section>
      <div className="legend">
        <p>{t("原始宫位，不随时间变化。每宫上方为八神，左为天干，中为卦宫与五行，右为九星、八门。", "The original (home) palaces, which never change. In each palace: deities on top, stems on the left, trigram and element in the middle, star and gate on the right.")}</p>
      </div>
    </>
  );
}
