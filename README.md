# Lit Labs

An early literacy app for ages 4 to 7, built for the Boys & Girls Club of the Northern Indiana Corridor by Purdue EPICS. It follows the UFLI Foundations sequence (lessons 1 to 128).

## Run it (no setup or keys needed: Demo Mode)

```bash
npm install
npm run web
```

Open http://localhost:8081 in Chrome. Kid screens are designed for **landscape**.

### Audio
Pip's lines, words and sentences play from pre-made clips in `public/audio/` when they exist, and from the device's own speech voice otherwise. If the browser's speech engine stalls (Chrome can wedge after long uptime), the app retries once, reports it in the console and moves on, so a lesson never freezes. There is no Mac-only helper any more: everything works on a Chromebook as it is.

- `npm run audio:build` collects every fixed line (Pip's copy, lesson words, sentences, heart words) and writes `public/audio/manifest.json`. With no `AUDIO_PROVIDER` set it makes nothing and calls nothing; it only reports coverage. `AUDIO_PROVIDER=macos` makes local test clips with the Mac's `say` command. `AUDIO_PROVIDER=elevenlabs` (paid; needs `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` in `.env.local`, plus `--confirm`) makes release-quality clips. See the header of `scripts/build-audio.ts`.
- `npm run audio:check` prints coverage and size, and lists the phoneme recordings still needed for lessons 1 to 41.
- Phoneme sounds are human recordings. See `docs/AUDIO_RECORDING_GUIDE.md`.

### Offline
The production build (`npm run build:web`) registers a service worker (`public/sw.js`). After one visit the app, its code and the pre-cached clips keep working with no network. It respects a sub-path deploy (GitHub Pages).

### On a tablet or Chromebook on the same Wi-Fi
`npm run web` prints a LAN address (`http://192.168.x.x:8081`). Open that address in the tablet's browser.

### On an Android or Fire tablet over adb (USB or Wi-Fi)
```bash
adb reverse tcp:8081 tcp:8081 && adb shell am start -a android.intent.action.VIEW -d http://localhost:8081
```

## Grown-up gate
Tap **Grown-ups** or **Add a reader**, then press and hold the button for 3 seconds.

## Demo tips
- **Grown-ups → My readers → Jump to end of [friend]** jumps a reader to the last lesson of the current tier. Play it to see the Level-Up celebration.
- **Grown-ups → Settings → All 128 lessons (dev)** opens a list of every lesson.

## Scripts
| Command | What it does |
|---|---|
| `npm run demo` | Same as `npm run web` |
| `npm run audio:build` | Collect fixed lines and (with a provider) make clips; writes `public/audio/manifest.json` |
| `npm run audio:check` | Clip coverage, size, and missing phoneme recordings |
| `npm run data:build` | Rebuild `src/data/*.json` from `data/Early Literacy App Lesson Plan.xlsx` |
| `npm run data:validate` | Check the generated curriculum data |
| `npm test` | Run unit tests (segmentation, XP and tiers, placement, audio engine) |
| `npm run typecheck` | Run the TypeScript type check |
| `npm run build:web` | Build the static site into `dist/` (with the offline service worker) |

## Docs
- `docs/BUILD_PROMPT_AMENDMENTS.md`: spec changes
- `docs/DESIGN_LANGUAGE.md`: design system
- `docs/AUDIO_RECORDING_GUIDE.md`: how to record the phoneme clips
- `CLAUDE.md`: project conventions
