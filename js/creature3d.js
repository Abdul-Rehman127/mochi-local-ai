// The 3D Mochi: a squishy, glossy blob with big anime eyes, built with three.js.
// Returns null if WebGL is not available, so the page can fall back to the 2D creature.

import * as THREE from "../vendor/three.module.min.js";

const BODY_COLOR = 0xff9dbd;

// ---------- little canvas textures (eyes, cheeks, shadow) ----------
function canvasTex(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const texEyeOpen = () =>
  canvasTex(256, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s * 0.4, s * 0.05, s / 2, s / 2, s * 0.5);
    grad.addColorStop(0, "#4b3350");
    grad.addColorStop(1, "#1d1220");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(s / 2, s / 2, s * 0.4, s * 0.48, 0, 0, Math.PI * 2);
    g.fill();
  });

const texIris = () =>
  canvasTex(256, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s * 0.62, s * 0.02, s / 2, s * 0.55, s * 0.34);
    grad.addColorStop(0, "#ffd0e6");
    grad.addColorStop(0.55, "#b86fd0");
    grad.addColorStop(1, "#5a2c78");
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(s / 2, s * 0.55, s * 0.3, s * 0.36, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#1d1220";
    g.beginPath();
    g.ellipse(s / 2, s * 0.52, s * 0.12, s * 0.15, 0, 0, Math.PI * 2);
    g.fill();
  });

const texShine = () =>
  canvasTex(256, (g, s) => {
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.beginPath();
    g.ellipse(s * 0.38, s * 0.3, s * 0.1, s * 0.12, -0.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(255,255,255,0.8)";
    g.beginPath();
    g.arc(s * 0.62, s * 0.66, s * 0.045, 0, Math.PI * 2);
    g.fill();
  });

const texHappyEye = () =>
  canvasTex(256, (g, s) => {
    g.strokeStyle = "#2a1a2e";
    g.lineWidth = s * 0.09;
    g.lineCap = "round";
    g.beginPath();
    g.arc(s / 2, s * 0.62, s * 0.26, Math.PI * 1.1, Math.PI * 1.9);
    g.stroke();
  });

const texCheek = () =>
  canvasTex(128, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(255,120,160,0.75)");
    grad.addColorStop(1, "rgba(255,120,160,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

const texShadow = () =>
  canvasTex(128, (g, s) => {
    const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    grad.addColorStop(0, "rgba(60,20,40,0.35)");
    grad.addColorStop(1, "rgba(60,20,40,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  });

// ---------- accessories ----------
function makeAccessory(id) {
  const g = new THREE.Group();
  const mat = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.4, clearcoat: 0.5 });
  if (id === "bow") {
    const m = mat(0xff5c8a);
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), m);
      wing.scale.set(1.3, 0.8, 0.6);
      wing.position.x = s * 0.2;
      wing.rotation.z = s * 0.35;
      g.add(wing);
    }
    g.add(new THREE.Mesh(new THREE.SphereGeometry(0.1, 20, 14), mat(0xff3a72)));
    g.position.set(0.5, 0.62, 0.35);
    g.rotation.z = -0.5;
  } else if (id === "leaf") {
    const m = mat(0x7ed67e);
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16), m);
      leaf.scale.set(1.5, 0.55, 0.35);
      leaf.position.set(s * 0.22, 0.18, 0);
      leaf.rotation.z = s * 0.6;
      g.add(leaf);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.22, 10), mat(0x5fb85f));
    stem.position.y = 0.05;
    g.add(stem);
    g.position.set(0, 0.9, 0);
  } else if (id === "party") {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 28), mat(0x8f7bff));
    cone.position.y = 0.3;
    g.add(cone);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 12), mat(0xffe27a));
    pom.position.y = 0.64;
    g.add(pom);
    for (let i = 0; i < 3; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.2 - i * 0.06, 0.018, 8, 28), mat(0xffe27a));
      band.rotation.x = Math.PI / 2;
      band.position.y = 0.12 + i * 0.16;
      g.add(band);
    }
    g.position.set(0, 0.82, 0);
    g.rotation.z = 0.12;
  } else if (id === "star") {
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.1 : 0.22;
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      i ? shape.lineTo(x, y) : shape.moveTo(x, y);
    }
    shape.closePath();
    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }),
      new THREE.MeshPhysicalMaterial({ color: 0xffd84a, roughness: 0.25, metalness: 0.2, clearcoat: 0.8 }),
    );
    g.add(star);
    g.position.set(-0.5, 0.65, 0.4);
    g.rotation.z = 0.3;
  }
  return g;
}

// ---------- the creature ----------
export function createCreature3D(root, { onPoke } = {}) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  root.innerHTML = "";
  root.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("aria-label", "Mochi, a soft pink blob with big sparkly eyes");
  renderer.domElement.style.display = "block";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
  camera.position.set(0, 0.35, 7.2);
  camera.lookAt(0, 0.1, 0);

  // lights: soft sky/ground fill, a warm key, and a pink back rim for that gummy glow
  scene.add(new THREE.HemisphereLight(0xfff0f5, 0xff9ab8, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.position.set(2.5, 4, 5);
  scene.add(key);
  const rim = new THREE.PointLight(0xff8fb5, 18, 12);
  rim.position.set(-2.5, 1.5, -2.5);
  scene.add(rim);

  // ground shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map: texShadow(), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.64;
  scene.add(shadow);

  // body
  const geo = new THREE.SphereGeometry(1, 56, 40);
  const base = geo.attributes.position.array.slice();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: BODY_COLOR,
    roughness: 0.38,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
    sheen: 1,
    sheenColor: new THREE.Color(0xffe3ec),
    sheenRoughness: 0.5,
    emissive: new THREE.Color(0xff8fb0),
    emissiveIntensity: 0.12,
  });
  const body = new THREE.Mesh(geo, bodyMat);
  const pet = new THREE.Group();
  pet.add(body);
  scene.add(pet);

  // face lives in a group that squashes along with the body
  const face = new THREE.Group();
  pet.add(face);

  const texes = { open: texEyeOpen(), iris: texIris(), shine: texShine(), happy: texHappyEye(), cheek: texCheek() };
  const eyes = [];
  const faceZ = (x, y) => Math.sqrt(Math.max(0.05, 1 - x * x - (y / 0.92) ** 2));

  for (const side of [-1, 1]) {
    const x = side * 0.37;
    const y = 0.1;
    const eye = new THREE.Group();
    const z = faceZ(x, y) + 0.035;
    eye.position.set(x, y, z);
    eye.lookAt(x * 2, y * 2, z * 2.2);
    const plane = (tex, w, h, zo) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }),
      );
      m.position.z = zo;
      return m;
    };
    const baseEye = plane(texes.open, 0.36, 0.44, 0);
    const iris = plane(texes.iris, 0.3, 0.36, 0.004);
    const shine = plane(texes.shine, 0.36, 0.44, 0.008);
    const happy = plane(texes.happy, 0.36, 0.36, 0.004);
    happy.visible = false;
    baseEye.renderOrder = 1; iris.renderOrder = 2; shine.renderOrder = 3; happy.renderOrder = 2;
    eye.add(baseEye, iris, shine, happy);
    face.add(eye);
    eyes.push({ group: eye, baseEye, iris, shine, happy, side });

    const cheek = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.24),
      new THREE.MeshBasicMaterial({ map: texes.cheek, transparent: true, depthWrite: false }),
    );
    const cx = side * 0.66;
    const cy = -0.12;
    const cz = faceZ(cx, cy) + 0.03;
    cheek.position.set(cx, cy, cz);
    cheek.lookAt(cx * 2, cy * 2, cz * 2.2);
    face.add(cheek);
  }

  // mouth: a thin curved tube (smiles) plus a small dark oval (open mouth)
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x3a2236 });
  let mouthTube = null;
  const MOUTH_Y = -0.13;
  function setSmile(curve) {
    // curve > 0 smile, < 0 frown, in roughly -1..1
    if (mouthTube) { face.remove(mouthTube); mouthTube.geometry.dispose(); }
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      const x = (t - 0.5) * 0.3;
      const y = MOUTH_Y - Math.sin(t * Math.PI) * 0.06 * curve;
      pts.push(new THREE.Vector3(x, y, faceZ(x, y) + 0.04));
    }
    mouthTube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.014, 8), mouthMat);
    face.add(mouthTube);
  }
  const oMouth = new THREE.Mesh(new THREE.CircleGeometry(0.06, 24), mouthMat);
  oMouth.position.set(0, MOUTH_Y - 0.03, faceZ(0, MOUTH_Y) + 0.04);
  oMouth.visible = false;
  face.add(oMouth);
  setSmile(1);

  // accessories sit on a group that follows the top of the head
  const top = new THREE.Group();
  pet.add(top);
  let accessory = null;
  function setAccessory(id) {
    if (accessory) { top.remove(accessory); accessory = null; }
    if (id) { accessory = makeAccessory(id); top.add(accessory); }
  }

  // ---------- state ----------
  let mood = "idle";
  let sleepTimer = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  let sq = 0, sv = 0;       // squash spring (positive = taller)
  let jump = 0, jv = 0;      // hop spring
  let wiggle = 0;            // extra jiggle energy that fades
  let blink = 0;
  let nextBlink = 1.5;
  let tilt = 0;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function applyMood() {
    const open = mood !== "sleepy";
    for (const e of eyes) {
      e.baseEye.visible = open && mood !== "happy" && mood !== "eating";
      e.iris.visible = e.baseEye.visible;
      e.shine.visible = e.baseEye.visible;
      e.happy.visible = mood === "happy" || mood === "eating" || mood === "sleepy";
      e.happy.rotation.z = 0;
      if (mood === "sleepy") e.happy.scale.set(1, -0.6, 1);
      else e.happy.scale.set(1, 1, 1);
    }
    oMouth.visible = mood === "thinking" || mood === "eating" || mood === "curious";
    mouthTube.visible = !oMouth.visible || mood === "curious";
    if (mood === "happy") setSmile(1.7);
    else if (mood === "hungry") setSmile(-0.9);
    else if (mood === "sleepy") setSmile(0.1);
    else setSmile(1);
    tilt = mood === "curious" ? 0.12 : 0;
    bodyMat.emissiveIntensity = mood === "happy" ? 0.2 : 0.12;
  }

  function setMood(next) {
    mood = next;
    root.classList.toggle("thinking", next === "thinking");
    applyMood();
  }
  function bounce() { jv += 2.6; sv -= 1.2; wiggle = 1; }
  function wake() {
    clearTimeout(sleepTimer);
    if (mood === "sleepy") setMood("idle");
    sleepTimer = setTimeout(() => setMood("sleepy"), 90_000);
  }

  window.addEventListener("pointermove", (e) => {
    if (mood === "sleepy") return;
    const r = renderer.domElement.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) / 260;
    const dy = (e.clientY - (r.top + r.height * 0.45)) / 260;
    look.tx = Math.max(-1, Math.min(1, dx));
    look.ty = Math.max(-1, Math.min(1, -dy));
    wake();
  });
  renderer.domElement.addEventListener("click", () => {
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
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(root);
  resize();

  // ---------- animation ----------
  const pos = geo.attributes.position;
  const clock = new THREE.Clock();
  let running = true;
  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) { clock.getDelta(); loop(); }
  });

  function frame(dt, t) {
    // springs
    const breathe = reduce ? 0 : Math.sin(t * (mood === "sleepy" ? 1.2 : 2.2)) * (mood === "sleepy" ? 0.015 : 0.025);
    const target = breathe + (mood === "thinking" ? Math.sin(t * 6) * 0.015 : 0);
    sv += (-90 * (sq - target) - 9 * sv) * dt;
    sq += sv * dt;
    jv += (-70 * jump - 7 * jv) * dt;
    jump += jv * dt;
    wiggle = Math.max(0, wiggle - dt * 0.9);
    if (mood === "eating") sv += Math.sin(t * 20) * 0.4;

    const sy = 1 + sq + Math.max(0, jump) * 0.15;
    const sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    const lift = Math.max(0, jump) * 0.5;

    // blobby deformation: squash, floor flattening, jelly wobble
    const jelly = wiggle * 0.025 + (mood === "thinking" ? 0.015 : 0);
    const arr = pos.array;
    for (let i = 0; i < arr.length; i += 3) {
      let x = base[i], y = base[i + 1], z = base[i + 2];
      y *= 0.92;
      if (y < -0.55) y = -0.55 + (y + 0.55) * 0.45; // soft flat bottom
      const w = Math.sin(t * 7 + y * 5) * jelly + Math.sin(t * 5.3 + x * 4) * jelly * 0.7;
      arr[i] = x * sxz * (1 + w);
      arr[i + 1] = y * sy;
      arr[i + 2] = z * sxz * (1 + w);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    face.scale.set(sxz, sy, sxz);
    top.position.y = 0.92 * sy - 0.02;
    top.scale.set(sxz, 1, sxz);
    pet.position.y = lift;
    pet.rotation.z += (tilt - pet.rotation.z) * Math.min(1, dt * 6);
    shadow.scale.setScalar(1 - Math.min(0.4, lift * 0.6) + (1 - sy) * 0.3);
    shadow.material.opacity = 1 - Math.min(0.5, lift);

    // eyes follow the pointer
    look.x += (look.tx - look.x) * Math.min(1, dt * 9);
    look.y += (look.ty - look.y) * Math.min(1, dt * 9);
    const lx = mood === "thinking" ? 0.5 : look.x;
    const ly = mood === "thinking" ? 0.8 : mood === "hungry" ? -0.4 : look.y;
    pet.rotation.y += (look.x * 0.25 - pet.rotation.y) * Math.min(1, dt * 4);
    for (const e of eyes) {
      e.iris.position.x = lx * 0.04;
      e.iris.position.y = ly * 0.05;
      e.shine.position.x = lx * 0.012;
      e.shine.position.y = ly * 0.015;
    }

    // blinking
    nextBlink -= dt;
    if (nextBlink <= 0) { blink = 0.14; nextBlink = 2 + Math.random() * 3.5; }
    blink = Math.max(0, blink - dt);
    const lid = blink > 0 ? 0.1 : 1;
    for (const e of eyes) e.group.scale.y += (lid - e.group.scale.y) * Math.min(1, dt * 30);

    if (mood === "eating") oMouth.scale.y = 0.6 + Math.abs(Math.sin(t * 9)) * 0.9;
    else oMouth.scale.y = 1;

    if (accessory && accessory.userData.spin) accessory.rotation.y += dt;
  }

  function loop() {
    if (!running) return;
    const dt = Math.min(0.05, clock.getDelta());
    frame(dt, clock.elapsedTime);
    renderer.render(scene, camera);
    requestAnimationFrame(loop);
  }

  applyMood();
  wake();
  loop();

  return {
    kind: "3d",
    setMood,
    bounce,
    wake,
    setAccessory,
    get mood() { return mood; },
    renderer,
  };
}
