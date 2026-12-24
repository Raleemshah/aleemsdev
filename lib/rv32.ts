/**
 * An RV32IM machine: assembler, disassembler and interpreter.
 *
 * Programs are assembled to real instruction words, written to memory, and
 * fetched and decoded from there on every step. The listing on the page is
 * disassembled from the same memory, not copied from the source.
 *
 * Not modelled: CSRs, interrupts, misaligned traps, FENCE. ECALL halts.
 */

export const REGS = [
  "zero", "ra", "sp", "gp", "tp", "t0", "t1", "t2", "s0", "s1", "a0",
  "a1", "a2", "a3", "a4", "a5", "a6", "a7", "s2", "s3", "s4", "s5",
  "s6", "s7", "s8", "s9", "s10", "s11", "t3", "t4", "t5", "t6",
];

export const DATA = 0x1000;
export const DATA_SIZE = 128 * 48;
export const MEM = DATA + DATA_SIZE;
export const STACK_TOP = 0x1000;

/* ---------- Encoding ---------- */

const R: Record<string, [f3: number, f7: number]> = {
  add: [0, 0], sub: [0, 32], sll: [1, 0], slt: [2, 0], sltu: [3, 0],
  xor: [4, 0], srl: [5, 0], sra: [5, 32], or: [6, 0], and: [7, 0],
  mul: [0, 1], mulh: [1, 1], mulhsu: [2, 1], mulhu: [3, 1], div: [4, 1], divu: [5, 1],
  rem: [6, 1], remu: [7, 1],
};
const I: Record<string, number> = { addi: 0, slti: 2, sltiu: 3, xori: 4, ori: 6, andi: 7 };
const SH: Record<string, [number, number]> = { slli: [1, 0], srli: [5, 0], srai: [5, 32] };
const L: Record<string, number> = { lb: 0, lh: 1, lw: 2, lbu: 4, lhu: 5 };
const S: Record<string, number> = { sb: 0, sh: 1, sw: 2 };
const B: Record<string, number> = { beq: 0, bne: 1, blt: 4, bge: 5, bltu: 6, bgeu: 7 };

const encR = (f7: number, rs2: number, rs1: number, f3: number, rd: number, op: number) =>
  ((f7 << 25) | (rs2 << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | op) >>> 0;
const encI = (imm: number, rs1: number, f3: number, rd: number, op: number) =>
  (((imm & 0xfff) << 20) | (rs1 << 15) | (f3 << 12) | (rd << 7) | op) >>> 0;
const encS = (imm: number, rs2: number, rs1: number, f3: number) =>
  encR((imm >> 5) & 0x7f, rs2, rs1, f3, imm & 0x1f, 0x23);
const encB = (imm: number, rs2: number, rs1: number, f3: number) =>
  encR(
    (((imm >> 12) & 1) << 6) | ((imm >> 5) & 0x3f),
    rs2, rs1, f3,
    (((imm >> 1) & 0xf) << 1) | ((imm >> 11) & 1),
    0x63,
  );
const encJ = (imm: number, rd: number) =>
  ((((imm >> 20) & 1) << 31) | (((imm >> 1) & 0x3ff) << 21) | (((imm >> 11) & 1) << 20) |
    (((imm >> 12) & 0xff) << 12) | (rd << 7) | 0x6f) >>> 0;

export type Assembled = {
  words: number[];
  labels: Map<number, string>;
  notes: Map<number, string>; // comments, by address
};

/** Two passes: sizes and labels first, then encoding. */
export function assemble(source: string): Assembled {
  type Line = { op: string; args: string[]; at: number };
  const lines: Line[] = [];
  const symbols = new Map<string, number>();
  const labels = new Map<number, string>();
  const notes = new Map<number, string>();
  let at = 0;

  const fits = (n: number) => n >= -2048 && n < 2048;
  const num = (s: string) => {
    const n = Number(s.replace(/^-/, ""));
    if (Number.isNaN(n)) throw new Error(`bad number: ${s}`);
    return (s.startsWith("-") ? -n : n) | 0;
  };
  const sizeOf = (op: string, args: string[]) => {
    if (op !== "li") return 4;
    const n = num(args[1]);
    return fits(n) || (n & 0xfff) === 0 ? 4 : 8;
  };

  for (const raw of source.split("\n")) {
    const [code, note] = raw.split("#");
    let text = code.trim();
    const label = /^([\w.]+):/.exec(text);
    if (label) {
      symbols.set(label[1], at);
      labels.set(at, label[1]);
      text = text.slice(label[0].length).trim();
    }
    if (!text) continue;
    const [op, ...rest] = text.split(/\s+/);
    const args = rest.join("").split(",").filter(Boolean);
    if (note) notes.set(at, note.trim());
    lines.push({ op, args, at });
    at += sizeOf(op, args);
  }

  const reg = (s: string) => {
    const n = REGS.indexOf(s);
    if (n < 0) throw new Error(`bad register: ${s}`);
    return n;
  };
  const words: number[] = [];

  for (const { op, args: a, at: pc } of lines) {
    const target = (s: string) => {
      const t = symbols.get(s);
      if (t === undefined) throw new Error(`unknown label: ${s}`);
      return t - pc;
    };
    const mem = (s: string): [number, number] => {
      const m = /^(-?\w*)\((\w+)\)$/.exec(s);
      if (!m) throw new Error(`bad address: ${s}`);
      return [m[1] ? num(m[1]) : 0, reg(m[2])];
    };
    const emit = (w: number) => words.push(w);

    if (op in R) emit(encR(R[op][1], reg(a[2]), reg(a[1]), R[op][0], reg(a[0]), 0x33));
    else if (op in I) emit(encI(num(a[2]), reg(a[1]), I[op], reg(a[0]), 0x13));
    else if (op in SH) emit(encR(SH[op][1], num(a[2]), reg(a[1]), SH[op][0], reg(a[0]), 0x13));
    else if (op in L) {
      const [off, base] = mem(a[1]);
      emit(encI(off, base, L[op], reg(a[0]), 0x03));
    } else if (op in S) {
      const [off, base] = mem(a[1]);
      emit(encS(off, reg(a[0]), base, S[op]));
    } else if (op in B) emit(encB(target(a[2]), reg(a[1]), reg(a[0]), B[op]));
    else
      switch (op) {
        case "li": {
          const n = num(a[1]);
          const rd = reg(a[0]);
          if (fits(n)) emit(encI(n, 0, 0, rd, 0x13));
          else {
            // ADDI sign-extends, so round the upper part to compensate.
            const hi = (n + 0x800) >>> 12;
            emit(((hi << 12) | (rd << 7) | 0x37) >>> 0);
            if (n & 0xfff) emit(encI(n, rd, 0, rd, 0x13));
          }
          break;
        }
        case "mv": emit(encI(0, reg(a[1]), 0, reg(a[0]), 0x13)); break;
        case "j": emit(encJ(target(a[0]), 0)); break;
        case "call": emit(encJ(target(a[0]), 1)); break;
        case "ret": emit(encI(0, 1, 0, 0, 0x67)); break;
        case "beqz": emit(encB(target(a[1]), 0, reg(a[0]), 0)); break;
        case "bnez": emit(encB(target(a[1]), 0, reg(a[0]), 1)); break;
        case "ecall": emit(0x73); break;
        default: throw new Error(`unknown instruction: ${op}`);
      }
  }
  return { words, labels, notes };
}

/* ---------- Decoding ---------- */

const immI = (w: number) => w >> 20;
const immS = (w: number) => ((w >> 25) << 5) | ((w >>> 7) & 0x1f);
const immB = (w: number) =>
  ((w >> 31) << 12) | (((w >>> 7) & 1) << 11) | (((w >>> 25) & 0x3f) << 5) | (((w >>> 8) & 0xf) << 1);
const immJ = (w: number) =>
  ((w >> 31) << 20) | (((w >>> 12) & 0xff) << 12) | (((w >>> 20) & 1) << 11) | (((w >>> 21) & 0x3ff) << 1);

const byCode = <T,>(table: Record<string, T>, same: (v: T) => boolean) =>
  Object.keys(table).find((k) => same(table[k]));

export function disassemble(word: number, pc: number, labels: Map<number, string>) {
  const w = word | 0;
  const op = w & 0x7f;
  const rd = REGS[(w >>> 7) & 31];
  const f3 = (w >>> 12) & 7;
  const rs1 = REGS[(w >>> 15) & 31];
  const rs2 = REGS[(w >>> 20) & 31];
  const f7 = (w >>> 25) & 0x7f;
  const to = (off: number) => labels.get(pc + off) ?? (pc + off).toString(16);
  const line = (name: string | undefined, args: string) => `${(name ?? "?").padEnd(6)}${args}`;
  switch (op) {
    case 0x33: return line(byCode(R, (v) => v[0] === f3 && v[1] === f7), `${rd}, ${rs1}, ${rs2}`);
    case 0x13:
      if (f3 === 1 || f3 === 5)
        return line(byCode(SH, (v) => v[0] === f3 && v[1] === (f7 & 32)), `${rd}, ${rs1}, ${immI(w) & 31}`);
      if (f3 === 0 && rs1 === "zero") return line("li", `${rd}, ${immI(w)}`);
      if (f3 === 0 && immI(w) === 0) return line("mv", `${rd}, ${rs1}`);
      return line(byCode(I, (v) => v === f3), `${rd}, ${rs1}, ${immI(w)}`);
    case 0x03: return line(byCode(L, (v) => v === f3), `${rd}, ${immI(w)}(${rs1})`);
    case 0x23: return line(byCode(S, (v) => v === f3), `${rs2}, ${immS(w)}(${rs1})`);
    case 0x63: return line(byCode(B, (v) => v === f3), `${rs1}, ${rs2}, ${to(immB(w))}`);
    case 0x6f: return rd === "zero" ? line("j", to(immJ(w))) : line("jal", `${rd}, ${to(immJ(w))}`);
    case 0x67: return rd === "zero" && rs1 === "ra" ? "ret" : line("jalr", `${rd}, ${immI(w)}(${rs1})`);
    case 0x37: return line("lui", `${rd}, 0x${(w >>> 12).toString(16)}`);
    case 0x17: return line("auipc", `${rd}, 0x${(w >>> 12).toString(16)}`);
    case 0x73: return "ecall";
  }
  return `.word 0x${word.toString(16)}`;
}

const back = (n: string) => n.startsWith("-");
const size = (n: string) => n.replace("-", "");
const OPS: Record<string, (d: string, a: string, b: string) => string> = {
  add: (d, a, b) => `Add ${a} and ${b}, keep the sum in ${d}.`,
  addi: (d, a, b) =>
    a === d
      ? `Move ${d} ${back(b) ? "back" : "on"} by ${size(b)}.`
      : `Put ${a} ${back(b) ? "minus" : "plus"} ${size(b)} in ${d}.`,
  sub: (d, a, b) => `Subtract ${b} from ${a}, keep it in ${d}.`,
  mul: (d, a, b) => (a === b ? `Square ${a}, keep it in ${d}.` : `Multiply ${a} by ${b}, keep it in ${d}.`),
  andi: (d, a, b) => `Mask ${a} with ${b}, keep it in ${d}.`,
  or: (d, a, b) => `Combine the bits of ${a} and ${b} in ${d}.`,
  xor: (d, a, b) => `Exclusive-or ${a} with ${b}, keep it in ${d}.`,
  slli: (d, a, b) => `Shift ${a} left by ${b}, keep it in ${d}.`,
  srli: (d, a, b) => `Shift ${a} right by ${b}, keep it in ${d}.`,
  srl: (d, a, b) => `Shift ${a} right by ${b}, keep it in ${d}.`,
  li: (d, a) => `Set ${d} to ${a}.`,
  mv: (d, a) => `Copy ${a} to ${d}.`,
  lui: (d) => `Load the upper 20 bits of ${d}.`,
  j: (d) => `Jump to ${d}.`,
  jal: (_, a) => `Call ${a}.`,
  ret: () => "Return to the caller.",
  ecall: () => "Done. Stop here.",
  beq: (a, b, to) => (b === "zero" ? `If ${a} is zero, go to ${to}.` : `If ${a} equals ${b}, go to ${to}.`),
  bne: (a, b, to) => `If ${a} is not ${b}, go to ${to}.`,
  bltu: (a, b, to) => `If ${a} is below ${b}, go to ${to}.`,
  bgeu: (a, b, to) => `If ${a} is at least ${b}, go to ${to}.`,
};

/** What an instruction does, in words, with the address it will touch filled in. */
export function explain(text: string, x: Int32Array) {
  const [op, ...rest] = text.trim().split(/\s+/);
  const [a = "", b = "", c = ""] = rest.join("").split(",");
  const m = /^(-?\d+)\((\w+)\)$/.exec(b);
  if (m) {
    const at = `0x${((x[REGS.indexOf(m[2])] + Number(m[1])) >>> 0).toString(16)}`;
    const unit = op[1] === "b" ? "byte" : op[1] === "h" ? "half-word" : "word";
    return op[0] === "l" ? `Load the ${unit} at ${at} into ${a}.` : `Store a ${unit} from ${a} at ${at}.`;
  }
  return OPS[op]?.(a, b, c) ?? "";
}

/* ---------- Data cache ---------- */

/** 1 KiB, two-way, 32-byte lines, LRU. It only tracks tags: memory holds the data. */
export class Cache {
  static readonly LINE = 32;
  static readonly SETS = 16;
  tags = new Int32Array(Cache.SETS * 2).fill(-1);
  private old = new Uint8Array(Cache.SETS); // which way to evict next
  hits = 0;
  misses = 0;

  access(addr: number) {
    const line = addr >>> 5;
    const set = line & (Cache.SETS - 1);
    const i = set * 2;
    if (this.tags[i] === line) {
      this.old[set] = 1;
      this.hits++;
    } else if (this.tags[i + 1] === line) {
      this.old[set] = 0;
      this.hits++;
    } else {
      this.tags[i + this.old[set]] = line;
      this.old[set] ^= 1;
      this.misses++;
    }
  }

  holds(addr: number) {
    const line = addr >>> 5;
    const i = (line & (Cache.SETS - 1)) * 2;
    return this.tags[i] === line ? 0 : this.tags[i + 1] === line ? 1 : -1;
  }
}

/* ---------- Execution ---------- */

export class Machine {
  mem = new Uint8Array(MEM);
  private view = new DataView(this.mem.buffer);
  x = new Int32Array(32);
  pc = 0;
  retired = 0;
  halted = false;
  cache = new Cache();
  heat: Uint32Array; // times each instruction ran
  /** Recent loads and stores in the data region, faded by the display. */
  read = new Float32Array(DATA_SIZE);
  wrote = new Float32Array(DATA_SIZE);

  readonly program: Assembled;

  constructor(program: Assembled) {
    this.program = program;
    program.words.forEach((w, i) => this.view.setUint32(i * 4, w, true));
    this.heat = new Uint32Array(program.words.length);
    this.x[2] = STACK_TOP;
  }

  word(addr: number) {
    return this.view.getUint32(addr, true);
  }

  private touch(addr: number, size: number, log: Float32Array) {
    if (addr < 0 || addr + size > MEM) {
      this.halted = true;
      return false;
    }
    this.cache.access(addr);
    for (let i = 0; i < size; i++) if (addr + i >= DATA) log[addr + i - DATA] = 1;
    return true;
  }

  step() {
    if (this.halted) return;
    const { x, view, pc } = this;
    if (pc < 0 || pc / 4 >= this.heat.length) {
      this.halted = true;
      return;
    }
    const w = view.getInt32(pc, true);
    this.heat[pc >> 2]++;
    this.retired++;
    const rd = (w >>> 7) & 31;
    const f3 = (w >>> 12) & 7;
    const a = x[(w >>> 15) & 31];
    const b = x[(w >>> 20) & 31];
    let next = pc + 4;
    let out = 0;
    let writes = true;

    switch (w & 0x7f) {
      case 0x33:
        out = (w >>> 25) === 1 ? muldiv(f3, a, b) : alu(f3, a, b, (w & 0x40000000) !== 0);
        break;
      case 0x13:
        // Only a right shift reads bit 30 as "arithmetic"; elsewhere it is immediate.
        out = alu(f3, a, immI(w), f3 === 5 && (w & 0x40000000) !== 0);
        break;
      case 0x03: {
        const addr = (a + immI(w)) | 0;
        if (!this.touch(addr, 1 << (f3 & 3), this.read)) return;
        out =
          f3 === 0 ? view.getInt8(addr)
          : f3 === 1 ? view.getInt16(addr, true)
          : f3 === 2 ? view.getInt32(addr, true)
          : f3 === 4 ? view.getUint8(addr)
          : view.getUint16(addr, true);
        break;
      }
      case 0x23: {
        const addr = (a + immS(w)) | 0;
        if (!this.touch(addr, 1 << f3, this.wrote)) return;
        if (f3 === 0) view.setInt8(addr, b);
        else if (f3 === 1) view.setInt16(addr, b, true);
        else view.setInt32(addr, b, true);
        writes = false;
        break;
      }
      case 0x63: {
        const lt = f3 & 2 ? a >>> 0 < b >>> 0 : a < b;
        const base = f3 & 4 ? lt : a === b;
        if (base !== !!(f3 & 1)) next = pc + immB(w);
        writes = false;
        break;
      }
      case 0x6f: out = next; next = pc + immJ(w); break;
      case 0x67: out = next; next = (a + immI(w)) & ~1; break;
      case 0x37: out = w & 0xfffff000; break;
      case 0x17: out = (pc + (w & 0xfffff000)) | 0; break;
      default: // ECALL, or something that is not an instruction
        this.halted = true;
        return;
    }
    if (writes && rd) x[rd] = out;
    this.pc = next;
  }
}

function alu(f3: number, a: number, b: number, alt: boolean) {
  switch (f3) {
    case 0: return alt ? (a - b) | 0 : (a + b) | 0;
    case 1: return a << (b & 31);
    case 2: return a < b ? 1 : 0;
    case 3: return a >>> 0 < b >>> 0 ? 1 : 0;
    case 4: return a ^ b;
    case 5: return alt ? a >> (b & 31) : a >>> (b & 31);
    case 6: return a | b;
    default: return a & b;
  }
}

/** Division by zero and overflow return the values the specification gives; neither traps. */
function muldiv(f3: number, a: number, b: number) {
  const ua = a >>> 0;
  const ub = b >>> 0;
  switch (f3) {
    case 0: return Math.imul(a, b);
    case 1: return Number((BigInt(a) * BigInt(b)) >> 32n);
    case 2: return Number(BigInt.asIntN(32, (BigInt(a) * BigInt(ub)) >> 32n));
    case 3: return Number(BigInt.asIntN(32, (BigInt(ua) * BigInt(ub)) >> 32n));
    case 4: return b === 0 ? -1 : (a / b) | 0;
    case 5: return ub === 0 ? -1 : (ua / ub) | 0;
    case 6: return b === 0 ? a : a % b | 0;
    default: return ub === 0 ? a : ua % ub | 0;
  }
}
