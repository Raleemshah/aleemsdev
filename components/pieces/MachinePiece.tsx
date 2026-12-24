"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { programs } from "@/lib/programs";
import { assemble, DATA, DATA_SIZE, disassemble, explain, Machine } from "@/lib/rv32";

const COLS = 128;
const ROWS = DATA_SIZE / COLS;
const speeds = ["Slow", "Fast", "Flat out"] as const;
const order = [2, 0, 1]; // the sort first: it reads best at a glance
const titles: Record<string, string> = { qsort: "Sort", rule110: "Rule 110", sieve: "Primes" };

export default function MachinePiece() {
  const [which, setWhich] = useState(order[0]);
  const [run, setRun] = useState(0); // bumped to restart the same program
  const [running, setRunning] = useState(true);
  const [speed, setSpeed] = useState<(typeof speeds)[number]>("Fast");
  const program = programs[which];
  const code = useMemo(() => assemble(program.source), [program]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const machine = useMemo(() => new Machine(code), [code, run]);

  const canvas = useRef<HTMLCanvasElement>(null);
  const op = useRef<HTMLParagraphElement>(null);
  const says = useRef<HTMLParagraphElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const touched = useRef(false);
  const step = useRef(() => {});

  useEffect(() => {
    const el = canvas.current!;
    const c = el.getContext("2d")!;
    const small = document.createElement("canvas");
    small.width = COLS;
    small.height = ROWS;
    const sc = small.getContext("2d")!;
    const img = sc.createImageData(COLS, ROWS);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = 0, owed = 0, rest = 0, spoke = 0, visible = false;

    const text = () => {
      const words = disassemble(machine.word(machine.pc), machine.pc, code.labels);
      op.current!.textContent = words.replace(/\s+/g, " ");
      says.current!.textContent = explain(words, machine.x);
      count.current!.textContent = machine.retired.toLocaleString("en-GB");
    };
    const paint = (keep: number) => {
      const { mem, read, wrote } = machine;
      for (let i = 0; i < DATA_SIZE; i++) {
        const v = 26 + Math.min(mem[DATA + i] / program.full, 1) * 229;
        const w = wrote[i];
        const r = read[i] * (1 - w);
        const k = 1 - Math.max(w, r);
        img.data.set([v * k + 255 * w + 88 * r, v * k + 106 * w + 116 * r, v * k + 43 * w + 255 * r, 255], i * 4);
        wrote[i] = w > 0.03 ? w * keep : 0;
        read[i] = r > 0.03 ? read[i] * keep : 0;
      }
      sc.putImageData(img, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(small, 0, 0, el.width, el.height);
    };
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      owed += dt * (speed === "Slow" ? 2.5 : speed === "Fast" ? program.rate : 1.5e6);
      let moved = false;
      while (owed >= 1 && !machine.halted) {
        owed--;
        machine.step();
        moved = true;
      }
      paint(speed === "Slow" ? 0.94 : 0.85);
      if (speed === "Slow" ? moved : now - spoke > 220) {
        spoke = now;
        text();
      }
      if (machine.halted) {
        owed = 0;
        rest += dt;
        text();
        if (rest > 3 && !touched.current) {
          setWhich(order[(order.indexOf(which) + 1) % order.length]);
          return;
        }
      }
      raf = visible ? requestAnimationFrame(frame) : 0;
    };
    const go = () => {
      cancelAnimationFrame(raf);
      last = performance.now();
      if (visible && running) raf = requestAnimationFrame(frame);
    };
    step.current = () => {
      machine.read.fill(0);
      machine.wrote.fill(0);
      machine.step();
      paint(1);
      text();
    };

    if (calm && !touched.current) {
      while (!machine.halted) machine.step();
      machine.read.fill(0);
      machine.wrote.fill(0);
      setRunning(false);
    }
    const ro = new ResizeObserver(() => {
      const d = Math.min(devicePixelRatio, 2);
      el.width = Math.round(el.clientWidth * d);
      el.height = Math.round(el.clientHeight * d);
      paint(1);
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      go();
    });
    io.observe(el);
    text();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [machine, code, program, running, speed, which]);

  const take = () => (touched.current = true);

  return (
    <div className="piece machine">
      <p className="op" ref={op} />
      <p className="says" ref={says} />
      <canvas ref={canvas} role="img" aria-label="The memory of the running program, one square per byte" />
      <div className="row">
        <div className="choices">
          {order.map((i) => (
            <button
              key={i}
              type="button"
              aria-pressed={i === which}
              onClick={() => {
                take();
                setWhich(i);
                setRun((n) => n + 1);
                setRunning(true);
              }}
            >
              {titles[programs[i].name]}
            </button>
          ))}
        </div>
        <div className="choices">
          {speeds.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={running && s === speed}
              onClick={() => {
                take();
                setSpeed(s);
                if (machine.halted) setRun((n) => n + 1);
                setRunning(true);
              }}
            >
              {s}
            </button>
          ))}
          <button
            type="button"
            aria-pressed={!running}
            onClick={() => {
              take();
              if (running) setRunning(false);
              else step.current();
            }}
          >
            {running ? "Stop" : "One step"}
          </button>
        </div>
        <p>
          <span ref={count}>0</span> instructions run
        </p>
      </div>
    </div>
  );
}
