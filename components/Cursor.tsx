"use client";

import { useEffect, useRef } from "react";

/** An arrow cut from the same bars as the logo: [left, width] of each row, in px. */
const ROWS = [
  [0, 5], [0, 9], [0, 14], [0, 18], [0, 23], [0, 13], [8, 7], [10, 7],
];

/**
 * The top bar is always exactly on the pointer. The bars below trail it by a
 * hair, so a fast move shears the arrow and stopping snaps it back together.
 */
export default function Cursor() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const html = document.documentElement;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = root.current!;
    const bars = [...el.children] as HTMLElement[];
    const xs = ROWS.map(() => 0);
    const ys = ROWS.map(() => 0);
    let x = 0;
    let y = 0;
    let raf = 0;
    let last = 0;
    let seen = false;

    const find = () => {
      const t = document.elementFromPoint(x, y);
      el.dataset.paint = t?.closest<HTMLElement>("[data-paint], [data-tone]")?.dataset.paint ??
        t?.closest<HTMLElement>("[data-tone]")?.dataset.tone ?? "blue";
      el.dataset.over = t?.closest("a, button, summary, [data-press]") ? "true" : "";
    };
    const draw = (dt: number) => {
      let moving = false;
      bars.forEach((b, i) => {
        const k = i && !calm ? 1 - Math.exp(-dt * (75 - i * 5)) : 1;
        xs[i] += (x - xs[i]) * k;
        ys[i] += (y - ys[i]) * k;
        if (Math.abs(x - xs[i]) + Math.abs(y - ys[i]) > 0.1) moving = true;
        b.style.translate = `${xs[i]}px ${ys[i]}px`;
      });
      return moving;
    };
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;
      raf = draw(dt) ? requestAnimationFrame(tick) : 0;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      x = e.clientX;
      y = e.clientY;
      if (!seen) {
        seen = true;
        xs.fill(x);
        ys.fill(y);
        html.classList.add("custom-cursor");
      }
      el.dataset.in = "true";
      find();
      if (!raf) {
        last = performance.now();
        draw(0.008);
        raf = requestAnimationFrame(tick);
      }
    };
    const down = () => (el.dataset.down = "true");
    const up = () => (el.dataset.down = "");
    const leave = () => (el.dataset.in = "");
    const scroll = () => seen && find();

    addEventListener("pointermove", move, { passive: true });
    addEventListener("scroll", scroll, { passive: true });
    addEventListener("pointerdown", down);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    html.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", move);
      removeEventListener("scroll", scroll);
      removeEventListener("pointerdown", down);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      html.removeEventListener("pointerleave", leave);
      html.classList.remove("custom-cursor");
    };
  }, []);

  return (
    <div ref={root} className="cursor" aria-hidden="true">
      {ROWS.map(([left, width], i) => (
        <i key={i} style={{ left, width, top: i * 4.6 }} />
      ))}
    </div>
  );
}
