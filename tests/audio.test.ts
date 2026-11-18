// Audio engine: clip resolution, fallback order and queue behavior, with the platform layer faked.
import { type Manifest, normalizeText, resolveClips, splitSentences } from "../src/lib/audio/manifest";
import { type AudioIssue, type PlayHooks, createQueue } from "../src/lib/audio/queue";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../src/lib/platform/clips", () => ({
  clipBackend: { play: jest.fn(), preload: jest.fn(() => Promise.resolve(false)) },
  fetchManifestJson: () => Promise.resolve(null),
}));
jest.mock("../src/lib/platform/speech", () => ({
  speechBackend: { available: () => false, speak: jest.fn() },
  listVoices: () => Promise.resolve([]),
}));
jest.mock("../src/lib/platform/audioContext", () => ({ onUserGesture: () => () => undefined }));
jest.mock("../src/lib/platform/sfx", () => ({ playSfx: jest.fn() }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const audio = require("../src/lib/audio/audio") as typeof import("../src/lib/audio/audio");

const M = (clips: Manifest["clips"]): Manifest => ({ version: 1, clips });

describe("sound-it-out never speaks the keyword or the answer early", () => {
  it("soundItOut('cat') has no 'as in' or 'apple'", () => {
    const items = audio.soundItOut("cat", ["/k/", "/ă/", "/t/"]);
    for (const it of items) expect(it.text).not.toMatch(/as in|apple/i);
    expect(items.map((i) => i.clip)).toEqual(["ph/k", "ph/a_short", "ph/t", undefined]);
    expect(items[items.length - 1].text).toBe("cat");
    expect(items[0].text).not.toBe("cat"); // the word is not said first
  });

  it("soundsOnly never contains the word", () => {
    const cases: [string, string[]][] = [["cat", ["/k/", "/ă/", "/t/"]], ["map", ["/m/", "/ă/", "/p/"]], ["ship", ["/sh/", "/ĭ/", "/p/"]], ["sun", ["/s/", "/ŭ/", "/n/"]]];
    for (const [word, ids] of cases) {
      const items = audio.soundsOnly(ids);
      expect(items).toHaveLength(ids.length);
      for (const it of items) {
        expect(it.text).not.toBe(word);
        expect(it.text).not.toMatch(/as in|,/);
      }
    }
  });

  it("phonemeText is the sound only", () => {
    expect(audio.phonemeText("/ă/")).toBe("aah");
    expect(audio.phonemeText("/ng/")).toBe("ng");
    expect(audio.phonemeText("/oo/ (as in moon)")).not.toMatch(/as in|moon/);
  });

  it("stretch applies only to continuous sounds", () => {
    expect(audio.phonemeItem("/m/", { stretch: true }).stretch).toBe(true);
    expect(audio.phonemeItem("/t/", { stretch: true }).stretch).toBe(false);
    expect(audio.phonemeItem("/m/").stretch).toBe(false);
  });

  it("wordItem is just the word", () => {
    expect(audio.wordItem(" cat ")).toEqual({ text: "cat" });
  });
});

describe("clip resolution", () => {
  const m = M({
    "ph/m": { file: "phonemes/m.mp3", ms: 600 },
    "ph/m_long": { file: "phonemes/m_long.mp3", ms: 1200 },
    "ph/t": { file: "phonemes/t.mp3", ms: 200 },
    "You got it!": { file: "a.m4a", ms: 900 },
    "Yes!": { file: "y.m4a", ms: 400 },
    "Great job!": { file: "g.m4a", ms: 500 },
    "Yes! Great job!": { file: "yg.m4a", ms: 800 },
    "That's cat!": { file: "c.m4a", ms: 700 },
    cat: { file: "cat.m4a", ms: 500 },
  });

  it("normalizes whitespace only", () => {
    expect(normalizeText("  You   got\n it! ")).toBe("You got it!");
    expect(splitSentences("Yes! Great job! That's cat!")).toEqual(["Yes!", "Great job!", "That's cat!"]);
  });
  it("uses the item's clip key first", () => {
    expect(resolveClips(m, { text: "mmm", clip: "ph/m" })?.map((c) => c.file)).toEqual(["phonemes/m.mp3"]);
  });
  it("prefers the stretched phoneme recording when asked", () => {
    expect(resolveClips(m, { text: "mmm", clip: "ph/m", stretch: true })?.[0].file).toBe("phonemes/m_long.mp3");
    expect(resolveClips(m, { text: "tuh", clip: "ph/t", stretch: true })?.[0].file).toBe("phonemes/t.mp3");
  });
  it("matches whole text after normalizing", () => {
    expect(resolveClips(m, { text: " You  got it! " })?.[0].file).toBe("a.m4a");
  });
  it("stitches a line from the longest runs of sentences", () => {
    expect(resolveClips(m, { text: "Yes! Great job! That's cat!" })?.map((c) => c.file)).toEqual(["yg.m4a", "c.m4a"]);
  });
  it("returns null when any part is missing, so device speech says the whole line", () => {
    expect(resolveClips(m, { text: "Yes! That's dog!" })).toBeNull();
    expect(resolveClips(m, { text: "Never recorded" })).toBeNull();
    expect(resolveClips(m, { text: "", clip: "ph/zz" })).toBeNull();
  });
  it("a single word matches without its final period", () => {
    expect(resolveClips(m, { text: "cat." })?.[0].file).toBe("cat.m4a");
  });
});

// ---------- queue with fake backends ----------
type Call = { kind: "clip" | "speech"; key: string; hooks: PlayHooks; stopped: boolean };

function setup(opts: { manifest?: Manifest | null; speechAvailable?: boolean; manifestWaitMs?: number } = {}) {
  const calls: Call[] = [];
  const issues: AudioIssue[] = [];
  let manifest: Manifest | null = opts.manifest === undefined ? M({}) : opts.manifest;
  let resolveReady: () => void = () => undefined;
  const ready = new Promise<void>((r) => { resolveReady = r; });
  const mk = (kind: Call["kind"]) => (key: string, a: PlayHooks | unknown, b?: PlayHooks) => {
    const c: Call = { kind, key, hooks: (b ?? a) as PlayHooks, stopped: false };
    calls.push(c);
    return { stop: () => { c.stopped = true; } };
  };
  const preload = jest.fn(() => Promise.resolve(true));
  const q = createQueue({
    clips: { play: mk("clip"), preload },
    speech: { available: () => opts.speechAvailable ?? true, speak: mk("speech") },
    manifest: { current: () => manifest, ready },
    speechOpts: () => ({ rate: 1, pitch: 1 }),
    onIssue: (i) => issues.push(i),
    manifestWaitMs: opts.manifestWaitMs,
  });
  const last = () => calls[calls.length - 1];
  return {
    q, calls, issues, preload, last,
    loadManifest(m: Manifest) { manifest = m; resolveReady(); },
    /** Start and finish the latest playback, then run the gap timer. */
    finish(reason: Parameters<PlayHooks["onEnd"]>[0] = "done") {
      const c = last();
      if (reason === "done") c.hooks.onStart();
      c.hooks.onEnd(reason);
      jest.runOnlyPendingTimers();
    },
  };
}

describe("speech queue", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("a manifest hit plays the clip and never calls device speech", () => {
    const t = setup({ manifest: M({ "You got it!": { file: "a.m4a", ms: 900 } }) });
    t.q.say([{ text: "You got it!" }]);
    expect(t.calls.map((c) => `${c.kind}:${c.key}`)).toEqual(["clip:a.m4a"]);
  });

  it("a miss falls back to device speech", () => {
    const t = setup();
    t.q.say([{ text: "Not in the manifest" }]);
    expect(t.calls.map((c) => `${c.kind}:${c.key}`)).toEqual(["speech:Not in the manifest"]);
  });

  it("a clip that fails to load falls back to speech for the same line, and is reported", () => {
    const t = setup({ manifest: M({ hi: { file: "h.m4a", ms: 300 } }) });
    t.q.say([{ text: "hi" }]);
    t.last().hooks.onEnd("error", "HTTP 404");
    expect(t.calls.map((c) => `${c.kind}:${c.key}`)).toEqual(["clip:h.m4a", "speech:hi"]);
    expect(t.issues[0].kind).toBe("clip-failed");
  });

  it("phoneme items use their recorded clip", () => {
    const t = setup({ manifest: M({ "ph/a_short": { file: "phonemes/a_short.mp3", ms: 600 } }) });
    t.q.say([audio.phonemeItem("/ă/")]);
    expect(t.last().key).toBe("phonemes/a_short.mp3");
  });

  it("say(a, b) plays a then b", () => {
    const t = setup();
    t.q.say([{ text: "a" }, { text: "b", pauseMs: 10 }]);
    expect(t.calls.map((c) => c.key)).toEqual(["a"]);
    t.finish();
    expect(t.calls.map((c) => c.key)).toEqual(["a", "b"]);
    t.finish();
    expect(t.q.isSpeaking()).toBe(false);
  });

  it("stopAll cancels the current line and everything queued", () => {
    const t = setup();
    t.q.say([{ text: "a" }, { text: "b" }]);
    t.q.stopAll();
    expect(t.calls[0].stopped).toBe(true);
    t.calls[0].hooks.onEnd("done"); // a late callback from the cancelled line
    jest.runAllTimers();
    expect(t.calls.map((c) => c.key)).toEqual(["a"]);
    expect(t.q.isSpeaking()).toBe(false);
  });

  it("a new say replaces the old line", () => {
    const t = setup();
    t.q.say([{ text: "a" }, { text: "b" }]);
    t.q.say([{ text: "c" }]);
    t.calls[0].hooks.onEnd("done");
    jest.runAllTimers();
    expect(t.calls.map((c) => c.key)).toEqual(["a", "c"]);
  });

  it("a tile sound and its feedback play in one call without cutting each other off", () => {
    const t = setup();
    t.q.say([audio.phonemeItem("/m/"), { text: "So close!" }]);
    t.finish();
    expect(t.calls.map((c) => c.key)).toEqual(["mmm", "So close!"]);
    expect(t.calls[0].stopped).toBe(false);
  });

  it("onStart fires when audio actually starts, not when queued", () => {
    const t = setup();
    const started: string[] = [];
    t.q.say([{ text: "The", onStart: () => started.push("The") }, { text: "cat", onStart: () => started.push("cat") }]);
    expect(started).toEqual([]);
    t.last().hooks.onStart();
    expect(started).toEqual(["The"]);
    t.last().hooks.onEnd("done");
    jest.runOnlyPendingTimers();
    expect(started).toEqual(["The"]);
    t.last().hooks.onStart();
    expect(started).toEqual(["The", "cat"]);
  });

  it("stalled speech is reported and the queue moves on", () => {
    const t = setup();
    const started: string[] = [];
    t.q.say([{ text: "a", onStart: () => started.push("a") }, { text: "b" }]);
    t.last().hooks.onEnd("stalled");
    jest.runOnlyPendingTimers();
    expect(t.issues.map((i) => i.kind)).toEqual(["speech-stalled"]);
    expect(started).toEqual(["a"]); // read-along still advances
    expect(t.last().key).toBe("b");
  });

  it("with no clip and no device voice, it reports and does not stall", () => {
    const t = setup({ speechAvailable: false });
    t.q.say([{ text: "a" }, { text: "b" }]);
    jest.runAllTimers();
    expect(t.calls).toHaveLength(0);
    expect(t.issues.map((i) => i.kind)).toEqual(["no-voice", "no-voice"]);
    expect(t.q.isSpeaking()).toBe(false);
  });

  it("a backend that never reports back is skipped by the guard", () => {
    const t = setup();
    t.q.say([{ text: "stuck" }, { text: "next" }]);
    jest.advanceTimersByTime(60_000);
    expect(t.calls[0].stopped).toBe(true);
    expect(t.issues[0].kind).toBe("guard");
    expect(t.calls.map((c) => c.key)).toContain("next");
  });

  it("a line blocked before the first tap is replayed on unlock", () => {
    const t = setup({ manifest: M({ hello: { file: "h.m4a", ms: 300 } }) });
    t.q.say([{ text: "hello" }, { text: "more" }]);
    t.last().hooks.onEnd("blocked");
    expect(t.q.isSpeaking()).toBe(false);
    t.q.unlock();
    expect(t.calls.map((c) => c.key)).toEqual(["h.m4a", "h.m4a"]);
    t.q.unlock(); // not blocked any more: no second replay
    expect(t.calls).toHaveLength(2);
  });

  it("speaking state is pushed to subscribers, once per change", () => {
    const t = setup();
    const seen: boolean[] = [];
    const off = t.q.subscribeSpeaking((on) => seen.push(on));
    t.q.say([{ text: "a" }, { text: "b" }]);
    t.finish();
    t.finish();
    expect(seen).toEqual([true, false]);
    off();
    t.q.say([{ text: "c" }]);
    expect(seen).toEqual([true, false]);
  });

  it("the first line waits briefly for the manifest, then uses it", async () => {
    const t = setup({ manifest: null });
    t.q.say([{ text: "hi" }]);
    expect(t.calls).toHaveLength(0);
    t.loadManifest(M({ hi: { file: "h.m4a", ms: 300 } }));
    await Promise.resolve();
    await Promise.resolve();
    expect(t.calls.map((c) => c.key)).toEqual(["h.m4a"]);
  });

  it("if the manifest is slow, the first line uses speech after the wait", () => {
    const t = setup({ manifest: null, manifestWaitMs: 500 });
    t.q.say([{ text: "hi" }]);
    jest.advanceTimersByTime(500);
    expect(t.calls.map((c) => `${c.kind}:${c.key}`)).toEqual(["speech:hi"]);
  });

  it("preload warms the files the lines resolve to, and prefetches the next item", async () => {
    const t = setup({ manifest: M({ a: { file: "a.m4a", ms: 1 }, b: { file: "b.m4a", ms: 1 } }) });
    await t.q.preload(["a", "missing"]);
    expect(t.preload).toHaveBeenCalledWith("a.m4a");
    expect(t.preload).toHaveBeenCalledTimes(1);
    t.q.say([{ text: "a" }, { text: "b" }]);
    expect(t.preload).toHaveBeenCalledWith("b.m4a");
  });
});
