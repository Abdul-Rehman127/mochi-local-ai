// Little kawaii snack sprites (drawn as SVG, no downloads). Each one is bitten three times.

const face = (cx, cy, s = 1) => `<circle cx="${cx - 18 * s}" cy="${cy}" r="${6 * s}" fill="#4a3b47"/><circle cx="${cx + 18 * s}" cy="${cy}" r="${6 * s}" fill="#4a3b47"/><circle cx="${cx - 16 * s}" cy="${cy - 2}" r="${2 * s}" fill="#fff"/><circle cx="${cx + 20 * s}" cy="${cy - 2}" r="${2 * s}" fill="#fff"/><path d="M${cx - 8 * s} ${cy + 12 * s}q${8 * s} ${8 * s} ${16 * s} 0" stroke="#4a3b47" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="${cx - 34 * s}" cy="${cy + 12 * s}" rx="8" ry="5" fill="#ff9fb8" opacity=".75"/><ellipse cx="${cx + 34 * s}" cy="${cy + 12 * s}" rx="8" ry="5" fill="#ff9fb8" opacity=".75"/>`;

export const SNACKS = {
  cookie: {
    name: "cookie", hunger: 20,
    svg: `<path d="M100 28c46 0 76 30 76 68s-28 70-76 70-76-32-76-70 30-68 76-68z" fill="#f2b56b" stroke="#c9843a" stroke-width="5"/><circle cx="70" cy="62" r="8" fill="#7a4a2a"/><circle cx="122" cy="52" r="7" fill="#7a4a2a"/><circle cx="140" cy="112" r="8" fill="#7a4a2a"/><circle cx="56" cy="126" r="7" fill="#7a4a2a"/><circle cx="100" cy="150" r="6" fill="#7a4a2a"/><path d="M60 40q30-18 66-6" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>${face(100, 96)}`,
  },
  berry: {
    name: "strawberry", hunger: 15,
    svg: `<path d="M100 170C52 150 34 110 40 80c4-22 24-30 40-26 8 2 14 6 20 6s12-4 20-6c16-4 36 4 40 26 6 30-12 70-60 90z" fill="#ff6b81" stroke="#d63f5c" stroke-width="5"/><path d="M74 52c-4-14 8-26 26-22 18-4 30 8 26 22-10-6-18-2-26 2-8-4-16-8-26-2z" fill="#6fcf8f" stroke="#3e9c61" stroke-width="4"/><g fill="#ffe6a8"><ellipse cx="62" cy="90" rx="3" ry="5"/><ellipse cx="138" cy="92" rx="3" ry="5"/><ellipse cx="100" cy="74" rx="3" ry="5"/><ellipse cx="74" cy="132" rx="3" ry="5"/><ellipse cx="126" cy="134" rx="3" ry="5"/></g><path d="M56 78q6-12 20-14" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".6"/>${face(100, 108, 0.9)}`,
  },
  onigiri: {
    name: "rice ball", hunger: 25,
    svg: `<path d="M100 30c14 0 24 8 34 24l36 86c6 16-4 30-22 30H52c-18 0-28-14-22-30l36-86c10-16 20-24 34-24z" fill="#fff" stroke="#d9cfd6" stroke-width="5"/><path d="M58 122h84l14 28c4 10-2 20-14 20H58c-12 0-18-10-14-20z" fill="#3b3a4a"/>${face(100, 92, 0.9)}`,
  },
  icecream: {
    name: "ice cream", hunger: 15,
    svg: `<path d="M62 100h76l-38 76z" fill="#f2c27a" stroke="#c9944a" stroke-width="5" stroke-linejoin="round"/><path d="M76 104l24 56M100 104l-14 52M124 104l-24 56" stroke="#d9a65e" stroke-width="3"/><circle cx="100" cy="80" r="40" fill="#ffc6d6" stroke="#f08fae" stroke-width="5"/><circle cx="70" cy="62" r="24" fill="#c9f0dc" stroke="#7fcfa6" stroke-width="5"/><circle cx="100" cy="36" r="8" fill="#ff5d7e"/><path d="M82 62q6-14 20-16" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".7"/><circle cx="92" cy="86" r="5" fill="#4a3b47"/><circle cx="116" cy="86" r="5" fill="#4a3b47"/><path d="M99 96q5 6 10 0" stroke="#4a3b47" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  },
  pdf: {
    name: "pdf", hunger: 30,
    svg: `<path d="M56 24h62l32 32v108c0 8-6 14-14 14H56c-8 0-14-6-14-14V38c0-8 6-14 14-14z" fill="#fff" stroke="#e8a0b4" stroke-width="5" stroke-linejoin="round"/><path d="M118 24v32h32" fill="#ffd9e3" stroke="#e8a0b4" stroke-width="5" stroke-linejoin="round"/><rect x="58" y="46" width="42" height="7" rx="3.5" fill="#f4b6c8"/><rect x="58" y="62" width="30" height="7" rx="3.5" fill="#f4b6c8"/><rect x="66" y="140" width="68" height="20" rx="10" fill="#ff8fae"/><text x="100" y="155" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="800" font-size="14" fill="#fff">PDF</text>${face(100, 106, 0.85)}`,
  },
};

// bite shapes cut out of the sprite, one more bite each stage
const BITES = [
  [],
  [[160, 64, 40]],
  [[160, 64, 40], [172, 138, 40]],
];

const cache = new Map();
export function snackFrames(key) {
  if (cache.has(key)) return cache.get(key);
  const p = new Promise((resolve, reject) => {
    const sn = SNACKS[key] || SNACKS.cookie;
    const img = new Image();
    img.onload = () => {
      const frames = BITES.map((cuts) => {
        const c = document.createElement("canvas");
        c.width = c.height = 256;
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, 256, 256);
        g.globalCompositeOperation = "destination-out";
        for (const [x, y, r] of cuts) { g.beginPath(); g.arc((x / 200) * 256, (y / 200) * 256, (r / 200) * 256, 0, Math.PI * 2); g.fill(); }
        return c;
      });
      resolve(frames);
    };
    img.onerror = reject;
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="256" height="256">${sn.svg}</svg>`);
  });
  cache.set(key, p);
  return p;
}
