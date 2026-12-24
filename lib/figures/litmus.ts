/**
 * Enumerates every execution of a two-thread litmus test.
 *
 * Each thread's two accesses may be swapped if its memory order allows it;
 * every interleaving of the results then runs on one shared memory. That is
 * a multi-copy-atomic machine, as ARMv8 and x86 are.
 */
export type Op = { kind: "W" | "R"; loc: "x" | "y"; reg?: "r0" | "r1" };
export type Order = "relaxed" | "acq_rel" | "seq_cst";
export type Test = {
  id: string;
  name: string;
  threads: [[Op, Op], [Op, Op]];
  watch: [number, number]; // the surprising outcome
  about: string;
  yes: string; // the finding when the surprising outcome can happen
  no: string;
};

const W = (loc: Op["loc"]): Op => ({ kind: "W", loc });
const Rd = (loc: Op["loc"], reg: Op["reg"]): Op => ({ kind: "R", loc, reg });

export const tests: Test[] = [
  {
    id: "MP",
    name: "message passing",
    threads: [[W("x"), W("y")], [Rd("y", "r0"), Rd("x", "r1")]],
    watch: [1, 0],
    about: "One thread writes some data, then raises a flag. The other checks the flag, then reads the data.",
    yes: "It can see the flag and still miss the data.",
    no: "If it sees the flag, it sees the data.",
  },
  {
    id: "SB",
    name: "store buffering",
    threads: [[W("x"), Rd("y", "r0")], [W("y"), Rd("x", "r1")]],
    watch: [0, 0],
    about: "Each thread writes its own variable, then reads the other one. Dekker’s lock decides who goes first this way.",
    yes: "Both threads can miss each other. The lock breaks.",
    no: "At least one thread always sees the other.",
  },
  {
    id: "LB",
    name: "load buffering",
    threads: [[Rd("x", "r0"), W("y")], [Rd("y", "r1"), W("x")]],
    watch: [1, 1],
    about: "Each thread reads one variable, then writes the other.",
    yes: "Both can read a value nobody has written yet.",
    no: "Nobody reads a value from the future.",
  },
];

/** May `b`, second in program order, take effect before `a`? */
export function mayReorder(a: Op, b: Op, order: Order) {
  if (a.loc === b.loc || order === "seq_cst") return false;
  if (order === "relaxed") return true;
  // Release keeps everything before a store before it, acquire keeps everything
  // after a load after it. Only a store followed by a load is left unordered.
  return a.kind === "W" && b.kind === "R";
}

export type Execution = { r0: number; r1: number; order: { thread: number; op: Op }[] };

export function explore(test: Test, order: Order) {
  const variants = test.threads.map(([a, b]) =>
    mayReorder(a, b, order) ? [[a, b], [b, a]] : [[a, b]],
  );
  const all: Execution[] = [];
  for (const t0 of variants[0])
    for (const t1 of variants[1])
      for (let mask = 0; mask < 16; mask++) {
        const picks = [0, 1, 2, 3].map((i) => (mask >> i) & 1);
        if (picks[0] + picks[1] + picks[2] + picks[3] !== 2) continue;
        const mem = { x: 0, y: 0 };
        const reg = { r0: 0, r1: 0 };
        const next = [0, 0];
        const done = picks.map((thread) => {
          const op = (thread ? t1 : t0)[next[thread]++];
          if (op.kind === "W") mem[op.loc] = 1;
          else reg[op.reg!] = mem[op.loc];
          return { thread, op };
        });
        all.push({ ...reg, order: done });
      }
  return all;
}

export const surprising = (test: Test, e: Execution) =>
  e.r0 === test.watch[0] && e.r1 === test.watch[1];
