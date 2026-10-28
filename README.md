# Lit Labs

An early literacy app for ages 4 to 7, built for the Boys & Girls Club of the Northern Indiana Corridor by Purdue EPICS. It follows the UFLI Foundations sequence (lessons 1 to 128).

## Run it (no setup or keys needed: Demo Mode)

```bash
npm install
npm run web
```

Open http://localhost:8081 in Chrome. Kid screens are designed for **landscape**.

**For demos on a Mac, use `npm run demo` instead.** It also starts a small speech helper on port 8082 that turns Pip's lines into audio with the Mac's `say` command. If the browser's own speech engine gets stuck (Chrome can wedge after long uptime: it says "speaking" but plays nothing), the app switches to these clips automatically after about a second. Set a nicer voice with `TTS_VOICE="Ava (Premium)" npm run demo` after downloading it in System Settings → Accessibility → Spoken Content.

### On a tablet or Chromebook on the same Wi-Fi
`npm run web` prints a LAN address (`http://192.168.x.x:8081`). Open that address in the tablet's browser.

### On an Android or Fire tablet over adb (USB or Wi-Fi)
```bash
adb reverse tcp:8081 tcp:8081 && adb reverse tcp:8082 tcp:8082 && adb shell am start -a android.intent.action.VIEW -d http://localhost:8081
```

## Grown-up gate
Tap **Grown-ups** or **Add a reader**, then press and hold the button for 3 seconds.

## Demo tips
- **Grown-ups → My readers → Jump to end of [friend]** jumps a reader to the last lesson of the current tier. Play it to see the Level-Up celebration.
- **Grown-ups → Settings → All 128 lessons (dev)** opens a list of every lesson.

## Scripts
| Command | What it does |
|---|---|
| `npm run demo` | Web app plus the Mac speech helper (audio backup for Pip) |
| `npm run tts` | Speech helper only (port 8082) |
| `npm run data:build` | Rebuild `src/data/*.json` from `data/Early Literacy App Lesson Plan.xlsx` |
| `npm run data:validate` | Check the generated curriculum data |
| `npm test` | Run unit tests (segmentation, XP and tiers, placement) |
| `npm run typecheck` | Run the TypeScript type check |
| `npm run build:web` | Build the static site into `dist/` |

## Docs
- `docs/BUILD_PROMPT_AMENDMENTS.md`: spec changes
- `docs/DESIGN_LANGUAGE.md`: design system
- `CLAUDE.md`: project conventions
