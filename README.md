# Lit Labs

An early literacy app for ages 4 to 7, built for the Boys & Girls Club of the Northern Indiana Corridor by Purdue EPICS. It follows the UFLI Foundations sequence (lessons 1 to 128).

## Run it (no setup or keys needed: Demo Mode)

```bash
npm install
npm run web
```

Open http://localhost:8081 in Chrome. Kid screens are designed for **landscape**.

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
| `npm run data:build` | Rebuild `src/data/*.json` from `data/Early Literacy App Lesson Plan.xlsx` |
| `npm run data:validate` | Check the generated curriculum data |
| `npm test` | Run unit tests (segmentation, XP and tiers, placement) |
| `npm run typecheck` | Run the TypeScript type check |
| `npm run build:web` | Build the static site into `dist/` |

## Docs
- `docs/BUILD_PROMPT_AMENDMENTS.md`: spec changes
- `docs/DESIGN_LANGUAGE.md`: design system
- `CLAUDE.md`: project conventions
