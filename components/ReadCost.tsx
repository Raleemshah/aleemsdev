"use client";

import { useState } from "react";
import { readCost } from "@/content/site";

const time = (ns: number) =>
  ns >= 10000 ? `${Math.round(ns / 1000)} µs` : ns >= 1000 ? `${(ns / 1000).toFixed(1)} µs` : `${ns} ns`;

/** A read() set in type: the size of each line is how long that step takes. */
export default function ReadCost() {
  const [again, setAgain] = useState(false);
  const cost = (s: (typeof readCost.steps)[number]) => (again ? s.again : s.first);
  const total = readCost.steps.reduce((n, s) => n + (cost(s) ?? 0), 0);
  return (
    <div className="cost">
      <div className="cost-head">
        <h3>{readCost.heading}</h3>
        <p>{readCost.intro}</p>
        <div className="choices">
          <button type="button" aria-pressed={!again} onClick={() => setAgain(false)}>
            {readCost.first}
          </button>
          <button type="button" aria-pressed={again} onClick={() => setAgain(true)}>
            {readCost.again}
          </button>
        </div>
        <p className="total" aria-live="polite">
          {time(total)}
        </p>
        <p className="small">{readCost.note}</p>
      </div>
      <ol>
        {readCost.steps.map((s) => {
          const ns = cost(s);
          // 60 ns is body size; every tenfold is about twice as big.
          const size = ns ? 1.25 * (ns / 60) ** 0.31 : 0;
          return (
            <li key={s.fn} data-gone={ns === null} aria-hidden={ns === null}>
              <div>
                <span className="step" style={{ "--s": size } as React.CSSProperties}>
                  {s.text}
                </span>
                <span className="when">
                  {ns ? time(ns) : ""} <code>{s.fn}</code>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
