/**
 * SECDED error correction, the scheme in ECC server memory: 64 data bits plus
 * 8 check bits. It repairs any single flipped bit and detects any two.
 * Three or more can fool it, and sometimes do.
 */
export type Word = Uint8Array; // 72 entries of 0 or 1: data 0-63, checks 64-71

// Hamming positions 1 to 71. Powers of two belong to the check bits.
const POSITION: number[] = [];
for (let p = 1; p <= 71; p++) if (p & (p - 1)) POSITION.push(p);
const DATA_AT = new Map(POSITION.map((p, i) => [p, i]));

const syndrome = (w: Word) => {
  let s = 0;
  for (let i = 0; i < 64; i++) if (w[i]) s ^= POSITION[i];
  return s;
};

export function encode(rows: number[]): Word {
  const w = new Uint8Array(72);
  for (let i = 0; i < 64; i++) w[i] = (rows[i >> 3] >> (7 - (i & 7))) & 1;
  const s = syndrome(w);
  for (let i = 0; i < 7; i++) w[64 + i] = (s >> i) & 1;
  w[71] = w.reduce((a, b) => a ^ b, 0); // parity over everything
  return w;
}

export type Verdict = { kind: "ok" } | { kind: "single"; bit: number } | { kind: "double" };

export function decode(w: Word): Verdict {
  let s = syndrome(w);
  for (let i = 0; i < 7; i++) if (w[64 + i]) s ^= 1 << i;
  const odd = w.reduce((a, b) => a ^ b, 0);
  if (!s && !odd) return { kind: "ok" };
  if (!odd) return { kind: "double" };
  if (!s) return { kind: "single", bit: 71 };
  if (!(s & (s - 1))) return { kind: "single", bit: 64 + Math.log2(s) };
  const bit = DATA_AT.get(s);
  return bit === undefined ? { kind: "double" } : { kind: "single", bit };
}
