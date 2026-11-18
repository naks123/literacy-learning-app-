// Component tests for the lesson games (plan WS5 acceptance, RNTL). The audio engine is replaced by
// a recorder, so each test checks exactly what a child would hear and when.

import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { BlendRoundGame, BubblesGame, HeartCheckGame, ReadItGame, SoundRoundGame, type Talk } from "../src/components/games";
import { speak } from "../src/components/games/audio";
import { IDLE_REPLAY_MS } from "../src/components/games/shared";
import { SLIDE_STEP_MS } from "../src/components/games/ReadIt";
import { GAMES, HEART_WORDS } from "../src/lib/curriculum/data";
import type { ReadRound, SentenceCfg } from "../src/lib/progression/lessonPlan";
import { engineState, heardTexts, heardWord, resetAudio, said } from "./helpers/audioMock";

jest.mock("@react-native-async-storage/async-storage", () => require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("@expo/vector-icons", () => require("./helpers/iconsMock"));
jest.mock("../src/lib/audio/audio", () => require("./helpers/audioMock").audioMock);

/** The lesson screen's talk: show the line and say the speech. Here only the saying matters. */
const talk: Talk = (line, _mood, speech) => speak(...(speech ?? [line]));
const noop = () => undefined;

beforeEach(() => { resetAudio(); jest.useFakeTimers(); });
afterEach(async () => { await act(async () => { jest.runOnlyPendingTimers(); }); jest.useRealTimers(); });

const tick = (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });

describe("Hear It blend", () => {
  // No pictures for these, so each card gets its own listen button.
  const round = { target: "sat", distractors: ["sap", "tam"] };
  const phonemes = ["/s/", "/ă/", "/t/"];

  it("never says the whole word before the child answers, even on a miss or an idle replay", async () => {
    const onResult = jest.fn();
    await render(<BlendRoundGame round={round} phonemes={phonemes} seed="b1" talk={talk} onResult={onResult} onDone={noop} />);
    expect(heardTexts().length).toBeGreaterThan(0);
    expect(heardWord("sat")).toBe(false);
    await fireEvent.press(screen.getByTestId("option-tam"));
    expect(heardWord("sat")).toBe(false);
    await tick(IDLE_REPLAY_MS + 10);
    await fireEvent.press(screen.getByTestId("replay-sounds"));
    expect(heardWord("sat")).toBe(false);
    await fireEvent.press(screen.getByTestId("option-sat"));
    expect(heardWord("sat")).toBe(true); // said once, after the right answer
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(onResult).toHaveBeenCalledWith(false); // there was a miss
  });

  it("a listen button only plays its word and records nothing", async () => {
    const onResult = jest.fn();
    await render(<BlendRoundGame round={round} phonemes={phonemes} seed="b2" talk={talk} onResult={onResult} onDone={noop} />);
    await fireEvent.press(screen.getByTestId("listen-sap"));
    await fireEvent.press(screen.getByTestId("listen-tam"));
    expect(heardWord("sap")).toBe(true);
    expect(onResult).not.toHaveBeenCalled();
    // Listening is exploring, not a miss: the right answer next still counts as a first try.
    await fireEvent.press(screen.getByTestId("option-sat"));
    expect(onResult).toHaveBeenCalledWith(true);
  });

  it("shows pictures only when every option has one, with no listen buttons", async () => {
    await render(<BlendRoundGame round={{ target: "cat", distractors: ["hat", "pig"] }} phonemes={["/k/", "/ă/", "/t/"]} seed="b3" talk={talk} onResult={noop} onDone={noop} />);
    expect(screen.queryByTestId("listen-cat")).toBeNull();
    expect(screen.getByLabelText("Picture 1")).toBeTruthy();
  });

  it("the idle replay waits until Pip has finished talking", async () => {
    engineState.speaking = true; // a long prompt is still playing
    await render(<BlendRoundGame round={round} phonemes={phonemes} seed="b5" talk={talk} onResult={noop} onDone={noop} />);
    const before = said.length;
    await tick(IDLE_REPLAY_MS + 2000);
    expect(said.length).toBe(before);
    engineState.speaking = false;
    await tick(IDLE_REPLAY_MS + 1000);
    expect(said.length).toBe(before + 1);
  });

  it("an answer after the idle pulse is not a first try", async () => {
    const onResult = jest.fn();
    await render(<BlendRoundGame round={round} phonemes={phonemes} seed="b4" talk={talk} onResult={onResult} onDone={noop} />);
    await tick(21000);
    await fireEvent.press(screen.getByTestId("option-sat"));
    expect(onResult).toHaveBeenCalledWith(false);
  });
});

describe("Hear It sound round", () => {
  it("accepts every alsoCorrect spelling, and finding one is never a miss", async () => {
    const onResult = jest.fn();
    await render(<SoundRoundGame round={{ correct: "c", alsoCorrect: ["k"], distractors: ["t", "m"], phoneme: "/k/" }} seed="s1" talk={talk} onResult={onResult} onDone={noop} />);
    expect(heardTexts().join(" ")).toMatch(/every|all|each/i); // "Tap every one that says it."
    await fireEvent.press(screen.getByTestId("option-k"));
    expect(onResult).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("option-c"));
    expect(onResult).toHaveBeenCalledWith(true);
  });

  it("a single answer round still records a miss", async () => {
    const onResult = jest.fn();
    await render(<SoundRoundGame round={{ correct: "h", distractors: ["i", "p"], phoneme: "/h/", alsoCorrect: [] }} seed="s2" talk={talk} onResult={onResult} onDone={noop} />);
    await fireEvent.press(screen.getByTestId("option-p"));
    await fireEvent.press(screen.getByTestId("option-h"));
    expect(onResult).toHaveBeenCalledWith(false);
  });
});

describe("Read It", () => {
  const round: ReadRound = {
    word: "cat", mode: "picture", choices: ["cat", "hat", "pig"],
    tiles: [{ g: "c", p: "/k/" }, { g: "a", p: "/ă/" }, { g: "t", p: "/t/" }],
  };

  it("is silent about the word until the paw reaches the end", async () => {
    const onResult = jest.fn();
    await render(<ReadItGame round={round} seed="r1" talk={talk} onResult={onResult} onDone={noop} />);
    expect(heardWord("cat")).toBe(false);
    // Tapping tiles plays sounds only.
    await fireEvent.press(screen.getByTestId("read-tile-0"));
    await fireEvent.press(screen.getByTestId("read-tile-2"));
    expect(heardWord("cat")).toBe(false);
    // Choices are hidden until the first slide.
    expect(screen.queryByTestId("option-cat")).toBeNull();
    // A tap on the paw slides it by itself.
    const slider = screen.getByTestId("read-slider");
    await fireEvent(slider, "responderGrant", { nativeEvent: { locationX: 2 } });
    await fireEvent(slider, "responderRelease", { nativeEvent: { locationX: 2 } });
    await tick(SLIDE_STEP_MS * 3 - 10);
    expect(heardWord("cat")).toBe(false);
    await tick(20);
    expect(heardWord("cat")).toBe(true);
    await fireEvent.press(screen.getByTestId("option-cat"));
    expect(onResult).toHaveBeenCalledWith(true);
  });

  it("a quick drag still plays every sound, in order, before the word", async () => {
    await render(<ReadItGame round={round} seed="r3" talk={talk} onResult={noop} onDone={noop} />);
    const slider = screen.getByTestId("read-slider");
    // No layout in tests, so locationX is already the 0..1 position along the track.
    await fireEvent(slider, "responderGrant", { nativeEvent: { locationX: 0 } });
    await fireEvent(slider, "responderMove", { nativeEvent: { locationX: 0.98 } });
    const last = said[said.length - 1].map((i) => i.text);
    expect(last).toEqual(["kuh", "aah", "tuh"].map((t) => expect.stringContaining(t.slice(0, 1))));
    expect(heardWord("cat")).toBe(false);
    await tick(600);
    expect(heardWord("cat")).toBe(true);
  });

  it("listen mode: each speaker only plays, the check card answers", async () => {
    const onResult = jest.fn();
    await render(<ReadItGame round={{ ...round, mode: "listen", choices: ["cat", "cot"] }} seed="r2" talk={talk} onResult={onResult} onDone={noop} />);
    const slider = screen.getByTestId("read-slider");
    await fireEvent(slider, "responderGrant", { nativeEvent: { locationX: 2 } });
    await fireEvent(slider, "responderRelease", { nativeEvent: { locationX: 2 } });
    await tick(SLIDE_STEP_MS * 3 + 10);
    await fireEvent.press(screen.getByTestId("listen-cot"));
    expect(onResult).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId("option-cat"));
    expect(onResult).toHaveBeenCalledWith(true);
  });
});

describe("heart words", () => {
  const hw = HEART_WORDS.find((h) => h.word === "said")!;
  const choices = ["said", "sad", "sit"];

  it("a card tap makes no sound of its own, and a miss is recorded", async () => {
    const onResult = jest.fn();
    await render(<HeartCheckGame hw={hw} choices={choices} teach={false} currentLesson={7} color="#000" seed="h1" talk={talk} onResult={onResult} onDone={noop} />);
    await fireEvent.press(screen.getByTestId("option-sad"));
    expect(heardWord("sad")).toBe(false);
    await fireEvent.press(screen.getByTestId("option-said"));
    expect(onResult).toHaveBeenCalledWith(false);
  });

  it("teaches, checks and shows the sentence with no \"I read it\" button", async () => {
    const onResult = jest.fn();
    const onDone = jest.fn();
    await render(<HeartCheckGame hw={hw} choices={choices} teach currentLesson={7} color="#000" seed="h2" talk={talk} onResult={onResult} onDone={onDone} />);
    expect(screen.queryByText(/I read it/i)).toBeNull();
    await fireEvent.press(screen.getByLabelText("Next"));
    expect(screen.queryByText(/I read it/i)).toBeNull();
    await fireEvent.press(screen.getByTestId("option-said"));
    expect(onResult).toHaveBeenCalledWith(true);
    await fireEvent.press(screen.getByLabelText("Next"));
    expect(screen.getByTestId("read-to-me")).toBeTruthy();
    expect(screen.queryByText(/I read it/i)).toBeNull();
    await fireEvent.press(screen.getByTestId("read-to-me"));
    expect(onResult).toHaveBeenCalledTimes(1); // "Read it to me" is not scored
  });
});

describe("Bubbles", () => {
  const cfg = GAMES.map((g) => g.game3Bubbles).find((b): b is SentenceCfg => b.kind === "sentence" && b.tokens.length <= 4)!;

  it("ends with Read it to me and the arrow, never \"I read it\"", async () => {
    const onResult = jest.fn();
    await render(<BubblesGame cfg={cfg} heartWords={new Set()} seed="x1" talk={talk} onResult={onResult} onDone={noop} />);
    // Tap the right word for each space, in order.
    for (let k = 0; k < cfg.tokens.length; k++) {
      const tiles = screen.getAllByRole("button").filter((b) => (b.props.testID ?? "").startsWith("word-") && !b.props.accessibilityState?.disabled);
      const right = tiles.find((t) => t.props.accessibilityLabel.replace(/[^a-z']/gi, "").toLowerCase() === cfg.tokens[k].replace(/[^a-z']/gi, "").toLowerCase())!;
      expect(right).toBeTruthy();
      await fireEvent.press(right);
    }
    expect(onResult).toHaveBeenCalledWith(true);
    expect(screen.getByTestId("read-along")).toBeTruthy();
    expect(screen.queryByText(/I read it/i)).toBeNull();
  });
});
