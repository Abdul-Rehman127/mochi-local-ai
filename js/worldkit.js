// Shared helpers for the 3D worlds (painted canvas textures, toon meshes, glow sprites).
import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";

export const TAU = Math.PI * 2;
export const col = (h) => new THREE.Color(h);
export const lerpC = (a, b, k) => a.clone().lerp(b, k);

export function canvasTex(w, h, draw, { repeat, srgb = true } = {}) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
export const glow = (s = 64, stops = [[0, "rgba(255,255,255,1)"], [1, "rgba(255,255,255,0)"]]) =>
  canvasTex(s, s, (g) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); stops.forEach(([o, c]) => r.addColorStop(o, c)); g.fillStyle = r; g.fillRect(0, 0, s, s); });

export const mesh = (geo, color, { line = "#7a4a33", thick = 0.012, pos, rot, scl, parent } = {}) => {
  const m = new THREE.Mesh(geo, toonMat(color, { rim: "#fff1d0" }));
  if (line) withOutline(m, line, thick);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  if (scl) m.scale.set(...scl);
  parent?.add(m);
  return m;
};
export const flat = (geo, tex, { color = "#fff", additive = false, opacity = 1, parent, pos, rot } = {}) => {
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, color, transparent: additive || opacity < 1, opacity, depthWrite: !additive, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false }));
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  parent?.add(m);
  return m;
};


// free GPU memory of everything under a group
export function disposeGroup(g) {
  g.traverse((o) => {
    o.geometry?.dispose?.();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) { m.map?.dispose?.(); m.dispose?.(); }
  });
}

// Merge the static solid meshes of a world into a few big ones (one draw call per material).
// `keep` is a list of nodes (and everything under them) that move or change, so they stay as they are.
export function mergeStatic(root, keep = []) {
  root.updateMatrixWorld(true);
  const frozen = new Set();
  const walk = (n) => { if (!n || frozen.has(n)) return; if (n.isObject3D) { n.traverse((c) => frozen.add(c)); } else if (Array.isArray(n)) n.forEach(walk); else if (typeof n === "object") Object.values(n).forEach((v) => { if (v && (v.isObject3D || Array.isArray(v))) walk(v); }); };
  keep.forEach(walk);
  const inv = root.matrixWorld.clone().invert();
  const buckets = new Map(), gone = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || frozen.has(o) || o.userData.noMerge) return;
    const m = o.material, g = o.geometry;
    if (!m || Array.isArray(m) || m.transparent || m.depthWrite === false || !g?.attributes?.position || g.morphAttributes?.position) return;
    // everything above it must be visible and plain (a hidden group stays hidden)
    for (let p = o; p && p !== root; p = p.parent) if (!p.visible) return;
    const key = m.uuid + "|" + o.renderOrder;
    let b = buckets.get(key); if (!b) buckets.set(key, (b = { m, list: [], order: o.renderOrder }));
    b.list.push(o); gone.push(o);
  });
  const mat = new THREE.Matrix4(), nm = new THREE.Matrix3();
  for (const { m, list, order } of buckets.values()) {
    if (list.length < 2) { list.forEach((o) => gone.splice(gone.indexOf(o), 1)); continue; }
    let n = 0;
    const geos = list.map((o) => { const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); mat.multiplyMatrices(inv, o.matrixWorld); g.applyMatrix4(mat); n += g.attributes.position.count; return g; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    let k = 0;
    for (const g of geos) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, k * 3);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, k * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, k * 2);
      k += c;
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    mg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    mg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const mm = new THREE.Mesh(mg, m);
    mm.renderOrder = order;
    mm.matrixAutoUpdate = false;
    root.add(mm);
    geos.forEach((g) => g.dispose());
  }
  for (const o of gone) o.parent?.remove(o);
}
