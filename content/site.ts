/**
 * The words on the site. Apart from the name, all of it is placeholder text:
 * replace it with your own background, projects and links.
 */
export const site = {
  name: "Aleem Shah",
  role: "Systems programmer",
  intro: "I write the software that other software stands on.",
  invite: "Each letter is 64 real bits. Press or drag to flip a few, and watch the memory repair itself.",
  description:
    "Aleem Shah is a systems programmer. Kernels, allocators, schedulers and memory, shown as things you can press, break and listen to.",
  email: "aleemshahp@gmail.com",
  links: [
    { label: "GitHub", href: "https://github.com/Raleemshah" },
    { label: "LinkedIn", href: "https://www.linkedin.com/" },
  ],
};

export const sections = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "projects", label: "Projects" },
] as const;

export const about = {
  heading: "I work in the part you never see",
  body: "Every program you use stands on a kernel, an allocator, a scheduler and a file system. I build those, and I fix them. I like problems where nearly right is the same as wrong.",
  facts: [
    ["I write", "C, Rust and assembly"],
    ["I know", "Linux, x86-64 and RISC-V"],
    ["I reach for", "perf, bpftrace, gdb and QEMU"],
  ],
};

/** Times are typical orders of magnitude for Linux on an NVMe drive, not measurements. */
export const readCost = {
  heading: "What it costs to read a file",
  intro: "One read() of 4 KB. The bigger the words, the longer that step takes.",
  first: "First time",
  again: "Second time",
  steps: [
    { text: "Cross into the kernel", fn: "entry_SYSCALL_64", first: 60, again: 60 },
    { text: "Find the open file", fn: "vfs_read", first: 70, again: 70 },
    { text: "Look in the cache", fn: "filemap_get_pages", first: 140, again: 140 },
    { text: "Ask the drive", fn: "nvme_queue_rq", first: 2600, again: null },
    { text: "Wait", fn: "io_schedule", first: 78000, again: null },
    { text: "Take the interrupt", fn: "nvme_irq", first: 1200, again: null },
    { text: "Copy it to you", fn: "_copy_to_iter", first: 180, again: 110 },
    { text: "Return", fn: "SYSRET", first: 60, again: 60 },
  ] as { text: string; fn: string; first: number; again: number | null }[],
  note: "Typical times for Linux with an NVMe drive.",
};

export type ProjectId = "machine" | "heap" | "order" | "rhythm";
export type Project = {
  id: ProjectId; // picks the working piece in components/pieces
  tone: "black" | "white" | "blue" | "orange";
  title: string;
  text: string;
  file: string;
  code: string;
};

export const projects: Project[] = [
  {
    id: "machine",
    tone: "black",
    title: "A computer inside this page",
    text: "This is a working RISC-V processor, running real machine code. The picture is its memory, and every square is one byte. Orange was just written, blue was just read.",
    file: "lib/rv32.ts",
    code: `case 0x63: { // branches
  const lt = f3 & 2 ? a >>> 0 < b >>> 0 : a < b;
  const base = f3 & 4 ? lt : a === b;
  if (base !== !!(f3 & 1)) next = pc + immB(w);
  break;
}`,
  },
  {
    id: "heap",
    tone: "white",
    title: "Free memory is not the same as usable memory",
    text: "A memory allocator, on 2 KB of real bytes. Solid is taken, empty is free. Press a block to free it, and watch the gaps join up. It never searches for the neighbours: every gap carries its own size at both ends.",
    file: "lib/figures/heap.ts",
    code: `if (!(this.u32(next) & USED)) {       // the block after is free
  this.unlink(next);
  size += this.size(next);
}
if (!prev) {                          // the block before is free
  const before = this.u32(at - 4);    // its size, from its last 4 bytes
  at -= before;
  this.unlink(at);
  size += before;
}`,
  },
  {
    id: "order",
    tone: "blue",
    title: "Your code does not run in the order you wrote it",
    text: "Processors and compilers swap memory accesses when one thread could not tell the difference. Another thread can. This tries every order the rules allow, so the bug turns up here and not in production.",
    file: "lib/figures/litmus.ts",
    code: `if (a.loc === b.loc || order === "seq_cst") return false;
if (order === "relaxed") return true;
// Release keeps everything before a store before it, acquire keeps
// everything after a load after it. Only a store followed by a load
// is left unordered.
return a.kind === "W" && b.kind === "R";`,
  },
  {
    id: "rhythm",
    tone: "orange",
    title: "Listen to a scheduler",
    text: "Four tasks share one processor, and each one is a note. Priority decides how much time a task gets. Turn length decides how often it comes round. This is EEVDF, the policy Linux uses, slowed down sixty times.",
    file: "lib/figures/eevdf.ts",
    code: `s.forEach((t, i) => {
  if (t.v > average) return;          // has had its fair share already
  if (pick < 0 || t.deadline < s[pick].deadline) pick = i;
});`,
  },
];
