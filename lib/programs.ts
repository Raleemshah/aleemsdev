/** What the machine on the home page runs. All of it works on the 6 KiB at 0x1000. */
export type Program = {
  name: string;
  about: string;
  full: number; // the byte value drawn at full brightness
  rate: number; // instructions per second to start with
  source: string;
};

export const programs: Program[] = [
  {
    name: "rule110",
    about: "One row of memory per generation of a cellular automaton that is Turing complete.",
    full: 1,
    rate: 12000,
    source: `
        li   s0, 0x1000        # row being read
        li   s1, 0x2780        # last row
        li   s2, 110           # the rule, as an 8-entry bit table
        li   a1, 128           # cells per row
        li   t0, 1
        sb   t0, 126(s0)       # a single live cell
row:    li   t1, 0
cell:   addi t2, t1, -1
        andi t2, t2, 127       # wrap at the edges
        add  t2, t2, s0
        lbu  t3, 0(t2)         # left
        add  t2, s0, t1
        lbu  t4, 0(t2)         # centre
        addi t5, t1, 1
        andi t5, t5, 127
        add  t5, t5, s0
        lbu  t5, 0(t5)         # right
        slli t3, t3, 2
        slli t4, t4, 1
        or   t3, t3, t4
        or   t3, t3, t5        # neighbourhood, 0 to 7
        srl  t3, s2, t3        # look it up
        andi t3, t3, 1
        sb   t3, 128(t2)       # the cell below
        addi t1, t1, 1
        bne  t1, a1, cell
        addi s0, s0, 128
        bltu s0, s1, row
        ecall`,
  },
  {
    name: "sieve",
    about: "Sieve of Eratosthenes. Watch the stride grow past a cache line and the hit rate fall.",
    full: 1,
    rate: 6500,
    source: `
        li   s0, 0x1000        # one byte per integer
        li   s1, 6144          # how many
        li   t0, 0x01010101
        mv   t1, s0
        add  t2, s0, s1        # end of the array
fill:   sw   t0, 0(t1)
        addi t1, t1, 4
        bltu t1, t2, fill
        sh   zero, 0(s0)       # 0 and 1 are not prime
        li   s2, 2             # p
next:   mul  t0, s2, s2        # start at p squared
        bgeu t0, s1, done
        add  t1, s0, s2
        lbu  t1, 0(t1)
        beqz t1, skip          # p was struck out already
        add  t0, t0, s0
strike: sb   zero, 0(t0)
        add  t0, t0, s2
        bltu t0, t2, strike
skip:   addi s2, s2, 1
        j    next
done:   ecall`,
  },
  {
    name: "qsort",
    about: "Quicksort on random bytes, Hoare partitioning, second call as a tail call.",
    full: 255,
    rate: 90000,
    source: `
        li   s0, 0x1000
        li   s1, 0x2800
        li   a0, 0x9e3779b9    # xorshift32 seed
        mv   t0, s0
rand:   slli t1, a0, 13
        xor  a0, a0, t1
        srli t1, a0, 17
        xor  a0, a0, t1
        slli t1, a0, 5
        xor  a0, a0, t1
        sw   a0, 0(t0)
        addi t0, t0, 4
        bltu t0, s1, rand
        mv   a0, s0
        addi a1, s1, -1
        call qsort
        ecall
qsort:  bgeu a0, a1, out       # a0 = lo, a1 = hi, inclusive
        sub  t0, a1, a0
        srli t0, t0, 1
        add  t0, t0, a0
        lbu  t2, 0(t0)         # middle element as pivot
        addi t0, a0, -1
        addi t1, a1, 1
up:     addi t0, t0, 1
        lbu  t3, 0(t0)
        bltu t3, t2, up
down:   addi t1, t1, -1
        lbu  t4, 0(t1)
        bltu t2, t4, down
        bgeu t0, t1, split
        sb   t4, 0(t0)         # swap
        sb   t3, 0(t1)
        j    up
split:  addi sp, sp, -16
        sw   ra, 12(sp)
        sw   a1, 8(sp)
        sw   t1, 4(sp)
        mv   a1, t1
        call qsort             # left half
        lw   a0, 4(sp)
        addi a0, a0, 1
        lw   a1, 8(sp)
        lw   ra, 12(sp)
        addi sp, sp, 16
        j    qsort             # right half, reusing the frame
out:    ret`,
  },
];
