// Everything Pip says that isn't curriculum content. Non-coders can edit this file.
// Rules: short, warm, no em-dashes, and never "wrong", "no", "bad", "fail" or "incorrect".
// Each line here is rendered once to an audio file (npm run audio:render), so keep them fixed:
// put changing parts (a word, a sound) in a separate piece, not inside the sentence.

export const PRAISE = [
  "You got it!", "Yes!", "Super listening!", "Wow, nice work!", "You're a reading star!", "That's it!",
  "Great ears!", "You did it!", "Hooray!", "Way to go!", "Look at you go!", "Nailed it!",
  "Brilliant!", "Fantastic!", "Yay, you!",
] as const;

export const RETRY = [
  "So close! Let's listen again.", "Hmm, let's try that one more time.", "Good try! Listen again.",
  "Almost! One more listen.", "Let's try again together.", "Ooh, nearly! Listen once more.",
  "That's okay! Try again.", "Keep going, you can do it!",
] as const;

/** Fixed phrases used to build prompts. Keys are stable ids; values are what Pip says. */
export const LINES = {
  listen: "Listen!",
  listenColon: "Listen:",
  tapTheOneThatSays: "Tap the one that says",
  whichPictureIs: "Which picture is it?",
  thatOneSays: "Hmm, that one says",
  listenAgain: "Listen again:",
  traceStart: "Let's trace this letter! Start at the green dot and follow the arrow.",
  tracedIt: "You traced it!",
  nextLine: "Great! Now the next line.",
  letsBuild: "Let's build",
  youBuilt: "You built",
  hintBulb: "So close! Tap the light bulb if you want help.",
  lookWiggly: "Look for the wiggly one!",
  heartIntro: "This is a heart word:",
  heartWhy: "Some of it is tricky, so we learn it by heart.",
  heartGraduated: "Now you can sound it out!",
  buildSentence: "Build the sentence!",
  whatNext: "What comes next?",
  soCloseListen: "So close! Listen:",
  builtSentence: "You built it!",
  tapStartsWith: "Tap everything that starts with",
  startsWith: "starts with",
  theyAllStartWith: "They all start with",
  thatIs: "That's",
  listenFor: "Listen for",
  thisLetterSays: "This letter says",
  wordsToday: "Today we are reading words! Let's go!",
  youDidIt: "You did it! Amazing reading!",
  moreToFriend: "Keep going to meet a new friend!",
  homeHello: "Hi, friend! Tap the big green button to play!",
  superReader: "You are a super reader!",
  welcomeKids: "Hi! I'm Pip! Find your animal and tap it!",
  welcomeEmpty: "Hi! I'm Pip! Ask a grown-up to set up your reading nest.",
  zooHello: "These are your zoo friends! Tap a friend to say hi.",
  notYet: "Not yet! Keep playing to get here.",
  stickersHello: "Look at all the sounds you know! Tap one to hear it.",
  stickersEmpty: "Play a lesson to fill your sticker book!",
  bragHello: "Look what I learned this week!",
  again: "Again", mySounds: "My Sounds", goOn: "Go on!", play: "Play!", myZoo: "My Zoo", stickers: "Sticker Book",
  pipName: "Hi! I'm Pip!",
} as const;

/** Pick from a pool without repeating any of the last 3 picks. */
const recent: string[] = [];
export function fresh<T extends string>(pool: readonly T[]): T {
  const options = pool.filter((x) => !recent.includes(x));
  const pick = (options.length ? options : pool)[Math.floor(Math.random() * (options.length || pool.length))];
  recent.push(pick);
  if (recent.length > 3) recent.shift();
  return pick;
}

/** Every fixed line, for the audio manifest. */
export const ALL_FIXED_LINES: string[] = [...PRAISE, ...RETRY, ...Object.values(LINES)];
