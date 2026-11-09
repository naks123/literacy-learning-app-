import { planLesson } from "../src/lib/progression/lessonPlan";

describe("lesson plan", () => {
  it("is warm-up, 2 practice, check by default", () => {
    const p = planLesson({ traceLetters: ["m"], buildCount: 2, heartCount: 1 });
    expect(p.map((x) => x.kind)).toEqual(["hear", "build", "heart", "bubbles"]);
  });
  it("uses tracing when there is no heart word", () => {
    expect(planLesson({ traceLetters: ["s"], buildCount: 2, heartCount: 0 }).map((x) => x.kind)).toEqual(["hear", "trace", "build", "bubbles"]);
  });
  it("lesson 1 shape (no build words) still fills practice", () => {
    expect(planLesson({ traceLetters: ["a"], buildCount: 0, heartCount: 0 }).map((x) => x.kind)).toEqual(["hear", "trace", "bubbles"]);
  });
  it("never exceeds the configured length", () => {
    for (const max of [2, 3, 4, 5, 6]) expect(planLesson({ traceLetters: ["a", "b"], buildCount: 2, heartCount: 3, max }).length).toBeLessThanOrEqual(max);
  });
  it("always starts with the warm-up and ends with the check", () => {
    const p = planLesson({ traceLetters: [], buildCount: 0, heartCount: 0, max: 2 });
    expect(p.map((x) => x.kind)).toEqual(["hear", "bubbles"]);
  });
});
