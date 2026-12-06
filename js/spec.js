// Character and food "specs": a small, safe description of a toy made from simple shapes.
// The AI writes these as JSON. We never run anything it writes, we only validate the numbers
// and build shapes from them, so a bad answer can only ever look odd, never do harm.

import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";

export const PART_TYPES = ["sphere", "capsule", "cone", "box", "torus"];
const MAX_PARTS = 30;

// JSON schema handed to the model so it can only produce this shape (WebLLM structured output)
const vec = (n) => ({ type: "array", items: { type: "number" }, minItems: n, maxItems: n });
const partSchema = {
  type: "object",
  properties: {
    t: { type: "string", enum: PART_TYPES },
    p: vec(3),
    s: vec(3),
    r: vec(3),
    c: { type: "string" },
    m: { type: "boolean" },
  },
  required: ["t", "p", "s", "c"],
};
export const CHARACTER_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    parts: { type: "array", items: partSchema, minItems: 3, maxItems: MAX_PARTS },
    head: { type: "integer" },
    eye: { type: "string" },
    mouth: { type: "string", enum: ["cat", "smile"] },
    yaw: { type: "number" },
  },
  required: ["name", "parts", "head", "eye"],
};
export const FOOD_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    parts: { type: "array", items: partSchema, minItems: 1, maxItems: 12 },
    hunger: { type: "integer" },
  },
  required: ["name", "parts"],
};

const clamp = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
const vec3 = (a, lo, hi, d) => [0, 1, 2].map((i) => clamp(Array.isArray(a) ? a[i] : d[i], lo, hi, d[i]));
const hex = (c, d) => (typeof c === "string" && /^#[0-9a-fA-F]{6}$/.test(c.trim()) ? c.trim() : d);

function cleanParts(parts, max) {
  if (!Array.isArray(parts) || !parts.length) throw new Error("no parts");
  return parts.slice(0, max).map((p) => ({
    t: PART_TYPES.includes(p?.t) ? p.t : "sphere",
    p: vec3(p?.p, -4, 4, [0, 0, 0]),
    s: vec3(p?.s, 0.02, 3, [0.3, 0.3, 0.3]),
    r: vec3(p?.r, -3.2, 3.2, [0, 0, 0]),
    c: hex(p?.c, "#cccccc"),
    m: !!p?.m,
  }));
}

export function sanitizeCharacter(raw) {
  if (typeof raw === "string") raw = JSON.parse(raw);
  const parts = cleanParts(raw?.parts, MAX_PARTS);
  const head = Math.round(clamp(raw?.head, 0, parts.length - 1, 0));
  return {
    name: String(raw?.name ?? "Friend").replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 24) || "Friend",
    parts,
    head,
    eye: hex(raw?.eye, "#9a63d6"),
    mouth: raw?.mouth === "smile" ? "smile" : "cat",
    yaw: clamp(raw?.yaw, -1.6, 1.6, 0),
  };
}

export function sanitizeFood(raw) {
  if (typeof raw === "string") raw = JSON.parse(raw);
  return {
    name: String(raw?.name ?? "Treat").replace(/[^\p{L}\p{N} '-]/gu, "").slice(0, 24) || "Treat",
    parts: cleanParts(raw?.parts, 12),
    hunger: Math.round(clamp(raw?.hunger, 10, 40, 22)),
  };
}

// Pull the first {...} block out of a reply, for models that wrap JSON in chatter.
export function extractJSON(text) {
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("no JSON found");
  return JSON.parse(text.slice(a, b + 1));
}

// ---------- building the shapes ----------
const geos = {};
function geo(t) {
  if (geos[t]) return geos[t];
  let g;
  if (t === "sphere") g = new THREE.SphereGeometry(1, 32, 24);
  else if (t === "capsule") { g = new THREE.CapsuleGeometry(1, 1, 8, 20); g.scale(1, 2 / 3, 1); }
  else if (t === "cone") g = new THREE.ConeGeometry(1, 2, 28);
  else if (t === "box") g = new THREE.BoxGeometry(2, 2, 2);
  else g = new THREE.TorusGeometry(0.75, 0.25, 14, 36);
  return (geos[t] = g);
}

export function buildParts(parts, { outline = "#b8527a", thick = 0.01 } = {}) {
  const group = new THREE.Group();
  const meshes = [];
  for (const p of parts) {
    for (const mx of p.m ? [1, -1] : [1]) {
      const mesh = new THREE.Mesh(geo(p.t), toonMat(p.c));
      mesh.position.set(p.p[0] * mx, p.p[1], p.p[2]);
      mesh.scale.set(...p.s);
      mesh.rotation.set(p.r[0], p.r[1] * mx, p.r[2] * mx);
      withOutline(mesh, outline, thick);
      group.add(mesh);
      meshes.push(mesh);
    }
  }
  return { group, meshes };
}

// How big the thing is, so we can scale it to fit the stage and stand it on the floor.
export function measure(parts) {
  let minY = Infinity, maxY = -Infinity, maxR = 0;
  for (const p of parts) {
    const ext = p.t === "torus" ? 1 : 1;
    const rr = Math.max(p.s[0], p.s[2]) * ext;
    minY = Math.min(minY, p.p[1] - p.s[1]);
    maxY = Math.max(maxY, p.p[1] + p.s[1]);
    maxR = Math.max(maxR, Math.abs(p.p[0]) + p.s[0], Math.abs(p.p[2]) + rr);
  }
  return { minY, maxY, height: Math.max(0.2, maxY - minY), radius: maxR };
}
