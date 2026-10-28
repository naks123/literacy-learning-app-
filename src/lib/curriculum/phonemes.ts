// Default grapheme → phoneme table used for tile hints when the grapheme is not the
// lesson's target. data/overrides/phonemes.json can override entries at build time.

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
  ei: "/ā/", eu: "/oo/", oul: "/oo/",
};

// Long vowel used when a vowel is the first half of a VCe split digraph.
export const LONG_VOWEL: Record<string, string> = { a: "/ā/", e: "/ē/", i: "/ī/", o: "/ō/", u: "/ū/" };

// Phoneme audio file ids (see docs/AUDIO_RECORDING_GUIDE.md) and TTS sound-alike fallbacks.
export interface PhonemeInfo { file: string; sayAs: string; mouthCue: string }

export const PHONEME_INFO: Record<string, PhonemeInfo> = {
  "/ă/": { file: "a_short", sayAs: "aah, as in apple", mouthCue: "Mouth open wide" },
  "/ĕ/": { file: "e_short", sayAs: "eh, as in egg", mouthCue: "Mouth open, a little smile" },
  "/ĭ/": { file: "i_short", sayAs: "ih, as in itch", mouthCue: "Small smile" },
  "/ŏ/": { file: "o_short", sayAs: "aw, as in octopus", mouthCue: "Mouth round and open" },
  "/ŭ/": { file: "u_short", sayAs: "uh, as in up", mouthCue: "Mouth relaxed and open" },
  "/ā/": { file: "a_long", sayAs: "ay", mouthCue: "Smile, then close a little" },
  "/ē/": { file: "e_long", sayAs: "ee", mouthCue: "Big smile" },
  "/ī/": { file: "i_long", sayAs: "eye", mouthCue: "Open wide, then smile" },
  "/ō/": { file: "o_long", sayAs: "oh", mouthCue: "Lips make a circle" },
  "/ū/": { file: "yu", sayAs: "you", mouthCue: "Lips round and push forward" },
  "/oo/": { file: "oo_moon", sayAs: "oo, as in moon", mouthCue: "Lips round and push forward" },
  "/b/": { file: "b", sayAs: "buh", mouthCue: "Lips pop!" },
  "/p/": { file: "p", sayAs: "puh", mouthCue: "Lips pop!" },
  "/m/": { file: "m", sayAs: "mmm", mouthCue: "Lips together, hum" },
  "/n/": { file: "n", sayAs: "nnn", mouthCue: "Tongue up, hum through your nose" },
  "/t/": { file: "t", sayAs: "tuh", mouthCue: "Tongue taps behind your teeth" },
  "/d/": { file: "d", sayAs: "duh", mouthCue: "Tongue taps behind your teeth" },
  "/f/": { file: "f", sayAs: "fff", mouthCue: "Top teeth on your bottom lip" },
  "/v/": { file: "v", sayAs: "vvv", mouthCue: "Top teeth on your bottom lip" },
  "/s/": { file: "s", sayAs: "sss", mouthCue: "Teeth together, snake air" },
  "/z/": { file: "z", sayAs: "zzz", mouthCue: "Teeth together, buzzing air" },
  "/sh/": { file: "sh", sayAs: "shh", mouthCue: "Lips round, quiet air" },
  "/ch/": { file: "ch", sayAs: "chuh", mouthCue: "Lips round, sneeze sound" },
  "/th/": { file: "th_unvoiced", sayAs: "thhh", mouthCue: "Tongue peeks out" },
  "/k/": { file: "k", sayAs: "kuh", mouthCue: "Back of your tongue lifts" },
  "/g/": { file: "g", sayAs: "guh", mouthCue: "Back of your tongue lifts" },
  "/h/": { file: "h", sayAs: "huh", mouthCue: "Open mouth, puff of air" },
  "/j/": { file: "j", sayAs: "juh", mouthCue: "Lips round, tongue pushes" },
  "/l/": { file: "l", sayAs: "lll", mouthCue: "Tongue up behind your teeth" },
  "/r/": { file: "r", sayAs: "rrr", mouthCue: "Lips round, tongue pulls back" },
  "/w/": { file: "w", sayAs: "wuh", mouthCue: "Lips make a tiny circle" },
  "/y/": { file: "y", sayAs: "yuh", mouthCue: "Smile, tongue lifts" },
  "/ks/": { file: "ks", sayAs: "ks", mouthCue: "Back of tongue, then snake air" },
  "/kw/": { file: "kw", sayAs: "kwuh", mouthCue: "Tongue lifts, then lips round" },
  "/ng/": { file: "ng", sayAs: "ng, as in sing", mouthCue: "Back of tongue lifts, hum" },
  "/nk/": { file: "nk", sayAs: "nk, as in pink", mouthCue: "Back of tongue lifts" },
  "/ar/": { file: "ar", sayAs: "ar", mouthCue: "Open wide, then growl" },
  "/or/": { file: "or", sayAs: "or", mouthCue: "Lips round, then growl" },
  "/er/": { file: "er", sayAs: "er", mouthCue: "Lips round a little, growl" },
  "/air/": { file: "air", sayAs: "air", mouthCue: "Smile, then growl" },
  "/ear/": { file: "ear", sayAs: "ear", mouthCue: "Big smile, then growl" },
  "/aw/": { file: "aw", sayAs: "aw", mouthCue: "Mouth open and round" },
  "/oi/": { file: "oi", sayAs: "oy", mouthCue: "Round, then smile" },
  "/ow/": { file: "ow", sayAs: "ow, as in cow", mouthCue: "Open, then round" },
};

export function phonemeInfo(p: string): PhonemeInfo | undefined {
  return PHONEME_INFO[p];
}
