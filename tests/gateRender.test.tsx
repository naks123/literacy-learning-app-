jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);
jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
// Icon fonts are assets the test runner cannot load; an empty stand-in is enough here.
jest.mock("@expo/vector-icons", () => ({ MaterialCommunityIcons: () => null }));

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { GATE_LOCK_MS, GrownUpGate, makeGateQuestion } from "../src/components/Gate";
import { useSettings } from "../src/store/settings";

// The gate as rendered: the countdown moves on its own, and a lock survives closing and reopening.

const T0 = 1_000_000;
const noop = () => undefined;

/** Presses the pad keys for `digits`, then OK. */
async function enter(digits: string) {
  for (const d of digits) await fireEvent.press(screen.getByLabelText(d));
  await fireEvent.press(screen.getByLabelText("Check answer"));
}
const lockText = () => screen.queryByText(/Try again in/);
const seconds = () => {
  const t = lockText();
  if (!t) return null;
  const flat = ([] as unknown[]).concat(t.props.children).join("");
  return Number(/in (\d+) seconds/.exec(flat)?.[1]);
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  useSettings.getState().set({ gateLockedUntil: 0 });
});
afterEach(() => jest.useRealTimers());

test("a wrong answer locks, the countdown ticks down, and the lock survives close and reopen", async () => {
  const onPass = jest.fn();
  await render(<GrownUpGate visible onPass={onPass} onCancel={noop} />);
  const q = makeGateQuestion(T0);
  expect(screen.getByText(new RegExp(q.text))).toBeTruthy();

  await enter(String(q.answer + 1));
  expect(seconds()).toBe(30);
  expect(useSettings.getState().gateLockedUntil).toBe(T0 + GATE_LOCK_MS);

  // The countdown re-renders by itself.
  await act(async () => { jest.advanceTimersByTime(10_000); });
  expect(seconds()).toBe(20);

  // Close and reopen: still locked, same time left.
  await screen.rerender(<GrownUpGate visible={false} onPass={onPass} onCancel={noop} />);
  await act(async () => { jest.advanceTimersByTime(2_000); });
  await screen.rerender(<GrownUpGate visible onPass={onPass} onCancel={noop} />);
  expect(seconds()).toBe(18);

  // While locked even the right answer does nothing.
  const q2 = makeGateQuestion(T0 + 12_000);
  await enter(String(q2.answer));
  expect(onPass).not.toHaveBeenCalled();

  // After the lock runs out the question comes back and the right answer passes.
  await act(async () => { jest.advanceTimersByTime(18_000); });
  expect(lockText()).toBeNull();
  await screen.rerender(<GrownUpGate visible={false} onPass={onPass} onCancel={noop} />);
  await screen.rerender(<GrownUpGate visible onPass={onPass} onCancel={noop} />);
  const q3 = makeGateQuestion(Date.now());
  await enter(String(q3.answer));
  expect(onPass).toHaveBeenCalledTimes(1);
});

test("a saved lock far in the future (clock went back) locks for 30 s at most, and is cut down where it is stored", async () => {
  useSettings.getState().set({ gateLockedUntil: T0 + 3_600_000 });
  await render(<GrownUpGate visible onPass={noop} onCancel={noop} />);
  expect(seconds()).toBe(30);
  expect(useSettings.getState().gateLockedUntil).toBe(T0 + GATE_LOCK_MS);

  await act(async () => { jest.advanceTimersByTime(GATE_LOCK_MS); });
  expect(lockText()).toBeNull();
});

test("the close button and the backdrop both cancel", async () => {
  const onCancel = jest.fn();
  await render(<GrownUpGate visible onPass={noop} onCancel={onCancel} />);
  await fireEvent.press(screen.getByLabelText("Close the grown-up gate"));
  await fireEvent.press(screen.getByLabelText("Close"));
  expect(onCancel).toHaveBeenCalledTimes(2);
});
