// Each friend lives in its own little world. The scenery is a small hand-drawn SVG (a few KB, no images),
// painted in CSS colour variables so it follows the time of day and dark mode.

const grass = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" class="sc-grass"><path d="M0 0 q-3 -14 -7 -20 M0 0 q1 -17 3 -24 M0 0 q4 -12 9 -17" stroke="var(--sc-g3)" stroke-width="2.4" stroke-linecap="round" fill="none"/></g>`;
const flower = (x, y, c, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})" class="sc-sway"><path d="M0 0 V-24" stroke="var(--sc-g3)" stroke-width="2.4" stroke-linecap="round"/><g transform="translate(0 -28)">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-6.5" rx="4.2" ry="6.2" transform="rotate(${a})" fill="${c}"/>`).join("")}<circle r="3.6" fill="#ffd95e"/></g></g>`;
const clover = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${[0, 90, 180, 270].map((a) => `<circle cx="0" cy="-5" r="4.6" transform="rotate(${a})" fill="var(--sc-g3)"/>`).join("")}</g>`;
const pad = (x, y, w) => `<g transform="translate(${x} ${y})"><ellipse rx="${w}" ry="${w * 0.36}" fill="var(--sc-g2)" stroke="var(--sc-g3)" stroke-width="2"/><path d="M0 0 L${w} ${-w * 0.08}" stroke="var(--sc-water)" stroke-width="3"/></g>`;

export const SCENES = {
  // Mochi: a strawberry hill under a pink sky
  mochi: `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 330 C70 290 150 290 230 318 S350 330 400 300 V400 H0Z" fill="var(--sc-g1)"/>
    <path d="M0 360 C90 330 170 340 250 356 S360 360 400 342 V400 H0Z" fill="var(--sc-g2)"/>
    ${[[60, 372], [170, 384], [300, 376], [355, 390]].map(([x, y], i) => `<g transform="translate(${x} ${y})" class="sc-sway" style="animation-delay:${i * 0.6}s"><path d="M0 -12 C-10 -12 -10 4 0 8 C10 4 10 -12 0 -12Z" fill="#ff6b8e" stroke="#c93a68" stroke-width="2"/><path d="M-5 -13 l5 -4 l5 4" fill="#6fcf7f" stroke="#3f9f55" stroke-width="1.6"/><circle cx="-3" cy="-3" r="1" fill="#ffe8a0"/><circle cx="3" cy="0" r="1" fill="#ffe8a0"/></g>`).join("")}
    <g class="sc-twinkle" fill="#fff3a6" stroke="#f0b429" stroke-width="1.5"><path d="M70 250 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3Z"/><path d="M335 230 l2.5 6.5 l6.5 2.5 l-6.5 2.5 l-2.5 6.5 l-2.5 -6.5 l-6.5 -2.5 l6.5 -2.5Z" style="animation-delay:1.1s"/></g>
  </svg>`,
  // Bun: a clover meadow with flowers and a butterfly
  bun: `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 300 C60 262 150 262 230 292 S350 300 400 268 V400 H0Z" fill="var(--sc-g1)"/>
    <path d="M0 340 C80 312 170 318 260 338 S360 342 400 320 V400 H0Z" fill="var(--sc-g2)"/>
    ${grass(30, 372)}${grass(88, 392, 1.1)}${grass(255, 380)}${grass(372, 384, 1.2)}${grass(150, 396, 0.9)}
    ${clover(60, 360, 1)}${clover(120, 380, 0.8)}${clover(300, 366, 1.1)}${clover(345, 394, 0.8)}
    ${flower(36, 352, "#ff9ec1")}${flower(330, 346, "#ffffff", 1.1)}${flower(372, 372, "#ffb6d0", 0.9)}${flower(205, 384, "#ffe27a", 0.85)}${flower(98, 330, "#ffffff", 0.8)}
    <g class="sc-flutter"><g transform="translate(60 200)"><ellipse cx="-6" cy="-3" rx="8" ry="5.5" fill="#ffb3d1" transform="rotate(-25 -6 -3)" class="sc-wing"/><ellipse cx="6" cy="-3" rx="8" ry="5.5" fill="#ffb3d1" transform="rotate(25 6 -3)" class="sc-wing"/><ellipse cx="0" cy="1" rx="1.6" ry="5" fill="#7a4a63"/></g></g>
  </svg>`,
  // Mimi: a sunny window room with a cushion and a ball of yarn
  mimi: `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 296 H400 V400 H0Z" fill="var(--sc-g1)"/>
    ${[310, 328, 346, 364, 382].map((y) => `<path d="M0 ${y} H400" stroke="var(--sc-g3)" stroke-width="1.3" opacity=".35"/>`).join("")}
    <g transform="translate(34 126)"><rect width="104" height="132" rx="10" fill="var(--sc-win)" stroke="var(--sc-frame)" stroke-width="7"/><path d="M52 0 V132 M0 66 H104" stroke="var(--sc-frame)" stroke-width="5"/><circle cx="26" cy="30" r="9" fill="#fff" opacity=".7"/><circle cx="36" cy="34" r="12" fill="#fff" opacity=".7"/></g>
    <path d="M60 262 L160 262 L340 392 L96 392Z" fill="var(--sc-beam)" opacity=".5" class="sc-beam"/>
    <g transform="translate(318 350)"><ellipse rx="52" ry="22" fill="var(--sc-cush)" stroke="var(--sc-cush2)" stroke-width="3"/><ellipse cy="-6" rx="40" ry="15" fill="var(--sc-cush2)" opacity=".5"/></g>
    <g transform="translate(78 372)"><circle r="17" fill="#ff8aa8" stroke="#c9446a" stroke-width="2.4"/><path d="M-12 -5 q12 -9 24 3 M-14 4 q14 -8 28 2 M-9 11 q10 -6 20 0" stroke="#c9446a" stroke-width="1.8" fill="none"/><path d="M16 4 q22 8 36 -4 t40 4" stroke="#ff8aa8" stroke-width="3" fill="none" stroke-linecap="round"/></g>
    <g transform="translate(360 292)"><path d="M-18 0 H18 L13 34 H-13Z" fill="#e58a5c" stroke="#a85a33" stroke-width="2.4"/>${[-16, 0, 16].map((a) => `<path d="M0 0 C${a * 1.4} -30 ${a * 2} -44 ${a * 2.6} -52" stroke="#3f9f55" stroke-width="9" stroke-linecap="round" fill="none" opacity=".9"/>`).join("")}</g>
    <g class="sc-motes" fill="#fff6c9">${[[120, 226, 2.4], [160, 210, 1.8], [200, 250, 2.2], [100, 280, 1.6], [180, 300, 2]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" style="animation-delay:${i * 0.9}s"/>`).join("")}</g>
  </svg>`,
  // Boo: a moonlit lilac hill with a smiling pumpkin, a floating lantern and twinkling stars
  boo: `<svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g class="sc-twinkle" fill="#fff6c9" stroke="#f0c85a" stroke-width="1.2"><path d="M62 96 l2.4 6 l6 2.4 l-6 2.4 l-2.4 6 l-2.4 -6 l-6 -2.4 l6 -2.4Z"/><path d="M338 70 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2Z" style="animation-delay:1s"/><path d="M290 150 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6Z" style="animation-delay:2s"/><path d="M110 170 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6Z" style="animation-delay:.5s"/></g>
    <path d="M318 44 A26 26 0 1 0 348 88 A21 21 0 1 1 318 44Z" fill="#fff6cf" stroke="#f0d98a" stroke-width="2" stroke-linejoin="round"/>
    <path d="M0 312 C70 280 160 280 240 306 S350 316 400 292 V400 H0Z" fill="var(--sc-g1)"/>
    <path d="M0 356 C90 330 170 338 250 352 S360 356 400 338 V400 H0Z" fill="var(--sc-g2)"/>
    <g class="sc-sway" style="transform-origin:52px 120px"><g transform="translate(52 120)"><path d="M0 -50 V-16" stroke="var(--sc-g3)" stroke-width="2"/><ellipse cy="0" rx="17" ry="20" fill="#ffd27a" stroke="#c98a24" stroke-width="2.4"/><ellipse cy="0" rx="9" ry="20" fill="#ffe7a8" opacity=".75"/><rect x="-7" y="-23" width="14" height="5" rx="2" fill="#c98a24"/><rect x="-5" y="17" width="10" height="5" rx="2" fill="#c98a24"/><circle cy="0" r="30" fill="#ffe7a8" opacity=".25"/></g></g>
    <g transform="translate(262 372)"><ellipse rx="22" ry="17" fill="#ff9a4a" stroke="#c4601c" stroke-width="2.4"/><path d="M-9 -16 q9 -6 18 0" fill="none" stroke="#c4601c" stroke-width="2"/><rect x="-3" y="-24" width="6" height="9" rx="2" fill="#5fae5c" stroke="#3f8a40" stroke-width="1.6"/><path d="M-9 -4 l4 -5 l4 5Z M5 -4 l4 -5 l4 5Z" fill="#fff3b0" stroke="#c4601c" stroke-width="1.2"/><path d="M-10 6 q10 9 20 0" fill="none" stroke="#c4601c" stroke-width="2.2" stroke-linecap="round"/></g>
    ${[28, 52, 372].map((x, i) => `<g transform="translate(${x} ${372 + i * 6})" class="sc-sway" style="animation-delay:${i * 0.5}s"><path d="M-8 0 q8 -20 8 -34 M8 0 q-8 -20 -8 -34" stroke="var(--sc-g3)" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cy="-38" r="6" fill="#d7ccff" stroke="#8f7bff" stroke-width="2"/></g>`).join("")}
    <g class="sc-motes" fill="#e4dcff">${[[120, 226, 2.4], [170, 210, 1.8], [220, 250, 2.2], [90, 290, 1.8], [280, 270, 2]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" style="animation-delay:${i * 1.3}s"/>`).join("")}</g>
  </svg>`,
};
