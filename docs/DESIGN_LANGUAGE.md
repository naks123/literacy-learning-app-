# Lit Labs Design Language

Derived from the team's prototype mockups (home path, Hear It, Trace, Build It, Picture Match, Word Bubbles, lesson complete, new friend, My Zoo, picture password, onboarding spotlight, placement, reading check, class setup, parent dashboard desktop and mobile, teacher roster). Code tokens live in `src/theme/tokens.ts`. Any new screen, icon or component should be buildable from this page alone.

## 1. Feel
Warm paper, soft chunky shapes, one bold focal object per screen. Calm cream backgrounds and saturated accents only where a child should look or tap. Inspired by picture books, not dashboards.

> **Vibrancy note.** These mockups are calmer than the librarian's "brighter" feedback (Oct 24). We keep this structure and add energy through **tier color on the focal object** (current stop, avatar ring, selected tile, celebration glow) and motion, never by tinting the whole page.

## 2. Color

### Surfaces
| Token | Hex | Use |
|---|---|---|
| `paper` | `#FAF5EC` | page background, plus a soft radial glow (`glow`) behind the focal object |
| `card` | `#FFFDF8` | all cards, tiles and bubbles |
| `line` | `#E4DCCD` | 2px borders on cards and quiet buttons |
| `lineSoft` | `#EFE8DA` | dividers, empty bar tracks |
| `placeholder` | `#EEE6D8` | diagonal stripe art placeholder (with `card`) |
| `glow` | `#FCEBC0` | radial halo behind celebrations and the new friend |

### Ink
| Token | Hex | Use |
|---|---|---|
| `ink` | `#24233A` | letters, headings and body text |
| `inkSoft` | `#5C5A70` | secondary text |
| `inkFaint` | `#A9A4B4` | disabled tiles, used-up tiles, captions |

### Role colors
Each role comes as a pair: a **fill** (light) and a **stroke** (dark, also used for icons and text on that fill). A component in a role always uses its fill with a 3px stroke border.

| Role | Fill | Stroke | Means |
|---|---|---|---|
| `action` (blue) | `#DCEEFB` | `#0B5E95` | speaker, current stop, current step, primary-ish actions, placed sentence words, links |
| `success` (green) | `#DDF3DF` | `#2E6B3A` | correct answer, done, continue arrow, "Read it!", "Back to the zoo" |
| `focus` (amber) | `#FAEBC4` | `#9A6215` | the next slot to fill, Build It, "Practicing", hint chips, try-together cards |
| `sound` (coral) | `#FBDDD6` | `#B5452F` | Hear It / Letter Sounds, filled paws |
| `gold` | `#ECB443` | `#C98E22` | stars, the "current friend" heart badge |
| `heart` | `#FF3B5C` | n/a | the irregular part of heart words only |

Never use red for errors. A try-again state uses `focus` amber plus a wobble.

### Game identity (icon chip + dot color)
| Game | Icon | Role |
|---|---|---|
| Letter Sounds / Hear It | ear | `sound` |
| Letter Tracing | pencil | `action` |
| Word Builder / Build It | puzzle piece | `focus` |
| Picture Match | images | `success` |
| Word Bubbles / Sentences | "Aa" | `action` |

### Tier colors
The 9 vibrant tier colors (BUILD_PROMPT 6.1) are used **only** for the avatar ring, the current-stop glow, the path stroke and celebration confetti. Role colors stay fixed so meaning never changes between tiers.

## 3. Type
- **UI and grown-ups:** Fredoka (kid UI) and Inter-like system sans (grown-up screens). Weights 600/700 for headings, 400/500 for body.
- **Reading content:** Andika only (single-story a and g). Sizes: hero grapheme 200 to 280px, letter card 140px, tiles 96px, sentence words 72px, reading-check word 220px.
- **Eyebrow labels:** 13px, 700, letter-spacing 0.12em, uppercase, `action` stroke ("MAYA'S ZOO FRIEND", "FOR GROWN-UPS").
- **Pip bubble:** 26px, 600, `ink`.

## 4. Shape and depth
- **Radius:** cards 32px; tiles and picture cards 28px; buttons 24px (rectangular) or full circle; chips 12px; pill groups 999px.
- **Borders:** 2px `line` at rest; 3px role stroke when meaningful (selected, correct, current).
- **Depth:** cards use a soft shadow (`0 8 24 rgba(60,40,10,0.06)`). Tappable tiles also get a **4px solid bottom lip** in `line` that compresses on press. No other shadows.
- **Placeholder art:** 45° stripes in `placeholder`/`card` with a monospace caption, so missing art is obvious and never broken-looking.

## 5. Layout grid (kid screens, landscape)
Fixed regions keep every screen learnable without reading:
- **Top-left:** home button (88px rounded square, `line` border); on lessons it's followed by the game chip (72px circle, role fill) and the step dots.
- **Top-right:** the speaker button (120px circle, `action`), always present.
- **Bottom-left:** Pip (180px) with a speech bubble above, left-aligned, with a tail pointing down to Pip and a small speaker glyph before the text.
- **Center stage:** the activity, starting about 500px from the left so it never collides with Pip.
- **Bottom-right:** the continue arrow (150px circle, `success`), shown only after success.
- 24 to 32px gaps; 48px outer margins.

## 6. Components
- **Step dots:** done = small `success` circle with check; current = `action` ring; upcoming = dashed `line` ring. Connectors are 4px bars (green when done, `lineSoft` otherwise).
- **Path stop:** done = 88px `success` circle with check; current = 128px `action` ring with a paw and a soft halo; future = dotted path; the end of the path is the next friend's silhouette (striped grey circle).
- **Choice card** (letter, picture, word): `card` with 2px `line`. Correct: 6px `success` border, a check badge overlapping the top-right corner, 3 sparkles in gold, coral and blue; the other cards fade to 40%. Try again: amber border and a 6px wobble.
- **Slot:** dashed 3px `line`, `card` fill; the *next* slot is a solid 4px `focus` border with `focus` fill; filled slots take the role of what's in them.
- **Hint ladder:** 4 small circles (ear → split → sound-wave → lightbulb) joined by dashes; used steps are `focus` stroked, unused dashed.
- **Sound chip:** pill with a `focus` stroke and fill, a speaker glyph and an Andika chunk ("b", "us").
- **Buttons:** large kid buttons are 72px+ tall, icon plus label, role fill with 3px stroke. Secondary is `card` with a `line` border. Text links use `action` stroke with no box.
- **Chips (grown-ups):** `success` fill for mastered, `focus` fill for practicing, `action` fill for the zoo-friend tag; 12px radius, 16px text.
- **Mastery cell (roster):** 28px rounded square: check on `success` = mastered; dot on `focus` = practicing; empty `line` = not started.
- **Paw row:** filled `sound` paws for days played, outlined `line` paws for the rest. Never shown as missing or negative.
- **Spotlight onboarding:** dim the screen with `rgba(40,38,50,0.55)`, cut a `card`-ringed circle around the target, and show a hand pointer.
- **Grown-up strip** (inside kid screens): a `card` bar with a "FOR GROWN-UPS" eyebrow, a quiet "Skip", a secondary button and a `success` button.

## 7. Icons
Rounded, 2px-stroke outline icons at rest (Lucide/Phosphor "regular" style), switching to filled for the active state. The paw and star are always filled. Icon color = role stroke. Kid icon size 40 to 56px; grown-up 20 to 24px.

## 8. Motion
Springs from `src/theme/motion.ts`. Correct: card scales to 1.04, then the check badge pops in and sparkles burst. Wrong: 3-cycle 6px wobble. Tiles fly along an arc into slots. Celebration: `glow` halo pulses behind the hero. In calm mode, keep only fades and the halo.

## 9. Conflicts with the spec (resolved)
- **Animal names.** The mockups use "Bunny → Duck → Panda". The spreadsheet tiers win: The Scribbler → Babbling Bunny → Phonics Puppy → and so on.
- **Real first names.** Mockups show names like "Maya" and "Ms. Rivera's class". Synced data uses generated nicknames ("Sunny Otter 27"). A parent's private device-only label may show a real name on that device only. Teacher and class names are adult data and are fine.
- **"ReadNest".** The brand comes from `EXPO_PUBLIC_APP_NAME` ("Lit Labs"). The logo mark keeps the rounded-square outline in `action` blue.
