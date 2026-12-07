// A cute face that can sit on any ellipsoid-shaped head: eyes that follow, blink, moods, a talking mouth.

import * as THREE from "../vendor/three.module.min.js";

function canvasTex(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const texCache = new Map();
function cached(key, make) {
  if (!texCache.has(key)) texCache.set(key, make());
  return texCache.get(key);
}

const eyeBase = () =>
  cached("base", () =>
    canvasTex(256, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s * 0.35, s * 0.05, s / 2, s / 2, s * 0.5);
      grad.addColorStop(0, "#3a2a45");
      grad.addColorStop(1, "#1a1220");
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(s / 2, s / 2, s * 0.42, s * 0.5, 0, 0, Math.PI * 2);
      g.fill();
    }),
  );

const eyeIris = (color) =>
  cached("iris" + color, () =>
    canvasTex(256, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s * 0.68, s * 0.02, s / 2, s * 0.55, s * 0.36);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.25, color);
      grad.addColorStop(1, "#2a1a38");
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(s / 2, s * 0.55, s * 0.33, s * 0.4, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#150d1b";
      g.beginPath();
      g.ellipse(s / 2, s * 0.5, s * 0.13, s * 0.17, 0, 0, Math.PI * 2);
      g.fill();
    }),
  );

const eyeShine = () =>
  cached("shine", () =>
    canvasTex(256, (g, s) => {
      g.fillStyle = "rgba(255,255,255,0.97)";
      g.beginPath();
      g.ellipse(s * 0.36, s * 0.3, s * 0.12, s * 0.14, -0.3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "rgba(255,255,255,0.85)";
      g.beginPath();
      g.arc(s * 0.64, s * 0.68, s * 0.05, 0, Math.PI * 2);
      g.fill();
    }),
  );

const eyeHappy = () =>
  cached("happy", () =>
    canvasTex(256, (g, s) => {
      g.strokeStyle = "#2a1a2e";
      g.lineWidth = s * 0.1;
      g.lineCap = "round";
      g.beginPath();
      g.arc(s / 2, s * 0.66, s * 0.27, Math.PI * 1.12, Math.PI * 1.88);
      g.stroke();
    }),
  );

const cheekTex = (rgb = "255,110,150") =>
  cached("cheek" + rgb, () =>
    canvasTex(128, (g, s) => {
      const grad = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
      grad.addColorStop(0, `rgba(${rgb},0.8)`);
      grad.addColorStop(0.6, `rgba(${rgb},0.35)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, s, s);
    }),
  );

const VISEMES = {
  ah: { kind: "open", w: 1.7, h: 1.7 },
  ee: { kind: "open", w: 2.2, h: 0.6 },
  oh: { kind: "round", s: 2.0 },
  mm: { kind: "flat" },
  fv: { kind: "flat" },
  closed: { kind: "smile" },
};

export class Face {
  constructor({ center = [0, 0, 0], radii = [1, 1, 1], eyeColor = "#9a63d6", blush = true, mouth = "cat", eyeScale = 1, eyeX = 0.43, eyeY = 0.04, mouthY = -0.3, blushRGB = "255,110,150", noMouth = false } = {}) {
    this.group = new THREE.Group();
    this.eyes = [];
    const [cx, cy, cz] = center;
    const [rx, ry, rz] = radii;
    const u = Math.min(rx, ry);
    this.u = u;
    this.mood = "idle";
    this.talkPhase = 0;
    this.vis = null; this.visT = 0; this.mw = 1; this.mh = 0.3;
    this.blink = 0;
    this.nextBlink = 1.5;
    this.pop = 0; this.irisS = 1; this.calm = false; this.dbl = false;
    this.lx = 0;
    this.ly = 0;
    this.sqt = [0, 0]; this.crossT = 0;
    this.hold = 0; // 0..1: eyes held shut (a slow cat blink)
    this.noMouth = noMouth; // a pet with a beak draws its own mouth

    // point on the head surface at local (x, y) offsets, plus an outward normal
    const surf = (x, y, lift = 0.03) => {
      const k = Math.max(0.04, 1 - (x / rx) ** 2 - (y / ry) ** 2);
      const z = rz * Math.sqrt(k);
      const n = new THREE.Vector3(x / rx ** 2, y / ry ** 2, z / rz ** 2).normalize();
      return { pos: new THREE.Vector3(cx + x, cy + y, cz + z + lift * u), n };
    };
    this.surf = surf;

    const place = (obj, x, y, lift) => {
      const { pos, n } = surf(x, y, lift);
      obj.position.copy(pos);
      obj.lookAt(pos.clone().add(n));
    };
    const plane = (tex, w, h) =>
      new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));

    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      place(eye, side * rx * eyeX * (eyeScale > 1 ? 1.05 : 1), ry * eyeY, 0.035);
      const ew = u * 0.34 * eyeScale;
      const eh = u * 0.42 * eyeScale;
      const base = plane(eyeBase(), ew, eh);
      const iris = plane(eyeIris(eyeColor), ew * 0.86, eh * 0.86);
      const shine = plane(eyeShine(), ew, eh);
      const happy = plane(eyeHappy(), ew, ew);
      iris.position.z = 0.002; shine.position.z = 0.004; happy.position.z = 0.002;
      base.renderOrder = 1; iris.renderOrder = 2; shine.renderOrder = 3; happy.renderOrder = 2;
      happy.visible = false;
      eye.add(base, iris, shine, happy);
      this.group.add(eye);
      this.eyes.push({ eye, base, iris, shine, happy });

      if (blush) {
        const cheek = plane(cheekTex(blushRGB), u * 0.36, u * 0.24);
        place(cheek, side * rx * 0.72, -ry * 0.2, 0.03);
        cheek.renderOrder = 0;
        this.group.add(cheek);
      }
    }

    // mouths
    const mat = new THREE.MeshBasicMaterial({ color: 0x3a2236 });
    const arc = (x0, x1, dip, y) => {
      const pts = [];
      for (let i = 0; i <= 10; i++) {
        const t = i / 10;
        const x = x0 + (x1 - x0) * t;
        const yy = y - Math.sin(t * Math.PI) * dip;
        const s = surf(x, yy, 0.045);
        pts.push(s.pos);
      }
      return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, u * 0.016, 6), mat);
    };
    const my = ry * mouthY;
    const w = u * 0.11;
    this.mouths = {
      cat: new THREE.Group(),
      frown: new THREE.Group(),
      smile: new THREE.Group(),
    };
    this.mouths.cat.add(arc(-w, 0, u * 0.045, my), arc(0, w, u * 0.045, my));
    this.mouths.frown.add(arc(-w, w, -u * 0.05, my - u * 0.03));
    this.mouths.smile.add(arc(-w * 1.3, w * 1.3, u * 0.07, my));
    this.defaultMouth = mouth === "smile" ? "smile" : "cat";

    // open mouth (half disc with a tongue) used for happy, eating and talking
    const open = new THREE.Group();
    const half = new THREE.Mesh(new THREE.CircleGeometry(u * 0.085, 24, Math.PI, Math.PI), mat);
    const tongue = new THREE.Mesh(new THREE.CircleGeometry(u * 0.045, 16, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: 0xff7f9f }));
    tongue.position.set(0, 0.002, 0.001);
    open.add(half, tongue);
    const o = surf(0, my - u * 0.02, 0.05);
    open.position.copy(o.pos);
    open.lookAt(o.pos.clone().add(o.n));
    this.open = open;
    this.group.add(open);
    const oSmall = new THREE.Mesh(new THREE.CircleGeometry(u * 0.045, 20), mat);
    oSmall.position.copy(o.pos).add(new THREE.Vector3(0, -u * 0.03, 0));
    oSmall.lookAt(o.pos.clone().add(o.n));
    this.o = oSmall;
    this.group.add(oSmall);
    for (const g of Object.values(this.mouths)) this.group.add(g);

    this.setMood("idle");
  }

  flash() { this.pop = 1; }
  squint(i, dur = 0.9) { this.sqt[i] = dur; this.pop = 1; }
  squintBoth(dur) { this.sqt[0] = this.sqt[1] = dur; }
  cross(dur = 0.9) { this.crossT = dur; }

  // 0..1 how far the mouth is open right now (a beak or tongue can follow it)
  mouthOpen(t, talking) {
    if (talking && this.vis && t - this.visT < 0.35) {
      const v = VISEMES[this.vis] || VISEMES.closed;
      return v.kind === "open" ? Math.min(1, v.h / 1.7) : v.kind === "round" ? 0.55 : 0;
    }
    if (talking) return Math.abs(Math.sin(t * 11)) * 0.7;
    if (this.mood === "eating") return Math.abs(Math.sin(t * 9)) * 0.8;
    return this.mood === "happy" ? 0.15 : 0;
  }
  setCalm(v) { this.calm = !!v; }
  // 0..1: a snack is coming, so the mouth opens wider (an "ooh")
  setOoh(v) { this.ooh = v; }

  setMood(m) {
    this.mood = m;
    this.nextBlink = 0.05; this.pop = 1;
    const closed = m === "happy" || m === "eating" || m === "sleepy";
    for (const e of this.eyes) {
      e.base.visible = e.iris.visible = e.shine.visible = !closed;
      e.happy.visible = closed;
      e.happy.scale.y = m === "sleepy" ? -0.7 : 1;
    }
    this.refreshMouth(!!this._talking);
    this._talking = undefined; // force update() to re-apply the real talking state next frame
  }

  refreshMouth(talking = false) {
    const m = this.mood;
    this.o.scale.setScalar(1);
    const wide = talking || m === "happy" || m === "eating";
    this.open.visible = wide;
    this.o.visible = !wide && (m === "thinking" || m === "curious");
    const show = (k) => { for (const [n, g] of Object.entries(this.mouths)) g.visible = n === k && !wide && !this.o.visible; };
    if (m === "hungry") show("frown");
    else if (m === "sleepy") show("cat");
    else show(this.defaultMouth);
  }

  update(dt, t, { lookX = 0, lookY = 0, talking = false } = {}) {
    const m = this.mood;
    const tx = m === "thinking" ? 0.5 : lookX;
    const ty = m === "thinking" ? 0.8 : m === "hungry" ? -0.4 : lookY;
    this.lx += (tx - this.lx) * Math.min(1, dt * 9);
    this.ly += (ty - this.ly) * Math.min(1, dt * 9);
    const u = this.u;
    for (const e of this.eyes) {
      e.iris.position.x = this.lx * u * 0.045;
      e.iris.position.y = this.ly * u * 0.055;
      e.shine.position.x = this.lx * u * 0.012;
      e.shine.position.y = this.ly * u * 0.015;
    }
    if (this.crossT > 0) { this.crossT -= dt; const c = Math.min(1, this.crossT * 4); this.eyes.forEach((e, i) => { const sd = i ? 1 : -1; e.iris.position.x -= sd * u * 0.06 * c; e.shine.position.x -= sd * u * 0.02 * c; }); }
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      const sleepy = m === "sleepy";
      this.blink = sleepy ? 0.45 : 0.13;
      if (sleepy) this.nextBlink = 1.5 + Math.random() * 2;
      else if (!this.dbl && Math.random() < 0.2) { this.dbl = true; this.nextBlink = 0.2; }
      else { this.dbl = false; this.nextBlink = 2 + Math.random() * 3.5; }
    }
    this.blink = Math.max(0, this.blink - dt);
    const rest = m === "hungry" ? 0.85 : m === "thinking" ? 0.92 : 1;
    const lid = Math.min(this.blink > 0 ? 0.08 : rest, 1 - 0.93 * this.hold);
    this.eyes.forEach((e, i) => { let l = lid; if (this.sqt[i] > 0) { this.sqt[i] -= dt; l = 0.1; } e.eye.scale.y += (l - e.eye.scale.y) * Math.min(1, dt * 30); });
    this.irisS += ((m === "curious" ? 1.14 : m === "thinking" ? 0.9 : 1) - this.irisS) * Math.min(1, dt * 8);
    this.pop = Math.max(0, this.pop - dt * 4);
    for (const e of this.eyes) { e.iris.scale.setScalar(this.irisS); e.eye.scale.x = 1 + Math.sin(this.pop * Math.PI) * 0.12 * (this.calm ? 0.3 : 1); }

    this._t = t;
    const spoken = talking && this.vis && t - this.visT < 0.35;
    if (talking !== this._talking || spoken !== this._spoken) { this._talking = talking; this._spoken = spoken; this.refreshMouth(talking); }
    if (spoken) {
      // mouth shape follows the sounds
      const v = VISEMES[this.vis] || VISEMES.closed;
      if (v.kind === "open") {
        this.open.visible = true; this.o.visible = false;
        for (const g of Object.values(this.mouths)) g.visible = false;
        this.mw += (v.w - this.mw) * Math.min(1, dt * 22);
        this.mh += (v.h - this.mh) * Math.min(1, dt * 22);
        this.open.scale.set(this.mw, this.mh, 1);
      } else if (v.kind === "round") {
        this.open.visible = false; this.o.visible = true;
        for (const g of Object.values(this.mouths)) g.visible = false;
        this.o.scale.setScalar(v.s);
      } else {
        this.open.visible = false; this.o.visible = false;
        this.open.scale.set(1, 1, 1);
        this.mw = 1; this.mh = 0.2;
        const k = v.kind === "flat" ? "cat" : this.defaultMouth;
        for (const [n, g] of Object.entries(this.mouths)) g.visible = n === k;
      }
    } else if (talking) {
      if (!this.open.visible) { this.open.visible = true; this.o.visible = false; for (const g of Object.values(this.mouths)) g.visible = false; }
      this.open.scale.set(1, 0.35 + Math.abs(Math.sin(t * 11)) * 0.9, 1);
    }
    else if (m === "eating") this.open.scale.set(1, 0.5 + Math.abs(Math.sin(t * 9)) * 0.9, 1);
    else if ((this.ooh || 0) > 0.06) {
      const k = this.ooh;
      this.open.visible = true; this.o.visible = false;
      for (const g of Object.values(this.mouths)) g.visible = false;
      this.open.scale.set(0.8 + 0.7 * k, 0.3 + 1.7 * k, 1);
      this._oohOn = true;
    } else {
      if (this._oohOn) { this._oohOn = false; this.refreshMouth(false); }
      this.open.scale.set(1, 1, 1);
    }
    if (this.noMouth) { this.open.visible = false; this.o.visible = false; for (const g of Object.values(this.mouths)) g.visible = false; }
  }

  setViseme(name) { this.vis = name; this.visT = this._t || 0; }
}
