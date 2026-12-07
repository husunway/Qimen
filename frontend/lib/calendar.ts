/**
 * 吉时提醒：导出 iCalendar（.ics）文件，带提前提醒（VALARM），手机日历到点就会通知；
 * 也可直接打开 Google 日历的新建活动页。纯本机生成，不经服务器。
 */
import { appAddToCalendar, inApp } from "./app";
import { toInstant } from "./zone";
import type { ChuxingHour } from "./yinpan";
import { directionEn, PATTERN_EN } from "./chuxingEn";
import { tr } from "./i18n";
import { GATE_EN } from "./terms";

const HOUR = 3_600_000;

/** 一个时辰的起止（绝对时刻）：h.time 是时辰正中的当地钟表时间，前后各一小时 */
export function hourSpan(h: ChuxingHour, tz: string): { start: number; end: number } {
  const mid = Date.parse(`${h.time}:00Z`); // 墙上时间当作 UTC
  return { start: toInstant(mid - HOUR, tz).instant, end: toInstant(mid + HOUR, tz).instant };
}

const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const escape = (text: string) =>
  text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

/** 每行不超过 75 个字节（UTF-8），续行以空格开头 */
function fold(line: string): string {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export const eventTitle = (h: ChuxingHour) =>
  tr(
    `吉时·${h.gate}门 ${h.direction}${h.score === null ? "" : ` ${h.score}分`}（${h.hour}时）`,
    `Lucky hour · ${h.gate}门 ${GATE_EN[h.gate]} gate, ${directionEn(h.direction)}${h.score === null ? "" : `, ${h.score} pts`} (${h.hour} hour)`,
  );

export function eventDetails(h: ChuxingHour): string {
  const lines = [
    h.hint,
    tr(
      `${h.gate}门落${h.gua}宫 · ${h.star} · ${h.god} · 天盘${h.stems[0]}、地盘${h.stems[1]}`,
      `${h.gate}门 in ${h.gua} · ${h.star} · ${h.god} · heaven ${h.stems[0]}, earth ${h.stems[1]}`,
    ),
  ];
  if (h.patterns.length) {
    lines.push(tr(`吉格：${h.patterns.map((p) => p.name).join("、")}`, `Patterns: ${h.patterns.map((p) => `${p.name} (${PATTERN_EN[p.name] ?? ""})`).join(", ")}`));
  }
  if (h.seal) lines.push(tr(`出门前用剑指向${h.direction}写 ${h.seal}`, `Before leaving, write ${h.seal} toward the ${directionEn(h.direction)} with sword fingers`));
  lines.push(tr("以上为传统术数参考。", "Traditional divination, for reference only."));
  return lines.join("\n");
}

/** 生成 .ics 文本；remindMinutes 为提前几分钟提醒 */
export function buildIcs(hours: ChuxingHour[], tz: string, remindMinutes: number): string {
  const stamp = utc(Date.now());
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Qimen//Chuxing//ZH", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const h of hours) {
    const { start, end } = hourSpan(h, tz);
    const title = eventTitle(h);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${utc(start)}-${h.gate}-${h.palace}@qimen`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${utc(start)}`,
      `DTEND:${utc(end)}`,
      `SUMMARY:${escape(title)}`,
      `DESCRIPTION:${escape(eventDetails(h))}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escape(title)}`,
      `TRIGGER:-PT${remindMinutes}M`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** 下载 .ics；手机上打开即可加入系统日历 */
export function downloadIcs(hours: ChuxingHour[], tz: string, remindMinutes: number, name: string): void {
  // iPhone App 里不能下载文件：直接写进系统日历
  if (inApp()) {
    appAddToCalendar(
      hours.map((h) => {
        const { start, end } = hourSpan(h, tz);
        return { title: eventTitle(h), start, end, notes: eventDetails(h), alarmMinutes: remindMinutes };
      }),
    );
    return;
  }
  const blob = new Blob([buildIcs(hours, tz, remindMinutes)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Google 日历新建活动页（不能带提醒时间，用日历的默认提醒） */
export function googleCalendarUrl(h: ChuxingHour, tz: string): string {
  const { start, end } = hourSpan(h, tz);
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: eventTitle(h),
    dates: `${utc(start)}/${utc(end)}`,
    details: eventDetails(h),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}
