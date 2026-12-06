# Mochi roadmap and research notes

Notes from a research pass. "Verified" means a source was opened. "Inferred" means background knowledge or search titles only, so check before relying on it.

## Done in this pass

- Picks a model per device (shader-f16 and buffer limits checked, phones start with Lite). Verified: WebLLM exposes these adapter features and limits. Inferred: limits alone do not predict success on phones, so phones always start small.
- Crash-loop guard: if the page restarted while loading, the next visit starts one size smaller.
- 2k context window (`context_window_size`) to shrink the KV cache. Verified the option exists in the engine signature. Whether every prebuilt model accepts it is untested, so there is a fallback without it.
- Phones: pixel ratio cap 1.5, no antialiasing, lighter blob mesh, about 30 fps.
- Safety net: fixed, pre-written message for distress phrases, checked before any model sees the text.
- Calm mode (stills animations), gentler "welcome back" wording (no guilt).

## Next, in order of value

1. **Designer v2: templates plus a parts catalogue.** Small models place free coordinates badly, which is why the horse reads as an alpaca. The model should choose from named options (plan, neck, legs, ears, tail, mane, snout, extras, palette colours) and our code should compute every position, enforce symmetry, snap to the ground and attach parts. Put descriptive fields first in the schema, use enums for sizes and a fixed colour palette, and keep free-form as a fallback. Test with a 20-prompt set scored by geometry checks (connectivity, symmetry, grounding, aspect ratio).
2. **Accessibility pass:** text size, spacing and contrast controls, DOM text mirroring the pet's state, button alternatives to drag-and-drop, 24px targets, real labels.
3. **"What Mochi can and can't do" tour,** and "I might be wrong" phrasing for uncertain answers.
4. **Local-only proof panel** (shows no data leaves the device, one-click wipe, export the diary).
5. **Offline voice** (local speech recognition) so nothing leaves the device. Today Chrome's Talk button sends audio to a cloud service while listening.
6. **Helper mode for older adults:** large print, tasks like "read me this letter", with guardrails on medical, legal and money topics.
7. **Share a designed character** as a file or link.

## Risks to keep in mind

- Mood diary: reflective only, never diagnostic, and have a human review any pattern feature before shipping.
- Pet mechanics: no guilt, no streak loss, no "I miss you". Mochi should be happy when you leave.
- Llama 3.2 licence terms apply to public distribution. Read them before promoting a public site.
- iPhone: tab kills and storage eviction are real. Treat phones as best effort and say so.
