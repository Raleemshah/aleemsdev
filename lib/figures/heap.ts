/**
 * A segregated-fit allocator with boundary tags, on 2 KiB of real bytes.
 *
 * Block:  [header u32][payload ...][footer u32, only while free]
 * Header: size in the upper bits (always a multiple of 8), bit 0 = this block
 *         is in use, bit 1 = the block before it is in use.
 * A free block keeps its list links in the first 8 bytes of its payload.
 *
 * The first block starts at offset 4, which puts every payload on an 8-byte
 * boundary. The heap ends in a header of size 0 marked in use, so free() can
 * look at the next block without checking for the end.
 */
export const HEAP = 2048;
export const FIRST = 4;
const END = HEAP - 4; // the sentinel
const USED = 1;
const PREV_USED = 2;
const MIN = 16;
const NIL = 0xffffffff;
/** Upper bounds of the free lists; the last one takes everything else. */
export const BINS = [16, 24, 32, 48, 64, 128, 256, Infinity];

export type Block = { at: number; size: number; used: boolean; prevUsed: boolean };

export class Heap {
  bytes = new Uint8Array(HEAP);
  private v = new DataView(this.bytes.buffer);
  private bins = new Array<number>(BINS.length).fill(NIL);

  constructor() {
    this.put(END, USED);
    this.setFree(FIRST, END - FIRST, PREV_USED);
    this.link(FIRST);
  }

  private u32 = (at: number) => this.v.getUint32(at, true);
  private put = (at: number, n: number) => this.v.setUint32(at, n >>> 0, true);
  private size = (at: number) => this.u32(at) & ~7;

  private setFree(at: number, size: number, prev: number) {
    this.put(at, size | prev);
    this.put(at + size - 4, size); // footer, so the next block can find this one
  }

  private bin = (size: number) => BINS.findIndex((max) => size <= max);

  private link(at: number) {
    const b = this.bin(this.size(at));
    const head = this.bins[b];
    this.put(at + 4, head);
    this.put(at + 8, NIL);
    if (head !== NIL) this.put(head + 8, at);
    this.bins[b] = at;
  }

  private unlink(at: number) {
    const next = this.u32(at + 4);
    const prev = this.u32(at + 8);
    if (prev === NIL) this.bins[this.bin(this.size(at))] = next;
    else this.put(prev + 4, next);
    if (next !== NIL) this.put(next + 8, prev);
  }

  /** Returns the payload offset, or null when nothing fits. */
  malloc(n: number) {
    const need = Math.max(MIN, (n + 4 + 7) & ~7);
    for (let b = this.bin(need); b < BINS.length; b++) {
      for (let at = this.bins[b]; at !== NIL; at = this.u32(at + 4)) {
        const size = this.size(at);
        if (size < need) continue;
        this.unlink(at);
        const prev = this.u32(at) & PREV_USED;
        const rest = size - need;
        if (rest >= MIN) {
          this.put(at, need | prev | USED);
          this.setFree(at + need, rest, PREV_USED);
          this.link(at + need);
        } else {
          this.put(at, size | prev | USED);
          this.put(at + size, this.u32(at + size) | PREV_USED);
        }
        this.bytes.fill(0xa5, at + 4, at + this.size(at)); // fresh memory is garbage, not zero
        return at + 4;
      }
    }
    return null;
  }

  /** Constant time: both neighbours are found from the tags, never by searching. */
  free(payload: number) {
    let at = payload - 4;
    let size = this.size(at);
    let prev = this.u32(at) & PREV_USED;
    const next = at + size;
    if (!(this.u32(next) & USED)) {
      this.unlink(next);
      size += this.size(next);
    }
    if (!prev) {
      const before = this.u32(at - 4); // the previous block's footer
      at -= before;
      this.unlink(at);
      size += before;
      prev = this.u32(at) & PREV_USED;
    }
    this.setFree(at, size, prev);
    this.link(at);
    this.put(at + size, this.u32(at + size) & ~PREV_USED);
  }

  blocks(): Block[] {
    const out: Block[] = [];
    for (let at = FIRST; at < END; at += this.size(at)) {
      const h = this.u32(at);
      out.push({ at, size: h & ~7, used: !!(h & USED), prevUsed: !!(h & PREV_USED) });
    }
    return out;
  }

  lists() {
    return this.bins.map((head) => {
      const out: number[] = [];
      for (let at = head; at !== NIL; at = this.u32(at + 4)) out.push(at);
      return out;
    });
  }

  /** Every invariant the allocator relies on. Returns the first one broken. */
  check(): string | null {
    let prevUsed = true;
    let end = FIRST;
    const free = new Set<number>();
    for (const b of this.blocks()) {
      if ((b.at + 4) % 8) return `misaligned payload at ${b.at}`;
      if (b.size < MIN || b.size % 8) return `bad size at ${b.at}`;
      if (b.prevUsed !== prevUsed) return `stale prev bit at ${b.at}`;
      if (!b.used) {
        if (!prevUsed) return `two free neighbours at ${b.at}`;
        if (this.u32(b.at + b.size - 4) !== b.size) return `bad footer at ${b.at}`;
        free.add(b.at);
      }
      prevUsed = b.used;
      end = b.at + b.size;
    }
    if (this.u32(END) !== (USED | (prevUsed ? PREV_USED : 0))) return "bad sentinel";
    if (end !== END) return "blocks do not tile the heap";
    const listed = this.lists().flat();
    if (listed.length !== free.size || listed.some((at) => !free.has(at))) return "free lists disagree";
    return null;
  }
}
