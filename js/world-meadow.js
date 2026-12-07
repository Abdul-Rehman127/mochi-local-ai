// Mochi's strawberry hill and Bun's clover meadow (outdoor 3D worlds).
// Everything is merged / instanced (vertex-coloured toon geometry + a shared outline pass), so each world is ~30 draw calls.
// Contract (same as buildMimi / buildBoo): { group, parts, layout(aspect), setTime(name), react(kind), update(dt, t), env, calm }
// Sky, sun and stars stay in CSS behind the transparent canvas, so there is no sky plane here.
import * as THREE from "../vendor/three.module.min.js";
import { toonMat } from "./look.js";
import { canvasTex, glow } from "./worldkit.js";

const CAM_Z = 8.4; // same camera as the indoor rooms (world3d.js WORLD_CAM.z); circular import avoided on purpose
const TH = Math.tan((14 * Math.PI) / 180);
const TAU = Math.PI * 2;
const RAMP = toonMat("#ffffff").gradientMap;
const coarse = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

// ---------------------------------------------------------------- geometry helpers
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, k)));
const T4 = (x = 0, y = 0, z = 0) => new THREE.Matrix4().makeTranslation(x, y, z);
const RX = (a) => new THREE.Matrix4().makeRotationX(a);
const RY = (a) => new THREE.Matrix4().makeRotationY(a);
const RZ = (a) => new THREE.Matrix4().makeRotationZ(a);
const S4 = (x, y = x, z = x) => new THREE.Matrix4().makeScale(x, y, z);
const chain = (...ms) => ms.reduce((a, b) => a.multiply(b), new THREE.Matrix4());
const sph = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, Math.max(6, Math.round(w * 0.62)), Math.max(4, Math.round(h * 0.68)));
// one merge part: geometry, matrix, colour (hex or fn(x,y,z)->Color), ol=false keeps it out of the outline pass
const P = (geo, m, color, ol = true) => ({ geo, m, color, ol });

function mergeParts(list, outlineOnly) {
  const pos = [], nor = [], col = [], idx = [];
  let off = 0;
  const v = new THREE.Vector3(), n = new THREE.Vector3(), cc = new THREE.Color();
  for (const p of list) {
    if (outlineOnly && p.ol === false) continue;
    const g = p.geo, pa = g.attributes.position, na = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(p.m);
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i);
      if (typeof p.color === "function") cc.copy(p.color(v.x, v.y, v.z)); else cc.set(p.color);
      v.applyMatrix4(p.m);
      n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize();
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); col.push(cc.r, cc.g, cc.b);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off);
    else for (let i = 0; i < pa.count; i++) idx.push(i + off);
    off += pa.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}

// ---------------------------------------------------------------- the prop geometries
// A blob "leaf": flattened ellipsoid that grows from the origin along +x, tilted up by `tilt`
const leafPart = (ang, len, wid, tilt, base, c0, c1, y = 0, r0 = 0) =>
  P(sph(0.5, 10, 7), chain(T4(0, y, 0), RY(ang), T4(r0, 0, 0), RZ(tilt), T4(len / 2, 0, 0), S4(len, wid * 0.26, wid)), (x, yy) => mix(c0, c1, (x + 0.5) * 1.0 + yy * 0.2 + base));

function berryParts() {
  const L = [];
  const taper = (t) => (0.34 + 0.66 * Math.pow(Math.min(1, t * 1.15), 0.62)) * 1.04;
  const body = new THREE.SphereGeometry(0.5, 16, 11);
  const p = body.attributes.position, nn = body.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), f = taper(y + 0.5);
    p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f);
    if (y > 0.35) p.setY(i, 0.35 + (y - 0.35) * 0.55);
    const q = new THREE.Vector3(p.getX(i), (p.getY(i) - 0.02) * 1.15, p.getZ(i)).normalize(); // smooth, seam-free normals
    nn.setXYZ(i, q.x, q.y, q.z);
  }
  L.push(P(body, T4(0, 0.5, 0), (x, y) => mix("#ff3f6e", "#ff8aa4", (y + 0.5) / 0.9)));
  const seed = new THREE.SphereGeometry(0.03, 5, 4), up = new THREE.Vector3(0, 1, 0);
  const N = 16;
  for (let i = 0; i < N; i++) {
    const y = -0.37 + (i / (N - 1)) * 0.72, ang = i * 2.399;
    const r = 0.5 * Math.sqrt(Math.max(0, 1 - Math.pow(y / 0.5, 2))) * taper(y + 0.5);
    const pos = new THREE.Vector3(Math.cos(ang) * r, y, Math.sin(ang) * r);
    const nrm = new THREE.Vector3(pos.x, 0.18, pos.z).normalize();
    const m = new THREE.Matrix4().compose(pos.addScaledVector(nrm, 0.006).add(new THREE.Vector3(0, 0.5, 0)), new THREE.Quaternion().setFromUnitVectors(up, nrm), new THREE.Vector3(1.1, 1.9, 0.75));
    L.push(P(seed, m, "#fff1b0", false));
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.2;
    L.push(leafPart(a, 0.3, 0.2, -0.45 + (i % 2) * 0.22, 0, "#38ad5e", "#86e592", 0.9, 0.04));
  }
  L.push(P(new THREE.CylinderGeometry(0.022, 0.034, 0.17, 8), T4(0, 1.0, 0), "#3da45a"));
  L.push(P(sph(0.06, 10, 8), chain(T4(-0.2, 0.72, 0.31), RZ(0.35), S4(0.75, 1.7, 0.5)), "#ffffff", false));
  return L;
}

function plantParts() {
  const L = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + (i % 2) * 0.2;
    const big = i % 2 ? 0.34 : 0.42;
    L.push(leafPart(a, big, big * 0.7, 0.55 - (i % 3) * 0.12, (i % 3) * 0.05, "#2f9e52", "#8be79a", 0.05 + (i % 3) * 0.05, 0.03));
  }
  return L;
}

function mushroomParts(capA, capB, dot, stem = "#fff4e2") {
  const L = [];
  L.push(P(new THREE.CylinderGeometry(0.16, 0.22, 0.42, 16), T4(0, 0.21, 0), (x, y) => mix(stem, "#f5dcc4", 0.6 - y * 1.0)));
  L.push(P(new THREE.SphereGeometry(0.5, 20, 9, 0, TAU, 0, Math.PI / 2), chain(T4(0, 0.33, 0), S4(1, 0.82, 1)), (x, y) => mix(capA, capB, y * 2.0)));
  L.push(P(new THREE.CylinderGeometry(0.46, 0.4, 0.04, 24), T4(0, 0.33, 0), mix(capA, "#7a3a40", 0.35), false)); // underside lip
  const up = new THREE.Vector3(0, 1, 0);
  [[0.5, 0.52, 0.34], [-0.7, 0.45, 0.3], [2.2, 0.35, 0.35], [3.6, 0.55, 0.28], [-2.3, 0.4, 0.3], [0.0, 0.95, 0.3]].forEach(([az, el, r]) => {
    const d = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const pos = new THREE.Vector3(d.x * 0.5, d.y * 0.5 * 0.82 + 0.33, d.z * 0.5).addScaledVector(d, 0.006);
    const m = new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromUnitVectors(up, d), new THREE.Vector3(r * 0.2, r * 0.07, r * 0.2).multiplyScalar(2.4));
    L.push(P(sph(1, 10, 6), m, dot, false));
  });
  return L;
}

function daisyParts(petal, center, tall = 0.5, n = 8) {
  const L = [];
  L.push(P(new THREE.CylinderGeometry(0.012, 0.02, tall, 6), T4(0, tall / 2, 0), (x, y) => mix("#3fa85a", "#7bd68a", y / tall + 0.5)));
  L.push(leafPart(0.6, 0.22, 0.12, 0.4, 0, "#3fa85a", "#7bd68a", 0.04, 0.0));
  L.push(leafPart(3.5, 0.18, 0.1, 0.45, 0, "#3fa85a", "#7bd68a", 0.1, 0.0));
  const head = chain(T4(0, tall, 0.012), RX(-0.3));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    L.push(P(new THREE.SphereGeometry(0.06, 5, 3), chain(head, T4(Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0), RZ(a), S4(1.7, 0.78, 0.4)), petal, false));
  }
  L.push(P(sph(0.065, 12, 8), chain(head, T4(0, 0, 0.012), S4(1, 1, 0.65)), center, false));
  return L;
}

function cloudParts() {
  const L = [];
  [[0, 0, 0.44], [0.5, -0.08, 0.34], [-0.52, -0.1, 0.32], [0.14, 0.24, 0.32], [0.85, -0.14, 0.22], [-0.85, -0.16, 0.2]].forEach(([x, y, r]) =>
    L.push(P(new THREE.SphereGeometry(r, 12, 8), T4(x, y, 0), (xx, yy) => mix("#ffe9f1", "#ffffff", yy / r * 0.5 + 0.7))));
  return L;
}

function stoneParts() {
  return [
    P(new THREE.CylinderGeometry(0.34, 0.37, 0.05, 20), chain(T4(0, 0.01, 0), S4(1, 1, 0.78)), "#e9a0b8", false),
    P(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 20), chain(T4(0, 0.045, 0), S4(1, 1, 0.78)), (x, y, z) => mix("#fff6ec", "#ffe6dc", (z + 0.3) * 1.2), false),
  ];
}

function woodParts() { // a little fence segment: three posts + two rails
  const L = [], wood = (x, y) => mix("#d59a62", "#eab882", (y + 0.3) * 0.7);
  [-0.8, 0, 0.8].forEach((x, i) => {
    L.push(P(new THREE.BoxGeometry(0.17, 0.78 + (i === 1 ? 0.05 : 0), 0.12), chain(T4(x, 0.39, 0), RZ((i - 1) * 0.03)), wood));
    L.push(P(sph(0.5, 8, 6), chain(T4(x, 0.8 + (i === 1 ? 0.05 : 0), 0), S4(0.11, 0.07, 0.08)), "#eab882"));
  });
  [0.3, 0.58].forEach((y) => L.push(P(new THREE.BoxGeometry(1.75, 0.1, 0.07), T4(0, y, 0.09), (x) => mix("#e4a96d", "#f2c796", (x + 0.9) / 1.8))));
  return L;
}
function signParts() {
  const L = [];
  L.push(P(new THREE.BoxGeometry(0.13, 0.95, 0.1), chain(T4(0, 0.47, 0), RZ(0.04)), (x, y) => mix("#c98d57", "#e8b27c", y)));
  L.push(P(new THREE.BoxGeometry(0.95, 0.5, 0.08), chain(T4(0, 0.88, 0.09), RZ(-0.06)), (x, y) => mix("#f4d29c", "#ffe7bd", (y + 0.25) * 1.3)));
  // carrot picture on the board
  L.push(P(new THREE.ConeGeometry(0.075, 0.28, 10), chain(T4(0.0, 0.87, 0.15), RZ(Math.PI + 0.9 + 0.06)), "#ff8f2e", false));
  L.push(P(sph(0.05, 8, 6), chain(T4(0.1, 0.96, 0.15), RZ(-0.06), S4(1.3, 0.55, 0.5)), "#4fbf6c", false));
  L.push(P(sph(0.05, 8, 6), chain(T4(0.14, 0.9, 0.15), RZ(-0.7), S4(1.3, 0.55, 0.5)), "#4fbf6c", false));
  return L;
}

function carrotParts(pulled) {
  const L = [];
  if (!pulled) L.push(P(sph(0.5, 14, 8), chain(T4(0, 0, 0), S4(0.62, 0.34, 0.5)), (x, y) => mix("#8a5532", "#b9835a", y * 2 + 0.5)));
  const topY = pulled ? 0.42 : 0.12;
  L.push(P(sph(0.5, 14, 10), chain(T4(0, topY, 0), S4(0.27, 0.15, 0.27)), "#ff9a3a"));
  if (pulled) {
    L.push(P(new THREE.ConeGeometry(0.13, 0.5, 14), chain(T4(0, topY - 0.25, 0), RX(Math.PI)), (x, y) => mix("#ff8a24", "#ffb064", (y + 0.25) * 1.5)));
    [0.1, 0.24, 0.34].forEach((y, i) => L.push(P(new THREE.TorusGeometry(0.115 - i * 0.03, 0.008, 5, 14), chain(T4(0, topY - y * 0.9, 0), RX(Math.PI / 2)), "#e07a1a", false)));
  }
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3;
    L.push(leafPart(a, 0.5 + (i % 2) * 0.12, 0.09, 0.95 - (i % 3) * 0.12, 0, "#2f9e52", "#9be9a0", topY + 0.04, 0.02));
  }
  return L;
}

function cloverParts(four = false) {
  const L = [];
  const hs = new THREE.Shape(); // heart-shaped leaflet, point at the stem, lobes out along +x
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * TAU, k = 0.0072;
    const hx = 16 * Math.pow(Math.sin(t), 3), hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 17;
    i ? hs.lineTo(hy * k, hx * k) : hs.moveTo(hy * k, hx * k);
  }
  const heart = new THREE.ShapeGeometry(hs);
  const tone = (x) => mix("#46b862", "#8be98c", x * 4);
  const trifoliate = (cx, cz, s, rot, leaves) => {
    for (let k = 0; k < leaves; k++) {
      const a = rot + (k / leaves) * TAU;
      L.push(P(heart, chain(T4(cx, 0.035, cz), RY(a), S4(s), RZ(0.12), RX(-Math.PI / 2)), tone, false));
      L.push(P(new THREE.CircleGeometry(0.03, 5), chain(T4(cx, 0.04, cz), RY(a), S4(s), T4(0.09, 0.0, 0), RX(-Math.PI / 2)), "#d6f7c0", false));
    }
  };
  if (four) trifoliate(0, 0, 1.3, 0.4, 4);
  else { trifoliate(0, 0, 1, 0.1, 3); trifoliate(0.32, 0.14, 0.8, 1.2, 3); trifoliate(-0.28, 0.2, 0.9, 2.3, 3); }
  return L;
}

function dandelionStalkParts() {
  const L = [];
  L.push(P(new THREE.CylinderGeometry(0.014, 0.022, 0.6, 6), T4(0, 0.3, 0), (x, y) => mix("#5bb86a", "#9ddc86", y + 0.5)));
  for (let i = 0; i < 6; i++) L.push(leafPart((i / 6) * TAU, 0.34, 0.1, 0.35, 0, "#3fa85a", "#8be690", 0.02, 0.0));
  return L;
}

function moundParts() { // the burrow: grassy mound with a round wooden door
  const L = [];
  L.push(P(new THREE.SphereGeometry(0.7, 24, 9, 0, TAU, 0, Math.PI / 2), S4(1.55, 0.92, 1.25), (x, y) => mix("#8fd27a", "#c8f09c", Math.max(0, y) * 1.3)));
  const dm = chain(T4(0, 0.32, 0.79), RX(-0.5));
  L.push(P(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 28), chain(dm, RX(Math.PI / 2)), "#9a6a3e", false));
  L.push(P(new THREE.CylinderGeometry(0.28, 0.28, 0.12, 28), chain(dm, T4(0, 0, 0.02), RX(Math.PI / 2)), (x, y, z) => mix("#f2b676", "#ffd09a", 0.4 + x * 0.8), false));
  [-0.14, 0, 0.14].forEach((x) => L.push(P(new THREE.BoxGeometry(0.014, 0.5, 0.01), chain(dm, T4(x, 0, 0.085)), "#c98d57", false)));
  L.push(P(new THREE.BoxGeometry(0.5, 0.03, 0.012), chain(dm, T4(0, 0.07, 0.09)), "#7a4a2a", false));
  L.push(P(sph(0.04, 8, 6), chain(dm, T4(0.14, -0.02, 0.11)), "#ffe27a", false));
  for (let i = 0; i < 5; i++) { // ring of little stones around the door
    const a = Math.PI * (0.05 + i * 0.225);
    L.push(P(sph(0.06, 8, 6), chain(dm, T4(Math.cos(a) * 0.37, Math.sin(a) * 0.37, 0.04), S4(1.2, 1, 0.8)), i % 2 ? "#e4d8cb" : "#d3c6b8", false));
  }
  return L;
}

function butterflyGeo(c1, c2, spot, shadow = "#7a4a6a") {
  const s = new THREE.Shape(); s.moveTo(0, 0);
  s.bezierCurveTo(0.04, 0.24, 0.34, 0.3, 0.32, 0.06); s.bezierCurveTo(0.31, -0.1, 0.12, -0.18, 0.02, -0.1);
  const wing = new THREE.ShapeGeometry(s, 10);
  const L = [];
  for (const sx of [1, -1]) {
    L.push(P(wing, chain(T4(0, 0, -0.006), S4(sx * 1.12, 1.12, 1)), shadow));
    L.push(P(wing, S4(sx, 1, 1), (x, y) => mix(c1, c2, Math.hypot(x - 0.05, y - 0.06) * 2.6)));
    L.push(P(new THREE.CircleGeometry(0.05, 14), chain(T4(sx * 0.19, 0.12, 0.004)), spot, false));
    L.push(P(new THREE.CircleGeometry(0.035, 12), chain(T4(sx * 0.12, -0.04, 0.004)), spot, false));
  }
  L.push(P(new THREE.CapsuleGeometry(0.022, 0.2, 4, 8), chain(T4(0, 0.02, 0.01)), "#5a3a55"));
  return mergeParts(L, false);
}

// ---------------------------------------------------------------- the engine shared by both worlds
function makeWorld(cfg) {
  const group = new THREE.Group();
  const lite = coarse();
  const parts = {};
  const lit = [], olMats = [];
  const U = { uTime: { value: 0 }, uPush: { value: 0 } };
  const dim = { value: new THREE.Vector3(1, 1, 1) };
  const disposables = [];
  let aspect = 1, T = 0, time = "day", look = 0, lookT = 0, dayA = 1, nightA = 0, scatter = 0, ripple = 0;
  let seed = cfg.seed || 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  function litMat({ side, grass = false, trans = 0 } = {}) {
    const m = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: RAMP, vertexColors: true, side });
    if (trans) { m.transparent = true; m.opacity = trans; m.depthWrite = false; }
    const rc = new THREE.Color(cfg.rim);
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <opaque_fragment>",
        `float rimF = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
         outgoingLight += vec3(${rc.r.toFixed(3)}, ${rc.g.toFixed(3)}, ${rc.b.toFixed(3)}) * rimF * 0.3;
         #include <opaque_fragment>`);
      if (grass) {
        sh.uniforms.uTime = U.uTime; sh.uniforms.uPush = U.uPush;
        sh.vertexShader = "uniform float uTime;\nuniform float uPush;\n" + sh.vertexShader.replace("#include <begin_vertex>",
          `#include <begin_vertex>
           float gh = position.y; float gw = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 0.9;
           transformed.x += (sin(uTime * 1.5 + gw) * 0.1 + sin(uTime * 3.1 + gw * 2.0) * 0.03 + uPush * sin(uTime * 14.0 + gw) * 0.09) * gh * gh;
           transformed.z += sin(uTime * 1.1 + gw * 1.3) * 0.04 * gh * gh;`);
      }
    };
    m.customProgramCacheKey = () => "meadow" + cfg.rim + (grass ? "g" : "");
    lit.push(m);
    return m;
  }
  function olMat(thick, mul, add) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, vertexColors: true,
      uniforms: { uThick: { value: thick }, uMul: { value: new THREE.Vector3(...mul) }, uAdd: { value: new THREE.Vector3(...(add || [0, 0, 0])) }, uDim: dim },
      vertexShader: `uniform float uThick; varying vec3 vC;
        void main() { vC = color; mat4 mv = modelViewMatrix;
          #ifdef USE_INSTANCING
          mv = mv * instanceMatrix;
          #endif
          vec4 pos = projectionMatrix * mv * vec4(position, 1.0);
          vec3 n = normalize(mat3(mv) * normal);
          vec2 dir = normalize((projectionMatrix * vec4(n, 0.0)).xy + 1e-5);
          pos.xy += dir * uThick * pos.w; gl_Position = pos; }`,
      fragmentShader: `uniform vec3 uMul; uniform vec3 uAdd; uniform vec3 uDim; varying vec3 vC;
        void main() { gl_FragColor = vec4((vC * uMul + uAdd) * uDim, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    olMats.push(m);
    return m;
  }

  // ---- instanced prop kinds. Items are positioned by screen fraction u and depth z (see layout()).
  const kinds = [];
  function kind(partsList, { max = 24, ol = true, thick = 0.011, mul = [0.5, 0.36, 0.46], add, side, bright } = {}) {
    const geo = mergeParts(partsList, false), olGeo = ol ? mergeParts(partsList, true) : null;
    const mesh = new THREE.InstancedMesh(geo, litMat({ side }), max);
    mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (bright) mesh.material.userData.bright = bright;
    group.add(mesh);
    let o = null;
    if (olGeo) { o = new THREE.InstancedMesh(olGeo, olMat(thick, mul, add), max); o.instanceMatrix = mesh.instanceMatrix; o.frustumCulled = false; o.count = 0; group.add(o); }
    disposables.push(geo, olGeo);
    const k = { mesh, o, items: [], max, isStatic: false };
    kinds.push(k);
    return k;
  }
  function put(k, u, z, s = 1, o = {}) {
    const it = Object.assign({ u, z, y: 0, s, yaw: (rnd() - 0.5) * 1.6, rz0: 0, amp: 0.04, sp: 1.2 + rnd() * 0.5, ph: rnd() * TAU, sqk: 0, kick: 1, keep: true, x: 0, v: 0, grow: 1, px: 0, py: 0, pz: 0, pend: [] }, o);
    if (k.items.length < k.max) k.items.push(it);
    it.kind = k;
    return it;
  }

  // ---- terrain: hills + ground + soft patches, merged into one vertex-coloured mesh
  function terrain(hills, ground, patches) {
    const L = [], hemi = new THREE.SphereGeometry(1, 30, 10, 0, TAU, 0, Math.PI / 2);
    for (const [x, z, rx, ry, rz, a, b] of hills) L.push(P(hemi, chain(T4(x, -0.05, z), S4(rx, ry, rz)), (px, py) => mix(a, b, Math.pow(Math.max(0, py), 0.7))));
    const gp = new THREE.PlaneGeometry(120, 70, 1, 24);
    L.push(P(gp, chain(T4(0, 0, -22), RX(-Math.PI / 2)), (x, y) => mix(ground[0], ground[1], Math.pow(Math.max(0, (y + 5) / 40), 1.3))));
    const disc = new THREE.CircleGeometry(1, 24);
    patches.forEach(([x, z, r, zs, c], i) => L.push(P(disc, chain(T4(x, 0.004 + i * 0.0006, z), RX(-Math.PI / 2), S4(r, r * zs, 1)), c)));
    const geo = mergeParts(L, false);
    const mesh = new THREE.Mesh(geo, litMat());
    mesh.frustumCulled = false; group.add(mesh); disposables.push(geo);
    parts.terrain = mesh;
  }

  // ---- grass (instanced blades that sway in the vertex shader)
  function grassBlades(n, { h = 0.5, w = 0.07, tones, spots }) {
    const gg = new THREE.PlaneGeometry(w, 1, 1, 4);
    gg.translate(0, 0.5, 0);
    const p = gg.attributes.position, c = new Float32Array(p.count * 3), cc = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i); p.setX(i, p.getX(i) * (1 - Math.pow(t, 1.4) * 0.92)); p.setZ(i, Math.pow(t, 2) * 0.05);
      cc.copy(mix(tones[0], tones[1], t)); c[i * 3] = cc.r; c[i * 3 + 1] = cc.g; c[i * 3 + 2] = cc.b;
    }
    gg.setAttribute("color", new THREE.BufferAttribute(c, 3));
    gg.computeVertexNormals();
    const im = new THREE.InstancedMesh(gg, litMat({ side: THREE.DoubleSide, grass: true }), n);
    im.frustumCulled = false;
    const tint = tones[2] || ["#ffffff"];
    const arr = [];
    for (let i = 0; i < n; i++) { const sp = spots(i); arr.push({ ...sp, h: h * (0.6 + rnd() * 0.7), yaw: rnd() * Math.PI, rz: (rnd() - 0.5) * 0.35 }); im.setColorAt(i, cc.set(tint[i % tint.length])); }
    im.userData.arr = arr; group.add(im); disposables.push(gg);
    parts.grass = parts.grass || []; parts.grass.push(im);
    return im;
  }

  // ---- soft particles (fireflies, petals, dandelion seeds): one Points each, per-point alpha through RGBA vertex colours
  function points(n, size, tex, additive) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    const m = new THREE.PointsMaterial({ map: tex, size, vertexColors: true, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
    const pts = new THREE.Points(geo, m); pts.frustumCulled = false; group.add(pts);
    disposables.push(geo, m, tex);
    return pts;
  }

  // ---- layout by screen fraction so props hug the edges on any stage shape
  const hw = (z) => TH * (CAM_Z - z) * Math.min(aspect, 2.4);
  function placeAll() {
    for (const k of kinds) for (const it of k.items) {
      let x = it.u * hw(it.z) * 0.98;
      if (it.keep && it.z > -1.2 && Math.abs(x) < 1.2) x = (it.u < 0 ? -1 : 1) * 1.2;
      it.px = x; it.py = it.y; it.pz = it.z;
    }
    for (const g of parts.grass || []) {
      const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), eu = new THREE.Euler();
      g.userData.arr.forEach((s, i) => {
        let x = s.u * hw(s.z);
        if (s.z > -1.2 && Math.abs(x) < 1.25) x = (x < 0 ? -1 : 1) * (1.25 + Math.abs(x) * 0.2);
        g.setMatrixAt(i, tmp.compose(ps.set(x, 0, s.z), q.setFromEuler(eu.set(0, s.yaw, s.rz)), sc.set(s.w || 1, s.h, 1)));
      });
      g.instanceMatrix.needsUpdate = true;
    }
    cfg.onLayout?.(api, hw);
    for (const k of kinds) { k.mesh.count = k.items.length; if (k.o) k.o.count = k.items.length; }
    stepKinds(0, true);
  }

  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, "YXZ"), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function stepKinds(dt, force) {
    const calm = api.calm;
    for (const k of kinds) {
      if (k.isStatic && !force) continue;
      for (let i = 0; i < k.items.length; i++) {
        const it = k.items[i];
        if (calm) { it.x = it.v = 0; it.pend.length = 0; }
        else {
          for (let j = it.pend.length - 1; j >= 0; j--) { const e = it.pend[j]; if (T >= e.t) { it.v += e.v; it.pend.splice(j, 1); } }
          it.v += (-60 * it.x - 5 * it.v) * dt; it.x += it.v * dt;
        }
        const sw = calm ? 0 : Math.sin(T * it.sp + it.ph) * it.amp, swx = calm ? 0 : Math.cos(T * it.sp * 0.8 + it.ph * 1.7) * it.amp * 0.5;
        const sq = it.sqk * it.x, dx = lookT * 0.35 * (-it.pz) / (CAM_Z - it.pz);
        _e.set(swx + it.x * 0.25, it.yaw, it.rz0 + sw + it.x * 0.6);
        const g = it.grow;
        k.mesh.setMatrixAt(i, _m.compose(_p.set(it.px + dx, it.py, it.pz), _q.setFromEuler(_e), _s.set(it.s * g * (1 + sq), it.s * g * (1 - sq), it.s * g * (1 + sq))));
      }
      k.mesh.instanceMatrix.needsUpdate = true;
    }
  }
  const kick = (it, v, delay = 0) => { if (delay > 0.001) it.pend.push({ t: T + delay, v }); else it.v += v; };
  function pulse(strength, cx = 0, only) {
    ripple = Math.max(ripple, strength * 1.2);
    for (const k of kinds) for (const it of k.items) {
      if (only && !only(k, it)) continue;
      const d = Math.abs(it.px - cx);
      kick(it, strength * 3.2 * Math.max(0.25, 1 - d / 7) * it.kick * (it.sqk ? 1.5 : 1), d * 0.07);
    }
  }

  // ---- butterflies (one draw call each) and the bee
  const flyers = [];
  const bflyMat = litMat({ side: THREE.DoubleSide });
  function butterfly(c1, c2, spot, o = {}) {
    const geo = butterflyGeo(c1, c2, spot, o.shadow);
    const m = new THREE.Mesh(geo, bflyMat); m.scale.setScalar(o.size || 1.15); m.frustumCulled = false; group.add(m); disposables.push(geo);
    flyers.push({ m, ph: rnd() * TAU, sp: 0.22 + rnd() * 0.1, ...o });
  }
  let bee = null;
  function makeBee() {
    const g = new THREE.Group(), L = [];
    L.push(P(sph(0.11, 14, 10), S4(1.3, 1, 1), "#ffd23f"));
    [-0.03, 0.07].forEach((x) => L.push(P(sph(0.11, 14, 10), chain(T4(x, 0, 0), S4(0.2, 1.02, 1.02)), "#5a3a3a", false)));
    L.push(P(sph(0.075, 10, 8), chain(T4(0.15, 0.02, 0), S4(1, 1, 1)), "#5a3a3a", false));
    L.push(P(sph(0.03, 6, 5), T4(0.2, 0.03, 0.04), "#ffffff", false));
    L.push(P(sph(0.03, 6, 5), T4(0.2, 0.03, -0.04), "#ffffff", false));
    L.push(P(sph(0.04, 8, 6), T4(-0.15, 0, 0), "#3a2828", false));
    const geo = mergeParts(L, false), ogeo = mergeParts(L, true);
    const body = new THREE.Mesh(geo, litMat()); const ol = new THREE.Mesh(ogeo, olMat(0.008, [0.4, 0.3, 0.2]));
    const wl = [];
    for (const z of [0.06, -0.06]) wl.push(P(sph(0.5, 10, 6), chain(T4(-0.02, 0.1, z), RX(z > 0 ? -0.5 : 0.5), S4(0.16, 0.025, 0.1)), "#ffffff"));
    const wgeo = mergeParts(wl, false); const wings = new THREE.Mesh(wgeo, litMat({ trans: 0.8 }));
    g.add(body, ol, wings); g.scale.setScalar(1.25); g.frustumCulled = false; group.add(g); disposables.push(geo, ogeo, wgeo);
    bee = { g, wings, ph: 1.3 };
  }

  // ---- fireflies (night)
  let flies = null;
  function makeFireflies(n, colorHex) {
    n = lite ? Math.ceil(n / 2) : n;
    const tex = glow(64, [[0, "rgba(255,255,255,1)"], [0.3, "rgba(255,255,255,.55)"], [1, "rgba(255,255,255,0)"]]);
    const pts = points(n, 0.36, tex, true);
    const base = [], cc = new THREE.Color(colorHex);
    for (let i = 0; i < n; i++) base.push({ u: (rnd() < 0.7 ? (rnd() < 0.5 ? -1 : 1) * (0.3 + rnd() * 0.7) : (rnd() - 0.5) * 1.2), y: 0.35 + rnd() * 2.7, z: -3.5 + rnd() * 4.8, ph: rnd() * TAU, sp: 0.5 + rnd() * 0.6 });
    flies = { pts, base, n, cc };
  }

  // ---- petals / sparkles puff (react)
  let petals = null;
  function makePetals(colors) {
    const n = lite ? 18 : 36;
    const tex = canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 2, 32, 32, 28); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.7, "rgba(255,255,255,.95)"); r.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = r; g.beginPath(); g.ellipse(32, 32, 22, 14, 0.6, 0, TAU); g.fill();
    });
    const pts = points(n, 0.2, tex, false);
    petals = { pts, n, colors: colors.map((c) => new THREE.Color(c)), s: Array.from({ length: n }, () => ({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), ph: 0, ci: 0 })), cur: 0 };
    pts.geometry.attributes.position.array.fill(-50);
  }
  function puff(count, spread = 1) {
    if (!petals || api.calm) return;
    for (let i = 0; i < count; i++) {
      petals.live = true;
      const s = petals.s[petals.cur++ % petals.n];
      const side = Math.random() < 0.5 ? -1 : 1;
      s.p.set(side * (1.2 + Math.random() * 1.0 * spread) * (0.8 + hw(0) / 4), 0.2 + Math.random() * 0.9, -0.8 + Math.random() * 1.6);
      s.v.set(-side * (0.2 + Math.random() * 0.6), 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 0.4);
      s.life = s.max = 2.2 + Math.random() * 1.4; s.ph = Math.random() * TAU; s.ci = (Math.random() * petals.colors.length) | 0;
    }
  }

  // ---- time of day
  function setTime(name) {
    time = cfg.times[name] ? name : "day";
    const t = cfg.times[time];
    for (const m of lit) { const e = cfg.expo * (m.userData.bright || 1); m.color.setRGB(Math.min(1.6, t.tint[0] * e), Math.min(1.6, t.tint[1] * e), Math.min(1.6, t.tint[2] * e)); }
    dim.value.set(t.dim[0], t.dim[1], t.dim[2]);
    api.env = t.env;
    api.time = time;
  }

  // ---- per-frame
  function update(dt, t) {
    dt = Math.min(dt || 0.016, 0.05);
    const calm = api.calm;
    if (!calm) T += dt;
    lookT += (look - lookT) * Math.min(1, dt * 3);
    dayA += ((time === "night" || time === "evening" ? 0 : 1) - dayA) * Math.min(1, dt * 2);
    nightA += ((time === "night" ? 1 : 0) - nightA) * Math.min(1, dt * 2);
    scatter = Math.max(0, scatter - dt * 0.55);
    ripple = Math.max(0, ripple - dt);
    U.uTime.value = T; U.uPush.value = calm ? 0 : Math.min(1, ripple);
    cfg.update?.(api, dt, T, hw);
    stepKinds(dt, false);
    for (const f of flyers) {
      const tt = T * f.sp * 2 + f.ph, w = hw(-2);
      const sc = scatter, out = Math.sign(Math.sin(tt) || 1);
      const x = Math.sin(tt) * w * 0.74 + out * sc * 2.6 + Math.sin(tt * 3.1) * 0.12;
      const y = (f.y || 2.0) + Math.sin(tt * 1.7) * 0.45 + Math.cos(tt * 0.6) * 0.5 + sc * 1.3 + Math.sin(tt * 5) * 0.05;
      f.m.position.set(x, y, -2.4 + Math.cos(tt * 0.8) * 1.5);
      const flap = calm ? 0.85 : 0.2 + 0.8 * Math.abs(Math.cos(T * (13 + sc * 8) + f.ph));
      const vis = dayA * (1 - nightA);
      f.m.scale.set(1.15 * flap * vis + 0.0001, 1.15 * vis + 0.0001, 1);
      f.m.rotation.set(0.25, Math.cos(tt) * 0.45, Math.cos(tt) * 0.25 + Math.sin(tt * 2) * 0.1);
      f.m.visible = vis > 0.02;
    }
    if (bee) {
      const b = bee, tt = T * 1.0 + b.ph, cx = hw(-0.5) * 0.72;
      const x = cx + Math.sin(tt * 1.3) * 0.7 + Math.sin(tt * 3.4) * 0.1 + scatter * 1.5;
      const y = 1.0 + Math.sin(tt * 0.9) * 0.35 + Math.sin(tt * 2.6) * 0.1;
      const vx = Math.cos(tt * 1.3);
      b.g.position.set(x, y, -0.6 + Math.cos(tt * 1.1) * 0.4);
      b.g.rotation.set(0, vx > 0 ? 0 : Math.PI, Math.sin(tt * 3) * 0.12);
      b.wings.scale.y = calm ? 1 : 0.4 + Math.abs(Math.sin(T * 70)) * 1.2;
      const v = dayA * (1 - nightA);
      b.g.scale.setScalar(1.25 * v + 0.0001); b.g.visible = v > 0.02;
    }
    if (flies && nightA <= 0.02) { if (flies.pts.visible) flies.pts.visible = false; } // daytime: nothing to animate or upload
    else if (flies) {
      const a = flies.pts.geometry.attributes.position.array, c = flies.pts.geometry.attributes.color.array;
      flies.base.forEach((b, i) => {
        a[i * 3] = b.u * hw(b.z) + Math.sin(T * b.sp * 0.7 + b.ph) * 0.5; a[i * 3 + 1] = b.y + Math.sin(T * b.sp + b.ph * 2) * 0.25; a[i * 3 + 2] = b.z;
        const tw = calm ? 0.8 : 0.55 + 0.45 * Math.sin(T * (1.6 + b.sp) + b.ph * 3);
        c[i * 4] = flies.cc.r; c[i * 4 + 1] = flies.cc.g; c[i * 4 + 2] = flies.cc.b; c[i * 4 + 3] = nightA * tw;
      });
      flies.pts.geometry.attributes.position.needsUpdate = true; flies.pts.geometry.attributes.color.needsUpdate = true;
      flies.pts.visible = nightA > 0.02;
    }
    if (petals && petals.live) {
      let any = false;
      const a = petals.pts.geometry.attributes.position.array, c = petals.pts.geometry.attributes.color.array;
      petals.s.forEach((s, i) => {
        if (s.life > 0) {
          s.life -= dt; s.v.y -= 2.4 * dt; s.v.multiplyScalar(1 - dt * 1.1); s.p.addScaledVector(s.v, dt); s.p.x += Math.sin(T * 3 + s.ph) * dt * 0.5;
          if (s.p.y < 0.03) { s.p.y = 0.03; s.v.set(0, 0, 0); }
        }
        if (s.life > 0) any = true;
        const al = s.life > 0 ? Math.min(1, s.life / (s.max * 0.3)) * Math.min(1, (s.max - s.life) * 8) : 0;
        a[i * 3] = al ? s.p.x : -50; a[i * 3 + 1] = s.p.y; a[i * 3 + 2] = s.p.z;
        const col = petals.colors[s.ci]; c[i * 4] = col.r; c[i * 4 + 1] = col.g; c[i * 4 + 2] = col.b; c[i * 4 + 3] = al;
      });
      petals.pts.geometry.attributes.position.needsUpdate = true; petals.pts.geometry.attributes.color.needsUpdate = true;
      petals.live = any; // once every petal has faded and been parked off-screen, stop re-uploading the buffers
    }
  }

  function react(kindName) {
    const r = cfg.reactions[kindName] || cfg.reactions._;
    if (!r) return;
    pulse(r.p);
    if (r.scatter) scatter = Math.max(scatter, r.scatter);
    if (r.puff) puff(r.puff);
    cfg.onReact?.(api, kindName, r, { pulse, kick, puff, T: () => T });
  }

  const api = {
    group, parts, calm: false, env: cfg.times.day.env, time: "day",
    layout(a) { aspect = a || 1; placeAll(); },
    setTime, react, update,
    look(nx) { look = Math.max(-1, Math.min(1, nx || 0)); }, // optional: -1..1 pointer x for a little depth parallax
    _: { kind, put, terrain, grassBlades, butterfly, makeBee, makeFireflies, makePetals, litMat, olMat, rnd, hw, lite, group, kinds, pulse, kick, points, setStatic: (k) => (k.isStatic = true) },
    dispose() { for (const g of disposables) g?.dispose?.(); for (const m of lit) m.dispose(); for (const m of olMats) m.dispose(); },
  };
  cfg.build(api._, api);
  setTime("day");
  placeAll();
  return api;
}

// ================================================================= Mochi: the strawberry hill
function buildMochi() {
  const times = {
    morning: { tint: [1, 0.97, 0.96], dim: [1, 1, 1], env: { hemi: 0xfff0e8, ground: 0xffc8b8, key: 0xffe4c4, keyI: 2.3, hemiI: 1.55 } },
    day: { tint: [1, 1, 1], dim: [1, 1, 1], env: { hemi: 0xfff2f6, ground: 0xffc4d6, key: 0xfff2dc, keyI: 2.4, hemiI: 1.6 } },
    evening: { tint: [1, 0.84, 0.82], dim: [0.9, 0.7, 0.72], env: { hemi: 0xffd6c8, ground: 0xf29a8e, key: 0xffb27a, keyI: 2.2, hemiI: 1.4 } },
    night: { tint: [0.62, 0.6, 0.92], dim: [0.55, 0.5, 0.8], env: { hemi: 0xbcb4ff, ground: 0x8c7ac4, key: 0xa8b8ff, keyI: 1.5, hemiI: 1.25 } },
  };
  const E = {};
  return makeWorld({
    seed: 11, rim: "#ffc0d6", expo: 0.74, times,
    reactions: {
      pounce: { p: 0.9, scatter: 0.8, puff: 8 }, boop: { p: 0.35 }, giggle: { p: 0.6, puff: 10, scatter: 0.3 }, tickle: { p: 0.6, puff: 10 }, wave: { p: 0.7, puff: 12 },
      squish: { p: 0.85, scatter: 0.6 }, hop: { p: 0.85, scatter: 0.7, puff: 6 }, trick: { p: 1, scatter: 1, puff: 20 }, eye: { p: 0.25 }, nose: { p: 0.3 }, hug: { p: 0.7, puff: 14 },
      dance: { p: 0.9, scatter: 0.6, puff: 16 }, pat: { p: 0.4 }, stretch: { p: 0.5 }, peekaboo: { p: 0.5, scatter: 0.3 }, bubbles: { p: 0.4, puff: 6 }, bite: { p: 0.6, puff: 6 }, _: { p: 0.4 },
    },
    build(w) {
      const { kind, put, rnd, lite } = w;
      w.terrain(
        [[-12, -24, 15, 7.2, 8, "#fbd9e5", "#fff0f5"], [14, -20, 14, 6, 7, "#f9cde0", "#ffe9f1"], [-2, -15, 12, 3.8, 5, "#f8c3d8", "#fcdbe8"],
         [-11, -9, 7.5, 1.7, 3.5, "#f5b3cc", "#f9cadb"], [10.5, -8, 7, 1.5, 3.2, "#f4aec9", "#f8c6d8"]],
        ["#f6b2ca", "#fbd4e2"],
        [[0, 0.2, 2.5, 0.55, "#ffcadb"], [0, 0.2, 1.7, 0.55, "#ffd8e5"], [-4, -2, 2.2, 0.5, "#f3a4bf"], [5, -3, 2.8, 0.5, "#f3a4bf"], [-7, 0.5, 2, 0.5, "#f9bfd3"], [7.5, 1, 2.4, 0.5, "#f9bfd3"],
         [-2.5, -5.5, 3, 0.4, "#f8c3d6"], [3.5, -6.5, 3.5, 0.4, "#f3a4bf"], [9, -4, 2, 0.5, "#f3a4bf"], [-9, -3, 2.5, 0.5, "#f3a4bf"]],
      );
      // garden path: cream stepping stones winding behind the pet
      const stones = kind(stoneParts(), { max: 22, ol: false }); w.setStatic(stones);
      for (let i = 0; i < 16; i++) {
        const s = i / 15, z = 2.6 - s * 11.5, u = Math.cos(s * 2.5 + 0.35) * 0.85;
        put(stones, u, z, 0.62 + (1 - s) * 0.25, { yaw: Math.sin(i * 1.9) * 0.5, amp: 0, keep: false, y: 0.003 });
      }
      const berry = kind(berryParts(), { max: 16, thick: 0.012, mul: [0.52, 0.2, 0.3] }); E.berry = berry;
      const plant = kind(plantParts(), { max: 12, thick: 0.01, mul: [0.2, 0.42, 0.28] });
      const mush = kind(mushroomParts("#ff7fa6", "#ffa9c4", "#fffaf0"), { max: 8, thick: 0.011, mul: [0.5, 0.24, 0.34] });
      const mushB = kind(mushroomParts("#c9a8ff", "#e2d2ff", "#fffaf0"), { max: 4, thick: 0.011, mul: [0.4, 0.28, 0.5] });
      // plants with berries nestled in them
      [[-0.9, 0.55, 1.0], [0.95, 0.3, 0.95], [-0.72, -1.3, 1.2], [0.82, -1.7, 1.3], [-0.5, -3.9, 1.6], [0.52, -3.5, 1.5], [0.05, -6, 1.9], [-0.95, -2.6, 1.3]].forEach(([u, z, s]) => put(plant, u, z, s, { amp: 0.03, kick: 0.7 }));
      [[-0.86, 0.9, 0.55, 0.14], [-0.97, 0.15, 0.4, -0.25], [0.88, 0.62, 0.58, -0.12], [-0.74, -1.0, 0.6, 0.12], [0.8, -1.2, 0.62, -0.1], [-1.0, -1.9, 0.66, -0.2],
       [0.98, -2.4, 0.68, 0.15], [-0.82, -4.4, 0.6, 0.1], [0.62, -5.4, 0.7, -0.1], [0.8, -3.0, 0.6, 0.1], [-0.55, -9.5, 1.5, 0.05], [0.85, -8.5, 1.2, -0.08]]
        .forEach(([u, z, s, t]) => put(berry, u, z, s, { rz0: t, amp: 0.035, sqk: 0.1, kick: 1 }));
      [[-0.8, 1.25, 0.48], [-0.7, 1.5, 0.3], [0.86, 1.0, 0.42], [0.35, -2.5, 0.6], [-0.3, -3.1, 0.45], [0.74, -2.3, 0.4]].forEach(([u, z, s]) => put(mush, u, z, s, { amp: 0.02, sqk: 0.28, kick: 1.1 }));
      [[-0.97, -0.9, 0.5], [0.5, -4.4, 0.62]].forEach(([u, z, s]) => put(mushB, u, z, s, { amp: 0.02, sqk: 0.28 }));
      // grass at the edges
      const tones = ["#44a964", "#a4f0a8", ["#d9f7cf", "#eaffe6", "#e6fbd4", "#f4ffd8"]];
      w.grassBlades(lite ? 50 : 100, { h: 0.5, tones, spots: () => ({ u: rnd() < 0.82 ? (rnd() < 0.5 ? -1 : 1) * (0.68 + rnd() * 0.34) : (rnd() - 0.5) * 1.8, z: -5.5 + rnd() * 7.6, w: 0.9 + rnd() * 0.5 }) });
      // clouds
      const clouds = kind(cloudParts(), { max: 4, thick: 0.01, mul: [0.9, 0.7, 0.8], add: [0.02, 0.02, 0.02], bright: 1.4 });
      [[-0.6, 4.4, -13, 0.9, 0.1], [0.62, 4.1, -15, 1.1, 0.075], [0.0, 5.6, -18, 0.9, 0.06], [-0.95, 5.8, -20, 1.0, 0.05]].forEach(([u, y, z, s, sp]) => put(clouds, u, z, s, { y, amp: 0, yaw: 0, sp, keep: false }));
      E.clouds = clouds;
      w.butterfly("#ff9ec4", "#ffd2e4", "#ffffff", { y: 2.1 });
      w.butterfly("#ffd75e", "#fff2b0", "#ff9ec4", { y: 2.5, shadow: "#9a6a30" });
      w.makeBee();
      w.makeFireflies(18, "#fff2a0");
      w.makePetals(["#ffffff", "#ffc2d8", "#ff9ec4", "#fff2b0"]);
    },
    update(api, dt, T, hw) {
      for (const c of E.clouds.items) {
        const span = hw(c.z) * 1.5;
        c.px = ((((c.u * hw(c.z) + T * c.sp * 3 + span) % (span * 2)) + span * 2) % (span * 2)) - span;
        c.py = c.y + Math.sin(T * 0.3 + c.u * 5) * 0.08;
      }
    },
    onReact(api, kindName, r, h) { // eating: berries perk up
      if (kindName === "bite") for (const it of E.berry.items) h.kick(it, 1.4, 0.05);
    },
  });
}

// ================================================================= Bun: the clover meadow
function buildBun() {
  const times = {
    morning: { tint: [1, 0.97, 0.93], dim: [1, 1, 0.9], env: { hemi: 0xfff6e0, ground: 0xc4e6a0, key: 0xffe6b8, keyI: 2.3, hemiI: 1.55 } },
    day: { tint: [1, 1, 1], dim: [1, 1, 1], env: { hemi: 0xf6ffe8, ground: 0xc8eaa4, key: 0xfff4d0, keyI: 2.4, hemiI: 1.6 } },
    evening: { tint: [1, 0.84, 0.78], dim: [0.9, 0.7, 0.6], env: { hemi: 0xffe0c0, ground: 0xe8a878, key: 0xffb070, keyI: 2.2, hemiI: 1.4 } },
    night: { tint: [0.58, 0.64, 0.92], dim: [0.5, 0.55, 0.75], env: { hemi: 0xbcc8ff, ground: 0x7a90b8, key: 0xa8c0ff, keyI: 1.5, hemiI: 1.25 } },
  };
  const E = { dand: [], seeds: null };
  return makeWorld({
    seed: 23, rim: "#f4ffc0", expo: 0.72, times,
    reactions: {
      pounce: { p: 0.9, scatter: 0.8, puff: 4 }, boop: { p: 0.35 }, giggle: { p: 0.6, puff: 4, scatter: 0.3 }, tickle: { p: 0.6, puff: 4 }, wave: { p: 0.7, puff: 6, blow: 1 },
      squish: { p: 0.85, scatter: 0.6 }, hop: { p: 0.85, scatter: 0.7, puff: 6, blow: 1 }, trick: { p: 1, scatter: 1, puff: 10, blow: 1 }, eye: { p: 0.25 }, nose: { p: 0.3 }, hug: { p: 0.7, puff: 6 },
      dance: { p: 0.9, scatter: 0.6, puff: 8, blow: 1 }, pat: { p: 0.4 }, stretch: { p: 0.5 }, peekaboo: { p: 0.5, scatter: 0.3 }, bubbles: { p: 0.4 }, bite: { p: 0.5, puff: 4 }, _: { p: 0.4 },
    },
    build(w) {
      const { kind, put, rnd, lite } = w;
      w.terrain(
        [[-12, -24, 15, 7.4, 8, "#d4f0bc", "#effbdf"], [14, -20, 14, 6.2, 7, "#c8ebae", "#e6f8d2"], [-2, -15, 12, 3.9, 5, "#bde6a0", "#d6f2bd"],
         [-11, -9, 7.5, 1.7, 3.5, "#aedd92", "#c5eca9"], [10.5, -8, 7, 1.5, 3.2, "#a8da8c", "#c0e8a4"]],
        ["#a9de8c", "#d3f2bc"],
        [[0, 0.2, 2.5, 0.55, "#c2eaa5"], [0, 0.2, 1.7, 0.55, "#cdf0b2"], [-4, -2, 2.2, 0.5, "#9ad47e"], [5, -3, 2.8, 0.5, "#9ad47e"], [-7, 0.5, 2, 0.5, "#b8e69c"], [7.5, 1, 2.4, 0.5, "#b8e69c"],
         [-2.5, -5.5, 3, 0.4, "#b6e49a"], [3.5, -6.5, 3.5, 0.4, "#9ad47e"], [9, -4, 2, 0.5, "#9ad47e"], [-9, -3, 2.5, 0.5, "#9ad47e"], [3.2, -1.4, 2.6, 0.32, "#bd9a6c"]],
      );
      // burrow with a round door at the left edge
      const mound = kind(moundParts(), { max: 1, thick: 0.012, mul: [0.34, 0.42, 0.3] });
      put(mound, -0.66, -2.3, 1.15, { amp: 0, yaw: 0, kick: 0.2, keep: false });
      const clover = kind(cloverParts(false), { max: 22, ol: false, side: THREE.DoubleSide });
      const clover4 = kind(cloverParts(true), { max: 2, ol: false, side: THREE.DoubleSide });
      const carrot = kind(carrotParts(false), { max: 5, thick: 0.01, mul: [0.5, 0.3, 0.2] });
      const carrotB = kind(carrotParts(true), { max: 3, thick: 0.01, mul: [0.5, 0.3, 0.2] });
      const fence = kind(woodParts(), { max: 3, thick: 0.01, mul: [0.45, 0.3, 0.2] });
      const sign = kind(signParts(), { max: 1, thick: 0.011, mul: [0.45, 0.3, 0.2] });
      const mush = kind(mushroomParts("#f2705f", "#ff9a86", "#fffaf0"), { max: 6, thick: 0.011, mul: [0.45, 0.22, 0.2] });
      const dW = kind(daisyParts("#ffffff", "#ffd95e", 0.5, 9), { max: 16, ol: false });
      const dY = kind(daisyParts("#ffe36e", "#ff9d3a", 0.42, 7), { max: 8, ol: false });
      const stalk = kind(dandelionStalkParts(), { max: 5, ol: false });
      const headParts = [P(sph(0.1, 16, 12), T4(0, 0, 0), "#ffffff", false)];
      const puffK = kind(headParts, { max: 5, ol: false });
      // fence at the back right, sign at the front right, carrots in between
      put(fence, 0.78, -3.6, 1.25, { amp: 0.01, yaw: -0.18, kick: 0.5 });
      put(fence, 0.97, -2.2, 1.0, { amp: 0.01, yaw: -0.3, kick: 0.5 });
      put(sign, 0.86, 0.6, 0.95, { amp: 0.03, yaw: -0.25, kick: 1.2 });
      [[0.66, -1.0, 1.0, 0], [0.77, -1.45, 1.1, 1], [0.88, -0.9, 0.95, 0], [0.98, -1.5, 1.05, 1], [0.58, -1.6, 0.9, 0]].forEach(([u, z, s, p]) => put(p ? carrotB : carrot, u, z, s, { amp: 0.05, kick: 1.2, yaw: rnd() * 6.28, keep: false }));
      [[-0.78, 0.95, 0.5], [-0.66, 1.25, 0.32], [0.38, -2.8, 0.6], [-0.3, -3.4, 0.48], [0.72, 1.6, 0.36]].forEach(([u, z, s]) => put(mush, u, z, s, { amp: 0.02, sqk: 0.28, kick: 1.1 }));
      for (let i = 0; i < 18; i++) {
        const side = rnd() < 0.5 ? -1 : 1;
        put(clover, side * (0.28 + rnd() * 0.72), -3.5 + rnd() * 5.4, 0.9 + rnd() * 0.7, { amp: 0, keep: false, yaw: rnd() * 6.28, kick: 0.3 });
      }
      put(clover4, -0.6, 1.5, 1.4, { amp: 0, keep: false, yaw: 0.3 });
      for (let i = 0; i < 12; i++) put(i % 3 ? dW : dY, (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.45), -4.8 + rnd() * 6.4, 0.85 + rnd() * 0.5, { amp: 0.07, kick: 1.4, rz0: (rnd() - 0.5) * 0.12 });
      // dandelions that blow away
      [[-0.58, 1.6, 1.2], [0.93, 1.1, 1.15], [-0.96, -0.6, 1.3], [0.3, -2.6, 1.3]].forEach(([u, z, s]) => {
        const st = put(stalk, u, z, s, { amp: 0.06, kick: 1.5, yaw: rnd() * 6.28 });
        const hd = put(puffK, u, z, s, { amp: 0, kick: 0, keep: false });
        E.dand.push({ st, hd, h: 1, wait: 0, seeds: [], blown: false });
      });
      // tall meadow grass (two layers) at the edges and in the back
      const tones = ["#3f9e58", "#a4f0a0", ["#ffffff", "#eaffd8", "#f4ffc8", "#dfffe6"]];
      const edge = () => ({ u: rnd() < 0.82 ? (rnd() < 0.5 ? -1 : 1) * (0.62 + rnd() * 0.4) : (rnd() - 0.5) * 1.9, z: -6 + rnd() * 8, w: 0.9 + rnd() * 0.5 });
      w.grassBlades(lite ? 90 : 190, { h: 0.55, tones, spots: edge });
      w.grassBlades(lite ? 50 : 110, { h: 1.15, w: 0.085, tones, spots: () => { const s = edge(); s.z = -2 - rnd() * 5; return s; } });
      // seeds that fly off the dandelions
      const sTex = glow(48, [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,.7)"], [1, "rgba(255,255,255,0)"]]);
      const N = E.dand.length * 14;
      E.seeds = { pts: w.points(N, 0.13, sTex, false), N };
      E.dand.forEach((d) => { for (let i = 0; i < 14; i++) { const a = rnd() * TAU, b = Math.acos(2 * rnd() - 1); d.seeds.push({ dir: new THREE.Vector3(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)).normalize(), mode: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, max: 1, al: 1 }); } });
      E.clouds = kind(cloudParts(), { max: 4, thick: 0.01, mul: [0.8, 0.88, 1], add: [0.0, 0.03, 0.05], bright: 1.4 });
      [[-0.6, 4.4, -13, 0.9, 0.1], [0.62, 4.1, -15, 1.1, 0.075], [0.0, 5.6, -18, 0.9, 0.06], [-0.95, 5.8, -20, 1.0, 0.05]].forEach(([u, y, z, s, sp]) => put(E.clouds, u, z, s, { y, amp: 0, yaw: 0, sp, keep: false }));
      w.butterfly("#ffffff", "#e8f1ff", "#ffd2e4", { y: 2.2, shadow: "#7a8aa8" });
      w.butterfly("#ffd75e", "#fff2b0", "#ff9a5e", { y: 2.6, shadow: "#9a6a30" });
      w.butterfly("#9ad4ff", "#e0f2ff", "#ffffff", { y: 1.9, shadow: "#4a6aa8" });
      w.makeFireflies(20, "#e8ff9a");
      w.makePetals(["#ffffff", "#fff2a0", "#d8f5b0"]);
    },
    update(api, dt, T, hw) {
      for (const c of E.clouds.items) {
        const span = hw(c.z) * 1.5;
        c.px = ((((c.u * hw(c.z) + T * c.sp * 3 + span) % (span * 2)) + span * 2) % (span * 2)) - span;
        c.py = c.y + Math.sin(T * 0.3 + c.u * 5) * 0.08;
      }
      const a = E.seeds.pts.geometry.attributes.position.array, c = E.seeds.pts.geometry.attributes.color.array;
      let n = 0;
      for (const d of E.dand) {
        if (d.blown) { if (d.wait > 0) d.wait -= dt; else d.h = Math.min(1, d.h + dt * 0.12); if (d.h >= 1) d.blown = false; }
        const it = d.st, s = it.s, rz = it.rz0 + it.x * 0.6 + (api.calm ? 0 : Math.sin(T * it.sp + it.ph) * it.amp);
        const tx = it.px - Math.sin(rz) * 0.6 * s, ty = it.py + Math.cos(rz) * 0.6 * s;
        const hsz = 0.42 + 0.58 * d.h;
        d.hd.px = tx; d.hd.py = ty; d.hd.pz = it.pz; d.hd.s = s * hsz;
        for (const sd of d.seeds) {
          if (sd.mode === 0) { sd.p.set(tx, ty, it.pz).addScaledVector(sd.dir, 0.13 * s * hsz); sd.al = d.blown ? Math.max(0, (d.h - 0.6) / 0.4) : 1; }
          else if (sd.mode === 1) {
            sd.life -= dt; sd.v.x += 0.5 * dt; sd.v.y += (Math.sin(T * 2 + sd.max * 9) * 0.5 + 0.35) * dt; sd.v.multiplyScalar(1 - dt * 0.35);
            sd.p.addScaledVector(sd.v, dt); sd.al = Math.max(0, Math.min(1, sd.life / 1.2));
            if (sd.life <= 0) sd.mode = 2;
          } else { sd.al = 0; if (d.h > 0.62) sd.mode = 0; }
          a[n * 3] = sd.al > 0.01 ? sd.p.x : -50; a[n * 3 + 1] = sd.p.y; a[n * 3 + 2] = sd.p.z;
          c[n * 4] = 1; c[n * 4 + 1] = 1; c[n * 4 + 2] = 0.96; c[n * 4 + 3] = sd.al * 0.95;
          n++;
        }
      }
      E.seeds.pts.geometry.attributes.position.needsUpdate = true; E.seeds.pts.geometry.attributes.color.needsUpdate = true;
    },
    onLayout() { for (const d of E.dand) { d.hd.px = d.st.px; d.hd.py = d.st.py + 0.6 * d.st.s; d.hd.pz = d.st.pz; } },
    onReact(api, kindName, r, h) {
      if (!r.blow || api.calm) return;
      E.dand.forEach((d, i) => {
        if (d.h < 0.9 || d.blown) return;
        d.blown = true; d.h = 0; d.wait = 5 + Math.random() * 3;
        d.seeds.forEach((sd) => {
          sd.mode = 1; sd.max = sd.life = 2.4 + Math.random() * 2.2;
          sd.v.set(0.9 + Math.random() * 1.8, 0.6 + Math.random() * 1.6, (Math.random() - 0.5) * 0.8);
        });
        h.kick(d.st, 2.0, i * 0.08);
      });
    },
  });
}

export { buildMochi, buildBun };
