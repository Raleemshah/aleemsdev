"use client";

import { useState } from "react";
import { explore, surprising, tests, type Op, type Order } from "@/lib/figures/litmus";

const names: Record<string, string> = { SB: "Dekker’s lock", MP: "Data and flag", LB: "Read ahead" };
const orders: [Order, string][] = [
  ["relaxed", "Relaxed"],
  ["acq_rel", "Acquire, release"],
  ["seq_cst", "Sequential"],
];
const shown = ["SB", "MP", "LB"].map((id) => tests.find((t) => t.id === id)!);
const line = (op: Op) => (op.kind === "W" ? `${op.loc} = 1` : `read ${op.loc}`);

export default function OrderPiece() {
  const [test, setTest] = useState(shown[0]);
  const [order, setOrder] = useState<Order>("acq_rel");
  const [pick, setPick] = useState<number | null>(null);
  const all = explore(test, order);
  const bad = all.filter((e) => surprising(test, e)).length;
  const at = pick ?? Math.max(0, all.findIndex((e) => surprising(test, e)));
  const e = all[Math.min(at, all.length - 1)];

  return (
    <div className="piece order">
      <p className="finding" aria-live="polite">
        {bad ? test.yes : test.no}
      </p>
      <div className="row">
        <div className="choices">
          {shown.map((t) => (
            <button
              key={t.id}
              type="button"
              aria-pressed={t === test}
              onClick={() => {
                setTest(t);
                setPick(null);
              }}
            >
              {names[t.id]}
            </button>
          ))}
        </div>
        <div className="choices">
          {orders.map(([o, name]) => (
            <button
              key={o}
              type="button"
              aria-pressed={o === order}
              onClick={() => {
                setOrder(o);
                setPick(null);
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="order-body">
        <div>
          <p>{test.about}</p>
          <div className="threads">
            {test.threads.map((ops, i) => (
              <div key={i}>
                <h4>Thread {i + 1}</h4>
                {ops.map((op) => (
                  <code key={line(op)}>{line(op)}</code>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div>
          <p>
            {all.length} possible runs, {bad ? `${bad} go wrong.` : "none go wrong."} Press one to replay it.
          </p>
          <div className="runs">
            {all.map((x, i) => (
              <button
                key={i}
                type="button"
                data-bad={surprising(test, x)}
                aria-pressed={x === e}
                aria-label={`Run ${i + 1}${surprising(test, x) ? ", goes wrong" : ""}`}
                onClick={() => setPick(i)}
              />
            ))}
          </div>
          <ol className="replay" key={`${test.id}${order}${at}`}>
            {e.order.map((s, i) => (
              <li key={i} data-t={s.thread} style={{ "--i": i } as React.CSSProperties}>
                <code>
                  {line(s.op)}
                  {s.op.kind === "R" && ` gives ${e[s.op.reg!]}`}
                </code>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
