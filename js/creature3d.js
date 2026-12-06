// The 3D Mochi (and any character the AI designs): a toon-shaded, outlined, squishy toy.
// Returns null if WebGL is not available so the page can fall back to the 2D creature.

import * as THREE from "../vendor/three.module.min.js";
import { toonMat, withOutline } from "./look.js";
import { Face } from "./face.js";
import { buildParts, measure } from "./spec.js";

const MOCHI_PINK = "#ffb0c6";
const FLOOR = 0;
const lowPower = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

// ---------- accessories (placed relative to the head centre, head radius = 1) ----------
function makeAccessory(id) {
  const g = new THREE.Group();
  const part = (geo, color, setup) => {
    const m = new THREE.Mesh(geo, toonMat(color));
    withOutline(m, "#9a3d62", 0.009);
    setup?.(m);
    g.add(m);
    return m;
  };
  if (id === "bow") {
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.2, 24, 16), "#ff5c8a", (m) => {
        m.scale.set(1.3, 0.8, 0.6); m.position.x = s * 0.21; m.rotation.z = s * 0.35;
      });
    }
    part(new THREE.SphereGeometry(0.1, 20, 14), "#ff3a72");
    g.position.set(0.5, 0.66, 0.3);
    g.rotation.z = -0.5;
  } else if (id === "leaf") {
    for (const s of [-1, 1]) {
      part(new THREE.SphereGeometry(0.2, 24, 16), "#7ed67e", (m) => {
        m.scale.set(1.5, 0.55, 0.35); m.position.set(s * 0.22, 0.18, 0); m.rotation.z = s * 0.6;
      });
    }
    part(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), "#5fb85f", (m) => { m.position.y = 0.05; });
    g.position.set(0, 0.88, 0);
  } else if (id === "party") {
    part(new THREE.ConeGeometry(0.28, 0.6, 28), "#8f7bff", (m) => { m.position.y = 0.3; });
    part(new THREE.SphereGeometry(0.08, 16, 12), "#ffe27a", (m) => { m.position.y = 0.64; });
    for (let i = 0; i < 3; i++) {
      part(new THREE.TorusGeometry(0.2 - i * 0.06, 0.018, 8, 28), "#ffe27a", (m) => {
        m.rotation.x = Math.PI / 2; m.position.y = 0.12 + i * 0.16;
      });
    }
    g.position.set(0, 0.8, 0);
    g.rotation.z = 0.12;
  } else if (id === "star") {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.1 : 0.22;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    part(new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), "#ffd84a");
    g.position.set(-0.45, 0.78, 0.52);
    g.rotation.set(-0.5, 0.2, 0.3);
  }
  return g;
}

export function createCreature3D(root, { onPoke } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !matchMedia("(pointer: coarse)").matches, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  const phone = matchMedia("(pointer: coarse)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  root.innerHTML = "";
  root.appendChild(renderer.domElement);
  const canvas = renderer.domElement;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Mochi, a soft pink blob with big sparkly eyes");
  canvas.style.display = "block";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 1.25, 7.4);
  camera.lookAt(0, 1.0, 0);

  // soft warm light so toon shadows stay pink instead of grey
  scene.add(new THREE.HemisphereLight(0xfff4f8, 0xffa9c2, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(2.5, 4, 5);
  scene.add(key);

  // ground shadow
  const shadowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, "rgba(120,50,80,0.30)");
    grad.addColorStop(1, "rgba(120,50,80,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = FLOOR + 0.004;
  scene.add(shadow);

  // actor: feet at y = 0, squash and stretch scale about the feet
  const actor = new THREE.Group();
  scene.add(actor);
  let rig = null; // { root, face, headAnchor, arms?, jelly? }
  let accessoryId = null;
  let accessory = null;
  let characterName = "Mochi";

  function disposeRig() {
    if (!rig) return;
    actor.remove(rig.root);
    rig = null;
  }

  // ---------- Mochi blob ----------
  function buildMochi() {
    const MS = 1.12;
    const geo = lowPower ? new THREE.SphereGeometry(1, 36, 26) : new THREE.SphereGeometry(1, 56, 40);
    const rest = new Float32Array(geo.attributes.position.array);
    for (let i = 0; i < rest.length; i += 3) {
      let y = rest[i + 1] * 0.92;
      const egg = 1 + Math.max(0, -y) * 0.07;
      if (y < -0.55) y = -0.55 + (y + 0.55) * 0.45;
      rest[i] *= egg;
      rest[i + 2] *= egg;
      rest[i + 1] = y;
    }
    geo.attributes.position.array.set(rest);
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();

    const inner = new THREE.Group();
    inner.scale.setScalar(MS);
    inner.position.y = 0.717 * MS;
    const body = new THREE.Mesh(geo, toonMat(MOCHI_PINK));
    withOutline(body, "#b8527a", 0.011);
    inner.add(body);

    const face = new Face({ center: [0, 0, 0], radii: [1, 0.92, 1], eyeColor: "#9a63d6" });
    inner.add(face.group);

    // glossy highlight patch, painted on like in anime
    const hl = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    const s = face.surf(-0.5, 0.5, 0.03);
    hl.position.copy(s.pos);
    hl.lookAt(s.pos.clone().add(s.n));
    hl.rotateZ(0.6);
    hl.scale.set(0.2, 0.085, 1);
    hl.renderOrder = 4;
    inner.add(hl);

    // little arms and feet
    const arms = [];
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), toonMat("#ff9fba"));
      arm.scale.set(0.16, 0.26, 0.16);
      arm.position.set(side * 0.97, -0.12, 0.1);
      arm.rotation.z = -side * 0.5;
      withOutline(arm, "#b8527a", 0.014);
      inner.add(arm);
      arms.push({ arm, side });
      const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), toonMat("#ff9fba"));
      foot.scale.set(0.3, 0.15, 0.36);
      foot.position.set(side * 0.42, -0.66, 0.5);
      withOutline(foot, "#b8527a", 0.014);
      inner.add(foot);
    }
    const headAnchor = new THREE.Group();
    inner.add(headAnchor);
    return { root: inner, face, headAnchor, arms, geo, rest, body, footprint: 1.1, mochi: true, scale: MS };
  }

  // ---------- custom characters from a spec ----------
  function buildCustom(spec) {
    const m = measure(spec.parts);
    const k = 2.1 / m.height;
    const holder = new THREE.Group();
    const { group } = buildParts(spec.parts);
    group.position.y = -m.minY;
    holder.add(group);
    const head = spec.parts[spec.head];
    const center = [head.p[0], head.p[1] - m.minY, head.p[2]];
    const face = new Face({ center, radii: head.s, eyeColor: spec.eye, mouth: spec.mouth, eyeScale: 1.35 });
    holder.add(face.group);
    const headAnchor = new THREE.Group();
    headAnchor.position.set(...center);
    headAnchor.scale.setScalar(Math.min(head.s[0], head.s[1], head.s[2]) * 1.0 + 0.0);
    holder.add(headAnchor);
    holder.scale.setScalar(k);
    holder.rotation.y = spec.yaw || 0;
    return { root: holder, face, headAnchor, arms: [], footprint: Math.max(0.8, m.radius * k * 1.1), mochi: false };
  }

  function install(next, name) {
    disposeRig();
    rig = next;
    actor.add(rig.root);
    characterName = name;
    const mood = prevMood;
    rig.face.setMood(mood);
    applyAccessory();
    const f = rig.footprint * 2.4;
    shadow.scale.set(f, f, 1);
  }

  let prevMood = "idle";
  function applyAccessory() {
    if (accessory?.parent) accessory.parent.remove(accessory);
    accessory = null;
    if (!accessoryId || !rig) return;
    accessory = makeAccessory(accessoryId);
    rig.headAnchor.add(accessory);
  }

  function setCharacter(spec) {
    if (!spec) install(buildMochi(), "Mochi");
    else install(buildCustom(spec), spec.name);
  }

  // ---------- state ----------
  let mood = "idle";
  let sleepTimer = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let sq = 0, sv = 0, jump = 0, jv = 0, wiggle = 0, talking = false;
  let reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const foods = [];

  function setMood(next) {
    mood = next;
    prevMood = next;
    root.classList.toggle("thinking", next === "thinking");
    rig?.face.setMood(next);
  }
  function bounce() { jv += 2.4; sv -= 1.1; wiggle = 1; }
  function wake() {
    clearTimeout(sleepTimer);
    if (mood === "sleepy") setMood("idle");
    sleepTimer = setTimeout(() => setMood("sleepy"), 90_000);
  }

  window.addEventListener("pointermove", (e) => {
    if (mood === "sleepy") return;
    const r = canvas.getBoundingClientRect();
    look.tx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 260));
    look.ty = Math.max(-1, Math.min(1, -(e.clientY - (r.top + r.height * 0.45)) / 260));
    wake();
  });
  canvas.addEventListener("click", () => {
    wake();
    bounce();
    setMood("happy");
    setTimeout(() => mood === "happy" && setMood("idle"), 1200);
    onPoke?.();
  });

  function resize() {
    const w = Math.max(120, root.clientWidth || 260);
    const h = Math.max(120, root.clientHeight || 240);
    renderer.setSize(w, h, false);
    canvas.style.width = "100%";
    canvas.style.height = "100%";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);
  resize();

  // food flies from the side into the mouth, then is chewed up
  function feedFood(spec) {
    return new Promise((resolve) => {
      const { group } = buildParts(spec.parts);
      const m = measure(spec.parts);
      const k = 0.55 / Math.max(m.height, m.radius * 2);
      const holder = new THREE.Group();
      group.position.y = -(m.minY + m.maxY) / 2;
      holder.add(group);
      holder.scale.setScalar(k);
      scene.add(holder);
      foods.push({ obj: holder, t: 0, k, resolve, chew: 0 });
      setMood("eating");
    });
  }

  let running = true;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); loop(); }
  });
  const clock = new THREE.Clock();
  const tmp = new THREE.Vector3();

  function frame(dt, t) {
    if (!rig) return;
    const face = rig.face;
    // squash and stretch springs
    const breathe = reduce ? 0 : Math.sin(t * (mood === "sleepy" ? 1.2 : 2.2)) * (mood === "sleepy" ? 0.012 : 0.022);
    const target = breathe + (mood === "thinking" ? Math.sin(t * 6) * 0.012 : 0);
    sv += (-95 * (sq - target) - 9 * sv) * dt;
    sq += sv * dt;
    jv += (-70 * jump - 7 * jv) * dt;
    jump += jv * dt;
    wiggle = Math.max(0, wiggle - dt * 0.9);
    if (mood === "eating") sv += Math.sin(t * 20) * 0.3;
    if (talking) sv += Math.sin(t * 13) * 0.12;

    const sy = 1 + sq + Math.max(0, jump) * 0.12;
    const sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    const lift = Math.max(0, jump) * 0.5;
    actor.scale.set(sxz, sy, sxz);
    actor.position.y = FLOOR + lift;

    // jelly wobble on the blob
    if (rig.mochi) {
      const jelly = wiggle * 0.025 + (mood === "thinking" ? 0.01 : 0);
      const pos = rig.geo.attributes.position;
      if (jelly > 0.0008 || rig.jellyOn) {
        const arr = pos.array, rest = rig.rest;
        for (let i = 0; i < arr.length; i += 3) {
          const w = jelly > 0.0008 ? Math.sin(t * 7 + rest[i + 1] * 5) * jelly + Math.sin(t * 5.3 + rest[i] * 4) * jelly * 0.7 : 0;
          arr[i] = rest[i] * (1 + w);
          arr[i + 1] = rest[i + 1];
          arr[i + 2] = rest[i + 2] * (1 + w);
        }
        pos.needsUpdate = true;
        rig.geo.computeVertexNormals();
        rig.jellyOn = jelly > 0.0008;
      }
      for (const { arm, side } of rig.arms) {
        const wave = mood === "happy" || mood === "eating" ? Math.sin(t * 9 + side) * 0.5 - 0.9 : Math.sin(t * 1.6 + side) * 0.06 - 0.5;
        arm.rotation.z = -side * (0.5 - wave * 0.6) * 1.0;
      }
    } else if (!reduce) {
      rig.root.rotation.z = Math.sin(t * 1.7) * 0.015;
    }

    look.x += (look.tx - look.x) * Math.min(1, dt * 9);
    look.y += (look.ty - look.y) * Math.min(1, dt * 9);
    actor.rotation.y += (look.x * 0.22 - actor.rotation.y) * Math.min(1, dt * 4);
    face.update(dt, t, { lookX: look.x, lookY: look.y, talking });

    const sc = rig.footprint * 2.4 * (1 - Math.min(0.4, lift * 0.6));
    shadow.scale.set(sc, sc, 1);
    shadow.material.opacity = 1 - Math.min(0.5, lift);

    // flying food
    for (let i = foods.length - 1; i >= 0; i--) {
      const f = foods[i];
      f.t += dt;
      face.group.updateWorldMatrix(true, false);
      tmp.copy(face.open.position);
      face.group.localToWorld(tmp);
      const T = 0.8;
      const a = Math.min(1, f.t / T);
      const e = a * a * (3 - 2 * a);
      const sx = 1.9, sy0 = 2.0, sz = 1.2;
      f.obj.position.set(sx + (tmp.x - sx) * e, sy0 + (tmp.y - sy0) * e + Math.sin(a * Math.PI) * 0.5, sz + (tmp.z + 0.1 - sz) * e);
      f.obj.rotation.y += dt * 3;
      if (f.t > T) {
        f.chew += dt;
        const shrink = Math.max(0, 1 - f.chew / 1.1);
        f.obj.scale.setScalar(f.k * shrink);
        if (shrink <= 0) { scene.remove(f.obj); foods.splice(i, 1); f.resolve(); }
      }
    }
  }

  let acc = 0;
  function loop() {
    if (!running) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    acc += dt;
    // phones: about 30 frames a second is plenty for a small pet and saves battery
    if (lowPower && acc < 1 / 30 - 0.002 && foods.length === 0) return;
    frame(acc, clock.elapsedTime);
    acc = 0;
    renderer.render(scene, camera);
  }

  // a sticker-style picture of the current frame (transparent background)
  function snapshot() {
    renderer.render(scene, camera);
    const c = document.createElement("canvas");
    c.width = canvas.width;
    c.height = canvas.height;
    c.getContext("2d").drawImage(canvas, 0, 0);
    return c;
  }

  setCharacter(null);
  wake();
  loop();

  return {
    kind: "3d",
    setMood,
    bounce,
    wake,
    setCharacter,
    feedFood,
    snapshot,
    setTalking(v) { talking = !!v; },
    setCalm(v) { reduce = !!v || matchMedia("(prefers-reduced-motion: reduce)").matches; },
    setAccessory(id) { accessoryId = id; applyAccessory(); },
    get mood() { return mood; },
    get name() { return characterName; },
    renderer,
  };
}
