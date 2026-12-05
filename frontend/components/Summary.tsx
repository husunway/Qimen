import type { Chart } from "@/lib/yinpan";

const signed = (minutes: number) => `${minutes < 0 ? "−" : "+"}${Math.abs(minutes).toFixed(1)}分`;

const NUMERALS = "〇一二三四五六七八九";

export function Summary({ chart }: { chart: Chart }) {
  const { solar_time, pillars, lunar, plate, ju_terms, prev_term, next_term } = chart;
  const sum = ju_terms.reduce((a, b) => a + b, 0);
  const columns = [
    ["年", pillars.year],
    ["月", pillars.month],
    ["日", pillars.day],
    ["时", pillars.hour],
  ];

  return (
    <section className="summary" aria-label="起局信息">
      <div className="headline">
        <p className="ju">{plate.dun}遁{NUMERALS[plate.ju]}局</p>
        <dl className="pillars">
          {columns.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <dl className="facts">
        {solar_time && (
          <div className="wide">
            <dt>真太阳时</dt>
            <dd>
              {solar_time.time.slice(0, 19).replace("T", " ")}（经度 {signed(solar_time.longitude_minutes)}，均时差{" "}
              {signed(solar_time.equation_minutes)}）
            </dd>
          </div>
        )}
        <div><dt>农历</dt><dd>{lunar.year}年{lunar.text}</dd></div>
        <div><dt>旬首</dt><dd>{plate.xun_shou}</dd></div>
        <div><dt>值符</dt><dd>{plate.zhi_fu}落{plate.zhi_fu_palace}宫</dd></div>
        <div><dt>值使</dt><dd>{plate.zhi_shi}落{plate.zhi_shi_palace}宫</dd></div>
        <div><dt>空亡</dt><dd>{plate.kong.join("")}</dd></div>
        <div><dt>马星</dt><dd>{plate.horse}</dd></div>
        <div className="wide"><dt>定局</dt><dd>({ju_terms.join(" + ")}) = {sum}，除九余 {sum % 9}</dd></div>
        <div className="wide">
          <dt>节气</dt>
          <dd>{prev_term.name} {prev_term.time.slice(5, 16)} 至 {next_term.name} {next_term.time.slice(5, 16)}（北京时间）</dd>
        </div>
      </dl>
    </section>
  );
}
