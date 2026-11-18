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
  | "levelUpCheer"    // said before the new friend's welcome line
  // ---------- learning engine (WS5) ----------
  | "soundPrompt"     // after a sound is played: pick the letter that makes it
  | "soundPromptAll"  // same, when more than one spelling makes the sound
  | "findAnother"     // one spelling found, more to go
  | "blendPrompt"     // after the separate sounds of a word: what word?
  | "blendSlow"       // a blend miss, right before the sounds again, slowly
  | "readStart"       // Read It: slide the paw under the word
  | "readChoose"      // Read It, picture mode
  | "readListen"      // Read It, listen mode: two speakers, each with a check
  | "heartTeach"      // before the word itself is said (no {word}: "This is the." reads as an article)
  | "heartFind"       // vars: word
  | "reviewStart"     // the first warm-up item of a lesson
  | "againNextTime"   // the lesson will be played again (mastery not reached yet)
  | "idleNudge"       // no tap for a while; the prompt is said again after this
  | "resumeAsk"       // back in a lesson that was left part way
  | "doneChoices"     // names the two buttons on the done screen
  | "introNewSound"   // before a new sound, one letter
  | "introNewSounds"  // before a new sound, two or more letters
  | "introMouth"      // before the spoken mouth tip
  | "traceButtons"    // names the tracing buttons
  | "sentenceEnd"     // names the buttons after a sentence is built
  | "pictureTapStart" // before the start sound is played (L1 picture tap)
  | "pictureTapDone"  // every match found; before the start sound is played
  | "heartSentence";  // after a heart word check: the practice sentence, read on request

/**
 * {letter} and {word} are filled in by pipLine(). Lines are read aloud by TTS: short, plain, for the ear.
 * Say "the letter {letter}" or "the word {word}" where a bare "a", "I" or "the" would read as grammar.
 */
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
    "Let's trace the letter {letter}! Start at the green dot and follow the arrow.",
    "Start at the green dot and follow the arrow. Let's make the letter {letter}!",
    "Put your finger on the green dot and follow the arrow. Here comes {letter}!",
    "Start at the green dot, then follow the arrow. You can trace the letter {letter}!",
    "Find the green dot and follow the arrow. Let's draw the letter {letter} together!",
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
  soundPrompt: ["Tap the one that says it.", "Which one says it? Tap it.", "Find the one that says it."],
  soundPromptAll: ["Tap every one that says it.", "Find all the ones that say it.", "Tap each one that says it."],
  findAnother: ["Yes! Now find another one.", "You found one! Find one more.", "Great! Another one says it too."],
  blendPrompt: [
    "Put the sounds together. What word?", "Push the sounds together. What word is it?",
    "Blend the sounds. What word do you hear?", "Smoosh the sounds together. What word?",
  ],
  blendSlow: ["Let's listen slowly.", "Listen slowly with me.", "Here it is, nice and slow."],
  readStart: [
    "Slide the paw under the word to read it!", "Push the paw along the word and say the sounds!",
    "Slide the paw slowly and read the sounds!", "Tap a letter to hear it, or slide the paw to read!",
  ],
  readChoose: ["Which picture is it?", "Find the picture for that word!", "Tap the picture that matches!"],
  readListen: [
    "Tap a speaker to listen. Then tap the check under the word you read.",
    "Listen to both. Tap the check under the one you read.",
    "Which one did you read? Listen, then tap its check.",
  ],
  heartTeach: [
    "Here is a heart word. We learn the tricky part by heart.",
    "This one is a heart word. Part of it is tricky, so we learn it by heart.",
    "Meet a heart word! The heart shows the tricky part.",
  ],
  heartFind: ["Find the word {word}!", "Can you find the word {word}?", "Tap the word {word}!", "Where is the word {word}?"],
  reviewStart: ["Let's warm up with something you know!", "Warm-up time! You know this one.", "Here is one you learned before!"],
  againNextTime: [
    "Let's play this one again next time!", "Great work today! Let's play this one again next time!",
    "You worked hard! Let's play this one again next time!",
  ],
  idleNudge: ["Take your time. Here it is again.", "I am right here. Let's listen again.", "You can do it! Listen once more."],
  resumeAsk: [
    "Keep going, or start over? The arrow keeps going. The circle starts over.",
    "Welcome back! Keep going with the arrow, or start over with the circle.",
    "Hi again! Tap the arrow to keep going, or the circle to start over.",
  ],
  doneChoices: [
    "Tap the circle to play again, or the house to go home.",
    "Play again with the circle, or tap the house to go home.",
    "Want to play again? Tap the circle. Or tap the house to go home.",
  ],
  introNewSound: ["This letter makes this sound:", "Listen to the sound this letter makes:", "Here is the sound this letter makes:"],
  introNewSounds: ["These letters make this sound:", "Listen to the sound these letters make:", "Here is the sound these letters make:"],
  introMouth: ["Here is a mouth tip:", "Try this with your mouth:", "Watch your mouth:"],
  traceButtons: [
    "The speaker plays the sound. The eraser starts over.",
    "Tap the speaker to hear the sound. Tap the eraser to start over.",
    "Need help? The speaker plays the sound, and the eraser starts over.",
  ],
  sentenceEnd: [
    "Tap the speaker to hear it read. Tap the arrow when you are ready.",
    "Read along with the speaker, then tap the arrow.",
    "Want to hear it? Tap the speaker. Then tap the arrow.",
  ],
  pictureTapStart: [
    "Tap every picture that starts with this sound:", "Find the pictures that start with this sound:", "Which pictures start with this sound? Listen:",
  ],
  pictureTapDone: ["You found them all! They all start with this sound:", "Hooray! Every one starts with this sound:", "Yes! They all start with this sound:"],
  heartSentence: [
    "Here it is in a sentence. Tap the speaker to hear it. Tap the arrow when you are ready.",
    "Can you find it in the sentence? Tap the speaker to hear it, then the arrow.",
    "Look for it in this sentence! The speaker reads it. The arrow keeps going.",
  ],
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
