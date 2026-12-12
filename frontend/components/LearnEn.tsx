/**
 * 用神科普页的英文版。内容、例题与 Learn 相同，改一处要同步另一处。
 * 干支、星、门、神保留中文，第一次出现时注英文。
 */

import { Table, type Props } from "./Learn";

type Topic = { matter: string; main: string; aux: string; look: string; example: string };

const TOPICS: Topic[] = [
  {
    matter: "Wealth and business",
    main: "生门 (Life gate: profit), 戊 (capital)",
    aux: "开门 for the shop or company; 六合 for agents and deals; the day stem is you, the hour stem the goods or customers",
    look: "生门 in a thriving palace that feeds it means there is profit to be had; 戊 void or in a tomb means the capital is hard to recover.",
    example:
      "生门 in 离 9 (Fire feeds Earth: the palace feeds the gate), 戊 neither void nor in a tomb: the business has outside support and is worth doing. If 生门 is void, the profit is visible but out of reach.",
  },
  {
    matter: "Work and career",
    main: "开门 (Open gate: the job, the employer)",
    aux: "值符 for the boss; 景门 for proposals and documents; your birth-year stem's palace for yourself",
    look: "开门 thriving and free of the four harms means a good job; 开门's palace feeding your birth-year palace means the employer wants you and treats you well.",
    example:
      "开门 in 震 3 (Metal controls Wood: 门迫, oppressed): the job exists but is stressful and tiring. 值符's palace feeding your birth-year palace means the boss values you.",
  },
  {
    matter: "Love and marriage",
    main: "乙 for the woman, 庚 for the man",
    aux: "六合 for marriage and matchmakers; 丁 for another woman, 丙 for another man; both birth-year stems",
    look: "Compare the palaces of 乙 and 庚: feeding means affection, controlling means friction. 六合 neither void nor in a tomb means marriage comes easily.",
    example:
      "庚 in 乾 6 (Metal), 乙 in 坎 1 (Water): Metal feeds Water, the man's palace feeds the woman's, so he takes the initiative and gives more. If 丁 shares 乙's palace, there may be someone else around her.",
  },
  {
    matter: "Illness",
    main: "天芮 (the illness)",
    aux: "天心 and 乙 for doctors and medicine; the palace shows the body part; 死门 shows how serious",
    look: "天芮's palace shows where the illness is; 天心's palace controlling 天芮's means the treatment works; 天芮 strong with 死门 means a serious illness.",
    example:
      "天芮 in 坤 2: the stomach, spleen or abdomen. 天心 in 震 3 (Wood controls Earth): medicine can control it; treat it actively. For reference only; see a doctor if you feel unwell.",
  },
  {
    matter: "Exams and study",
    main: "天辅 (school, teachers), 景门 (exam papers, grades)",
    aux: "丁 for essays and admission letters; your birth-year stem for your own state",
    look: "景门 thriving, neither void nor in a tomb, means good grades; 丁's palace feeding your birth-year palace means admission is likely.",
    example:
      "景门 in 巽 4 (Wood feeds Fire: the palace feeds the gate), 丁 free of harms: you perform normally, helped by teachers or materials. If 景门 is in a tomb (Fire in 乾 6), you can't show your best.",
  },
  {
    matter: "Lawsuits and disputes",
    main: "惊门 (the case, lawyers), 开门 (the judge)",
    aux: "值符 for the plaintiff, 值使 for the defendant; 六合 for evidence and witnesses; 庚 for the opponent",
    look: "值符's palace controlling 值使's favors the plaintiff, and the reverse the defendant. Whichever side 开门's palace feeds, the judge leans that way.",
    example:
      "值符 in 乾 6 (Metal), 值使 in 震 3 (Wood): Metal controls Wood, the plaintiff has the upper hand. 六合 void: the evidence is thin; gather more before pressing on.",
  },
  {
    matter: "Travel",
    main: "The horse star, the day stem",
    aux: "九天 for flights and long trips; 景门 for the road; the palace of the direction you're heading",
    look: "The horse star in the day stem's or your birth-year palace means you set off soon; void or punishment in the destination's palace means obstacles on the way.",
    example:
      "The horse star and the day stem both in 艮 8, 九天 free of harms: you leave soon and travel smoothly. If the destination's palace is void, change the date or route.",
  },
  {
    matter: "Lost things and missing people",
    main: "The hour stem (the thing or person)",
    aux: "玄武 for theft; 六合 for someone who ran off; the palace gives the direction",
    look: "The hour stem's palace is the direction; with 玄武 it was probably taken; in a tomb it is tucked away in a box, cupboard or corner.",
    example:
      "The hour stem in 艮 8, in a tomb: to the northeast, in a cupboard, drawer or corner, not lost. If 玄武 shares the palace, someone probably took it.",
  },
  {
    matter: "Property and moving",
    main: "生门 (the house), 死门 (land)",
    aux: "值符 for the buyer or owner, depending on who is host and who is guest; 九地 for stability and permanence",
    look: "生门 thriving with the palace feeding it means a good house; 生门 in a tomb or void means delays in paperwork or a problem with the property.",
    example:
      "生门 in 艮 8 (Earth with Earth: in harmony) with 九地: a solid house to live in for a long time. If a heaven stem in the same palace is in a tomb, the title or paperwork drags.",
  },
  {
    matter: "Partnerships and negotiation",
    main: "The day stem for you, the hour stem for the other side",
    aux: "六合 for willingness to cooperate; 开门 and 休门 for whether a deal is reached",
    look: "The hour stem's palace feeding the day stem's means they'll give ground; the day stem's palace controlling the hour stem's means you lead; 六合 void means their interest isn't real.",
    example:
      "The hour stem in 坎 1 (Water), the day stem in 震 3 (Wood): Water feeds Wood, the other side concedes. 六合 with 开门: the deal gets done.",
  },
  {
    matter: "Investing and stocks",
    main: "生门, 戊",
    aux: "值符 for the overall market; 玄武 and void for false information and getting stuck",
    look: "生门 and 戊 thriving and free of harms: you can invest. 戊 with 玄武 or void: beware false information and being trapped in a position.",
    example:
      "戊 void and with 玄武: the promised returns are mostly hollow; beware of fraud. Even if 值符's palace thrives and the market looks good, keep positions small.",
  },
  {
    matter: "Children and pregnancy",
    main: "The hour stem, 坤 palace",
    aux: "天芮 for the mother's body; 六合 and 九地 for stability",
    look: "The hour stem's palace thriving and free of harms means a stable pregnancy; the hour stem punished or with an oppressed gate calls for extra care.",
    example:
      "The hour stem in 坤 2 with 九地, the palace feeding the gate: a stable pregnancy. Health conclusions are for reference only; follow your doctor's advice.",
  },
];

const SEASONS = [
  ["Spring (寅 卯 months)", "Wood", "Fire", "Water", "Metal", "Earth"],
  ["Summer (巳 午 months)", "Fire", "Earth", "Wood", "Water", "Metal"],
  ["Autumn (申 酉 months)", "Metal", "Water", "Earth", "Fire", "Wood"],
  ["Winter (亥 子 months)", "Water", "Wood", "Metal", "Earth", "Fire"],
  ["Seasonal ends (辰 戌 丑 未 months)", "Earth", "Metal", "Fire", "Wood", "Water"],
];

const GATE_PALACE = [
  ["Palace feeds gate (宫生门)", "The palace helps; the matter gets outside support", "生门 in 离 9 (Fire feeds Earth)"],
  ["Gate and palace in harmony (比和)", "Steady, neither more nor less", "生门 in 艮 8 (Earth, Earth)"],
  ["Gate feeds palace (门生宫)", "The gate's strength drains away; you must give to gain", "休门 in 巽 4 (Water feeds Wood)"],
  ["Gate restrained (palace controls gate)", "The gate is held down; strength without outlet", "开门 in 离 9 (Fire controls Metal)"],
  ["Gate oppressed (门迫, gate controls palace)", "A lucky gate loses luck, an unlucky one gets worse; one of the four harms", "开门 in 震 3 (Metal controls Wood)"],
];

const HARMS = [
  ["Void (空亡)", "Empty: visible but out of reach, or not yet time", "Wait for it to be filled (a day or hour of the void branch) or clashed", "Palaces marked V (空) on the chart"],
  [
    "Tomb (入墓)",
    "Trapped, hidden, delayed",
    "Wait for the clash: 乾 6 戌 (clashed by 辰), 艮 8 丑 (by 未), 巽 4 辰 (by 戌), 坤 2 未 (by 丑)",
    "乙丙戊 in 乾, 丁己庚 in 艮, 辛壬 in 巽, 癸 in 坤; stars and gates by element: Wood in 坤, Fire in 乾, Metal in 艮, Water in 巽",
  ],
  ["Punishment (击刑)", "Injury, quarrels, infighting", "Resolve it by combination; avoid the punishing direction and time", "戊 in 震, 己 in 坤, 庚 in 艮, 辛 in 离, 壬癸 in 巽"],
  ["Oppressed gate (门迫)", "The gate controls its palace; work is a struggle", "Use another gate or direction, or bridge the elements", "The gate's element controls the palace's"],
];

const RELATIONS = [
  ["Signifier's palace feeds the birth-year palace", "The matter helps you; what you seek comes easily"],
  ["Birth-year palace controls the signifier's", "You can control the matter, but it takes effort"],
  ["Same element", "A steady relationship; look at the signifier's own strength"],
  ["Birth-year palace feeds the signifier's", "You give a lot; the return depends on the signifier's state"],
  ["Signifier's palace controls the birth-year palace", "The matter weighs on you: pressure or loss"],
];

const XUN = [
  ["甲子", "戊"], ["甲戌", "己"], ["甲申", "庚"], ["甲午", "辛"], ["甲辰", "壬"], ["甲寅", "癸"],
];

const GATES = [
  ["休门 Rest", "Water", "Lucky", "rest, family, benefactors, public office, reconciliation"],
  ["生门 Life", "Earth", "Lucky", "growth, profit, houses, livelihood"],
  ["伤门 Injury", "Wood", "Unlucky", "injury, competition, vehicles, debt collection"],
  ["杜门 Block", "Wood", "Neutral", "blockage, hiding, technical skills, secrecy"],
  ["景门 View", "Fire", "Neutral", "documents, publicity, bloodshed, banquets, glamor"],
  ["死门 Death", "Earth", "Unlucky", "stagnation, stubbornness, land, funerals"],
  ["惊门 Fear", "Metal", "Unlucky", "arguments, fright, lawsuits, talking for a living"],
  ["开门 Open", "Metal", "Lucky", "new ventures, work, companies, openness"],
];

const STARS = [
  ["天蓬 Peng", "Water", "boldness, risk, losing money, thieves, big ups and downs"],
  ["天任 Ren", "Earth", "steadiness, diligence, bearing burdens, land"],
  ["天冲 Chong", "Wood", "impulse, speed, action, sport"],
  ["天辅 Fu", "Wood", "culture, education, upbringing, support"],
  ["天禽 Qin", "Earth", "fairness, coordination, loyalty"],
  ["天英 Ying", "Fire", "impatience, beauty, vanity, brightness"],
  ["天芮 Rui", "Earth", "illness, problems, students, greed"],
  ["天柱 Zhu", "Metal", "eloquence, destruction, standing alone, alarm"],
  ["天心 Xin", "Metal", "medicine, strategy, leadership, management"],
];

const GODS = [
  ["值符 Chief", "leaders, benefactors, the core, nobility"],
  ["腾蛇 Serpent", "false alarms, entanglement, change, oddities, suspicion"],
  ["太阴 Moon", "hidden help, planning, privacy, subtlety"],
  ["六合 Harmony", "cooperation, marriage, agents, more than one"],
  ["白虎 Tiger", "ferocity, pressure, injury, roads, authority"],
  ["玄武 Tortoise", "deception, ambiguity, theft, vagueness"],
  ["九地 Earth", "stability, slowness, permanence, low places"],
  ["九天 Heaven", "height and distance, display, change, long journeys"],
];

const STEMS = [
  ["甲 Jia", "the leader, nobility; hides under the six Yi"],
  ["乙 Yi", "women, medicine, twists and turns, hope"],
  ["丙 Bing", "authority, brightness, impatience, another man"],
  ["丁 Ding", "documents, hope, another woman, the Jade Maiden"],
  ["戊 Wu", "money, capital, credit"],
  ["己 Ji", "desire, plans, private matters, land"],
  ["庚 Geng", "obstruction, opposition, men, toughness"],
  ["辛 Xin", "mistakes, change, blame"],
  ["壬 Ren", "flow, movement, prison, wisdom"],
  ["癸 Gui", "endings, secrets, sex, the net of heaven"],
];

const PALACES = [
  ["坎1 Kan", "North", "Water", "middle son", "kidneys, urinary system, ears, blood"],
  ["坤2 Kun", "Southwest", "Earth", "mother, housewife", "abdomen, spleen and stomach, right shoulder"],
  ["震3 Zhen", "East", "Wood", "eldest son", "liver, feet, left ribs"],
  ["巽4 Xun", "Southeast", "Wood", "eldest daughter", "gallbladder, thighs, left shoulder, nerves"],
  ["乾6 Qian", "Northwest", "Metal", "father, leaders", "head, lungs, right leg"],
  ["兑7 Dui", "West", "Metal", "youngest daughter", "mouth, teeth, lungs, right ribs"],
  ["艮8 Gen", "Northeast", "Earth", "youngest son", "hands, nose, back, left leg"],
  ["离9 Li", "South", "Fire", "middle daughter", "eyes, heart, head, blood pressure"],
];

const FORMATIONS = [
  ["戊 + 丙", "青龙返首 Green Dragon Turns Its Head", "Very lucky, twice the result for half the effort; weakened by punishment, an oppressed gate or void"],
  ["丙 + 戊", "飞鸟跌穴 Bird Drops into Its Nest", "Very lucky, as above"],
  ["丙 + 辛", "谋事能成 Plans Succeed", "What you plan can be done"],
  ["癸 + 戊", "天乙会合 Heavenly Union", "Good for wealth and marriage; others help"],
  ["庚 + 丙", "太白入荧 Venus Enters Mars", "Guard against theft and loss"],
  ["辛 + 乙", "白虎猖狂 Rampant Tiger", "Harm, leaving, broken relationships"],
  ["庚 + 乙", "太白逢星 Venus Meets the Star", "Hold back; advancing goes badly"],
  ["Same stem twice", "伏吟 Hidden Moan", "Stay put; things drag"],
];

export function LearnEn({ onOpenExample }: Props) {
  return (
    <article className="learn">
      <header>
        <h2>Reading the signifiers: an introduction</h2>
        <p>
          The first step in reading a Qi Men chart is <b>choosing the signifiers</b> (用神): the gates, stars, deities and stems that stand for
          the person and the matter asked about. Then see which palace each falls in, how strong it is, and whether it feeds or controls the
          person asking. Get the signifiers right and the rest of the reading has firm footing. This page follows the common methods of the
          Yin chart (Wang Fenglin school); the AI reading uses the same rules.
        </p>
      </header>

      <nav className="learn-toc" aria-label="Contents">
        <a href="#learn-steps">Five steps</a>
        <a href="#learn-self">The asker</a>
        <a href="#learn-topics">By topic</a>
        <a href="#learn-state">Signifier state</a>
        <a href="#learn-timing">Timing</a>
        <a href="#learn-example">Worked example</a>
        <a href="#learn-symbols">Symbol tables</a>
      </nav>

      <section id="learn-steps">
        <h3>1. Five steps</h3>
        <ol>
          <li>
            <b>Choose the signifiers</b>: by topic, pick the main and supporting signifiers; the asker is represented by their birth-year stem
            (or the day stem).
          </li>
          <li><b>Find their palaces</b>: locate each signifier on the chart.</li>
          <li>
            <b>Judge their state</b>: strength, gate-palace relation, the heaven-over-earth stem combination, hidden stems, and any of the four
            harms.
          </li>
          <li>
            <b>Judge the relationship</b>: whether the signifier&apos;s palace feeds or controls the birth-year palace decides whether the matter
            helps or weighs on the asker.
          </li>
          <li>
            <b>Conclude and time it</b>: weigh success and difficulty, then estimate timing from void, tombs, the horse star and seasonal
            strength.
          </li>
        </ol>
      </section>

      <section id="learn-self">
        <h3>2. The asker: birth-year stem and day stem</h3>
        <p>
          The <b>birth-year stem</b> (年命) is the heavenly stem of the asker&apos;s birth year and represents the asker. The year changes at 立春
          (around February 4), so someone born before it counts the previous year. If the birth-year stem is 甲, which doesn&apos;t appear on the
          chart, look for the Yi it hides under:
        </p>
        <Table head={["Birth year", "甲 hides under"]} rows={XUN} />
        <p>
          Example: born 1990 (庚午), the birth-year stem is 庚, so look where heaven-plate 庚 falls; born 1984 (甲子), use 戊. If the birth year
          is unknown, use the <b>day stem</b> for the asker.
        </p>
      </section>

      <section id="learn-topics">
        <h3>3. Which signifiers for which topic</h3>
        <div className="learn-cards">
          {TOPICS.map((t) => (
            <section key={t.matter} className="learn-card">
              <h4>{t.matter}</h4>
              <dl>
                <dt>Main</dt>
                <dd>{t.main}</dd>
                <dt>Supporting</dt>
                <dd>{t.aux}</dd>
                <dt>How to read</dt>
                <dd>{t.look}</dd>
                <dt>Example</dt>
                <dd>{t.example}</dd>
              </dl>
            </section>
          ))}
        </div>
      </section>

      <section id="learn-state">
        <h3>4. Judging a signifier&apos;s state</h3>

        <h4>1. Strength: the signifier&apos;s element in the current month</h4>
        <p>
          The month branch sets the season. Thriving (旺) is strongest, then strong (相), resting (休), trapped (囚), and dead (死) weakest. A
          thriving or strong signifier acts with force; resting, trapped or dead lacks strength.
        </p>
        <Table head={["Month", "Thriving 旺", "Strong 相", "Resting 休", "Trapped 囚", "Dead 死"]} rows={SEASONS} />
        <p>Example: asking about work in a 卯 (spring) month, 开门 is Metal, which is trapped; by the month alone 开门 is weak.</p>

        <h4>2. Gate and palace: how the gate relates to its palace</h4>
        <Table head={["Relation", "Meaning", "Example"]} rows={GATE_PALACE} />

        <h4>3. Stem combinations: heaven stem over earth stem</h4>
        <p>
          In each palace the heaven stem sits over the earth stem, forming a combination (格). The name is only a starting point; luck also
          depends on strength, gate, star, deity and the four harms. Some common ones:
        </p>
        <Table head={["Heaven + earth", "Name", "Meaning"]} rows={FORMATIONS} />

        <h4>4. Hidden stems: what lies beneath</h4>
        <p>
          Each palace&apos;s hidden stem shows what can&apos;t be seen. If the hidden stem in a signifier&apos;s palace relates to the asker or the
          other party, it often reveals what is really going on.
        </p>

        <h4>5. The four harms: void, tomb, punishment, oppressed gate</h4>
        <p>
          Harms to heaven stems, gates and void weigh most, earth stems less, hidden stems least. A signifier with a harm means a matching
          obstacle.
        </p>
        <Table head={["Harm", "Shows as", "Remedy", "How to spot it"]} rows={HARMS} />

        <h4>6. Signifier palace vs. birth-year palace</h4>
        <Table head={["Relation", "Meaning"]} rows={RELATIONS} />
      </section>

      <section id="learn-timing">
        <h3>5. Timing: when things happen</h3>
        <ul>
          <li><b>Void</b>: on a day or hour of the void branch (filled) or of the branch that clashes it.</li>
          <li><b>Tomb</b>: on a day or month that clashes the tomb. Example: a signifier in the 丑 tomb of 艮 8 opens on a 未 day or month.</li>
          <li><b>Horse star</b>: the horse with a signifier or the birth year means quick movement, usually soon.</li>
          <li>
            <b>Strength</b>: a signifier that is weak now gains force in its own season. Example: 开门 is Metal, strong in 申 and 酉 months.
          </li>
        </ul>
      </section>

      <section id="learn-example">
        <h3>6. Worked example: will changing jobs this year go well?</h3>
        <p className="hint">
          Chart: 2025-03-18 17:00, Beijing (true solar time 16:37), Yang Dun Ju 9, 丙戌 day, 丙申 hour, 卯 month. The asker was born in 1990
          (庚午), male.
        </p>
        <button type="button" onClick={onOpenExample}>Open this chart</button>

        <h4>Choosing the signifiers</h4>
        <ul>
          <li><b>The asker</b>: birth-year stem 庚; heaven 庚 is in <b>艮 palace 8</b>.</li>
          <li><b>The job</b>: 开门 is in <b>震 palace 3</b>, with the day stem 丙 (heaven plate).</li>
          <li><b>The boss</b>: 值符 is in <b>兑 palace 7</b>.</li>
          <li><b>CV and proposals</b>: 景门 is in <b>乾 palace 6</b>.</li>
        </ul>

        <h4>Their state</h4>
        <ul>
          <li>
            <b>开门 (震 3)</b>: a Metal gate in a Wood palace; Metal controls Wood, so it is <b>oppressed</b>; in a 卯 month Metal is{" "}
            <b>trapped</b>. With 白虎 and 天柱: a demanding job and fierce competition. Heaven 丙 over earth 辛 is <b>Plans Succeed</b> (谋事能成):
            the job change itself can happen. The day stem is with 开门: the asker is actively looking.
          </li>
          <li>
            <b>Birth year (艮 8)</b>: 庚 is in 艮&apos;s tomb and also <b>punished</b> there: the asker feels stuck and torn; in a 卯 month Earth is{" "}
            <b>dead</b>, so his state is weak. But the <b>horse star</b> and 六合 are in the same palace: the urge to move and chances to
            cooperate. Heaven 庚 over earth 乙 is <b>Venus Meets the Star</b> (太白逢星): hold back rather than rush in.
          </li>
          <li>
            <b>景门 (乾 6)</b>: a Fire gate in a Metal palace; Fire controls Metal, so oppressed, and Fire is in 乾&apos;s tomb: the CV or proposal
            doesn&apos;t stand out, or applications get no reply for a long time.
          </li>
        </ul>

        <h4>The relationship</h4>
        <p>
          开门&apos;s palace 震 3 (Wood) controls the birth-year palace 艮 8 (Earth): the job weighs on him; the new role demands a lot and will
          be tiring. 值符&apos;s palace 兑 7 (Metal) and the birth-year palace 艮 8 (Earth): Earth feeds Metal, so he must make an effort to
          impress the boss.
        </p>

        <h4>Conclusion and timing</h4>
        <p>
          The change can happen (Plans Succeed, the horse moves), but it will be hard work and the new job will be demanding; don&apos;t rush it.
          With the birth year in 艮&apos;s tomb, wait for a 未 day or month to clash the 丑 tomb open before pushing; 开门 is Metal, so the 申 and
          酉 months (autumn) bring better chances and conditions.
        </p>
        <p>
          <b>Remedy</b>: 开门 is oppressed, so take another route in, such as through 六合 (agents, introductions); first rework the CV and
          portfolio (景门), then send them out in a focused push.
        </p>
        <p className="hint">
          The example only shows the method; a real reading also uses the full table of harms and the details of the question. The AI reading
          tab can do a full reading of any chart.
        </p>
      </section>

      <section id="learn-symbols">
        <h3>7. Symbol tables</h3>
        <details>
          <summary>Eight gates (八门)</summary>
          <Table head={["Gate", "Element", "Luck", "Symbolism"]} rows={GATES} />
        </details>
        <details>
          <summary>Nine stars (九星)</summary>
          <Table head={["Star", "Element", "Symbolism"]} rows={STARS} />
        </details>
        <details>
          <summary>Eight deities (八神)</summary>
          <Table head={["Deity", "Symbolism"]} rows={GODS} />
        </details>
        <details>
          <summary>Heavenly stems (天干)</summary>
          <Table head={["Stem", "Symbolism"]} rows={STEMS} />
        </details>
        <details>
          <summary>Nine palaces (九宫)</summary>
          <Table head={["Palace", "Direction", "Element", "People", "Body"]} rows={PALACES} />
        </details>
      </section>
    </article>
  );
}
