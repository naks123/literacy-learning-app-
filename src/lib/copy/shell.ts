// Kid copy for the screens around the lessons: welcome, home, zoo, sounds, level-up, rotate guard,
// and the spoken names of kid buttons. Lesson copy lives in pip.ts (WS5).
// Copy rules (CLAUDE.md, tests/shellCopy.test.ts): no em or en dashes; never "wrong", "no", "bad",
// "fail" or "incorrect"; no digits, counts, XP or levels. Lines are read aloud: short and plain.

export const SHELL = {
  welcomeReaders: "Hi! I'm Pip, the zookeeper. Find your animal and tap it to play!",
  welcomeEmpty: "Hi! I'm Pip, the zookeeper. Let's find a grown-up to help set up your reader!",
  nextFriendNear: "Your next friend is almost here!",
  superReader: "You are a super reader!",
  rotate: "Turn me sideways!",
  zooHint: "Tap a friend to say hello!",
  zooLocked: "This friend is waiting behind the gate. Keep reading to meet them!",
  soundsBrag: "Look what I can read!",
  soundsBragEmpty: "I am just starting to read! Watch me learn!",
  levelUpReveal: "Here comes a new friend!",
  celebrationDone: "You did it!",
} as const;

/** Spoken on a long press of each kid button. */
export const BUTTON_SAY = {
  play: "Play!",
  home: "Go home",
  zoo: "My zoo",
  sounds: "My sounds",
  speaker: "Hear it again",
  next: "Next",
  restart: "Play again",
  showGrownUp: "Show a grown-up",
  backToBook: "Back to my book",
  letsGo: "Let's go!",
} as const;

/** What each zoo friend says when tapped (A-P1-8: no curriculum jargon), keyed by tier level. */
export const FRIEND_LINES: Record<number, string> = {
  1: "I'm the Scribbler! I helped you hear your very first sounds.",
  2: "I'm Bunny! We hopped from sounds into real words together.",
  3: "I'm Puppy! My big ears helped you hear every letter.",
  4: "I'm Caterpillar! We munched through word after word.",
  5: "I'm Raccoon! We found sneaky letter teams with my magnifier.",
  6: "I'm Squirrel! You learned how a silent e can change a word.",
  7: "I'm Owl! We read words where r is the boss.",
  8: "I'm Dragon! We read vowels that team up and glide.",
  9: "I'm Cheetah! You can read long words with lots of parts. Zoom!",
};

/** The friend's welcome on Level-Up. */
export const FRIEND_HELLO: Record<number, string> = {
  1: "Meet the Scribbler!",
  2: "Meet Bunny! Bunny loves to hop through words.",
  3: "Meet Puppy! Puppy has the best ears in the zoo.",
  4: "Meet Caterpillar! Caterpillar is hungry for words.",
  5: "Meet Raccoon! Raccoon finds hidden letter teams.",
  6: "Meet Squirrel! Squirrel keeps a story in every tree.",
  7: "Meet Owl! Owl reads all night long.",
  8: "Meet Dragon! Dragon is gentle and loves to read.",
  9: "Meet Cheetah! Cheetah reads super fast.",
};

/** Short kid name of each friend (shown on cards, never the tier jargon). */
export const FRIEND_NAMES: Record<number, string> = {
  1: "Scribbler", 2: "Bunny", 3: "Puppy", 4: "Caterpillar", 5: "Raccoon", 6: "Squirrel", 7: "Owl", 8: "Dragon", 9: "Cheetah",
};

/** Every kid string in this file, for the copy-rule test and the audio build. */
export const ALL_SHELL_STRINGS: string[] = [
  ...Object.values(SHELL), ...Object.values(BUTTON_SAY), ...Object.values(FRIEND_LINES), ...Object.values(FRIEND_HELLO), ...Object.values(FRIEND_NAMES),
];
