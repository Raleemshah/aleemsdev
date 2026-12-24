"use client";

import { useEffect, useRef } from "react";
import { letters, runs } from "@/lib/letters";

const BYTE = 62; // ms between one byte and the next
const HOLD = 260; // the finished mark stays this long
const PATIENCE = 6000; // after this, CSS lifts the loader without any help

/**
 * The logo at full screen, loaded a byte at a time. Each row of the letters is
 * a strip, and the strips slide apart once the fonts and the page are ready.
 * It is in the first HTML, so it appears before any script has run.
 */
export default function Loader() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let gone = false;
    const lift = () => {
      if (gone) return;
      gone = true;
      root.current?.setAttribute("data-open", "");
      // The name on the home page waits for this before it loads itself.
      document.documentElement.dataset.ready = "";
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      lift();
      return;
    }
    // Wait for the last byte to finish drawing, however late the first paint was.
    const bytes = (root.current?.getAnimations({ subtree: true }) ?? []).filter(
      (a) => (a as CSSAnimation).animationName === "byte",
    );
    void Promise.all([document.fonts.ready, ...bytes.map((a) => a.finished)])
      .then(() => new Promise((r) => setTimeout(r, HOLD)))
      .then(lift, lift);
    const late = setTimeout(lift, PATIENCE - 200);
    return () => clearTimeout(late);
  }, []);

  return (
    <div ref={root} className="loader" aria-hidden="true">
      {letters.A.map((_, y) => (
        <div className="strip-row" key={y} style={{ "--y": y } as React.CSSProperties}>
          {[letters.A[y], letters.S[y]].map((byte, k) => (
            <div className="byte" key={k} style={{ animationDelay: `${(y * 2 + k) * BYTE}ms` }}>
              {runs(byte).map(([x, n]) => (
                <i key={x} style={{ left: `${x * 12.5}%`, width: `${n * 12.5}%` }} />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
