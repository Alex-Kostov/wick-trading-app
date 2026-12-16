// Two kinds of time live in the app. Orders use real timestamps. Candles use market time: the wall clock
// of the practice exchange, stored as if it were UTC so that time zones never move a candle.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** 9:30, when the session opens. */
export const SESSION_OPEN = 9.5 * HOUR;

/** Every launch joins the session at 14:58:30, so the first new candle arrives after 90 seconds. */
export const LAUNCH_TIME = 14 * HOUR + 58.5 * MINUTE;

export const minutes = (n: number) => n * MINUTE;

const isWeekend = (day: number) => [0, 6].includes(new Date(day).getUTCDay());

/** The session in progress: today, or the last weekday during a weekend. */
export function tradingDay(now: Date): number {
  let day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  while (isWeekend(day)) day -= DAY;
  return day;
}

/** Goes back n weekdays. */
export function tradingDaysBefore(day: number, n: number): number {
  let left = n;
  let result = day;
  while (left > 0) {
    result -= DAY;
    if (!isWeekend(result)) left--;
  }
  return result;
}

/** Midnight at the start of the person's own day, as a real timestamp. */
export function startOfLocalDay(now: number): number {
  return new Date(now).setHours(0, 0, 0, 0);
}

/** Market time as "14:50". */
export function timeLabel(t: number): string {
  const date = new Date(t);
  return `${date.getUTCHours()}:${String(date.getUTCMinutes()).padStart(2, '0')}`;
}

/** Market time as "Dec 16". */
export function dayLabel(t: number): string {
  const date = new Date(t);
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}`;
}

/** Real timestamp as "Dec 16" in the person's own time zone. */
export function localDayLabel(t: number): string {
  const date = new Date(t);
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}
