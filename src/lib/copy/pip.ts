// Everything Pip says that is not curriculum content. One place so the copy rules are easy to check.
// CONTRACT (do not rename or remove kinds): LineKind, PIP_LINES, pipLine().
//
// Copy rules (CLAUDE.md): Pip never says "wrong", "no", "bad", "fail" or "incorrect". No em-dashes.
// Never mention XP, points, scores or level numbers.

export type LineKind =
  | "praise"          // a right answer in any game
  | "tryAgain"        // a miss; warm, then invite another listen
  | "listenAgain"     // a miss, right before the word or words are said again
  | "traceStart"      // vars: letter
  | "traceNextStroke" // one stroke finished, more to go
  | "traceNudge"      // finger drifted off the path
  | "traceDone"       // vars: letter
  | "buildStart"      // vars: word
  | "buildHint"       // first miss while building: point at the light bulb
  | "buildDone"       // vars: word
  | "sentenceStart"
  | "sentenceNext"    // a word placed, more to go
  | "sentenceDone"
  | "lessonDone"
  | "homeGreeting"
  | "lessonIntro"     // a lesson with no new letter (review / reading day)
  | "placementStart"  // first screen of the placement adventure
  | "placementDone"   // placement finished, spot found
  | "zooHello"        // zoo friends page
  | "soundsHello"     // my sounds page
  | "soundsEmpty"     // my sounds page before any lesson
  | "levelUpTease"    // before the new friend is revealed
  | "levelUpCheer";   // said before the new friend's welcome line

/** {letter} and {word} are filled in by pipLine(). Lines are read aloud by TTS: short, plain, for the ear. */
export const PIP_LINES: Record<LineKind, readonly string[]> = {
  praise: [
    "You got it!", "Super listening!", "Your ears are amazing!", "Roar-some!", "The animals are cheering!",
    "Yes! Great job!", "Wow, you are a star!", "That was just right!",
  ],
  tryAgain: [
    "So close! Let's listen again.", "Good try! Listen one more time.", "Almost! Let's hear it again.",
    "Nice try! Take another look.", "Ooh, close! Let's try once more.", "Good thinking! Listen again with me.",
  ],
  listenAgain: ["So close! Listen:", "Good try! Listen again:", "Almost! Hear it once more:", "Nice try! Listen with me:"],
  traceStart: [
    "Let's trace {letter}! Start at the green dot and follow the arrow.",
    "Start at the green dot and follow the arrow. Let's make {letter}!",
    "Put your finger on the green dot and follow the arrow. Here comes {letter}!",
    "Start at the green dot, then follow the arrow. You can trace {letter}!",
    "Find the green dot and follow the arrow. Let's draw {letter} together!",
  ],
  traceNextStroke: [
    "Great! Now the next line.", "Nice line! On to the next one.", "Good! Find the next green dot.",
    "Lovely! Keep going.", "Super tracing! Keep going.", "You did that part! Next line.",
  ],
  traceNudge: [
    "Stay on the path. You can do it!", "Follow the path with me.", "Slide back onto the path.",
    "Keep your finger on the path.", "Let's stay on the line. You got this!", "Back to the path, nice and easy.",
  ],
  traceDone: [
    "You traced {letter}!", "Wow! What a great {letter}!", "Look at that {letter}! Great tracing!",
    "You made {letter}! The animals love it!", "Beautiful {letter}! Roar-some!", "Hooray! You drew {letter}!",
  ],
  buildStart: [
    "Build {word}!", "Let's build {word}!", "Can you build {word}?", "Time to make {word}!", "Let's put {word} together!",
  ],
  buildHint: [
    "So close! The light bulb can help.", "Good try! Tap the light bulb for help.", "Almost! The light bulb has a hint for you.",
  ],
  buildDone: [
    "You built {word}!", "Hooray! You made {word}!", "Look! You built {word}!", "Yes! That is {word}!", "You put {word} together!",
  ],
  sentenceStart: [
    "Build the sentence!", "Let's make a sentence!", "Put the words in order!", "Let's build a sentence together!", "Time to make a sentence!",
  ],
  sentenceNext: [
    "What comes next?", "Which word is next?", "Good! Now the next word.", "Keep going! What is next?", "Nice! Find the next word.",
  ],
  sentenceDone: [
    "You built it!", "You read a whole sentence!", "Wow! A whole sentence!", "Hooray! The sentence is done!", "Great reading! You did it!",
  ],
  lessonDone: [
    "You did it!", "Hooray, you did it!", "Amazing reading!", "What a great reader!", "The whole zoo is cheering!", "Roar-some work today!",
  ],
  homeGreeting: [
    "Hi, friend! Tap the paw to play.", "Hello, reader! Tap the paw to play.", "Welcome back! Tap the paw to play.",
    "Yay, you are here! Tap the paw to play.", "The animals missed you! Tap the paw to play.", "Ready to read? Tap the paw to play.",
  ],
  lessonIntro: [
    "Today we are reading words! Let's go!", "It is reading time! Let's go!", "Let's read some words today!", "Ready, reader? Let's read words!",
  ],
  placementStart: [
    "Let's go on a reading adventure! First, tap the big star.",
    "Adventure time! First, tap the big star.",
    "Let's explore the zoo together! First, tap the big star.",
  ],
  placementDone: [
    "Great job! I found the perfect spot for you!", "Hooray! I found just the right spot for you!", "You did great! I know the perfect spot for you!",
  ],
  zooHello: [
    "These are your zoo friends! Tap a friend to say hi.", "Meet your zoo friends! Tap a friend to say hi.",
    "Here are your animal pals! Tap a friend to say hi.", "Look who lives here! Tap a friend to say hi.",
  ],
  soundsHello: [
    "Look at all the sounds you know! Tap one to hear it.", "Here are your sounds and words! Tap one to hear it.",
    "Wow, look what you can read! Tap one to hear it.",
  ],
  soundsEmpty: [
    "Play a lesson to fill this page with sounds!", "Your sounds will live here! Play a lesson to start.", "Let's play a lesson and fill this page!",
  ],
  levelUpTease: ["Ooh! Who is that?", "Ooh! Someone is coming!", "Look! Who could that be?"],
  levelUpCheer: ["Hooray!", "Wow, look!", "Yay, a new friend!"],
};

const last: Partial<Record<LineKind, number>> = {};

/** A line of the given kind, never the same one twice in a row, with {vars} filled in. */
export function pipLine(kind: LineKind, vars: Record<string, string | number> = {}): string {
  const pool = PIP_LINES[kind];
  let i = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && i === last[kind]) i = (i + 1) % pool.length;
  last[kind] = i;
  return pool[i].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ""));
}
