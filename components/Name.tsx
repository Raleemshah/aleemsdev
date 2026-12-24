"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/content/site";
import { decode, encode, type Word } from "@/lib/ecc";
import { letters } from "@/lib/letters";

type Cell = { shown: number; heat: number };
type Letter = { ch: string; line: number; col: number; truth: Word; bits: Word; cells: Cell[]; lit: number };

const lines = site.name.toUpperCase().split(" ");
const COLS = Math.max(...lines.map((l) => l.length)) * 9 - 1;
const LINE = 10.1; // rows per line: 8 of data, a gap, and the check byte
const CHECK = 8.45; // where the check byte starts

/**
 * The name, stored in error-correcting memory. A scrubber visits one letter at
 * a time, checks its 72 bits and repairs what it can, as a server's memory
 * controller does. Nothing here is staged: it only knows what the code tells it.
 */
export default function Name() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [said, setSaid] = useState("");
  const [fixed, setFixed] = useState(0);

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const all: Letter[] = lines.flatMap((text, line) =>
      [...text].map((ch, i) => {
        const truth = encode(letters[ch]);
        return {
          ch, line, col: i * 9, truth,
          bits: truth.slice(),
          cells: Array.from(truth, () => ({ shown: 0, heat: 0 })),
          lit: 0,
        };
      }),
    );
    let W = 0, H = 0, cw = 0, rh = 0;
    let raf = 0, last = 0, clock = -0.9, ray = 2.4, at = 0, visible = true;
    let hover: [Letter, number] | null = null;
    let age = 0;

    const place = (l: Letter, i: number) => {
      const check = i >= 64;
      const row = check ? CHECK : i >> 3;
      return {
        x: (l.col + (i & 7)) * cw,
        y: (l.line * LINE + row) * rh,
        h: rh * (check ? 0.5 : 0.84),
      };
    };

    const reload = (l: Letter) => {
      l.bits = l.truth.slice();
      for (const k of l.cells) k.shown = 0;
    };
    const scrub = (l: Letter) => {
      l.lit = 1;
      const v = decode(l.bits);
      if (v.kind === "double") {
        for (let i = 0; i < 72; i++) if (l.bits[i] !== l.truth[i]) l.cells[i].heat = 1;
        reload(l);
        setSaid(`Too many bits wrong in the ${l.ch}. Loaded a fresh copy.`);
      } else if (v.kind === "single") {
        l.bits[v.bit] ^= 1;
        l.cells[v.bit].heat = 1;
        if (l.bits.some((b, i) => b !== l.truth[i])) {
          // Three or more flips can look like one. Real systems add a checksum for this.
          reload(l);
          setSaid(`The ${l.ch} fooled the code. A checksum caught it.`);
        } else {
          setSaid(v.bit < 64 ? `Repaired bit ${v.bit} of the ${l.ch}.` : `Repaired a check bit of the ${l.ch}.`);
          setFixed((n) => n + 1);
        }
      }
    };

    const flip = (l: Letter, i: number) => {
      l.bits[i] ^= 1;
      wake();
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // Hold still behind the loader, then come in as it lifts.
      if (!("ready" in document.documentElement.dataset)) {
        raf = visible ? requestAnimationFrame(frame) : 0;
        return;
      }
      age += dt;
      clock += dt;
      if (clock > 0.4) {
        clock = 0;
        scrub(all[at]);
        at = (at + 1) % all.length;
      }
      if (!calm && (ray -= dt) < 0) {
        ray = 1.8 + Math.random() * 2;
        const l = all[Math.floor(Math.random() * all.length)];
        flip(l, Math.floor(Math.random() * 72));
      }

      c.clearRect(0, 0, W, H);
      let busy = false;
      all.forEach((l, n) => {
        l.lit *= Math.exp(-dt * 5);
        for (let i = 0; i < 72; i++) {
          const k = l.cells[i];
          const wrong = l.bits[i] !== l.truth[i];
          // On load, and after a reload, the bytes come in from the top.
          const ready = calm || age > 0.15 + n * 0.05 + (i >> 3) * 0.035;
          const goal = ready ? l.bits[i] : 0;
          k.shown += (goal - k.shown) * (calm ? 1 : 1 - Math.exp(-dt * 16));
          k.heat *= Math.exp(-dt * 2.6);
          if (Math.abs(goal - k.shown) > 0.01 || k.heat > 0.02) busy = true;
          const { x, y, h } = place(l, i);
          const thin = Math.max(1.5, rh * 0.07);
          const tall = thin + (h - thin) * k.shown;
          const top = y + (h - tall) / 2;
          c.fillStyle = "#fff";
          c.globalAlpha = i >= 64 ? 0.35 + 0.65 * k.shown : 0.3 + 0.7 * k.shown + l.lit * 0.5 * (1 - k.shown);
          c.fillRect(x, top, cw + 0.6, tall);
          const hot = wrong ? 1 : k.heat;
          if (hot > 0.02) {
            c.globalAlpha = hot;
            c.fillStyle = "#ff6a2b";
            const min = wrong ? Math.max(tall, h * 0.34) : tall;
            c.fillRect(x, y + (h - min) / 2, cw + 0.6, min);
          }
        }
      });
      if (hover) {
        const { x, y, h } = place(...hover);
        c.globalAlpha = 1;
        c.strokeStyle = "#ff6a2b";
        c.lineWidth = 3;
        c.strokeRect(x + 1.5, y - 1.5, cw - 3, h + 3);
      }
      c.globalAlpha = 1;
      const damaged = all.some((l) => l.bits.some((b, i) => b !== l.truth[i]));
      raf = visible && (!calm || busy || damaged) ? requestAnimationFrame(frame) : 0;
    };
    const wake = () => {
      if (raf || !visible) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(() => {
      const d = Math.min(devicePixelRatio, 2);
      W = el.clientWidth;
      H = el.clientHeight;
      el.width = Math.round(W * d);
      el.height = Math.round(H * d);
      c.setTransform(d, 0, 0, d, 0, 0);
      cw = W / COLS;
      rh = H / (LINE * lines.length - 1.1);
      wake();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      wake();
    });
    io.observe(el);

    const pick = (e: PointerEvent): [Letter, number] | null => {
      const r = el.getBoundingClientRect();
      const col = Math.floor((e.clientX - r.left) / cw);
      const y = (e.clientY - r.top) / rh;
      const line = Math.floor(y / LINE);
      const row = y - line * LINE;
      const l = all.find((k) => k.line === line && col >= k.col && col < k.col + 8);
      if (!l) return null;
      if (row < 8) return [l, Math.floor(row) * 8 + col - l.col];
      return row > CHECK - 0.2 && row < CHECK + 0.7 ? [l, 64 + col - l.col] : null;
    };
    let pressed = false;
    let done = "";
    const strike = (e: PointerEvent) => {
      const p = pick(e);
      hover = e.pointerType === "touch" ? null : p;
      if (p && pressed) {
        const key = `${p[0].line}.${p[0].col}.${p[1]}`;
        if (key !== done) flip(...p);
        done = key;
      }
      wake();
    };
    const down = (e: PointerEvent) => {
      pressed = true;
      done = "";
      strike(e);
    };
    const up = () => (pressed = false);
    const leave = () => {
      hover = null;
      wake();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", strike);
    el.addEventListener("pointerleave", leave);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", strike);
      el.removeEventListener("pointerleave", leave);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  }, []);

  return (
    <section id="home" className="home" data-tone="blue">
      <h1 className="hidden">{site.name}</h1>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="home-foot">
        <p className="intro">
          {site.role}. {site.intro}
        </p>
        <div className="scrub">
          <p>{site.invite}</p>
          <p className="said">
            {said || "All 648 bits are fine."}
            {fixed > 0 && <span> {fixed} repaired so far.</span>}
          </p>
        </div>
      </div>
    </section>
  );
}
