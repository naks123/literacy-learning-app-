// Spaced review (plan WS5 item 11). Pure: no store, no curriculum data.
//
// Every practiced thing is an "item": a grapheme (g:sh), a word (w:ship) or a heart word (h:HW-001).
// Items live in Leitner boxes 0 to 4. A first-try success moves an item up one box; a miss sends it
// back to box 0. An item in box b is due again INTERVALS[b] sessions after it was last seen.
// A session is one fresh start of a lesson (resuming does not count).

export type ItemId = `g:${string}` | `w:${string}` | `h:${string}`;
export type Box = 0 | 1 | 2 | 3 | 4;
export interface ItemStat { seen: number; firstTry: number; box: Box; dueSession: number; lastLesson: number }

/** Sessions until an item in box 0..4 is due again. */
export const INTERVALS = [1, 2, 4, 8, 16] as const;

export const isItemId = (s: string): s is ItemId => /^[gwh]:.+/.test(s);
export const itemKind = (id: ItemId) => id[0] as "g" | "w" | "h";
export const itemValue = (id: ItemId) => id.slice(2);

/**
 * The next state of an item after one answer.
 * `session` is the current session number. `lesson` is the lesson that taught it as new content;
 * pass undefined for a review answer so the item keeps the lesson it came from.
 */
export function updateItem(prev: ItemStat | undefined, firstTry: boolean, session: number, lesson?: number): ItemStat {
  const box: Box = firstTry ? (Math.min(4, (prev?.box ?? 0) + 1) as Box) : 0;
  return {
    seen: (prev?.seen ?? 0) + 1,
    firstTry: (prev?.firstTry ?? 0) + (firstTry ? 1 : 0),
    box,
    dueSession: session + INTERVALS[box],
    lastLesson: lesson ?? prev?.lastLesson ?? 0,
  };
}

/** Put an item straight into box 0, due now (missed on a forced advance, or a heart word trimmed by the item cap). */
export function resetItem(prev: ItemStat | undefined, session: number, lesson: number): ItemStat {
  return { seen: prev?.seen ?? 0, firstTry: prev?.firstTry ?? 0, box: 0, dueSession: session, lastLesson: prev?.lastLesson || lesson };
}

export interface ReviewSource {
  items?: Partial<Record<ItemId, ItemStat>>;
  sessions?: number;
  completed: number[];
  skipped?: number[];
}

/**
 * Up to `k` items due for review before lesson `n`. Only items from earlier lessons the child
 * actually finished (`completed`), never skipped or future lessons. Most overdue first, then the
 * shakiest box, then the oldest lesson, so older learning is not crowded out by newer.
 */
export function dueItems(p: ReviewSource, n: number, k = 3): ItemId[] {
  const done = new Set(p.completed);
  const skipped = new Set(p.skipped ?? []);
  const now = p.sessions ?? 0;
  return (Object.entries(p.items ?? {}) as [ItemId, ItemStat | undefined][])
    .filter((e): e is [ItemId, ItemStat] => !!e[1] && isItemId(e[0]))
    .filter(([, st]) => st.lastLesson < n && done.has(st.lastLesson) && !skipped.has(st.lastLesson) && st.dueSession <= now)
    .sort(([a, x], [b, y]) => x.dueSession - y.dueSession || x.box - y.box || x.lastLesson - y.lastLesson || (a < b ? -1 : 1))
    .slice(0, k)
    .map(([id]) => id);
}
