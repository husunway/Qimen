/**
 * 阴盘排盘教程：一步一步讲本站的阴盘怎么排（转盘、天禽寄坤），每一步都配例题。
 * 规则与 backend/qimen/yinpan.py 一致；改一处要同步另一处。
 * 例题 2025-03-18 17:00 北京（真太阳时）与用神页同一个盘，每个数字都由程序排出，不是手填的。
 */

import { useState } from "react";
import { toEnglish } from "@/lib/english";
import { useLang } from "@/lib/i18n";
import { EnglishOnly } from "./EnglishOnly";
import { PaipanGuideEn } from "./PaipanGuideEn";

export type Props = {
  /** 在阴盘中打开例题的盘 */
  onOpenExample: () => void;
};

/** 洛书九宫在盘面上的位置：上南下北、左东右西 */
const LAYOUT = [
  [4, 9, 2],
  [3, 5, 7],
  [8, 1, 6],
];
const NAMES: Record<number, string> = { 1: "坎", 2: "坤", 3: "震", 4: "巽", 5: "中", 6: "乾", 7: "兑", 8: "艮", 9: "离" };

/** 小九宫格：cells[宫] 为该宫要显示的文字，hl 为要突出的宫 */
export function Grid({ cells, hl = [], caption }: { cells: Record<number, string>; hl?: number[]; caption: string }) {
  const en = useLang() === "en";
  const conv = (x: string) => (en ? toEnglish(x) : x);
  return (
    <figure className="pp-grid">
      <div role="table" aria-label={conv(caption)}>
        {LAYOUT.map((row, r) => (
          <div role="row" key={r}>
            {row.map((p) => (
              <div role="cell" key={p} className={hl.includes(p) ? "hl" : ""}>
                <span className="pp-palace">{conv(`${NAMES[p]}${p}`)}</span>
                <span className="pp-text">{conv(cells[p] ?? "")}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <figcaption>{conv(caption)}</figcaption>
    </figure>
  );
}

// ---- 例题：程序排出的结果 ----

export const EARTH: Record<number, string> = { 1: "己", 2: "庚", 3: "辛", 4: "壬", 5: "癸", 6: "丁", 7: "丙", 8: "乙", 9: "戊" };

export const STAR_HOME: Record<number, string> = { 1: "天蓬", 8: "天任", 3: "天冲", 4: "天辅", 9: "天英", 2: "天芮（天禽）", 7: "天柱", 6: "天心", 5: "天禽" };
export const GATE_HOME: Record<number, string> = { 1: "休门", 8: "生门", 3: "伤门", 4: "杜门", 9: "景门", 2: "死门", 7: "惊门", 6: "开门" };

export const HEAVEN: Record<number, string> = {
  1: "天英 戊", 8: "天芮禽 庚癸", 3: "天柱 丙", 4: "天心 丁", 9: "天蓬 己", 2: "天任 乙", 7: "天冲 辛", 6: "天辅 壬",
};
export const GATES: Record<number, string> = { 1: "死门", 8: "惊门", 3: "开门", 4: "休门", 9: "生门", 2: "伤门", 7: "杜门", 6: "景门" };
export const GODS: Record<number, string> = { 1: "太阴", 8: "六合", 3: "白虎", 4: "玄武", 9: "九地", 2: "九天", 7: "值符", 6: "腾蛇" };
export const HIDDEN: Record<number, string> = { 1: "乙", 8: "辛", 3: "壬", 4: "戊", 9: "庚癸", 2: "丙", 7: "丁", 6: "己" };

export const FULL: Record<number, string> = Object.fromEntries(
  [1, 2, 3, 4, 6, 7, 8, 9].map((p) => [
    p,
    `${GODS[p]}\n${HEAVEN[p]}\n${GATES[p]}\n地 ${p === 2 ? "庚癸" : EARTH[p]}　隐 ${HIDDEN[p]}`,
  ]),
);

const RING = "坎1 → 艮8 → 震3 → 巽4 → 离9 → 坤2 → 兑7 → 乾6 →（回到坎1）";

export function PaipanGuide({ onOpenExample }: Props) {
  const lang = useLang();
  const [chinese, setChinese] = useState(false);
  if (lang !== "zh" && !chinese)
    return (
      <>
        {lang === "bi" && <ShowChinese on={false} toggle={() => setChinese(true)} />}
        <EnglishOnly>
          {PaipanGuideEn({ onOpenExample })}
        </EnglishOnly>
      </>
    );
  return (
    <>
      {lang === "bi" && <ShowChinese on toggle={() => setChinese(false)} />}
      <PaipanGuideZh onOpenExample={onOpenExample} />
    </>
  );
}

/** 中英对照版的课文：英文版（术语附中文）与中文原文切换 */
export function ShowChinese({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <p className="buttons">
      <button type="button" className="toggle" onClick={toggle}>
        {on ? "看英文版 English version" : "看中文原文 Chinese version"}
      </button>
    </p>
  );
}

function PaipanGuideZh({ onOpenExample }: Props) {
  return (
    <article className="learn paipan">
      <header>
        <h2>阴盘排盘详解</h2>
        <p>
          本页一步一步讲本站阴盘是怎么排出来的，每一步都用同一个例题演示。例题的每个数字都由本站程序排出，可以点下面的按钮打开这个盘，对照着看。
          本站阴盘用<b>转盘</b>（九星、八门、八神绕外圈八宫旋转），中五宫的<b>天禽星寄坤二宫</b>，随天芮星同行。
        </p>
        <p className="hint">
          例题：2025-03-18（星期二）17:00，北京，按真太阳时起局。
        </p>
        <button type="button" onClick={onOpenExample}>在阴盘中打开例题的盘</button>
      </header>

      <nav className="learn-toc" aria-label="本页目录">
        <a href="#pp-basics">基本概念</a>
        <a href="#pp-time">1 定时间</a>
        <a href="#pp-pillars">2 四柱与农历</a>
        <a href="#pp-dun">3 阴阳遁</a>
        <a href="#pp-ju">4 局数</a>
        <a href="#pp-earth">5 地盘</a>
        <a href="#pp-lead">6 值符值使</a>
        <a href="#pp-heaven">7 九星天盘</a>
        <a href="#pp-gates">8 八门</a>
        <a href="#pp-gods">9 八神</a>
        <a href="#pp-hidden">10 隐干</a>
        <a href="#pp-marks">11 空亡马星四害</a>
        <a href="#pp-result">完整盘面</a>
      </nav>

      <section id="pp-basics">
        <h3>基本概念</h3>
        <p>
          <b>九宫</b>按洛书排列：上为南、下为北、左为东、右为西。九宫的数字（宫数）是排盘时“飞宫”的顺序：1→2→3……→9 为顺飞，9→8→7……→1 为逆飞。
          中五宫不放门，阴盘把中五宫的地盘干寄到坤二宫。
        </p>
        <Grid cells={{ 1: "北", 2: "西南", 3: "东", 4: "东南", 5: "", 6: "西北", 7: "西", 8: "东北", 9: "南" }} caption="洛书九宫：宫名、宫数与方位" />
        <p>
          <b>外圈八宫</b>：转盘时九星、八门、八神沿外圈八宫顺时针或逆时针转。顺时针的次序是：{RING}。
        </p>
        <p>
          <b>三奇六仪</b>：十干中甲最尊，藏而不见，“遁”在六仪之下。六仪是戊、己、庚、辛、壬、癸，三奇是乙、丙、丁。布地盘的次序固定为：
          <b>戊 己 庚 辛 壬 癸 丁 丙 乙</b>。六个甲各藏在一个仪下：甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸，叫<b>旬首</b>。
        </p>
        <p>
          <b>九星、八门的本位</b>：每颗星、每个门都有自己的本宫（下图）。排盘就是把它们从本宫转到当时该在的宫。
        </p>
        <Grid cells={Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => [p, `${STAR_HOME[p]}${GATE_HOME[p] ? "\n" + GATE_HOME[p] : ""}`]))} caption="九星、八门的本宫" />
      </section>

      <section id="pp-time">
        <h3>第 1 步：定时间（真太阳时）</h3>
        <p>
          古人按太阳计时，正午是太阳最高的时刻。钟表用的是时区的标准时间，和当地的太阳时有差：一是经度差（每差 1 度差 4 分钟），二是“均时差”（地球公转轨道是椭圆，一年中会在 ±16 分钟之间变化）。
          开启“真太阳时”后，本站先把钟表时间换成当地真太阳时，再定时辰。
        </p>
        <p className="pp-example">
          <b>例：</b>北京东经 116.41°，比东八区的标准经线 120° 偏西 3.59°，慢 14.4 分钟；当天均时差 −8.0 分钟。钟表 17:00 → 真太阳时 <b>16:37</b>。
          17:00 本是酉时（17–19 点），换成真太阳时后是<b>申时</b>（15–17 点）。可见真太阳时会直接改变时辰，进而改变整个盘。
        </p>
        <p>
          <b>换日</b>：本站默认“子初换日”，23 点起算次日（23–1 点都是子时，属次日）；也可在设置里改为零点换日。
        </p>
      </section>

      <section id="pp-pillars">
        <h3>第 2 步：四柱与农历</h3>
        <ul>
          <li><b>年柱</b>以立春为界换年，不以正月初一。</li>
          <li><b>月柱</b>以“节”换月（立春、惊蛰、清明……），不以农历初一。</li>
          <li><b>日柱</b>按六十甲子逐日循环；<b>时柱</b>由日干推出（五鼠遁）。</li>
          <li><b>农历日期</b>用来定局数（下一步）。</li>
        </ul>
        <p className="pp-example">
          <b>例：</b>乙巳年　己卯月　丙戌日　丙申时；农历二月十九。时柱是丙申，不是钟表时间对应的丁酉。
        </p>
      </section>

      <section id="pp-dun">
        <h3>第 3 步：定阴阳遁</h3>
        <p>
          看起局时刻之前最近的一个节气：从<b>冬至到芒种</b>（冬至、小寒、大寒、立春、雨水、惊蛰、春分、清明、谷雨、立夏、小满、芒种）为<b>阳遁</b>；
          从<b>夏至到大雪</b>为<b>阴遁</b>。阳遁顺布、阴遁逆布，后面每一步“顺”还是“逆”都由它决定。
        </p>
        <p className="pp-example">
          <b>例：</b>上一个节气是惊蛰（2025-03-05 16:07），下一个是春分（03-20 17:01），在冬至到夏至之间，为<b>阳遁</b>。
        </p>
      </section>

      <section id="pp-ju">
        <h3>第 4 步：定局数</h3>
        <p>
          阴盘的局数不按节气三元，而是用年、月、日、时相加：
        </p>
        <p className="pp-formula">局数 ＝（年支序数 ＋ 农历月 ＋ 农历日 ＋ 时支序数）÷ 9 的余数，余 0 作 9</p>
        <ul>
          <li>地支序数：子 1、丑 2、寅 3、卯 4、辰 5、巳 6、午 7、未 8、申 9、酉 10、戌 11、亥 12。</li>
          <li>年支默认按立春换年（与年柱一致），设置里可改为按正月初一换年。</li>
          <li>闰月按本月的月数算，如闰四月算 4。</li>
        </ul>
        <p className="pp-example">
          <b>例：</b>年支巳 = 6，农历二月 = 2，十九日 = 19，时支申 = 9。6 ＋ 2 ＋ 19 ＋ 9 ＝ 36，36 ÷ 9 余 0，作 9。合上一步：<b>阳遁九局</b>。
        </p>
      </section>

      <section id="pp-earth">
        <h3>第 5 步：布地盘</h3>
        <p>
          局数是几，<b>戊</b>就从几宫起，然后按“戊己庚辛壬癸丁丙乙”的次序飞布九宫：阳遁顺飞（宫数加一），阴遁逆飞（宫数减一），满 9 回 1。
          地盘是固定的“地”，这一局之内不动。中五宫的干寄在坤二宫，所以坤宫有两个地盘干。
        </p>
        <p className="pp-example">
          <b>例：</b>阳遁九局，戊起离 9 宫，顺飞：戊 9、己 1、庚 2、辛 3、壬 4、癸 5（寄坤 2）、丁 6、丙 7、乙 8。
        </p>
        <Grid cells={EARTH} hl={[9]} caption="例题地盘：戊起离九，顺飞；中五癸寄坤二" />
      </section>

      <section id="pp-lead">
        <h3>第 6 步：找旬首，定值符、值使</h3>
        <p>
          看时柱在哪一旬：从时柱往前数到最近的“甲×”，那个甲就是旬首，它藏在对应的仪下。在地盘上找到这个仪所在的宫：
          这一宫本位的星就是<b>值符</b>（当值的星），本位的门就是<b>值使</b>（当值的门）。旬首落中五宫时，值符为天禽。
        </p>
        <p className="pp-example">
          <b>例：</b>时柱丙申，往前数：丙申 ← 乙未 ← 甲午，旬首是<b>甲午，藏在辛下</b>（甲午辛）。地盘辛在<b>震 3 宫</b>，震宫本位是天冲星、伤门，所以<b>值符天冲、值使伤门</b>。
        </p>
      </section>

      <section id="pp-heaven">
        <h3>第 7 步：转九星，得天盘</h3>
        <p>
          <b>值符星加时干</b>：把值符星转到地盘上时干所在的宫（时干是甲时，用旬首的仪；时干在中五宫时，按坤二宫算）。其他星保持原来的相对位置，沿外圈一起转过同样的格数。
          每颗星都带着它本宫的地盘干一起走，这就是该宫的<b>天盘干</b>。天禽随天芮同行，所以天芮所到之宫有两个天盘干。
        </p>
        <p className="pp-example">
          <b>例：</b>时干丙，地盘丙在<b>兑 7 宫</b>，值符天冲从震 3 转到兑 7。在外圈上从震到兑顺时针是 4 格，所以每颗星都顺时针转 4 格（正好到对宫）：
          天蓬 坎→离、天任 艮→坤、天冲 震→兑、天辅 巽→乾、天英 离→坎、天芮（带天禽）坤→艮、天柱 兑→震、天心 乾→巽。
          天冲带着震宫地盘的辛到兑，所以兑宫天盘是辛；天芮带着坤宫的庚、癸到艮，所以艮宫天盘是庚癸。
        </p>
        <Grid cells={HEAVEN} hl={[7]} caption="例题九星与天盘干：值符天冲加时干丙（兑七）" />
      </section>

      <section id="pp-gates">
        <h3>第 8 步：转八门</h3>
        <p>
          <b>值使门随时辰走</b>：从旬首所在的宫（第 6 步那一宫）开始，旬首时算第一宫，按九宫数一路数到时柱：阳遁顺数，阴遁逆数（这里要经过中五宫）。
          数到哪一宫，值使门就到哪一宫；落中五宫时寄坤二宫。其他门保持相对位置，沿外圈一起转过同样的格数。
        </p>
        <p className="pp-example">
          <b>例：</b>旬首甲午在震 3，阳遁顺数：甲午 3 宫、乙未 4 宫、丙申 <b>5 宫</b>。落中五，寄坤 2，所以<b>值使伤门到坤 2</b>。
          伤门本宫震 3 到坤 2，外圈顺时针 3 格，其他门也都顺时针转 3 格：休门 坎→巽、生门 艮→离、杜门 巽→兑、景门 离→乾、死门 坤→坎、惊门 兑→艮、开门 乾→震。
        </p>
        <Grid cells={GATES} hl={[2]} caption="例题八门：值使伤门随时辰到中五，寄坤二" />
      </section>

      <section id="pp-gods">
        <h3>第 9 步：排八神</h3>
        <p>
          八神的次序是：<b>值符、腾蛇、太阴、六合、白虎、玄武、九地、九天</b>。值符神放在值符星所在的宫，其余依次排开：阳遁沿外圈顺时针，阴遁逆时针。
        </p>
        <p className="pp-example">
          <b>例：</b>值符星天冲在兑 7，值符神也在兑 7，阳遁顺时针：兑 7 值符、乾 6 腾蛇、坎 1 太阴、艮 8 六合、震 3 白虎、巽 4 玄武、离 9 九地、坤 2 九天。
        </p>
        <Grid cells={GODS} hl={[7]} caption="例题八神：值符随值符星，阳遁顺时针" />
      </section>

      <section id="pp-hidden">
        <h3>第 10 步：排隐干</h3>
        <p>
          隐干表示暗中的因素。把<b>时干放到值使门所在的宫</b>，其余地盘干保持相对位置，沿外圈一起转过同样的格数，得到每宫的隐干。
          如果值使门正好落在时干的地盘宫（甲时都是这样），这样转出来与地盘完全相同，本站改为：时干入中五宫，按阳顺阴逆飞布九宫（时干本在中五宫时，改用坤宫地盘干入中）。
        </p>
        <p className="pp-example">
          <b>例：</b>时干丙在地盘兑 7，值使门在坤 2，从兑到坤是外圈逆时针 1 格，所以每个地盘干都逆时针挪 1 格作隐干：坤 2 隐丙、离 9 隐庚癸（坤宫两个干一起挪）、巽 4 隐戊、震 3 隐壬、艮 8 隐辛、坎 1 隐乙、乾 6 隐己、兑 7 隐丁。
        </p>
        <Grid cells={HIDDEN} hl={[2]} caption="例题隐干：时干丙加值使门所在的坤二" />
      </section>

      <section id="pp-marks">
        <h3>第 11 步：空亡、马星与四害</h3>
        <ul>
          <li>
            <b>空亡</b>：每一旬十个干配十个支，剩下的两个支为空亡。甲子旬空戌亥、甲戌旬空申酉、甲申旬空午未、甲午旬空辰巳、甲辰旬空寅卯、甲寅旬空子丑。地支所在的宫即空亡之宫。
          </li>
          <li>
            <b>马星</b>按时支三合：申子辰马在寅、寅午戌马在申、巳酉丑马在亥、亥卯未马在巳。
          </li>
          <li>
            <b>击刑</b>（天盘干落在相刑之宫）：戊落震 3、己落坤 2、庚落艮 8、辛落离 9、壬癸落巽 4。
          </li>
          <li>
            <b>入墓</b>：乙丙戊落乾 6、丁己庚落艮 8、辛壬落巽 4、癸落坤 2。
          </li>
          <li>
            <b>门迫</b>（门克宫）：休门落离、生门死门落坎、伤门杜门落坤艮、景门落乾兑、惊门开门落震巽。
          </li>
        </ul>
        <p className="pp-example">
          <b>例：</b>甲午旬空<b>辰巳</b>，辰巳都在巽 4，巽宫空亡。时支申，申子辰马在寅，寅在艮 8，<b>马星在艮</b>。
          艮宫天盘有庚：庚落艮既是<b>击刑</b>又是<b>入墓</b>。门迫有四处：死门落坎 1、开门落震 3、伤门落坤 2、景门落乾 6。
        </p>
      </section>

      <section id="pp-result">
        <h3>完整盘面</h3>
        <p>把上面几步叠在一起，每宫从上到下是：八神、九星与天盘干、八门、地盘干与隐干。</p>
        <Grid cells={FULL} caption="例题完整盘面：阳遁九局，丙申时，值符天冲、值使伤门" />
        <button type="button" onClick={onOpenExample}>在阴盘中打开这个盘</button>
        <p className="hint">
          打开后与本页对照，应当一宫不差。想练习的话，可以自己选一个时间，先按本页手算，再到“阴盘”页起局核对。排好盘之后怎么断事，见“用神分析”。
        </p>
      </section>
    </article>
  );
}
