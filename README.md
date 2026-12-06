# Mochi

A tiny, friendly AI companion that lives entirely in your browser.

No account, no API key, no server. The language model runs on your own device using
[WebLLM](https://github.com/mlc-ai/web-llm) and WebGPU, so your chats never leave your computer.

Mochi is built for people who feel unsure about AI. Instead of a blank text box there is a soft
creature with big eyes, gentle sounds, and a few buttons to start with.

## What Mochi can do

- **Looks:** a squishy 3D toy with a soft toon shading, rose outline, big anime eyes that follow your cursor, little arms and feet, and a cat-mouth face. It jiggles when poked, blinks, hops, and falls asleep. Without WebGL it falls back to a flat 2D version.
- **Studio (AI designer):** ask the AI to design a new friend ("a smiley horse with a big mane"), then change it ("make it purple with a bow") or design a new treat ("a rice ball"). The model writes a small JSON description that is forced to match a schema (WebLLM structured output), and the app builds it from simple 3D shapes. Friends and treats are saved in your browser.
- **Pet side:** a tummy meter that slowly drains (never worse than a sad, hungry face), a Snack button (food flies into its mouth), stars, and a wardrobe of accessories.
- **Helper side:** gentle chat, homework help in numbered step cards, and PDF feeding with an optional read-aloud.
- **Voice:** Mochi can speak with the browser's built-in voice, and you can talk to it with the Talk button (in Chrome, listening sends audio to a cloud speech service, only while you hold a recording open).
- **Teach Mochi:** you explain something and Mochi asks curious questions back.
- **Daily wonder, riddles, rock paper scissors, guess-the-word:** small games that earn stars.
- **Mood check-in:** a private diary stored only on your device, with a gentle nudge to talk to someone you trust after a few low days.
- **Time-of-day room:** the sky behind Mochi changes from morning to night, and Mochi gets sleepy late at night.
- **Photo mode:** a sticker picture of your character to save.
- **Installable and offline:** after the first visit it can be installed as an app and works without internet.

## Try it

1. Open the page in a recent **Chrome or Edge** on a computer (WebGPU is required).
2. Press **Wake up**. The first time, Mochi downloads its brain once (about 2 GB, or about 1 GB for
   Mochi Lite). After that it loads from your browser's cache.
3. Mochi asks three quick questions to get to know you, then you can chat.

### Install it as an app (works offline)

Open the page in Chrome or Edge and use the **Install app** button (or the install icon in the address bar).
After the first wake-up has downloaded the brain, Mochi opens with no internet.
The service worker caches the app files, and the AI library and PDF reader as they are first used.

### Run it locally

It is plain HTML, CSS and JavaScript with no build step.

```bash
git clone https://github.com/Abdul-Rehman127/mochi-local-ai.git
cd mochi-local-ai
python3 -m http.server 8000
# open http://localhost:8000
```

Add `?demo` to the address to try the interface with a tiny scripted stand-in instead of a model
(handy for testing without a GPU). Add `&reset` to clear what Mochi remembers.

### Host your own copy

Enable **GitHub Pages** for this repository (Settings, Pages, deploy from the `main` branch root).

## How it works

- `js/creature.js` draws the blob as SVG: eyes follow your pointer, it blinks, bounces, and falls asleep.
- `js/brain.js` loads a small model through WebLLM in a background worker and builds Mochi's personality prompt.
- `js/memory.js` stores your name and preferences in `localStorage` and feeds them back into each chat.
- `js/pdf.js` reads PDFs with pdf.js and cuts them into small pieces. Mochi takes notes on each piece, then answers questions from those notes.
- `js/creature3d.js` is the 3D stage (three.js, vendored in `vendor/`), `js/look.js` the toon and outline look, `js/face.js` the face, `js/creature.js` the 2D fallback.
- `js/spec.js` validates and builds AI-designed characters and foods, `js/presets.js` has hand-made ones, `js/studio.js` prompts the model.
- `js/games.js` has riddles, games, wonders and the diary, `js/voice.js` speech, `js/room.js` the day/night room.
- `js/pet.js` holds hunger, stars and the wardrobe. `sw.js` and `manifest.webmanifest` make it installable.
- `js/sound.js` makes soft sounds with the Web Audio API, no audio files.

## Honest limits

- **The AI designer is a toy maker.** A small 3B model assembling shapes makes cute but simple creatures, and sometimes odd ones. If its answer is unusable, Mochi says so and offers the closest hand-made one. Bigger models draw better.
- **Small-model facts:** Mochi can be wrong, especially about facts. Treat it as a friendly helper, not an authority.
- **Mood diary:** Mochi is not a therapist. It is a small AI and says so.
- PDFs: only text is read (scans and pictures are not), up to 40 pages, and only the first few thousand words get noted, so very long files are partly covered.
- It is a small model. It can be wrong or ramble, and Mochi says so when unsure. Do not rely on it for serious decisions.
- It needs a WebGPU-capable browser. Safari and Firefox support is limited.
- The model files are downloaded from Hugging Face by WebLLM, and the script from a CDN, so the first wake-up needs internet.

## Roadmap

- [x] Feed Mochi a PDF and get a gentle explanation (read in your browser with pdf.js)
- [x] Homework mode with numbered step cards
- [x] Pet care: hunger, moods, stars and unlockable accessories
- [x] 3D squishy creature
- [x] Installable as an app (PWA) and offline caching
- [x] Voice, Teach Mochi, daily wonder, mini-games, mood diary, read-aloud, day/night room, photo mode
- [x] AI character and treat designer (Studio)
- [ ] Share a designed character as a link or file
- [ ] Better horse: more animals and a part library for the designer

## License

MIT

## Credits

[three.js](https://threejs.org) (MIT, in `vendor/`), [WebLLM](https://github.com/mlc-ai/web-llm) and [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0, loaded from a CDN). Model weights have their own licenses, check them before redistributing.
