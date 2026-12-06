// Hand-made starter characters and foods. They also serve as examples for the AI designer.
// Coordinates: y is up, +z is the front, the character stands on y = 0.
// Part: t = shape, p = position, s = half-size, r = rotation, c = colour, m = mirror left/right.

const P = (t, p, s, c, extra = {}) => ({ t, p, s, c, ...extra });

export const CHARACTERS = {
  horse: {
    name: "Pony",
    yaw: 0.45,
    head: 3,
    eye: "#7a4fc2",
    mouth: "smile",
    parts: [
      P("sphere", [0, 1.15, 0], [0.62, 0.55, 1.0], "#e8b27d"),
      P("capsule", [0, 1.62, 0.78], [0.24, 0.5, 0.26], "#e8b27d", { r: [0.55, 0, 0] }),
      P("capsule", [0, 1.58, 0.74], [0.25, 0.46, 0.27], "#e8b27d", { r: [0.55, 0, 0] }),
      P("sphere", [0, 2.1, 1.15], [0.42, 0.4, 0.44], "#f0be8c"),
      P("cone", [0.24, 2.58, 1.0], [0.1, 0.22, 0.1], "#e8b27d", { m: true, r: [0, 0, -0.15] }),
      P("sphere", [0, 2.1, 0.62], [0.12, 0.45, 0.28], "#7a4a2a"),
      P("capsule", [0.34, 0.5, 0.62], [0.15, 0.55, 0.15], "#e8b27d", { m: true }),
      P("capsule", [0.34, 0.5, -0.62], [0.15, 0.55, 0.15], "#e8b27d", { m: true }),
      P("capsule", [0, 1.1, -1.12], [0.12, 0.55, 0.12], "#7a4a2a", { r: [-0.5, 0, 0] }),
      P("sphere", [0.34, 0.06, 0.66], [0.17, 0.1, 0.2], "#6b4a3a", { m: true }),
      P("sphere", [0.34, 0.06, -0.58], [0.17, 0.1, 0.2], "#6b4a3a", { m: true }),
    ],
  },
  bunny: {
    name: "Bun",
    head: 1,
    eye: "#d46aa0",
    mouth: "cat",
    parts: [
      P("sphere", [0, 0.85, 0], [0.82, 0.78, 0.74], "#fff1f5"),
      P("sphere", [0, 1.95, 0.08], [0.78, 0.66, 0.68], "#fff1f5"),
      P("capsule", [0.34, 2.95, -0.02], [0.17, 0.62, 0.12], "#fff1f5", { m: true, r: [0, 0, -0.18] }),
      P("capsule", [0.34, 2.95, 0.07], [0.09, 0.46, 0.06], "#ffb3c7", { m: true, r: [0, 0, -0.18] }),
      P("sphere", [0.4, 0.14, 0.52], [0.28, 0.14, 0.4], "#ffe3ea", { m: true }),
      P("sphere", [0.82, 0.9, 0.18], [0.17, 0.3, 0.17], "#fff1f5", { m: true, r: [0, 0, -0.3] }),
      P("sphere", [0, 0.85, -0.78], [0.26, 0.26, 0.26], "#ffd0dc"),
    ],
  },
  cat: {
    name: "Mimi",
    head: 1,
    eye: "#4cc3a0",
    mouth: "cat",
    parts: [
      P("sphere", [0, 0.8, 0], [0.7, 0.72, 0.7], "#ffb86b"),
      P("sphere", [0, 1.9, 0.05], [0.86, 0.7, 0.72], "#ffb86b"),
      P("cone", [0.52, 2.62, 0.0], [0.28, 0.34, 0.2], "#ffb86b", { m: true, r: [0, 0, -0.35] }),
      P("cone", [0.52, 2.6, 0.08], [0.15, 0.22, 0.1], "#ffd9b0", { m: true, r: [0, 0, -0.35] }),
      P("capsule", [0.3, 0.2, 0.45], [0.16, 0.2, 0.16], "#ffb86b", { m: true }),
      P("capsule", [0, 0.5, -0.95], [0.12, 0.62, 0.12], "#ffb86b", { r: [-1.15, 0, 0] }),
      P("sphere", [0, 1.95, 0.7], [0.12, 0.1, 0.08], "#ffe0c0"),
      P("sphere", [0, 1.2, 0.58], [0.4, 0.3, 0.2], "#ffe9d0"),
    ],
  },
  duck: {
    name: "Pip",
    head: 1,
    eye: "#3a8ee6",
    mouth: "smile",
    parts: [
      P("sphere", [0, 0.8, 0], [0.82, 0.74, 0.92], "#ffe36e"),
      P("sphere", [0, 1.85, 0.2], [0.62, 0.58, 0.58], "#ffe36e"),
      P("sphere", [0, 1.7, 0.78], [0.3, 0.12, 0.24], "#ff9f45"),
      P("sphere", [0.86, 0.85, -0.05], [0.14, 0.4, 0.5], "#ffd84a", { m: true, r: [0, 0, -0.2] }),
      P("sphere", [0.32, 0.07, 0.4], [0.22, 0.07, 0.3], "#ff9f45", { m: true }),
      P("cone", [0, 1.1, -0.95], [0.18, 0.28, 0.12], "#ffe36e", { r: [-1.2, 0, 0] }),
    ],
  },
};

export const FOODS = {
  cookie: {
    name: "Choco cookie",
    hunger: 20,
    parts: [
      P("sphere", [0, 0, 0], [0.9, 0.22, 0.9], "#e0a458"),
      P("sphere", [0.3, 0.2, 0.2], [0.14, 0.08, 0.14], "#5a3322"),
      P("sphere", [-0.35, 0.2, 0.1], [0.14, 0.08, 0.14], "#5a3322"),
      P("sphere", [0.0, 0.2, -0.4], [0.14, 0.08, 0.14], "#5a3322"),
      P("sphere", [-0.1, 0.22, 0.45], [0.12, 0.07, 0.12], "#5a3322"),
    ],
  },
  berry: {
    name: "Strawberry",
    hunger: 15,
    parts: [
      P("sphere", [0, 0, 0], [0.55, 0.65, 0.55], "#ff5470"),
      P("cone", [0, 0.72, 0], [0.4, 0.14, 0.4], "#6fd16f", { r: [3.14159, 0, 0] }),
      P("sphere", [0.2, 0.1, 0.5], [0.05, 0.06, 0.03], "#ffe9a8"),
      P("sphere", [-0.2, -0.1, 0.5], [0.05, 0.06, 0.03], "#ffe9a8"),
      P("sphere", [0.0, -0.3, 0.46], [0.05, 0.06, 0.03], "#ffe9a8"),
    ],
  },
  onigiri: {
    name: "Rice ball",
    hunger: 30,
    parts: [
      P("cone", [0, 0, 0], [0.8, 0.7, 0.55], "#ffffff"),
      P("box", [0, -0.5, 0], [0.4, 0.25, 0.5], "#2e3a3a"),
      P("sphere", [0, 0.15, 0.42], [0.14, 0.14, 0.05], "#ffb3c7"),
    ],
  },
  icecream: {
    name: "Ice cream",
    hunger: 24,
    parts: [
      P("cone", [0, -0.5, 0], [0.4, 0.7, 0.4], "#e8b46e", { r: [3.14159, 0, 0] }),
      P("sphere", [0, 0.3, 0], [0.5, 0.45, 0.5], "#ffc2da"),
      P("sphere", [0, 0.8, 0], [0.36, 0.32, 0.36], "#bfe8ff"),
      P("sphere", [0, 1.1, 0], [0.09, 0.09, 0.09], "#ff4d6d"),
    ],
  },
};

// Keyword picker used by the demo brain and as a fallback if the model's JSON is unusable.
export function presetFor(text, kind = "character") {
  const t = text.toLowerCase();
  const table = kind === "food" ? FOODS : CHARACTERS;
  for (const key of Object.keys(table)) if (t.includes(key)) return table[key];
  if (kind === "character") {
    if (/pony|unicorn/.test(t)) return CHARACTERS.horse;
    if (/rabbit/.test(t)) return CHARACTERS.bunny;
    if (/kitten|kitty/.test(t)) return CHARACTERS.cat;
  } else {
    if (/rice|sushi/.test(t)) return FOODS.onigiri;
    if (/\bice\b|cream/.test(t)) return FOODS.icecream;
    if (/straw|fruit/.test(t)) return FOODS.berry;
  }
  return null;
}
