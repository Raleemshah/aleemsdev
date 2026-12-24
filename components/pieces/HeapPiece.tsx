"use client";

import { useReducer, useRef, useState } from "react";
import { FIRST, Heap, HEAP, type Block } from "@/lib/figures/heap";

const ROW = 256; // bytes per row

/** A heap with some history: plenty free, none of it in one piece. */
function seeded() {
  const h = new Heap();
  const sizes = [60, 200, 90, 130, 250, 40, 180, 110, 220, 70, 150, 90, 200, 100];
  const p = sizes.map((n) => h.malloc(n)!);
  for (const i of [1, 3, 6, 8, 10, 12]) h.free(p[i]);
  return h;
}

export default function HeapPiece() {
  const heap = useRef<Heap>(null!);
  heap.current ??= seeded();
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [failed, setFailed] = useState(0);
  const h = heap.current;
  const blocks = h.blocks();
  const gaps = blocks.filter((b) => !b.used).map((b) => b.size - 4);
  const free = gaps.reduce((a, b) => a + b, 0);
  const biggest = Math.max(0, ...gaps);

  const ask = (n: number) => {
    setFailed(h.malloc(n) === null ? n : 0);
    redraw();
  };
  const pieces = (b: Block) => {
    const out: { row: number; col: number; n: number; first: boolean }[] = [];
    for (let i = b.at; i < b.at + b.size; ) {
      const n = Math.min(ROW - (i % ROW), b.at + b.size - i);
      out.push({ row: Math.floor(i / ROW), col: i % ROW, n, first: false });
      i += n;
    }
    out.reduce((a, x) => (x.n > a.n ? x : a)).first = true; // the widest carries the label
    return out;
  };

  return (
    <div className="piece heap">
      <p className="finding" aria-live="polite">
        {failed
          ? `No room for ${failed} bytes. ${free} are free, but the biggest gap is ${biggest}.`
          : gaps.length === 0
            ? "Completely full."
            : gaps.length === 1
              ? `${free} bytes free, all in one piece.`
              : `${free} bytes free, in ${gaps.length} pieces.`}
      </p>
      <div className="strip" style={{ "--rows": HEAP / ROW } as React.CSSProperties}>
        {blocks.flatMap((b) =>
          pieces(b).map((p) => (
            <button
              key={`${b.at}.${p.row}`}
              type="button"
              className="blk"
              data-used={b.used}
              disabled={!b.used}
              tabIndex={p.first && b.used ? 0 : -1}
              aria-label={b.used ? `Free ${b.size - 4} bytes at ${b.at + FIRST}` : `Gap of ${b.size - 4} bytes`}
              onClick={() => {
                h.free(b.at + 4);
                setFailed(0);
                redraw();
              }}
              style={{
                left: `${(p.col / ROW) * 100}%`,
                width: `${(p.n / ROW) * 100}%`,
                top: `${(p.row / (HEAP / ROW)) * 100}%`,
              }}
            >
              {p.first && p.n >= 36 ? b.size - 4 : ""}
            </button>
          )),
        )}
      </div>
      <div className="row">
        <div className="choices">
          {[24, 100, 400].map((n) => (
            <button key={n} type="button" onClick={() => ask(n)}>
              Ask for {n}
            </button>
          ))}
        </div>
        <div className="choices">
          <button
            type="button"
            onClick={() => {
              heap.current = seeded();
              setFailed(0);
              redraw();
            }}
          >
            Start over
          </button>
        </div>
      </div>
    </div>
  );
}
