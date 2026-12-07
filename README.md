<p align="center">
  <img src="icons/logo-mark.svg" width="120" alt="Nibble">
</p>

<h1 align="center">Nibble</h1>
<p align="center"><b>A tiny AI friend that lives in your browser.</b><br>
Four 3D companions, a language model that runs on your own device, and a tummy that loves PDFs.</p>

<p align="center"><img src="docs/screenshots/wake.png" width="720" alt="Nibble wake screen"></p>

---

## What it is

Nibble is a private AI companion. You pick a friend, chat, play, feed it snacks and documents, and talk out loud. The language model runs locally on your device, so conversations never go to a server.

It is a single static web app: vanilla JavaScript, no build step, installable as an offline-capable PWA.

## The friends

| | |
|---|---|
| **Mochi**, a squishy pink blob. Round, bouncy, always happy to see you. | **Bun**, a fluffy white bunny. Soft ears, a clover meadow, loves carrots. |
| <img src="docs/screenshots/mochi-day.png" width="420"> | <img src="docs/screenshots/bun-day.png" width="420"> |
| **Mimi**, an orange tabby with real whiskers, a swishing tail and a sunny window room. | **Boo**, a gentle little ghost with a wavy hem, a candle-lit attic and a Peek-a-Boo trick. |
| <img src="docs/screenshots/mimi-day.png" width="420"> | <img src="docs/screenshots/boo-day.png" width="420"> |

Each friend has its own personality and speaking style, its own tune for its voice, and its own world.

## Worlds that follow the day

Every friend lives in a hand-built 3D world with its own day and night. The world shifts with the time of day, reacts when you play, and has a quieter open-space mode if you prefer less in the background.

| Mochi, evening | Mimi, night | Boo, night | Bun, night |
|---|---|---|---|
| <img src="docs/screenshots/mochi-night.png" width="230"> | <img src="docs/screenshots/mimi-night.png" width="230"> | <img src="docs/screenshots/boo-night.png" width="230"> | <img src="docs/screenshots/bun-night.png" width="230"> |

## The AI inside

| | |
|---|---|
| **Language model** | Meta **Llama 3.2** (instruction tuned, 4-bit quantised) running fully on-device through **WebLLM** on WebGPU |
| **Two sizes** | **Cozy**: Llama 3.2 **1B**, about 1 GB, quick and light. **Clever**: Llama 3.2 **3B**, about 2 GB, smarter answers |
| **Automatic pick** | Looks at the graphics chip and chooses the model most likely to run well on that device |
| **Persona engine** | A short, positive system prompt per friend, few-shot example chats, per-mode sampling (chat, story, homework, summary) and a reply filter that keeps small models in character, out of loops and out of "as an AI" talk |
| **Memory** | Remembers your name, what you like and how you like things explained. Stored only in your browser |
| **Care mode** | Notices when you sound sad and answers more gently |
| **Recovery** | If a reply fails, stalls or comes back empty, the friend says so calmly and offers Try again |

### Reading PDFs
Feed a PDF and the friend reads it page by page ("chewing page 3 of 12"), builds notes, and gives a short summary. You can then ask questions about it, get a quiz, or have it read aloud. Reading happens on the device.

### Voice
- **Talk mode**: a full-screen, hands-free voice conversation with listening, hearing, thinking (dots, orbiting sparkles and changing lines while a slow answer cooks), speaking and interrupted states, mute, captions, and a summary you can keep, save as text or throw away.
- **Spoken replies**: the browser's voices, plus an on-device **neural voice pack** (Kitten TTS, about 45 MB) that is fetched automatically during setup, with a different voice for each friend.
- **Cute babble**: each friend has its own little sound voice while it talks.

## Playing with them

<p align="center"><img src="docs/screenshots/more-menu.png" width="760" alt="Play menu"></p>

- **Touch them directly.** Boop an eye or the nose, squish a cheek, flick an ear, wag the tail, wiggle a foot, wave at a hand, pet the head, tickle the tummy, pull and let go for a bounce. Each friend reacts differently.
- **Feed them by hand.** Snacks sit on a tray (and turn into pixel snacks in pixel mode). Pick one up and carry it to the mouth: the friend watches it, opens up as it gets close, and chews it bite by bite. If it is full, it politely turns away.
- **PDFs go in the box.** Choose a file and a PDF card appears in a little box. Carry it to the mouth and the friend eats it while it reads.
- **More to do.** Tricks, hugs, dancing, Peek-a-Boo, riddles, rock paper scissors, a word game and a daily "wonder".
- **Stars and wardrobe.** Earn stars by chatting and playing, then dress your friend up.
- **Photo stickers** of your friend, anytime.

<p align="center"><img src="docs/screenshots/feeding.png" width="760" alt="Carrying a snack to the mouth"></p>

## Talk mode

<p align="center"><img src="docs/screenshots/talk-mode.png" width="760" alt="Talk mode"></p>

## Made for every screen

Phones, tablets, laptops and big monitors. Layouts adapt to portrait, landscape and tiny screens, controls keep comfortable touch sizes, and the 3D scene scales its quality to the device.

<p align="center">
  <img src="docs/screenshots/phone-boo.png" width="260" alt="Phone, day">
  &nbsp;&nbsp;
  <img src="docs/screenshots/phone-boo-night.png" width="260" alt="Phone, night">
</p>

## Under the hood

| | |
|---|---|
| **3D** | three.js r170 with a custom toon shading and outline pipeline, hand-built rigs for each friend (face, whiskers, tail, ears, hands, feet), soft particles and scene worlds with day and night |
| **Pixel mode** | An optional pixel-art look that scales to the pet's size |
| **Language** | WebLLM + Llama 3.2 on WebGPU, structured output for the character designer |
| **Speech** | Web Speech API for listening and speaking, Kitten TTS neural voices (fetched during setup) |
| **Documents** | pdf.js |
| **App shell** | Vanilla JavaScript modules, a service worker for offline use, installable PWA |
| **Type** | Fredoka and Nunito, self-hosted |
| **Accessibility** | Keyboard play, screen-reader announcements, reduced-motion and calm modes, large touch targets |

## Privacy

The model, the memory and the chats all stay on the device. Nothing is uploaded. The only network calls are one-time downloads of the model and optional voice pack, and the microphone follows the browser's own speech service when you use voice input.

## Credits

Built with [WebLLM](https://github.com/mlc-ai/web-llm), [three.js](https://threejs.org), [pdf.js](https://mozilla.github.io/pdf.js/), Meta Llama 3.2, Kitten TTS, and the Fredoka and Nunito typefaces. Characters, worlds and the Nibble mark are original.

## License

MIT for the app code. The language model and voice models keep their own licences.
