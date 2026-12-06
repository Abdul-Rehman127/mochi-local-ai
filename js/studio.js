// The Studio: ask the AI to design a new character or a new food.
// The model writes a small JSON description (forced to match a schema), we validate it,
// and the 3D engine builds it from simple shapes. If the model fumbles, we say so and offer
// the closest hand-made one instead of failing silently.

import { CHARACTER_SCHEMA, FOOD_SCHEMA, sanitizeCharacter, sanitizeFood, extractJSON } from "./spec.js";
import { CHARACTERS, FOODS, presetFor } from "./presets.js";

const KEY = "mochi.studio.v1";
const MAX = 10;

export function loadStudio() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    return { characters: o?.characters ?? [], foods: o?.foods ?? [], active: o?.active ?? -1, food: o?.food ?? -1 };
  } catch {
    return { characters: [], foods: [], active: -1, food: -1 };
  }
}
export function saveStudio(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}

const SHAPE_GUIDE = `You design cute toys out of simple 3D shapes. Reply with ONE JSON object only.

Shapes ("t"): sphere, capsule, cone, box, torus. Every shape fits in a cube from -1 to 1, then "s" shrinks it, so "s" is its half-size on x, y, z.
"p" is the position [x, y, z]. Y is UP and the character stands on y = 0. Z is the FRONT (the face looks toward +z). X is left/right.
"r" is an optional rotation in radians [x, y, z]. A positive x rotation tips the top of a shape forward.
"c" is a hex colour like "#ffb3c7". "m": true makes a mirrored copy on the other side (use it for ears, arms, legs, feet).
Use 6 to 16 shapes. Overlap shapes slightly so they look joined. Soft pastel colours look cutest. Round shapes (spheres, capsules) look friendlier than boxes.`;

const CHAR_RULES = `Character rules:
- "head" is the index (starting at 0) of the shape that is the head. The face is drawn on the front of that shape, so make it a sphere and put it in front-facing position, not rotated.
- Keep the head large and round (cute proportions), body smaller. Legs and feet touch y = 0.
- "eye" is an eye colour hex. "mouth" is "cat" or "smile". "yaw" (optional) turns the whole body, 0.7 shows a three-quarter side view for four-legged animals.
- Give it a name of one or two words.`;

const FOOD_RULES = `Food rules:
- Centre the food around [0, 0, 0], about 1 unit across, 1 to 8 shapes, tasty colours.
- "hunger" is how filling it is, a whole number from 10 (a nibble) to 40 (a meal).
- Give it a short name.`;

const CHAR_EXAMPLE = JSON.stringify(CHARACTERS.bunny);
const FOOD_EXAMPLE = JSON.stringify(FOODS.berry);

function messages(kind, request, current) {
  const sys =
    kind === "food"
      ? `${SHAPE_GUIDE}\n\n${FOOD_RULES}\n\nExample (a strawberry):\n${FOOD_EXAMPLE}`
      : `${SHAPE_GUIDE}\n\n${CHAR_RULES}\n\nExample (a bunny):\n${CHAR_EXAMPLE}`;
  const user = current
    ? `Here is the current design:\n${JSON.stringify(current)}\n\nChange it like this and return the complete new JSON: ${request}`
    : `Design this: ${request}`;
  return [
    { role: "system", content: sys },
    { role: "user", content: user },
  ];
}

// Returns { spec, source: "ai" | "preset", note }
export async function design(brain, kind, request, current = null) {
  const schema = kind === "food" ? FOOD_SCHEMA : CHARACTER_SCHEMA;
  const clean = kind === "food" ? sanitizeFood : sanitizeCharacter;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await brain.json(messages(kind, request, current), schema);
      const spec = clean(extractJSON(text));
      return { spec, source: "ai", note: "" };
    } catch (err) {
      console.warn("design attempt failed", err);
    }
  }
  const preset = presetFor(request, kind === "food" ? "food" : "character");
  if (preset) return { spec: clean(preset), source: "preset", note: "My little brain couldn't draw that one, so here is the closest one I already know." };
  throw new Error("could not design");
}

export function keepCharacter(studio, spec) {
  studio.characters = [...studio.characters.filter((c) => c.name !== spec.name), spec].slice(-MAX);
  studio.active = studio.characters.findIndex((c) => c.name === spec.name);
  saveStudio(studio);
}
export function keepFood(studio, spec) {
  studio.foods = [...studio.foods.filter((c) => c.name !== spec.name), spec].slice(-MAX);
  studio.food = studio.foods.findIndex((c) => c.name === spec.name);
  saveStudio(studio);
}
