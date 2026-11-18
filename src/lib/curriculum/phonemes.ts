// Phoneme data tables. This file is data (docs/plans/next-iteration.md 1.1): it maps graphemes to
// phoneme ids and phoneme ids to what is spoken. The audio engine only reads it.

// Default grapheme → phoneme id, used for tile hints and for "that one says ..." when the grapheme is
// not the lesson's target. Affix entries let the generator compare affix options by sound.
export const DEFAULT_PHONEMES: Record<string, string> = {
  a: "/ă/", e: "/ĕ/", i: "/ĭ/", o: "/ŏ/", u: "/ŭ/",
  b: "/b/", c: "/k/", d: "/d/", f: "/f/", g: "/g/", h: "/h/", j: "/j/", k: "/k/",
  l: "/l/", m: "/m/", n: "/n/", p: "/p/", r: "/r/", s: "/s/", t: "/t/", v: "/v/",
  w: "/w/", x: "/ks/", y: "/y/", z: "/z/", qu: "/kw/",
  ck: "/k/", sh: "/sh/", th: "/th/", ch: "/ch/", wh: "/w/", ph: "/f/", ng: "/ng/", nk: "/nk/",
  ll: "/l/", ss: "/s/", ff: "/f/", zz: "/z/", tch: "/ch/", dge: "/j/",
  kn: "/n/", wr: "/r/", mb: "/m/", gn: "/n/",
  ai: "/ā/", ay: "/ā/", ee: "/ē/", ea: "/ē/", ey: "/ē/", oa: "/ō/", ow: "/ō/", oe: "/ō/",
  ie: "/ī/", igh: "/ī/", oo: "/oo/", ew: "/oo/", ui: "/oo/", ue: "/oo/", au: "/aw/", aw: "/aw/",
  oi: "/oi/", oy: "/oi/", ou: "/ow/", ar: "/ar/", or: "/or/", ore: "/or/", er: "/er/", ir: "/er/", ur: "/er/",
  air: "/air/", are: "/air/", ear: "/ear/", eir: "/air/", ere: "/ear/", our: "/or/",
  le: "/ul/", ild: "/īld/", old: "/ōld/", ind: "/īnd/", olt: "/ōlt/", ost: "/ōst/",
  ture: "/chər/", tion: "/shən/", sion: "/zhən/", eigh: "/ā/", aigh: "/ā/", augh: "/aw/", ough: "/ō/",
  ei: "/ā/", eu: "/oo/", oul: "/ŏŏ/",
  ce: "/s/", ge: "/j/",
  // affixes (shown without dashes)
  es: "/ĭz/", ed: "/ĕd/", ing: "/ĭng/", est: "/ĕst/", ly: "/lē/", ful: "/fəl/", less: "/lĕs/",
  un: "/ŭn/", re: "/rē/", pre: "/prē/", dis: "/dĭs/", ness: "/nĕs/", ment: "/mənt/", ish: "/ĭsh/",
  ist: "/ĭst/", able: "/əbəl/", ible: "/əbəl/", bi: "/bī/", tri: "/trī/", uni: "/yūnĭ/",
  all: "/awl/", oll: "/ōl/", ull: "/ŭl/",
};

// Long vowel used when a vowel is the first half of a VCe split digraph.
export const LONG_VOWEL: Record<string, string> = { a: "/ā/", e: "/ē/", i: "/ī/", o: "/ō/", u: "/yū/" };

/**
 * file: recorded clip id (public/audio/phonemes/<file>.mp3); "" for a chunk that has no single clip.
 * sayAs: the sound only, as a TTS stand-in. Never a keyword, never "as in", no commas.
 * keyword: a picture-able example word, spoken after the sound, never inside it. "" when none.
 * continuous: the sound can be held (and stretched while blending).
 */
export interface PhonemeInfo { file: string; sayAs: string; keyword: string; mouthCue: string; continuous: boolean }

const P = (file: string, sayAs: string, keyword: string, mouthCue: string, continuous: boolean): PhonemeInfo =>
  ({ file, sayAs, keyword, mouthCue, continuous });

/** Canonical single phonemes (docs/plans/next-iteration.md 2.1). `/ū/` is retired: long u is `/yū/`, "moon" is `/oo/`. */
export const PHONEMES: Record<string, PhonemeInfo> = {
  "/ă/": P("a_short", "aah", "apple", "Mouth open wide", true),
  "/ĕ/": P("e_short", "eh", "egg", "Mouth open, a little smile", true),
  "/ĭ/": P("i_short", "ih", "itch", "Small smile", true),
  "/ŏ/": P("o_short", "aw", "octopus", "Mouth round and open", true),
  "/ŭ/": P("u_short", "uh", "up", "Mouth relaxed and open", true),
  "/ə/": P("schwa", "uh", "about", "Mouth relaxed", true),
  "/ā/": P("a_long", "ay", "cake", "Smile, then close a little", true),
  "/ē/": P("e_long", "ee", "tree", "Big smile", true),
  "/ī/": P("i_long", "eye", "kite", "Open wide, then smile", true),
  "/ō/": P("o_long", "oh", "boat", "Lips make a circle", true),
  "/yū/": P("yu", "you", "cube", "Lips round and push forward", true),
  "/oo/": P("oo_moon", "oo", "moon", "Lips round and push forward", true),
  "/ŏŏ/": P("oo_book", "uh", "book", "Lips round, a little open", true),
  "/b/": P("b", "buh", "bat", "Lips pop!", false),
  "/p/": P("p", "puh", "pig", "Lips pop!", false),
  "/m/": P("m", "mmm", "map", "Lips together, hum", true),
  "/n/": P("n", "nnn", "net", "Tongue up, hum through your nose", true),
  "/t/": P("t", "tuh", "top", "Tongue taps behind your teeth", false),
  "/d/": P("d", "duh", "dog", "Tongue taps behind your teeth", false),
  "/f/": P("f", "fff", "fish", "Top teeth on your bottom lip", true),
  "/v/": P("v", "vvv", "van", "Top teeth on your bottom lip", true),
  "/s/": P("s", "sss", "sun", "Teeth together, snake air", true),
  "/z/": P("z", "zzz", "zip", "Teeth together, buzzing air", true),
  "/sh/": P("sh", "shh", "ship", "Lips round, quiet air", true),
  "/zh/": P("zh", "zhh", "vision", "Lips round, buzzing air", true),
  "/ch/": P("ch", "chuh", "chin", "Lips round, sneeze sound", false),
  "/th/": P("th_unvoiced", "thhh", "thin", "Tongue peeks out, quiet air", true),
  "/TH/": P("th_voiced", "thth", "this", "Tongue peeks out and buzzes", true),
  "/k/": P("k", "kuh", "kit", "Back of your tongue lifts", false),
  "/g/": P("g", "guh", "gum", "Back of your tongue lifts", false),
  "/h/": P("h", "huh", "hat", "Open mouth, puff of air", false),
  "/j/": P("j", "juh", "jam", "Lips round, tongue pushes", false),
  "/l/": P("l", "lll", "leg", "Tongue up behind your teeth", true),
  "/r/": P("r", "rrr", "red", "Lips round, tongue pulls back", true),
  "/w/": P("w", "wuh", "web", "Lips make a tiny circle", false),
  "/y/": P("y", "yuh", "yes", "Smile, tongue lifts", false),
  "/ks/": P("ks", "ks", "box", "Back of tongue, then snake air", false),
  "/kw/": P("kw", "kwuh", "queen", "Tongue lifts, then lips round", false),
  "/ng/": P("ng", "ng", "sing", "Back of tongue lifts, hum", true),
  "/nk/": P("nk", "nk", "pink", "Back of tongue lifts", false),
  "/ar/": P("ar", "ar", "car", "Open wide, then growl", true),
  "/or/": P("or", "or", "corn", "Lips round, then growl", true),
  "/er/": P("er", "er", "her", "Lips round a little, growl", true),
  "/air/": P("air", "air", "hair", "Smile, then growl", true),
  "/ear/": P("ear", "ear", "ear", "Big smile, then growl", true),
  "/aw/": P("aw", "aw", "saw", "Mouth open and round", true),
  "/oi/": P("oi", "oy", "coin", "Round, then smile", true),
  "/ow/": P("ow", "ow", "cow", "Open, then round", true),
};

/**
 * Phonemes that device voices (and many US speakers) render the same way. The generator treats
 * them as one sound when it checks that a distractor cannot be heard as the target.
 */
export const SOUND_ALIKE: string[][] = [["/ŏ/", "/aw/"], ["/ŭ/", "/ə/", "/ŏŏ/"]];

const C = (sayAs: string, keyword = ""): PhonemeInfo => ({ file: "", sayAs, keyword, mouthCue: "", continuous: false });

/** Chunks (affixes, VCC endings) and multi-sound lesson strings. Spoken as one TTS line until clips exist. */
export const CHUNKS: Record<string, PhonemeInfo> = {
  "/ĭz/": C("iz", "boxes"), "/ĕd/": C("ed", "landed"), "/ĭng/": C("ing", "sing"), "/ul/": C("ull", "table"),
  "/awl/": C("all", "ball"), "/ōl/": C("ole", "roll"), "/ŭl/": C("ull", "gull"),
  "/īld/": C("eyeld", "child"), "/ōld/": C("old", "gold"), "/īnd/": C("eyend", "kind"), "/ōlt/": C("ohlt", "bolt"), "/ōst/": C("ohst", "most"),
  "/chər/": C("chur", "picture"), "/shən/": C("shun", "action"), "/zhən/": C("zhun", "vision"),
  "/lē/": C("lee", "quickly"), "/lĕs/": C("less", "helpless"), "/fəl/": C("ful", "thankful"), "/ŭn/": C("un", "unlock"),
  "/prē/": C("pree", "preview"), "/rē/": C("ree", "redo"), "/dĭs/": C("dis", "dislike"), "/ĕst/": C("est", "fastest"),
  "/ĭst/": C("ist", "artist"), "/ĭsh/": C("ish", "fish"), "/nĕs/": C("ness", "kindness"), "/mənt/": C("ment", "payment"),
  "/əbəl/": C("uh bull", "washable"), "/bī/": C("bye", "bicycle"), "/trī/": C("try", "tricycle"), "/yūnĭ/": C("you nih", "unicorn"),
  "/wŭ/": C("wuh", "one"), "/af/": C("aff", "laugh"),
  // multi-sound lesson strings (lesson.phoneme for lessons that teach several spellings or sounds)
  "/f/ /l/ /s/ /z/": C("fff lll sss and zzz"),
  "/awl/ /ōl/ /ŭl/": C("all ole and ull"),
  "/w/ /f/": C("wuh and fff"),
  "/yū/ /oo/": C("you and oo"),
  "/ĕd/ /d/ /t/": C("ed duh and tuh"),
  "/ch/ /j/": C("chuh and juh"),
  "/īld/ /ōld/ /īnd/ /ōlt/ /ōst/": C("eyeld old eyend ohlt and ohst"),
  "/ar/ /or/": C("ar and or"),
  "/ĕ/ /ŏ/": C("eh and aw"),
  "/n/ /r/ /m/": C("nnn rrr and mmm"),
  "/s/ /z/ /ĭz/": C("sss zzz and iz"),
  "/er/ /ĕst/": C("er and est"),
  "/lĕs/ /fəl/": C("less and ful"),
  "/prē/ /rē/": C("pree and ree"),
  "/ĕd/ /ĭng/": C("ed and ing"),
  "/aw/ /ō/": C("aw and oh"),
  "/sh/ /k/ /n/": C("shh kuh and nnn"),
  "/shən/ /zhən/": C("shun and zhun"),
  "/er/ /ĭst/": C("er and ist"),
  "/bī/ /trī/ /yūnĭ/": C("bye try and you nih"),
  "/ŏŏ/ /oo/": C("uh and oo"),
};

/** Canonical id sequence for each chunk (2.1: multi-sound phonemes are sequences). */
export const CHUNK_IDS: Record<string, string[]> = {
  "/ĭz/": ["/ĭ/", "/z/"], "/ĕd/": ["/ĕ/", "/d/"], "/ĭng/": ["/ĭ/", "/ng/"], "/ul/": ["/ə/", "/l/"],
  "/awl/": ["/aw/", "/l/"], "/ōl/": ["/ō/", "/l/"], "/ŭl/": ["/ŭ/", "/l/"],
  "/īld/": ["/ī/", "/l/", "/d/"], "/ōld/": ["/ō/", "/l/", "/d/"], "/īnd/": ["/ī/", "/n/", "/d/"], "/ōlt/": ["/ō/", "/l/", "/t/"], "/ōst/": ["/ō/", "/s/", "/t/"],
  "/chər/": ["/ch/", "/er/"], "/shən/": ["/sh/", "/ə/", "/n/"], "/zhən/": ["/zh/", "/ə/", "/n/"],
  "/lē/": ["/l/", "/ē/"], "/lĕs/": ["/l/", "/ĕ/", "/s/"], "/fəl/": ["/f/", "/ə/", "/l/"], "/ŭn/": ["/ŭ/", "/n/"],
  "/prē/": ["/p/", "/r/", "/ē/"], "/rē/": ["/r/", "/ē/"], "/dĭs/": ["/d/", "/ĭ/", "/s/"], "/ĕst/": ["/ĕ/", "/s/", "/t/"],
  "/ĭst/": ["/ĭ/", "/s/", "/t/"], "/ĭsh/": ["/ĭ/", "/sh/"], "/nĕs/": ["/n/", "/ĕ/", "/s/"], "/mənt/": ["/m/", "/ə/", "/n/", "/t/"],
  "/əbəl/": ["/ə/", "/b/", "/ə/", "/l/"], "/bī/": ["/b/", "/ī/"], "/trī/": ["/t/", "/r/", "/ī/"], "/yūnĭ/": ["/yū/", "/n/", "/ĭ/"],
  "/wŭ/": ["/w/", "/ŭ/"], "/af/": ["/ă/", "/f/"],
};

/** Everything phonemeText() can speak: canonical phonemes plus chunks. */
export const PHONEME_INFO: Record<string, PhonemeInfo> = { ...PHONEMES, ...CHUNKS };

/** Canonical ids for any table key: a phoneme is itself, a chunk expands, a multi-sound string splits. */
export function phonemeIdsFor(key: string): string[] {
  if (PHONEMES[key]) return [key];
  if (CHUNK_IDS[key]) return CHUNK_IDS[key];
  const parts = key.match(/\/[^/]+\//g) ?? [];
  return parts.length > 1 ? parts.flatMap(phonemeIdsFor) : [];
}

export function phonemeInfo(p: string): PhonemeInfo | undefined {
  return PHONEME_INFO[p];
}
