# Audio guide

ReadNest plays a real audio file for every line it can, and only falls back to the device voice when a file is missing.

## Where files go
| What | Folder | Made by |
|---|---|---|
| Pip's lines, words, sentences, mouth cues | `public/audio/*.mp3` | `npm run audio:render` (ElevenLabs) |
| Isolated letter sounds (/m/, /sh/, /ă/) | `public/audio/phonemes/<name>.mp3` | **Recorded by a person** |

`data/audio/manifest.json` lists every line, its file name and whether it exists. `data/audio/rendered.json` is what the app reads; both are rebuilt by `npm run audio:manifest`.

## Recording letter sounds
Text-to-speech can't say a clean /b/: it says "buh". So letter sounds are recorded by hand.

1. Run `npm run audio:manifest`. It prints the file name for every sound, lessons 1 to 8 first (a, m, s, t, p, f, i, n).
2. Record in a quiet room, phone held about 20 cm away. Say the sound once, short and clean:
   - Stop sounds (/b/ /p/ /t/ /d/ /k/ /g/): clip it, no vowel after it. "b", not "buh".
   - Continuous sounds (/m/ /s/ /f/ /sh/): hold for about 1 second.
   - Vowels: short vowels as in the key word (/ă/ as in apple).
3. Trim silence, export as MP3 and save under the exact name, e.g. `public/audio/phonemes/m.mp3`.
4. Run `npm run audio:manifest` again. The app uses the recording right away.

## Rendering Pip's voice with ElevenLabs
1. Put `ELEVENLABS_API_KEY=...` in `.env` (and optionally `ELEVENLABS_VOICE_ID=...` for a voice you picked in the Voice Library).
2. `npm run audio:render -- --dry-run` shows how many characters it will use.
3. `npm run audio:render -- --max-lesson 20` renders the UI lines plus everything lessons 1 to 20 need. Run it again later with a higher number.
4. Commit the new files in `public/audio/` and the updated `data/audio/*.json`.

If you change a line in `src/content/lines.ts`, run the render again: only new or changed lines are rendered.
