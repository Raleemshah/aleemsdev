"use client";

import { useEffect, useState } from "react";

// A sun and a crescent, one byte per row like everything else here.
const SUN = [[2, 4], [1, 6], [0, 8], [0, 8], [0, 8], [0, 8], [1, 6], [2, 4]];
const MOON = [[2, 3], [1, 3], [0, 3], [0, 3], [0, 4], [0, 8], [1, 6], [2, 4]];

/** Every visit starts bright. The choice is deliberately not stored. */
export default function Theme() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "bright";
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", dark ? "#0a1152" : "#1a35f0");
  }, [dark]);

  // Coming back with the browser's Back button restores the old page as it was.
  useEffect(() => {
    const back = (e: PageTransitionEvent) => e.persisted && setDark(false);
    addEventListener("pageshow", back);
    return () => removeEventListener("pageshow", back);
  }, []);

  return (
    <button
      type="button"
      className="theme"
      aria-label={dark ? "Switch to the bright theme" : "Switch to the dark theme"}
      onClick={() => setDark(!dark)}
    >
      <svg viewBox="0 0 80 78.4" aria-hidden="true">
        {(dark ? SUN : MOON).map(([x, n], y) => (
          <rect key={y} x={x * 10} y={y * 10} width={n * 10} height={8.4} />
        ))}
      </svg>
      <span>{dark ? "Bright" : "Dark"}</span>
    </button>
  );
}
