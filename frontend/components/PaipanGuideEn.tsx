/**
 * 阴盘排盘教程的英文版。结构、例题和图与 PaipanGuide 相同，改一处要同步另一处。
 * 盘上的干支、星、门、神保留中文，正文第一次出现时注英文。
 */

import { EARTH, FULL, GATE_HOME, GATES, GODS, Grid, HEAVEN, HIDDEN, STAR_HOME, type Props } from "./PaipanGuide";

const RING = "坎1 → 艮8 → 震3 → 巽4 → 离9 → 坤2 → 兑7 → 乾6 → (back to 坎1)";

export function PaipanGuideEn({ onOpenExample }: Props) {
  return (
    <article className="learn paipan">
      <header>
        <h2>Casting a Yin chart, step by step</h2>
        <p>
          This page walks through how this site casts a Yin chart (阴盘), using one worked example throughout. Every number in the example
          comes from this site&apos;s program; open the chart with the button below and follow along. This site uses the <b>rotating plate</b>{" "}
          (转盘: stars, gates and deities rotate around the eight outer palaces), and the center palace&apos;s star{" "}
          <b>天禽 lodges in 坤 palace 2</b>, travelling with 天芮.
        </p>
        <p className="hint">Example: 2025-03-18 (Tuesday) 17:00, Beijing, cast in true solar time.</p>
        <button type="button" onClick={onOpenExample}>Open the example chart</button>
      </header>

      <nav className="learn-toc" aria-label="Contents">
        <a href="#pp-basics">Basics</a>
        <a href="#pp-time">1 Time</a>
        <a href="#pp-pillars">2 Pillars</a>
        <a href="#pp-dun">3 Yin/Yang Dun</a>
        <a href="#pp-ju">4 Ju number</a>
        <a href="#pp-earth">5 Earth plate</a>
        <a href="#pp-lead">6 Duty star &amp; gate</a>
        <a href="#pp-heaven">7 Stars &amp; heaven plate</a>
        <a href="#pp-gates">8 Gates</a>
        <a href="#pp-gods">9 Deities</a>
        <a href="#pp-hidden">10 Hidden stems</a>
        <a href="#pp-marks">11 Void, horse, harms</a>
        <a href="#pp-result">Full chart</a>
      </nav>

      <section id="pp-basics">
        <h3>Basics</h3>
        <p>
          The <b>nine palaces</b> (九宫) follow the Luo Shu: south at the top, north at the bottom, east on the left, west on the right. Each
          palace&apos;s number sets the order of “flying”: 1→2→3…→9 flies forward, 9→8→7…→1 flies backward. The center palace 5 holds no gate,
          and the Yin chart lodges its earth-plate stem in 坤 palace 2.
        </p>
        <Grid
          cells={{ 1: "N", 2: "SW", 3: "E", 4: "SE", 5: "", 6: "NW", 7: "W", 8: "NE", 9: "S" }}
          caption="The Luo Shu palaces: name, number and direction"
        />
        <p>
          <b>The outer ring</b>: on a rotating plate, stars, gates and deities move around the eight outer palaces, clockwise or anticlockwise.
          Clockwise order: {RING}.
        </p>
        <p>
          <b>Three Wonders and Six Yi</b> (三奇六仪): of the ten stems, 甲 (Jia) is the most honored; it stays hidden, “escaping” (遁) under
          the six Yi. The six Yi are 戊 己 庚 辛 壬 癸; the Three Wonders are 乙 丙 丁. The earth plate is always laid out in the order{" "}
          <b>戊 己 庚 辛 壬 癸 丁 丙 乙</b>. Each of the six 甲 hides under one Yi — 甲子戊, 甲戌己, 甲申庚, 甲午辛, 甲辰壬, 甲寅癸 — called
          the <b>Xun head</b> (旬首).
        </p>
        <p>
          <b>Home palaces of the stars and gates</b>: every star (九星) and gate (八门) has a home palace (below). Casting a chart means moving
          each from its home to where it belongs at that moment.
        </p>
        <Grid
          cells={Object.fromEntries(
            [1, 2, 3, 4, 5, 6, 7, 8, 9].map((p) => [p, `${STAR_HOME[p]}${GATE_HOME[p] ? "\n" + GATE_HOME[p] : ""}`]),
          )}
          caption="Home palaces of the nine stars and eight gates"
        />
      </section>

      <section id="pp-time">
        <h3>Step 1: Fix the time (true solar time)</h3>
        <p>
          The ancients kept time by the sun: noon is when the sun is highest. Clocks show the time zone&apos;s standard time, which differs
          from local solar time in two ways: longitude (4 minutes per degree) and the “equation of time” (Earth&apos;s orbit is an ellipse,
          so it varies within ±16 minutes over the year). With true solar time on, this site converts clock time to local true solar time
          before fixing the hour.
        </p>
        <p className="pp-example">
          <b>Example:</b> Beijing is at 116.41°E, 3.59° west of the UTC+8 meridian at 120°, so 14.4 minutes slow; that day the equation of time
          is −8.0 minutes. Clock 17:00 → true solar time <b>16:37</b>. 17:00 would be the 酉 (You) hour (17–19), but in true solar time it is
          the <b>申 (Shen) hour</b> (15–17). True solar time can change the hour, and with it the whole chart.
        </p>
        <p>
          <b>Day change</b>: by default the day changes at the start of 子 hour, 23:00 (23–1 is all 子 hour, counted as the next day); you
          can switch to midnight in the settings.
        </p>
      </section>

      <section id="pp-pillars">
        <h3>Step 2: The four pillars and the lunar date</h3>
        <ul>
          <li>The <b>year pillar</b> changes at 立春 (Start of Spring), not Lunar New Year.</li>
          <li>The <b>month pillar</b> changes at each “jie” solar term (立春, 惊蛰, 清明…), not at the lunar new moon.</li>
          <li>
            The <b>day pillar</b> runs through the sixty-day cycle; the <b>hour pillar</b> follows from the day stem (the Five Rats rule, 五鼠遁).
          </li>
          <li>The <b>lunar date</b> is used to find the Ju number (next step).</li>
        </ul>
        <p className="pp-example">
          <b>Example:</b> 乙巳 year, 己卯 month, 丙戌 day, 丙申 hour; lunar month 2, day 19. The hour pillar is 丙申, not the 丁酉 the clock
          time would give.
        </p>
      </section>

      <section id="pp-dun">
        <h3>Step 3: Yin or Yang Dun</h3>
        <p>
          Look at the most recent solar term before the chart time. From <b>冬至 (winter solstice) to 芒种</b> (冬至, 小寒, 大寒, 立春, 雨水,
          惊蛰, 春分, 清明, 谷雨, 立夏, 小满, 芒种) it is <b>Yang Dun</b> (阳遁); from <b>夏至 (summer solstice) to 大雪</b> it is{" "}
          <b>Yin Dun</b> (阴遁). Yang Dun lays things out forward, Yin Dun backward; this decides “forward” or “backward” in every later step.
        </p>
        <p className="pp-example">
          <b>Example:</b> the previous term is 惊蛰 (2025-03-05 16:07) and the next is 春分 (03-20 17:01), between the winter and summer
          solstices: <b>Yang Dun</b>.
        </p>
      </section>

      <section id="pp-ju">
        <h3>Step 4: The Ju number</h3>
        <p>The Yin chart doesn&apos;t take its Ju (局) from the solar-term cycles; it adds up year, month, day and hour:</p>
        <p className="pp-formula">Ju = (year-branch number + lunar month + lunar day + hour-branch number) mod 9; a remainder of 0 counts as 9</p>
        <ul>
          <li>Branch numbers: 子 1, 丑 2, 寅 3, 卯 4, 辰 5, 巳 6, 午 7, 未 8, 申 9, 酉 10, 戌 11, 亥 12.</li>
          <li>By default the year branch changes at 立春 (like the year pillar); the settings can switch it to Lunar New Year.</li>
          <li>A leap month counts as its month number; leap month 4 counts as 4.</li>
        </ul>
        <p className="pp-example">
          <b>Example:</b> year branch 巳 = 6, lunar month 2, day 19, hour branch 申 = 9. 6 + 2 + 19 + 9 = 36; 36 mod 9 = 0, so 9. With the
          previous step: <b>Yang Dun, Ju 9</b> (阳遁九局).
        </p>
      </section>

      <section id="pp-earth">
        <h3>Step 5: Lay out the earth plate</h3>
        <p>
          <b>戊</b> starts in the palace numbered by the Ju, then the stems fly through the palaces in the order 戊己庚辛壬癸丁丙乙: forward in
          Yang Dun (number + 1), backward in Yin Dun (number − 1), wrapping from 9 to 1. The earth plate (地盘) is the fixed “ground” and
          doesn&apos;t move within the chart. The center palace&apos;s stem lodges in 坤 palace 2, so 坤 has two earth stems.
        </p>
        <p className="pp-example">
          <b>Example:</b> Yang Dun Ju 9: 戊 starts in 离 palace 9 and flies forward: 戊 9, 己 1, 庚 2, 辛 3, 壬 4, 癸 5 (lodged in 坤 2), 丁 6,
          丙 7, 乙 8.
        </p>
        <Grid cells={EARTH} hl={[9]} caption="Example earth plate: 戊 starts in 离 9 and flies forward; 癸 from the center lodges in 坤 2" />
      </section>

      <section id="pp-lead">
        <h3>Step 6: Find the Xun head; the Duty Star and Duty Gate</h3>
        <p>
          Find the hour pillar&apos;s decade (旬): count back from the hour pillar to the nearest 甲 pillar. That 甲 is the Xun head, hidden
          under its Yi. Find that Yi on the earth plate: the star whose home is that palace is the <b>Duty Star</b> (值符), and the gate whose
          home it is, the <b>Duty Gate</b> (值使). If the Xun head is in the center palace, the Duty Star is 天禽.
        </p>
        <p className="pp-example">
          <b>Example:</b> hour 丙申; counting back: 丙申 ← 乙未 ← 甲午. The Xun head is <b>甲午, hidden under 辛</b> (甲午辛). Earth 辛 is in{" "}
          <b>震 palace 3</b>, home of the star 天冲 and the gate 伤门, so <b>the Duty Star is 天冲 and the Duty Gate is 伤门</b>.
        </p>
      </section>

      <section id="pp-heaven">
        <h3>Step 7: Rotate the stars to get the heaven plate</h3>
        <p>
          <b>The Duty Star goes to the hour stem</b>: move the Duty Star to the palace where the hour stem sits on the earth plate (for a 甲 hour,
          use the Xun head&apos;s Yi; if the hour stem is in the center, use 坤 2). The other stars keep their relative places and turn the same
          number of steps around the ring. Each star carries its home palace&apos;s earth stem with it: that is the palace&apos;s{" "}
          <b>heaven-plate stem</b> (天盘干). 天禽 travels with 天芮, so wherever 天芮 goes has two heaven stems.
        </p>
        <p className="pp-example">
          <b>Example:</b> the hour stem is 丙; earth 丙 is in <b>兑 palace 7</b>, so the Duty Star 天冲 moves from 震 3 to 兑 7. Clockwise from 震
          to 兑 is 4 steps, so every star turns 4 steps clockwise (to its opposite palace): 天蓬 坎→离, 天任 艮→坤, 天冲 震→兑, 天辅 巽→乾,
          天英 离→坎, 天芮 (with 天禽) 坤→艮, 天柱 兑→震, 天心 乾→巽. 天冲 carries 震&apos;s earth stem 辛 to 兑, so 兑&apos;s heaven stem
          is 辛; 天芮 carries 坤&apos;s 庚 and 癸 to 艮, so 艮&apos;s heaven stems are 庚癸.
        </p>
        <Grid cells={HEAVEN} hl={[7]} caption="Example stars and heaven stems: Duty Star 天冲 on hour stem 丙 (兑 7)" />
      </section>

      <section id="pp-gates">
        <h3>Step 8: Rotate the gates</h3>
        <p>
          <b>The Duty Gate follows the hour</b>: start at the Xun head&apos;s palace (from step 6), counting the Xun head hour as the first, and
          count through the palace numbers to the hour pillar: forward in Yang Dun, backward in Yin Dun (the center palace is included here).
          Wherever the count ends is where the Duty Gate goes; if it is the center, it lodges in 坤 2. The other gates keep their relative
          places and turn the same number of steps around the ring.
        </p>
        <p className="pp-example">
          <b>Example:</b> the Xun head 甲午 is in 震 3; counting forward: 甲午 palace 3, 乙未 palace 4, 丙申 <b>palace 5</b>. That is the center,
          lodged in 坤 2, so <b>the Duty Gate 伤门 goes to 坤 2</b>. From its home 震 3 to 坤 2 is 3 steps clockwise, so every gate turns 3 steps
          clockwise: 休门 坎→巽, 生门 艮→离, 杜门 巽→兑, 景门 离→乾, 死门 坤→坎, 惊门 兑→艮, 开门 乾→震.
        </p>
        <Grid cells={GATES} hl={[2]} caption="Example gates: the Duty Gate 伤门 reaches the center with the hour and lodges in 坤 2" />
      </section>

      <section id="pp-gods">
        <h3>Step 9: Place the eight deities</h3>
        <p>
          The deities (八神) go in the order <b>值符, 腾蛇, 太阴, 六合, 白虎, 玄武, 九地, 九天</b> (Chief, Serpent, Moon, Harmony, Tiger,
          Tortoise, Earth, Heaven). The Chief deity 值符 goes with the Duty Star, and the rest follow around the ring: clockwise in Yang Dun,
          anticlockwise in Yin Dun.
        </p>
        <p className="pp-example">
          <b>Example:</b> the Duty Star 天冲 is in 兑 7, so the deity 值符 is too; Yang Dun goes clockwise: 兑 7 值符, 乾 6 腾蛇, 坎 1 太阴,
          艮 8 六合, 震 3 白虎, 巽 4 玄武, 离 9 九地, 坤 2 九天.
        </p>
        <Grid cells={GODS} hl={[7]} caption="Example deities: 值符 with the Duty Star, clockwise in Yang Dun" />
      </section>

      <section id="pp-hidden">
        <h3>Step 10: Hidden stems</h3>
        <p>
          Hidden stems (隐干) show what is going on beneath the surface. Put <b>the hour stem in the Duty Gate&apos;s palace</b>; the other earth
          stems keep their relative places and turn the same number of steps around the ring, giving each palace&apos;s hidden stem. If the Duty
          Gate lands right on the hour stem&apos;s earth palace (always so in a 甲 hour), this would just copy the earth plate, so this site
          instead puts the hour stem in the center and flies it through the palaces, forward in Yang Dun and backward in Yin Dun (if the hour
          stem was already in the center, 坤&apos;s earth stem goes to the center instead).
        </p>
        <p className="pp-example">
          <b>Example:</b> the hour stem 丙 is in earth 兑 7 and the Duty Gate is in 坤 2; 兑 to 坤 is 1 step anticlockwise, so every earth stem
          moves 1 step anticlockwise to become a hidden stem: 坤 2 hides 丙, 离 9 hides 庚癸 (坤&apos;s two stems move together), 巽 4 hides
          戊, 震 3 hides 壬, 艮 8 hides 辛, 坎 1 hides 乙, 乾 6 hides 己, 兑 7 hides 丁.
        </p>
        <Grid cells={HIDDEN} hl={[2]} caption="Example hidden stems: hour stem 丙 on the Duty Gate's palace, 坤 2" />
      </section>

      <section id="pp-marks">
        <h3>Step 11: Void, horse star and the four harms</h3>
        <ul>
          <li>
            <b>Void</b> (空亡): each decade pairs ten stems with ten branches; the two branches left over are void. 甲子 decade: 戌亥; 甲戌: 申酉;
            甲申: 午未; 甲午: 辰巳; 甲辰: 寅卯; 甲寅: 子丑. The palaces holding those branches are void.
          </li>
          <li>
            <b>Horse star</b> (马星), by the hour branch&apos;s triad: 申子辰 → 寅, 寅午戌 → 申, 巳酉丑 → 亥, 亥卯未 → 巳.
          </li>
          <li>
            <b>Punishment</b> (击刑, a heaven stem in the palace that punishes it): 戊 in 震 3, 己 in 坤 2, 庚 in 艮 8, 辛 in 离 9, 壬 and 癸 in
            巽 4.
          </li>
          <li>
            <b>Tomb</b> (入墓): 乙丙戊 in 乾 6, 丁己庚 in 艮 8, 辛壬 in 巽 4, 癸 in 坤 2.
          </li>
          <li>
            <b>Oppressed gate</b> (门迫, the gate controls its palace): 休门 in 离, 生门 and 死门 in 坎, 伤门 and 杜门 in 坤 or 艮, 景门 in 乾
            or 兑, 惊门 and 开门 in 震 or 巽.
          </li>
        </ul>
        <p className="pp-example">
          <b>Example:</b> the 甲午 decade has <b>辰巳</b> void; both are in 巽 4, so 巽 is void. The hour branch is 申; 申子辰 puts the horse in
          寅, which is in 艮 8: <b>the horse star is in 艮</b>. 艮&apos;s heaven plate has 庚: 庚 in 艮 is both a <b>punishment</b> and a{" "}
          <b>tomb</b>. There are four oppressed gates: 死门 in 坎 1, 开门 in 震 3, 伤门 in 坤 2, 景门 in 乾 6.
        </p>
      </section>

      <section id="pp-result">
        <h3>The full chart</h3>
        <p>
          Stack the steps together. In each palace, top to bottom: deity, star and heaven stem, gate, earth stem (地) and hidden stem (隐).
        </p>
        <Grid cells={FULL} caption="Full example chart: Yang Dun Ju 9, 丙申 hour, Duty Star 天冲, Duty Gate 伤门" />
        <button type="button" onClick={onOpenExample}>Open this chart</button>
        <p className="hint">
          Once open, it should match this page palace for palace. To practise, pick a time, work it out by hand with this page, then check it
          on the Yin chart tab. For how to read a chart once it is cast, see “Reading the signifiers”.
        </p>
      </section>
    </article>
  );
}
