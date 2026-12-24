/**
 * Earliest eligible virtual deadline first, the policy Linux has used for
 * ordinary tasks since 6.6. One CPU, tasks that never sleep. A task that is
 * picked keeps the CPU for its whole slice, as with the RUN_TO_PARITY feature.
 */

/** sched_prio_to_weight from the kernel, nice -20 to 19. Each step is about 1.25×. */
export const WEIGHTS = [
  88761, 71755, 56483, 46273, 36291, 29154, 23254, 18705, 14949, 11916, 9548, 7620, 6100, 4904,
  3906, 3121, 2501, 1991, 1586, 1277, 1024, 820, 655, 526, 423, 335, 272, 215, 172, 137, 110, 87,
  70, 56, 45, 36, 29, 23, 18, 15,
];
export const weight = (nice: number) => WEIGHTS[nice + 20];

export type Task = { name: string; nice: number; slice: number }; // slice in ms
export type Run = { task: number; from: number; to: number };

export function schedule(tasks: Task[], until: number) {
  const s = tasks.map((t) => {
    const w = weight(t.nice);
    return { w, v: 0, deadline: (t.slice * 1024) / w, left: t.slice, ran: 0, last: 0, gap: 0 };
  });
  const total = s.reduce((n, t) => n + t.w, 0);
  const runs: Run[] = [];
  let now = 0;
  while (now < until - 1e-9) {
    // Eligible: has had no more than its fair share, so v is at or behind the average.
    const average = s.reduce((n, t) => n + t.v * t.w, 0) / total;
    let pick = -1;
    s.forEach((t, i) => {
      if (t.v > average + 1e-9) return;
      if (pick < 0 || t.deadline < s[pick].deadline - 1e-9) pick = i;
    });
    const t = s[pick];
    const run = Math.min(t.left, until - now);
    t.gap = Math.max(t.gap, now - t.last);
    t.v += (run * 1024) / t.w;
    t.ran += run;
    t.left -= run;
    now += run;
    t.last = now;
    if (t.left < 1e-9) {
      t.left = tasks[pick].slice;
      t.deadline = t.v + (tasks[pick].slice * 1024) / t.w;
    }
    runs.push({ task: pick, from: now - run, to: now });
  }
  return {
    runs,
    tasks: s.map((t) => ({ got: t.ran / until, fair: t.w / total, wait: Math.max(t.gap, until - t.last) })),
  };
}
