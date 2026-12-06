# Mochi

A tiny, friendly AI companion that lives entirely in your browser.

No account, no API key, no server. The language model runs on your own device using
[WebLLM](https://github.com/mlc-ai/web-llm) and WebGPU, so your chats never leave your computer.

Mochi is built for people who feel unsure about AI. Instead of a blank text box there is a soft
creature with big eyes, gentle sounds, and a few buttons to start with.

## Try it

1. Open the page in a recent **Chrome or Edge** on a computer (WebGPU is required).
2. Press **Wake up**. The first time, Mochi downloads its brain once (about 2 GB, or about 1 GB for
   Mochi Lite). After that it loads from your browser's cache.
3. Mochi asks three quick questions to get to know you, then you can chat.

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
- `js/sound.js` makes soft sounds with the Web Audio API, no audio files.

## Honest limits

- PDFs: only text is read (scans and pictures are not), up to 40 pages, and only the first few thousand words get noted, so very long files are partly covered.
- It is a small model. It can be wrong or ramble, and Mochi says so when unsure. Do not rely on it for serious decisions.
- It needs a WebGPU-capable browser. Safari and Firefox support is limited.
- The model files are downloaded from Hugging Face by WebLLM, and the script from a CDN, so the first wake-up needs internet.

## Roadmap

- [x] Feed Mochi a PDF and get a gentle explanation (read in your browser with pdf.js)
- [x] Homework mode with numbered step cards
- [ ] Pet care: moods, hunger, little unlockables
- [ ] Installable as an app (PWA) and offline caching

## License

MIT
