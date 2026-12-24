# Aleem Shah

The portfolio of Aleem Shah, systems programmer. One page: Home, About, Projects.
Built with Next.js and React, with no other runtime dependencies.

## Run it

Needs Node.js 20.9 or newer (22.6 or newer for the tests).

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # checks the logic behind every piece
npm run build    # production build
npm start        # serve the production build
```

## Logo

"AS": the initials, and also the name of the Unix assembler. Each letter is eight bytes, one per
row, and every run of set bits is a bar. The letters are in `lib/letters.ts`. Files for use elsewhere
are in `public/`: `logo-blue.svg`, `logo-black.svg`, `logo-white.svg` and `logo-square.svg`.

## How the pieces work

| Piece | Logic | Display |
| --- | --- | --- |
| The name that repairs itself: SECDED code over 64-bit words | `lib/ecc.ts` | `components/Name.tsx` |
| A computer inside this page: RV32IM assembler, disassembler, interpreter | `lib/rv32.ts`, `lib/programs.ts` | `components/pieces/MachinePiece.tsx` |
| Allocator: segregated fit, boundary tags | `lib/figures/heap.ts` | `components/pieces/HeapPiece.tsx` |
| Memory ordering: every run of a two-thread program | `lib/figures/litmus.ts` | `components/pieces/OrderPiece.tsx` |
| Scheduler you can hear: EEVDF, Linux's weight table | `lib/figures/eevdf.ts` | `components/pieces/RhythmPiece.tsx` |

The times under "What it costs to read a file" are typical orders of magnitude, not measurements.
The machine leaves out CSRs, interrupts, FENCE and misaligned access traps.

## Make it yours

All the words are in `content/site.ts`. Apart from the name they are placeholders. The four colours
are at the top of `app/globals.css`; the orange, blue and white used on canvases are set in
`components/Name.tsx` and `components/pieces/MachinePiece.tsx`. If you change the name, add any new
letters to `lib/letters.ts`.

## Loader and themes

`components/Loader.tsx` shows the logo full screen, one byte at a time, until the page and its fonts
are ready. It lasts about 1.4 seconds at least; change `BYTE` to speed it up. Visitors who ask for
reduced motion skip it.

`components/Theme.tsx` switches between bright and dark. Every visit starts bright, because the choice
is not stored. The dark colours are under "Dark" at the top of `app/globals.css`.

## Put it online

Push the folder to GitHub and import it at vercel.com; no settings are needed. Any host that runs
Node.js also works with `npm run build` and `npm start`.

Typefaces: Schibsted Grotesk and Commit Mono, under the SIL Open Font License (see `app/fonts`).
# aleemsdev
