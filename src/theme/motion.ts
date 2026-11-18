// Motion constants (plan section 4.6). Motion only ever communicates something:
// a change of state, attention, or a reward. There is no ambient motion; Pip's blink is the only idle animation.

/** Pressing a paper surface slides it onto its own shadow. */
export const press = { ms: 90, dx: 3, dy: 4 } as const;
/** The spring every surface settles with. */
export const settle = { damping: 14, stiffness: 180 } as const;
/** Something new arrives: fade plus a small rise. */
export const appear = { ms: 160, rise: 8 } as const;
/** Gap between items arriving one after another. */
export const stagger = 50;

export const correct = { lift: 4, stampFrom: 1.25, stampMs: 180, bits: 5, bitsMs: 350 } as const;
export const miss = { tiltDeg: 3, ms: 240, edgeMs: 600 } as const;
export const attention = { scale: 1.06, cycleMs: 520, cycles: 3 } as const;
export const prompt = { hop: 14, unfoldFrom: 0.6, unfoldMs: 160 } as const;
export const celebration = { starDropMs: 420, starGapMs: 260, confettiMs: 600, curtainMs: 700, assembleMs: 600 } as const;
/** Pip's blink: the one idle animation. */
export const blink = { minMs: 3000, maxMs: 6000, closedMs: 130 } as const;
