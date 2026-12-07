/**
 * 吉格科普：出行诀里出现的每个吉格，本站怎么判定、古籍原文怎么说、出处在哪。
 * 原文照维基文库所收版本逐字引用（繁体、异体字照录），找不到古籍出处的明说找不到。
 */

const SOURCES = {
  yanbo: {
    title: "《烟波钓叟歌》（旧题北宋人作，明罗通增删）",
    url: "https://zh.wikisource.org/zh/%E7%85%99%E6%B3%A2%E9%87%A3%E5%8F%9F%E6%AD%8C",
  },
  yanyi: {
    title: "《遁甲演义》（明程道生撰，四库全书本）",
    url: "https://zh.wikisource.org/zh-hant/%E9%81%81%E7%94%B2%E6%BC%94%E7%BE%A9_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E5%85%A8%E8%A6%BD",
  },
  yanyi3: {
    title: "《遁甲演义》卷三（四库全书本）",
    url: "https://zh.wikisource.org/zh-hant/%E9%81%81%E7%94%B2%E6%BC%94%E7%BE%A9_(%E5%9B%9B%E5%BA%AB%E5%85%A8%E6%9B%B8%E6%9C%AC)/%E5%8D%B73",
  },
  faqiao: {
    title: "《奇门法窍》卷六（中国哲学书电子化计划）",
    url: "https://ctext.org/wiki.pl?if=gb&chapter=600483",
  },
} as const;

type Source = keyof typeof SOURCES;
type Quote = { source: Source; where: string; text: string };
type Verdict = "same" | "differs" | "none";

type Entry = {
  id: string;
  names: string[]; // 出行页上显示的吉格名
  verdict: Verdict;
  rule: string; // 本站的判定
  quotes: Quote[];
  plain: string; // 白话解释
  note?: string; // 与古籍不同之处、找不到出处等
};

const VERDICTS: Record<Verdict, string> = {
  same: "与古籍一致",
  differs: "古籍有，出行诀用法不同",
  none: "古籍中未找到",
};

const ENTRIES: Entry[] = [
  {
    id: "sanqi",
    names: ["三奇八门"],
    verdict: "differs",
    rule: "所用之门的宫中，天盘第一个干是乙、丙或丁。",
    quotes: [{ source: "yanbo", where: "", text: "吉門偶合爾三奇，萬事開三萬事宜。更合從旁加檢點，餘宮不可有微疵。" }],
    plain:
      "乙丙丁合称三奇（乙为日奇、丙为月奇、丁为星奇）。吉门遇上三奇，做什么都相宜；但还要看同宫有没有别的凶象，不能有一点毛病。",
    note:
      "“三奇八门”是出行诀原文的叫法，古籍里没有这个名称，对应的是上面这句“吉门偶合三奇”。古籍说的是吉门（开、休、生），本站对景、伤、杜、死、惊五门也照样标出，这一点古籍没有依据。",
  },
  {
    id: "deshi",
    names: ["日奇得使", "月奇得使", "星奇得使"],
    verdict: "same",
    rule: "天盘乙，地盘有己或辛；天盘丙，地盘有戊或庚；天盘丁，地盘有壬或癸。",
    quotes: [
      { source: "yanbo", where: "", text: "三奇得使誠堪使，六甲遇之非小補。乙逢犬馬丙鼠猴，六丁玉女騎龍虎。" },
      { source: "yanyi", where: "卷一", text: "如三奇得使者乙奇加天盤甲戌甲午" },
    ],
    plain:
      "犬马是戌、午，指甲戌、甲午；鼠猴是子、申，指甲子、甲申；龙虎是辰、寅，指甲辰、甲寅。六甲藏在六仪之下（甲子戊、甲戌己、甲申庚、甲午辛、甲辰壬、甲寅癸），所以乙遇己、辛，丙遇戊、庚，丁遇壬、癸，就是三奇得到所使之甲，用事大有帮助。",
  },
  {
    id: "shengdian",
    names: ["乙奇升殿", "丙奇升殿", "丁奇升殿"],
    verdict: "none",
    rule: "天盘乙临震宫，丙临离宫，丁临兑宫。",
    quotes: [
      { source: "yanyi3", where: "卷三〈三奇喜怒〉", text: "乙奇者日奇也到震為白兎遊宮造作謁見出行吉" },
      { source: "yanyi3", where: "卷三〈三奇喜怒〉，丙奇", text: "到離為帝旺之鄉但除子午二值符時不可急用外其他寅申辰戌用之俱良" },
      { source: "yanyi3", where: "卷三〈三奇喜怒〉，丁奇", text: "到兌火死金旺之鄉能凶能吉" },
    ],
    plain:
      "乙属木，震为木乡；丙属火，离为火乡；丁到兑，兑属金。古籍说乙奇到震叫“白兔游宫”，造作、谒见、出行都吉；丙奇到离是帝旺之乡，除子午两个值符时不可急用外，寅申辰戌时用都好；丁奇到兑则是火死金旺之乡，能凶能吉。",
    note:
      "“升殿”这个名称在《烟波钓叟歌》《遁甲演义》中都没有找到。上面是意思最接近的原文：只有乙到震明说是吉，丙到离有条件，丁到兑吉凶两可，并不都是吉格。出行诀原文实例中有乙奇升殿、丁奇升殿；丙奇升殿没有实例，是本站照同样的结构补上的。",
  },
  {
    id: "zha",
    names: ["真诈", "休诈", "重诈"],
    verdict: "differs",
    rule: "天盘为三奇，且宫中八神为太阴（真诈）、六合（休诈）、九地（重诈）。",
    quotes: [
      { source: "yanyi", where: "卷二〈三诈五假〉", text: "古經云凡欲經求萬事宜休開生下合乙丙丁即吉又取隂門相助謂之三詐" },
      { source: "yanyi", where: "卷二〈三诈五假〉", text: "若三門合三奇下臨太隂宮名曰真詐" },
      { source: "yanyi", where: "卷二〈三诈五假〉", text: "若三門合三奇下臨九地宮名曰重詐" },
      { source: "yanyi", where: "卷二〈三诈五假〉", text: "若三門合三奇下臨六合宮名曰休詐" },
      { source: "yanyi", where: "卷二〈三诈五假〉，用途", text: "真詐宜施恩隱遁求仙　重詐宜進人口取財拜官授爵　休詐宜合藥治邪祈禳之事" },
      { source: "yanbo", where: "", text: "六合太陰太常君，三辰元是地私門。更得奇門相照輝，出門百事總欣欣。" },
    ],
    plain:
      "休、开、生三吉门合乙丙丁三奇，再得“阴门相助”（太阴、六合、九地），叫三诈。太阴为真诈，宜施恩、隐遁；九地为重诈，宜进人口、求财、拜官；六合为休诈，宜合药、治病、祈禳。",
    note:
      "古籍限定休、开、生三门；本站对其他五门也照样标出，古籍没有依据。出行页上“真诈：开市买卖、旅游”等说明取自出行诀原文，与古籍所列用途不完全相同。",
  },
  {
    id: "yunv",
    names: ["玉女守门"],
    verdict: "same",
    rule: "所用之门正是值使门，且地盘有丁。",
    quotes: [
      { source: "yanbo", where: "", text: "又有三奇遊六儀，號為玉女守門扉。若作陰私和合事，從君但向此中推。" },
      { source: "yanyi", where: "卷二〈玉女守门〉", text: "玉女守門者謂丁為玉女而會天乙直使之門也" },
      { source: "yanyi", where: "卷二〈玉女守门〉，例", text: "如陽遁一局甲巳日庚午時丁奇在兊而庚午時亦在兊休門直使加地丁七宮是也" },
    ],
    plain:
      "丁奇称玉女。值使门加临地盘丁奇所在的宫，就是玉女守门。书中的例子：阳遁一局，庚午时值使休门加到地盘丁所在的兑七宫。古籍说这一格适合阴私、和合之事。",
  },
  {
    id: "menlv",
    names: ["日照门闾", "月映当门"],
    verdict: "none",
    rule: "所用之门正是值使门，且地盘有乙（日照门闾）或丙（月映当门）。",
    quotes: [],
    plain:
      "乙为日奇，丙为月奇，所以叫“日照”“月映”；“门闾”“当门”指值使门。",
    note:
      "这两个名称在《烟波钓叟歌》《遁甲演义》中都没有，网上可查的古籍里也没找到，看来是出行诀原文自己的叫法。本站的判定是从原文实例归纳的：实例里这两格都出现在值使门所在的宫，和玉女守门（值使门加地盘丁）是同一个结构，只是把丁换成乙、丙。出行页上的说明文字取自出行诀原文。",
  },
  {
    id: "longdun",
    names: ["龙遁"],
    verdict: "differs",
    rule: "天盘乙临坎宫。",
    quotes: [{ source: "yanyi", where: "卷二〈奇门吉格·龙遁〉", text: "歌曰日奇合休於坎宮此為龍遁雲從起" }],
    plain: "日奇即乙奇。乙奇合休门落在坎宫，叫龙遁；坎为水，龙得水而云起。",
    note:
      "古籍要求乙奇合休门。出行诀原文的实例是开门落坎、天盘乙，也标龙遁，可见出行诀不要求休门；而且出行时休门落坎是伏吟，本来不取。本站照出行诀的用法。",
  },
  {
    id: "shendun",
    names: ["神遁"],
    verdict: "same",
    rule: "用生门，天盘丙，宫中八神为九天。",
    quotes: [{ source: "yanyi", where: "卷二〈奇门吉格·神遁〉", text: "歌曰天上六丙合九天再合生門神遁" }],
    plain: "天盘丙奇与九天同宫，又合生门，叫神遁。",
  },
  {
    id: "xiangzuo",
    names: ["相佐"],
    verdict: "differs",
    rule: "宫中八神为值符，且地盘有乙、丙或丁。",
    quotes: [{ source: "yanyi", where: "卷一〈黄帝阴符经〉", text: "符加丙丁為相佐使加六丁為守戶" }],
    plain: "值符加在地盘丙、丁之上叫相佐，意思是有奇相辅。",
    note: "古籍只说丙、丁；出行诀原文实例中值符加地盘乙也标相佐，本站照出行诀，把乙也算在内。",
  },
  {
    id: "huanyi",
    names: ["欢怡"],
    verdict: "same",
    rule: "天盘为三奇，所临之宫的地盘有本旬旬首之仪（即地盘值符所在之宫）。",
    quotes: [{ source: "faqiao", where: "卷六", text: "三奇臨六甲直符之宮為權怡，凡百謀為皆利，將士眾情悅服" }],
    plain: "三奇临到六甲值符所在的宫，叫欢怡（这一本写作“权怡”），各种谋划都有利，众人心悦诚服。",
    note:
      "这句原文来自中国哲学书电子化计划所收《奇门法窍》卷六的检索结果；该站拒绝自动读取，未能逐字核对全文，请以原书为准。“六甲值符之宫”本站理解为地盘旬首所在之宫，这样判定与出行诀原文的三个实例都相符。",
  },
  {
    id: "sansheng",
    names: ["三胜宫"],
    verdict: "differs",
    rule: "宫中八神为值符或九天；或所用之门是生门。",
    quotes: [
      { source: "yanyi", where: "卷二〈三胜宫五不击〉", text: "第一勝天乙宮天上直符乘為天乙宮上將居之用兵而擊其沖百勝" },
      { source: "yanyi", where: "卷二〈三胜宫五不击〉", text: "第二勝九天宮陽遁天上直符一為九天隂遁直符前一為九天我軍立九天之上而擊其沖則敵人不敢當我之鋒" },
      { source: "yanyi", where: "卷二〈三胜宫五不击〉", text: "第三勝生門宮謂生門合三奇之吉宮上將引兵從生門擊死門百戰百勝" },
    ],
    plain:
      "原是兵法：天上值符所在（天乙宫）、九天所在、生门所在，是三个得胜之宫，主将居此而攻其对冲，百战百胜。出行诀原文对这一格的说明是“谈判交涉，百战百胜”。",
    note: "古籍的第三胜是“生门合三奇之吉宫”；出行诀原文中生门不合三奇也标三胜宫，本站照出行诀。",
  },
  {
    id: "wubuji",
    names: ["五不击"],
    verdict: "same",
    rule: "宫中八神为值符、九天或九地；或用生门；或所用之门是值使门。",
    quotes: [
      {
        source: "yanyi",
        where: "卷二〈三胜宫五不击〉",
        text: "五不可擊第一不擊天乙宮第二不擊九天宮第三不擊生門宮第四不擊九地宮第五不擊直使宮",
      },
    ],
    plain:
      "原是兵法：天乙（值符）、九天、生门、九地、值使这五宫不可攻击。出行诀原文把它列为吉格，说明是“利于计划谋事，贵人相助”；从“不可击”到“吉”的道理原文没有讲，本站的理解是居于这五宫之方不受侵犯。",
  },
];

/** 吉格名 → 条目 id，出行页的吉格名据此跳到说明 */
export const JIGE_ANCHOR: Record<string, string> = Object.fromEntries(
  ENTRIES.flatMap((e) => e.names.map((n) => [n, `jige-${e.id}`])),
);

/** 打开说明并滚到某个吉格 */
export function showJige(name: string) {
  const guide = document.getElementById("jige") as HTMLDetailsElement | null;
  const target = document.getElementById(JIGE_ANCHOR[name] ?? "jige");
  if (guide) guide.open = true;
  target?.scrollIntoView({ behavior: "smooth", block: "start" });
}

const INTRO = (
  <p className="hint">
        下面逐条列出出行诀用到的吉格：本站怎么判定、古籍原文、白话解释。原文照维基文库所收版本逐字引用（保留繁体和异体字），点书名可以查看原书。
        每条标明它与古籍的关系：与古籍一致、古籍有但出行诀用法不同、古籍中未找到。找不到出处的就写找不到，不另编出处。
  </p>
);

/** 出行页里的折叠说明 */
export function JigeGuide() {
  return (
    <details id="jige" className="jige">
      <summary>吉格科普：每个吉格的意思和古籍出处</summary>
      {INTRO}
      <Entries prefix="jige" />
    </details>
  );
}

/** 学习页：整页展开，带目录 */
export function JigeLesson({ onOpenChuxing }: { onOpenChuxing: () => void }) {
  return (
    <section className="jige learn-jige" aria-label="出行吉格">
      <h2>出行吉格</h2>
      <p>
        “出行”页按《开门、休门、生门出行诀》挑出每天适合出门的时辰，并标出该时辰所带的吉格。每个吉格的意思、判定方法和古籍出处如下。
      </p>
      {INTRO}
      <nav className="jige-toc" aria-label="吉格目录">
        <ol>
          {ENTRIES.map((e) => (
            <li key={e.id}>
              <a href={`#learn-jige-${e.id}`}>{e.names.join("、")}</a>{" "}
              <span className={`jige-verdict ${e.verdict}`}>{VERDICTS[e.verdict]}</span>
            </li>
          ))}
        </ol>
      </nav>
      <Entries prefix="learn-jige" />
      <p>
        <button type="button" className="link" onClick={onOpenChuxing}>
          去“出行”页看今天哪些时辰带吉格
        </button>
      </p>
    </section>
  );
}

function Entries({ prefix }: { prefix: string }) {
  return (
    <>
      {ENTRIES.map((e) => (
        <article key={e.id} id={`${prefix}-${e.id}`} className="jige-entry">
          <h3>
            {e.names.join("、")} <span className={`jige-verdict ${e.verdict}`}>{VERDICTS[e.verdict]}</span>
          </h3>
          <p>
            <b>本站判定：</b>
            {e.rule}
          </p>
          {e.quotes.length > 0 && (
            <ul className="jige-quotes">
              {e.quotes.map((q, i) => (
                <li key={i}>
                  <blockquote>{q.text}</blockquote>
                  <cite>
                    ——
                    <a href={SOURCES[q.source].url} target="_blank" rel="noreferrer">
                      {SOURCES[q.source].title}
                    </a>
                    {q.where && ` ${q.where}`}
                  </cite>
                </li>
              ))}
            </ul>
          )}
          <p>
            <b>白话：</b>
            {e.plain}
          </p>
          {e.note && (
            <p className="jige-note">
              <b>说明：</b>
              {e.note}
            </p>
          )}
        </article>
      ))}
    </>
  );
}
