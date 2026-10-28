import { ALL_PASSED_LESSON, STATIONS, placementFrom } from "../src/lib/progression/placement";

describe("placement", () => {
  it("passes 1-3, fails 4 → lesson 12", () => expect(placementFrom([true, true, true, false])).toBe(12));
  it("fails first station → lesson 1", () => expect(placementFrom([false])).toBe(1));
  it("keeps testing while passing", () => expect(placementFrom([true, true])).toBeNull());
  it("all passed → 98", () => expect(placementFrom(STATIONS.map(() => true))).toBe(ALL_PASSED_LESSON));
  it("every item has its answer among options", () => {
    for (const st of STATIONS) for (const it of st.items) expect(it.options).toContain(it.answer);
  });
});
