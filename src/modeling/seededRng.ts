/** Deterministic PRNG utilities (mulberry32). 所有布局必须经由这里产生，保证可复现。 */

export type Rng = () => number;

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const range = (rng: Rng, min: number, max: number) => min + rng() * (max - min);
export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];
export const jitter = (rng: Rng, amount: number) => (rng() - 0.5) * 2 * amount;

/** 与顺序无关的稳定哈希，用于确定性测试快照。 */
export function hashPoints(points: readonly { x: number; z: number }[], quantize = 1e4): number {
  let h = 2166136261;
  const flat: number[] = [];
  for (const p of points) flat.push(p.x, p.z);
  for (const v of flat) {
    const q = Math.round(v * quantize);
    h ^= q & 0xffff;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
