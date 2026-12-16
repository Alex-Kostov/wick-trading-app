// Money is whole cents everywhere. These functions only turn cents into text and back.
// They are marked as worklets because the crosshair formats prices on the UI thread.

const MINUS = '−';

function group(digits: string): string {
  'worklet';
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ',';
    out += digits[i];
  }
  return out;
}

/** 1234567 -> "12,345.67". Drops the sign: callers add their own. */
export function plain(cents: number): string {
  'worklet';
  const abs = Math.abs(Math.round(cents));
  const rest = abs % 100;
  return group(String((abs - rest) / 100)) + '.' + (rest < 10 ? '0' : '') + rest;
}

export function signOf(value: number): string {
  'worklet';
  return value < 0 ? MINUS : '+';
}

/** "$1,234.56", with a minus sign only when negative. */
export function usd(cents: number): string {
  return (Math.round(cents) < 0 ? MINUS : '') + '$' + plain(cents);
}

/** "+$1,234.56" or "−$1,234.56". Gains and losses always carry a sign. */
export function signedUsd(cents: number): string {
  return signOf(Math.round(cents)) + '$' + plain(cents);
}

/** 0.0242 -> "2.42". Drops the sign. */
export function percent(ratio: number, digits = 2): string {
  const [whole = '0', rest] = Math.abs(ratio * 100).toFixed(digits).split('.');
  return group(whole) + (rest ? '.' + rest : '');
}

/** 0.0242 -> "+2.42%". */
export function signedPercent(ratio: number, digits = 2): string {
  return signOf(ratio) + percent(ratio, digits) + '%';
}

/** Reads keypad text such as "176.5" without going through floating point. */
export function parseCents(text: string): number {
  const match = /^(\d*)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return 0;
  return Number(match[1] || '0') * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** 18420 -> "184.20", without separators, for the keypad. */
export function toKeypad(cents: number): string {
  return plain(cents).replaceAll(',', '');
}
