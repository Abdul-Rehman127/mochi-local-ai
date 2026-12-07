// Shared "hand-made toy" look: soft toon shading, a warm rim glow and a thin rose outline.
// Flat colour steps and an outline read as drawn on purpose, not as default glossy 3D.

import * as THREE from "../vendor/three.module.min.js";

// four soft steps from shadow to light (never fully dark, so shadows stay pink and warm)
const rampData = new Uint8Array([120, 170, 215, 255]);
const ramp = new THREE.DataTexture(rampData, rampData.length, 1, THREE.RedFormat, THREE.UnsignedByteType);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.generateMipmaps = false;
ramp.needsUpdate = true;

const cache = new Map();

export function toonMat(color = "#ffb3c7", { rim = "#ffb8d1", opacity = 1 } = {}) {
  const key = color + rim + opacity;
  if (cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: ramp });
  const rc = new THREE.Color(rim);
  if (opacity < 1) { m.transparent = true; m.opacity = opacity; }
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `float rim = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.6);
       outgoingLight += vec3(${rc.r.toFixed(3)}, ${rc.g.toFixed(3)}, ${rc.b.toFixed(3)}) * rim * 0.32;
       #include <opaque_fragment>`,
    );
  };
  cache.set(key, m);
  return m;
}

const outlineCache = new Map();
export function outlineMat(color = "#b8527a", thick = 0.011) {
  const key = color + thick;
  if (outlineCache.has(key)) return outlineCache.get(key);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uThick: { value: thick } },
    vertexShader: `
      uniform float uThick;
      void main() {
        vec4 pos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        vec2 dir = normalize((projectionMatrix * vec4(n, 0.0)).xy + 1e-5);
        pos.xy += dir * uThick * pos.w;
        gl_Position = pos;
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      void main() { gl_FragColor = vec4(uColor, 1.0); }`,
  });
  outlineCache.set(key, m);
  return m;
}

// Adds an outline mesh that shares the geometry (so it follows deformation for free).
export function withOutline(mesh, color = "#b8527a", thick = 0.011) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat(color, thick));
  o.renderOrder = -1;
  mesh.add(o);
  return mesh;
}
