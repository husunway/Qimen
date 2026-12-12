import { tr, useLang, type Lang } from "@/lib/i18n";
import { ELEMENTS, LAYOUT } from "@/lib/palaces";
import { GOD_EN, STEM_PINYIN, cellIn, gateEn, palaceEn, starEn } from "@/lib/terms";
import type { Palace, Plate } from "@/lib/yinpan";

function Stems({ stems, lang }: { stems: string[]; lang: Lang }) {
  return stems.map((s) => <span key={s} className={ELEMENTS[s]}>{cellIn(lang, s, STEM_PINYIN[s] ?? s)}</span>);
}

/** 盘上的小标记：中文用一个字，英文用一个字母 */
export const TAGS = {
  刑: ["刑", "P"],
  墓: ["墓", "T"],
  迫: ["迫", "O"],
  空: ["空", "V"],
  马: ["马", "H"],
} as const;

function Cell({ p, mark, lang }: { p: Palace; mark: boolean; lang: Lang }) {
  const harmed = mark && (p.kong || p.men_po || p.ji_xing.length > 0 || p.ru_mu.length > 0);
  const tag = (k: keyof typeof TAGS) => cellIn(lang, TAGS[k][0], TAGS[k][1]);
  const stem = (s: string) => cellIn(lang, s, STEM_PINYIN[s] ?? s);
  const star = p.with_qin ? "芮禽" : p.star;
  return (
    <div className={harmed ? "cell harmed" : "cell"} role="group" aria-label={tr(`${p.name}${p.palace}宫`, `${palaceEn(p.name, p.palace)} palace`)}>
      <span className="god">{cellIn(lang, p.god, GOD_EN[p.god] ?? p.god)}</span>
      <span className="hidden-stem" title={tr("隐干", "Hidden stem")}><Stems stems={p.hidden} lang={lang} /></span>

      <span className="stem" title={tr("天盘干", "Heaven-plate stem")}>
        {p.heaven.map((s) => (
          <span key={s} className={ELEMENTS[s]}>
            {stem(s)}
            <span className="harms">
              {p.ji_xing.includes(s) && <b title={tr(`${s}击刑`, `${STEM_PINYIN[s]} punishment`)}>{tag("刑")}</b>}
              {p.ru_mu.includes(s) && <b title={tr(`${s}入墓`, `${STEM_PINYIN[s]} in tomb`)}>{tag("墓")}</b>}
            </span>
          </span>
        ))}
      </span>
      <span className="star">{cellIn(lang, star, starEn(star).replace(/ star$/, ""))}</span>

      <span className="stem" title={tr("地盘干", "Earth-plate stem")}><Stems stems={p.earth} lang={lang} /></span>
      <span className="gate">
        {p.men_po && <b className="tag" title={tr("门迫", "Gate oppressed")}>{tag("迫")}</b>}
        {cellIn(lang, p.gate, gateEn(p.gate).replace(/ gate$/, ""))}
      </span>

      <span className="palace-name">{cellIn(lang, `${p.name}${p.palace}`, palaceEn(p.name, p.palace))}</span>
      <span className="marks">
        {p.kong && <b className="tag" title={tr("时空亡", "Hour void")}>{tag("空")}</b>}
        {p.horse && <b className="tag horse" title={tr("马星", "Horse star")}>{tag("马")}</b>}
      </span>
    </div>
  );
}

/** markHarms：给有空亡、天盘干击刑入墓、门迫的宫加底色 */
export function PlateGrid({ plate, markHarms = false }: { plate: Plate; markHarms?: boolean }) {
  const lang = useLang();
  const byPalace = new Map(plate.palaces.map((p) => [p.palace, p]));
  return (
    <section className="plate" aria-label={tr("九宫盘", "Nine-palace chart")}>
      {LAYOUT.map((n) => {
        const p = byPalace.get(n);
        return p ? (
          <Cell key={n} p={p} mark={markHarms} lang={lang} />
        ) : (
          <div key={n} className="cell center" role="group" aria-label={tr("中5宫", "Center palace 5")}>
            <span className="stem"><Stems stems={[plate.center]} lang={lang} /></span>
            <span className="palace-name">{cellIn(lang, "中5", "Center 5")}</span>
          </div>
        );
      })}
    </section>
  );
}
