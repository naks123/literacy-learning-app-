import { dueItems, INTERVALS, updateItem, type ItemId, type ItemStat } from "../src/lib/progression/review";

describe("Leitner boxes", () => {
  it("a first-try success moves up one box, capped at 4", () => {
    let st: ItemStat | undefined;
    const boxes: number[] = [];
    for (let i = 0; i < 6; i++) { st = updateItem(st, true, 10, 3); boxes.push(st.box); }
    expect(boxes).toEqual([1, 2, 3, 4, 4, 4]);
  });
  it("a miss sends an item to box 0", () => {
    let st = updateItem(undefined, true, 1, 3);
    st = updateItem(st, true, 2);
    st = updateItem(st, true, 3);
    expect(st.box).toBe(3);
    st = updateItem(st, false, 4);
    expect(st.box).toBe(0);
    expect(st.dueSession).toBe(5);
  });
  it("intervals are 1, 2, 4, 8 and 16 sessions", () => {
    expect([...INTERVALS]).toEqual([1, 2, 4, 8, 16]);
    let st = updateItem(undefined, false, 7, 3);
    expect(st.dueSession).toBe(8);
    st = updateItem(st, true, 8);
    expect(st.box).toBe(1);
    expect(st.dueSession).toBe(10);
  });
  it("a review answer keeps the lesson the item came from", () => {
    const st = updateItem(updateItem(undefined, true, 1, 3), true, 6);
    expect(st.lastLesson).toBe(3);
    expect(st.seen).toBe(2);
    expect(st.firstTry).toBe(2);
  });
});

describe("dueItems", () => {
  // Simulate one lesson per session: L3 at session 3, L4 at 4, L5 at 5, then L6 starts at session 6.
  const items: Partial<Record<ItemId, ItemStat>> = {};
  const play = (lesson: number, ids: ItemId[], ok: boolean) => { for (const id of ids) items[id] = updateItem(items[id], ok, lesson, lesson); };
  play(1, ["g:a"], true);
  play(2, ["g:m"], true);
  play(3, ["g:s", "w:sam", "h:HW-003"], true);
  play(4, ["g:t"], true);
  play(5, ["g:p", "w:pat"], true);

  it("L3 items appear in L6's warm-up", () => {
    const due = dueItems({ items, sessions: 6, completed: [1, 2, 3, 4, 5] }, 6, 3);
    expect(due.length).toBe(3);
    expect(due.some((id) => items[id]?.lastLesson === 3)).toBe(true);
  });

  it("never picks skipped lessons", () => {
    const due = dueItems({ items, sessions: 50, completed: [1, 2, 4, 5], skipped: [3] }, 6, 10);
    expect(due.every((id) => items[id]?.lastLesson !== 3)).toBe(true);
  });

  it("never picks this lesson or future lessons", () => {
    const due = dueItems({ items, sessions: 50, completed: [1, 2, 3, 4, 5] }, 4, 10);
    expect(due.length).toBeGreaterThan(0);
    expect(due.every((id) => (items[id]?.lastLesson ?? 99) < 4)).toBe(true);
  });

  it("never picks lessons that were not finished", () => {
    const due = dueItems({ items, sessions: 50, completed: [1, 2] }, 6, 10);
    expect(due.sort()).toEqual(["g:a", "g:m"]);
  });

  it("only picks items that are due", () => {
    expect(dueItems({ items, sessions: 0, completed: [1, 2, 3, 4, 5] }, 6, 3)).toEqual([]);
  });
});
