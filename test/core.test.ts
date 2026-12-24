import assert from "node:assert/strict";
import { test } from "node:test";
import { explore, surprising, tests } from "../lib/figures/litmus.ts";
import { Heap } from "../lib/figures/heap.ts";
import { schedule } from "../lib/figures/eevdf.ts";
import { decode, encode } from "../lib/ecc.ts";
import { letters } from "../lib/letters.ts";
import { assemble, DATA, DATA_SIZE, disassemble, Machine } from "../lib/rv32.ts";
import { programs } from "../lib/programs.ts";

const run = (name: string) => {
  const m = new Machine(assemble(programs.find((p) => p.name === name)!.source));
  while (!m.halted && m.retired < 5e6) m.step();
  assert.ok(m.halted, `${name} halts`);
  return { m, data: m.mem.subarray(DATA, DATA + DATA_SIZE) };
};

test("encodings match the RISC-V specification", () => {
  const { words } = assemble(`
    addi sp, sp, -16
    sw   ra, 12(sp)
    lw   ra, 12(sp)
    add  a0, a1, a2
    sub  a0, a1, a2
    mul  a0, a1, a2
    srai a0, a0, 3
    ret
    ecall`);
  assert.deepEqual(
    words.map((w) => w.toString(16).padStart(8, "0")),
    ["ff010113", "00112623", "00c12083", "00c58533", "40c58533", "02c58533", "40355513", "00008067", "00000073"],
  );
});

test("every word of every program disassembles", () => {
  for (const p of programs) {
    const a = assemble(p.source);
    a.words.forEach((w, i) => {
      const text = disassemble(w, i * 4, a.labels);
      assert.ok(!text.includes("?") && !text.startsWith(".word"), `${p.name}: ${text}`);
    });
  }
});

test("arithmetic edge cases", () => {
  const m = new Machine(assemble(`
    li a0, 0x80000000
    li a1, -1
    div a2, a0, a1
    rem a3, a0, a1
    div a4, a0, zero
    remu a5, a0, zero
    mulhu a6, a1, a1
    addi a7, zero, 1024
    ecall`));
  while (!m.halted) m.step();
  assert.deepEqual([...m.x.slice(12, 18)], [-2147483648, 0, -1, -2147483648, -2, 1024]);
});

test("sieve finds the primes below 6144", () => {
  const { data } = run("sieve");
  const prime = (n: number) => {
    if (n < 2) return 0;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) return 0;
    return 1;
  };
  data.forEach((v, n) => assert.equal(v, prime(n), `at ${n}`));
});

test("qsort sorts and leaves the stack where it was", () => {
  const { m, data } = run("qsort");
  for (let i = 1; i < data.length; i++) assert.ok(data[i - 1] <= data[i]);
  assert.equal(m.x[2], 0x1000);
  assert.ok(new Set(data).size > 200);
});

test("rule 110 matches a direct implementation", () => {
  const { data } = run("rule110");
  let row = new Array(128).fill(0);
  row[126] = 1;
  for (let y = 0; y < 48; y++) {
    assert.deepEqual([...data.subarray(y * 128, y * 128 + 128)], row);
    row = row.map((_, x) => (110 >> (row[(x + 127) % 128] * 4 + row[x] * 2 + row[(x + 1) % 128])) & 1);
  }
});

test("heap keeps its invariants through 20,000 random operations", () => {
  const h = new Heap();
  const live: { p: number; n: number }[] = [];
  let seed = 7;
  const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n;
  for (let i = 0; i < 20000; i++) {
    if (rnd(100) < 55) {
      const n = 1 + rnd(200);
      const p = h.malloc(n);
      if (p !== null) {
        for (const o of live) assert.ok(p + n <= o.p || o.p + o.n <= p, "overlap");
        live.push({ p, n });
        h.bytes.fill(0xff, p, p + n);
      }
    } else if (live.length) h.free(live.splice(rnd(live.length), 1)[0].p);
    assert.equal(h.check(), null);
  }
  for (const o of live) h.free(o.p);
  assert.equal(h.check(), null);
  assert.equal(h.blocks().length, 1);
});

test("litmus outcomes agree with the C11 model", () => {
  const seen = (id: string, order: "relaxed" | "acq_rel" | "seq_cst") => {
    const t = tests.find((x) => x.id === id)!;
    return explore(t, order).some((e) => surprising(t, e));
  };
  assert.deepEqual(
    ["MP", "SB", "LB"].map((id) => [seen(id, "relaxed"), seen(id, "acq_rel"), seen(id, "seq_cst")]),
    [[true, false, false], [true, true, false], [true, false, false]],
  );
});

test("eevdf shares converge on the weights", () => {
  const r = schedule(
    [{ name: "a", nice: 0, slice: 3 }, { name: "b", nice: 5, slice: 3 }, { name: "c", nice: -5, slice: 1 }],
    4000,
  );
  for (const t of r.tasks) assert.ok(Math.abs(t.got - t.fair) < 0.01, `${t.got} vs ${t.fair}`);
});

test("ECC corrects every single flip and detects every double flip", () => {
  for (const rows of Object.values(letters)) {
    const good = encode(rows);
    assert.equal(decode(good).kind, "ok");
    for (let a = 0; a < 72; a++) {
      const w = good.slice();
      w[a] ^= 1;
      assert.deepEqual(decode(w), { kind: "single", bit: a });
      for (let b = a + 1; b < 72; b++) {
        const two = w.slice();
        two[b] ^= 1;
        assert.equal(decode(two).kind, "double");
      }
    }
  }
});
