/** A source of numbers from 0 up to 1. */
export type Random = () => number;

/** FNV-1a, so a name always gives the same seed. */
export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Mulberry32: the same seed always gives the same sequence. */
export function seeded(seed: number): Random {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Normal distribution with mean 0 and deviation 1 (Box-Muller). */
export function normal(random: Random): number {
  return Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
}

/** Random walk of n steps pinned at both ends: it starts on `from` and finishes exactly on `to`. */
export function bridge(n: number, from: number, to: number, deviation: number, random: Random): number[] {
  const walk = [0];
  for (let i = 1; i <= n; i++) walk.push(walk[i - 1]! + normal(random));
  const end = walk[n]!;
  return walk.map((x, i) => from + (to - from) * (i / n) + from * deviation * (x - (i / n) * end));
}
