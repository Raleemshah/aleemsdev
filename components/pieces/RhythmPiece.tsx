"use client";

import { useEffect, useRef, useState } from "react";
import { schedule, type Task } from "@/lib/figures/eevdf";

const SPAN = 120; // ms of processor time shown
const SLOW = 60; // each of them lasts this many ms
const TURNS = [2, 4, 8, 16];
const PITCH = [98, 146.83, 220, 329.63]; // G2, D3, A3, E4: open fifths, so nothing clashes
const start: Task[] = [
  { name: "Compiler", nice: 0, slice: 8 },
  { name: "Browser", nice: 0, slice: 4 },
  { name: "Music", nice: -3, slice: 2 },
  { name: "Backup", nice: 6, slice: 16 },
];

export default function RhythmPiece() {
  const [tasks, setTasks] = useState(start);
  const [playing, setPlaying] = useState(false);
  const { runs } = schedule(tasks, SPAN);
  const { tasks: stats } = schedule(tasks, 3000); // long enough for the shares to settle
  const audio = useRef<AudioContext | null>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const live = useRef(runs);
  live.current = runs;

  const change = (i: number, by: Partial<Task>) =>
    setTasks((ts) => ts.map((t, k) => (k === i ? { ...t, ...by } : t)));

  useEffect(() => {
    if (!playing) return;
    const ctx = (audio.current ??= new AudioContext());
    void ctx.resume();
    const out = ctx.createGain();
    out.gain.value = 0.32;
    const soft = ctx.createBiquadFilter();
    soft.type = "lowpass";
    soft.frequency.value = 2200;
    out.connect(soft).connect(ctx.destination);

    const note = (task: number, at: number, length: number) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = task === 0 ? "sawtooth" : "triangle";
      o.frequency.value = PITCH[task];
      const top = task === 0 ? 0.35 : 0.8;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(top, at + 0.008);
      g.gain.exponentialRampToValueAtTime(top * 0.35, at + Math.max(length * 0.8, 0.03));
      g.gain.linearRampToValueAtTime(0, at + length);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + length + 0.02);
    };

    // Queue notes a moment ahead, from whatever the schedule is right now.
    let zero = ctx.currentTime + 0.08;
    let from = 0;
    let raf = 0;
    const tick = () => {
      const now = ((ctx.currentTime - zero) * 1000) / SLOW;
      const until = Math.min(now + 5, SPAN);
      for (const r of live.current)
        if (r.from >= from && r.from < until)
          note(r.task, zero + (r.from * SLOW) / 1000, ((r.to - r.from) * SLOW) / 1000 - 0.012);
      from = Math.max(from, until);
      if (now >= SPAN) {
        zero += (SPAN * SLOW) / 1000;
        from = 0;
      }
      lanes.current?.style.setProperty("--at", String(Math.min(Math.max(now / SPAN, 0), 1)));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const hide = () => document.hidden && setPlaying(false);
    document.addEventListener("visibilitychange", hide);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", hide);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => out.disconnect(), 300);
    };
  }, [playing]);

  return (
    <div className="piece rhythm">
      <button type="button" className="play" aria-pressed={playing} onClick={() => setPlaying(!playing)}>
        {playing ? "Stop" : "Play"}
      </button>
      <div className="lanes" ref={lanes} data-playing={playing}>
        {tasks.map((t, i) => (
          <div className="lane" key={t.name}>
            <h4>
              {t.name}
              <span>{Math.round(stats[i].got * 100)}%</span>
            </h4>
            <div className="track">
              {runs
                .filter((r) => r.task === i)
                .map((r) => (
                  <i key={r.from} style={{ left: `${(r.from / SPAN) * 100}%`, width: `${((r.to - r.from) / SPAN) * 100}%` }} />
                ))}
            </div>
            <div className="knobs">
              <div>
                <span>Priority</span>
                <button type="button" aria-label={`Lower the priority of ${t.name}`} disabled={t.nice >= 12} onClick={() => change(i, { nice: t.nice + 3 })}>
                  −
                </button>
                <button type="button" aria-label={`Raise the priority of ${t.name}`} disabled={t.nice <= -9} onClick={() => change(i, { nice: t.nice - 3 })}>
                  +
                </button>
              </div>
              <div>
                <span>Turn {t.slice} ms</span>
                <button type="button" aria-label={`Shorter turns for ${t.name}`} disabled={t.slice === TURNS[0]} onClick={() => change(i, { slice: t.slice / 2 })}>
                  −
                </button>
                <button type="button" aria-label={`Longer turns for ${t.name}`} disabled={t.slice === TURNS[3]} onClick={() => change(i, { slice: t.slice * 2 })}>
                  +
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
