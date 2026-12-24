import { letters, runs } from "@/lib/letters";

/** "AS": his initials, and the name of the Unix assembler. Sixteen bytes, one per bar pair. */
export default function Logo({ title }: { title?: string }) {
  return (
    <svg className="logo" viewBox="0 0 170 78.4" preserveAspectRatio="xMinYMid" role={title ? "img" : undefined} aria-label={title} aria-hidden={!title}>
      {["A", "S"].map((ch, k) =>
        letters[ch].map((byte, y) => (
          <g key={ch + y} style={{ "--y": y } as React.CSSProperties}>
            {runs(byte).map(([x, n]) => (
              <rect key={x} x={k * 90 + x * 10} y={y * 10} width={n * 10} height={8.4} />
            ))}
          </g>
        )),
      )}
    </svg>
  );
}
