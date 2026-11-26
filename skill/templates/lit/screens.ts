// Everything shown on a screen in the hacker-gold short: our own pixel art, drawn on a 160 x 120 grid.
import * as THREE from "three";

type G = CanvasRenderingContext2D;
const PX = (g: G, c: string, rects: number[][], ox = 0, oy = 0) => { g.fillStyle = c; for (const [x, y, w, h] of rects) g.fillRect(ox + x, oy + y, w, h); };
const hh = (i: number, s = 0) => { const v = Math.sin((i + s * 17.3) * 127.1) * 43758.5453; return v - Math.floor(v); };

export const wizard = (g: G, x: number, y: number, swing = 0, step = 0) => {
  const b = step ? Math.round(Math.sin(step) * 1) : 0;
  PX(g, "#2f4fc8", [[2, 9, 8, 9], [1, 14, 10, 4]], x, y + b);
  PX(g, "#4a6cf0", [[3, 10, 2, 7]], x, y + b);
  PX(g, "#f3d6b4", [[3, 5, 6, 4]], x, y + b);
  PX(g, "#f4f4f4", [[3, 8, 6, 3], [4, 11, 4, 2]], x, y + b);
  PX(g, "#2f4fc8", [[2, 3, 8, 2], [3, 1, 6, 2], [5, -1, 3, 2], [6, -3, 2, 2]], x, y + b);
  PX(g, "#ffe14a", [[4, 3, 4, 1]], x, y + b);
  PX(g, "#1a1a2a", [[4, 6, 1, 1], [7, 6, 1, 1]], x, y + b);
  if (step) PX(g, "#1a2a70", [[2 + (Math.sin(step) > 0 ? 0 : 3), 18, 3, 2], [7 - (Math.sin(step) > 0 ? 0 : 3), 18, 3, 2]], x, y);
  const sx = x + 11 + Math.round(swing * 5), sy = y + 2 + b + Math.round(swing * 6);
  PX(g, "#8a5a2a", [[0, 0, 1, 14]], sx, sy); PX(g, "#7af0ff", [[-1, -2, 3, 3]], sx, sy);
  if (swing > 0.5) PX(g, "#ffffff", [[3, 4, 5, 1], [5, 2, 1, 5]], sx, sy);
};
export const goblin = (g: G, x: number, y: number, hit = 0, big = 1) => {
  g.save(); g.translate(x, y); g.scale(big, big);
  const c = hit > 0 ? "#ffffff" : "#58b03a";
  PX(g, c, [[2, 4, 8, 7], [0, 5, 2, 2], [10, 5, 2, 2], [3, 11, 2, 4], [7, 11, 2, 4]]);
  PX(g, hit > 0 ? "#ffffff" : "#3f8a2a", [[2, 9, 8, 2]]);
  PX(g, "#e02a2a", [[4, 6, 1, 1], [7, 6, 1, 1]]); PX(g, "#f4f4f4", [[4, 8, 1, 1], [7, 8, 1, 1]]);
  PX(g, "#7a4a1a", [[11, 1, 2, 8]]); PX(g, "#9a9aa8", [[10, 0, 4, 2]]);
  g.restore();
};
export const knight = (g: G, x: number, y: number, gold = false, squash = 0) => {
  const a = gold ? "#ffd83a" : "#aab2c0", d = gold ? "#c98a12" : "#6c7486", o = Math.round(squash * 3);
  PX(g, a, [[3, 3 + o, 6, 5], [2, 8 + o, 8, 7 - o], [3, 15, 2, 4], [7, 15, 2, 4]], x, y);
  PX(g, d, [[3, 6 + o, 6, 1], [2, 12, 8, 1]], x, y); PX(g, "#1a1a2a", [[4, 5 + o, 4, 1]], x, y);
  PX(g, "#e02a2a", [[5, 0 + o, 2, 3]], x, y);
  PX(g, gold ? "#fff3a0" : "#d8dde8", [[11, 2 + o, 1, 12]], x, y); PX(g, d, [[9, 12 + o, 5, 1]], x, y);
};
export const coin = (g: G, x: number, y: number) => { PX(g, "#c98a12", [[0, 1, 5, 3], [1, 0, 3, 5]], x, y); PX(g, "#ffd83a", [[1, 1, 3, 3]], x, y); PX(g, "#fff3a0", [[1, 1, 1, 1]], x, y); };
const heart = (g: G, x: number, y: number, full: boolean) => { PX(g, full ? "#e83a4a" : "#3a3440", [[0, 1, 2, 2], [3, 1, 2, 2], [1, 0, 1, 1], [3, 0, 1, 1], [1, 2, 3, 2], [2, 4, 1, 1]], x, y); };

const field = (g: G, seed: number) => {
  g.fillStyle = "#58c0f0"; g.fillRect(0, 0, 160, 34);
  PX(g, "#ffffff", [[18 + (seed * 31) % 90, 8, 22, 5], [24 + (seed * 31) % 90, 5, 12, 4]]);
  PX(g, "#3f9a4a", [[0, 26, 160, 10]]); PX(g, "#2f7a3a", [[10, 22, 30, 6], [70, 20, 44, 8], [130, 23, 30, 5]]);
  g.fillStyle = "#63c24a"; g.fillRect(0, 34, 160, 86);
  for (let i = 0; i < 46; i++) PX(g, i % 3 ? "#4faa3c" : "#7ad85c", [[0, 0, 2, 1], [1, -1, 1, 1]], Math.floor(hh(i, seed) * 158), 38 + Math.floor(hh(i + 50, seed) * 78));
  PX(g, "#c9a66a", [[0, 84, 160, 12]]); PX(g, "#b08c52", [[0, 95, 160, 2]]);
};
const hud = (g: G, coins: number, auto = false, f = 0) => {
  g.fillStyle = "rgba(20,24,40,0.78)"; g.fillRect(3, 3, 58, 11); coin(g, 6, 6);
  g.fillStyle = "#ffd83a"; for (let i = 0; i < Math.min(11, Math.ceil(coins / 3)); i++) g.fillRect(14 + i * 4, 6, 3, 5);
  if (auto) { g.fillStyle = "rgba(20,24,40,0.78)"; g.fillRect(140, 3, 16, 11); const k = Math.floor(f / 3) % 2; PX(g, "#7af0ff", k ? [[145, 5, 6, 6], [147, 4, 2, 8], [144, 7, 8, 2]] : [[146, 5, 4, 6], [145, 6, 6, 4], [147, 4, 2, 8], [144, 7, 8, 2]]); }
};

export type Scene =
  | { k: "desk" }                                   // an idle desktop
  | { k: "boot"; t: number }                        // the game opening: 0..1
  | { k: "fight"; kill: number; coins: number; drop: number; auto?: boolean; walk?: number; typed?: number; f: number } // kill 0..1 (goblin dies at 1), drop 0..1 coins falling
  | { k: "loop"; f: number; seed: number; coins?: number }  // a bot farming on its own
  | { k: "grid"; n: number; f: number; seed: number; open?: number }
  | { k: "mountain"; f: number }
  | { k: "stuck"; f: number }
  | { k: "shop"; f: number; press: number }
  | { k: "win"; f: number; t: number }
  | { k: "counter"; v: number; f: number };

const loop = (g: G, f: number, seed: number, coins = 3) => {
  field(g, seed);
  const cyc = (f + seed * 11) % 40, swing = cyc < 8 ? Math.sin((cyc / 8) * Math.PI) : 0, hit = cyc >= 3 && cyc < 7 ? 1 : 0, gone = cyc >= 7 && cyc < 22;
  wizard(g, 46, 62, swing, cyc >= 8 ? f * 0.8 : 0);
  if (!gone) goblin(g, 78 + (cyc >= 22 ? Math.round((40 - cyc) * 2.5) : 0), 66, hit);
  const n = coins + Math.floor((f + seed * 11) / 40) % 6;
  for (let i = 0; i < n; i++) coin(g, 98 + (i % 6) * 8 + Math.floor(hh(i + 9, seed) * 3), 86 - Math.floor(i / 6) * 6 - Math.floor(hh(i + 20, seed) * 3));
  hud(g, n * 3, true, f);
};
const digits = (g: G, s: string, x: number, y: number, k: number, col: string) => {
  const SEG: Record<string, number[][]> = { // 3 x 5 cells
    "0": [[0, 0, 3, 1], [0, 4, 3, 1], [0, 0, 1, 5], [2, 0, 1, 5]], "1": [[1, 0, 1, 5], [0, 1, 1, 1], [0, 4, 3, 1]], "2": [[0, 0, 3, 1], [2, 1, 1, 1], [0, 2, 3, 1], [0, 3, 1, 1], [0, 4, 3, 1]],
    "3": [[0, 0, 3, 1], [2, 0, 1, 5], [0, 2, 3, 1], [0, 4, 3, 1]], "4": [[0, 0, 1, 3], [2, 0, 1, 5], [0, 2, 3, 1]], "5": [[0, 0, 3, 1], [0, 1, 1, 1], [0, 2, 3, 1], [2, 3, 1, 1], [0, 4, 3, 1]],
    "6": [[0, 0, 3, 1], [0, 0, 1, 5], [0, 2, 3, 1], [2, 2, 1, 3], [0, 4, 3, 1]], "7": [[0, 0, 3, 1], [2, 0, 1, 5]], "8": [[0, 0, 3, 1], [0, 2, 3, 1], [0, 4, 3, 1], [0, 0, 1, 5], [2, 0, 1, 5]],
    "9": [[0, 0, 3, 1], [0, 0, 1, 3], [0, 2, 3, 1], [2, 0, 1, 5], [0, 4, 3, 1]], ",": [[1, 4, 1, 2]], "$": [[0, 0, 3, 1], [0, 1, 1, 1], [0, 2, 3, 1], [2, 3, 1, 1], [0, 4, 3, 1], [1, -1, 1, 7]],
  };
  let cx = x; g.fillStyle = col;
  for (const ch of s) { for (const [a, b, w, h] of SEG[ch] ?? []) g.fillRect(cx + a * k, y + b * k, w * k, h * k); cx += (ch === "," ? 3 : 4) * k; }
};

/** draws one scene into a 160 x 120 area (the caller sets the transform) */
export const drawScene = (g: G, s: Scene) => {
  g.imageSmoothingEnabled = false;
  switch (s.k) {
    case "desk": {
      g.fillStyle = "#1c3a5a"; g.fillRect(0, 0, 160, 120); PX(g, "#16304c", [[0, 108, 160, 12]]); PX(g, "#3fa04a", [[3, 110, 16, 8]]);
      for (let i = 0; i < 5; i++) { PX(g, ["#e8c04a", "#d8d8e0", "#58a8e8", "#e8e8e8", "#c05a3a"][i], [[8, 8 + i * 18, 10, 9]]); PX(g, "#c8d4e0", [[6, 19 + i * 18, 14, 2]]); }
      PX(g, "#2f4fc8", [[72, 44, 16, 14]]); PX(g, "#ffe14a", [[78, 40, 4, 4]]); PX(g, "#c8d4e0", [[68, 61, 24, 2]]);
      break; }
    case "boot": {
      g.fillStyle = "#0a0a14"; g.fillRect(0, 0, 160, 120);
      const r = Math.round(s.t * 100);
      g.save(); g.beginPath(); g.rect(80 - r, 60 - r * 0.75, r * 2, r * 1.5); g.clip(); field(g, 0); wizard(g, 46, 62); hud(g, 0); g.restore();
      break; }
    case "fight": {
      field(g, 0);
      const sw = s.kill > 0 && s.kill < 1 ? Math.sin(Math.min(1, s.kill * 1.4) * Math.PI) : 0;
      const wx = 46 + Math.round((s.walk ?? 0) * 14);
      wizard(g, wx, 62, sw, s.walk && s.walk < 1 ? s.f * 0.9 : 0);
      if (s.kill < 1) goblin(g, 78 + Math.round((s.walk ?? 0) * 14), 66, s.kill > 0.45 ? 1 : 0);
      else if (s.kill < 1.3) PX(g, "#ffffff", [[80, 68, 3, 3], [88, 64, 4, 4], [84, 74, 3, 3], [92, 72, 2, 2]]);
      const base = s.coins - 3;
      for (let i = 0; i < Math.max(0, base); i++) coin(g, 100 + (i % 6) * 8, 87 - Math.floor(i / 6) * 6);
      if (s.kill >= 1) for (let i = 0; i < 3; i++) {
        const t = Math.max(0, Math.min(1, s.drop * 1.8 - i * 0.3)), by = t < 1 ? -Math.abs(Math.sin(t * Math.PI * 2)) * 10 * (1 - t) : 0;
        if (s.drop * 1.8 - i * 0.3 > 0) coin(g, 100 + ((Math.max(0, base) + i) % 6) * 8, 87 - Math.floor((Math.max(0, base) + i) / 6) * 6 + Math.round(by) - Math.round((1 - t) * 26));
      }
      hud(g, s.kill >= 1 ? s.coins : Math.max(0, base), s.auto, s.f);
      if (s.typed !== undefined) { g.fillStyle = "rgba(8,10,20,0.9)"; g.fillRect(4, 102, 152, 13); PX(g, "#58ff7a", [[8, 106, 3, 5], [12, 108, 3, 1]]); for (let i = 0; i < Math.floor(s.typed * 24); i++) PX(g, "#58ff7a", [[18 + i * 5 + (i % 5 === 4 ? 1 : 0), 106, i % 5 === 4 ? 1 : 4, 5]]); if (Math.floor(s.f / 6) % 2) PX(g, "#58ff7a", [[18 + Math.floor(s.typed * 24) * 5, 106, 3, 5]]); }
      break; }
    case "loop": loop(g, s.f, s.seed, s.coins); break;
    case "grid": {
      const c = Math.ceil(Math.sqrt(s.n)), r = Math.ceil(s.n / c);
      g.fillStyle = "#101420"; g.fillRect(0, 0, 160, 120);
      for (let i = 0; i < s.n; i++) {
        const k = i === s.n - 1 && s.open !== undefined ? Math.max(0.05, s.open) : 1;
        g.save(); g.translate((i % c) * (160 / c) + 1 + (160 / c) * (1 - k) / 2, Math.floor(i / c) * (120 / r) + 1 + (120 / r) * (1 - k) / 2); g.scale((1 / c - 2 / 160) * k, (1 / r - 2 / 120) * k);
        loop(g, s.f, s.seed * 7 + i * 3 + 1); g.restore();
      }
      break; }
    case "mountain": {
      g.fillStyle = "#58c0f0"; g.fillRect(0, 0, 160, 120); PX(g, "#63c24a", [[0, 100, 160, 20]]);
      for (let row = 0; row < 16; row++) for (let i = 0; i <= row; i++) coin(g, 77 - row * 4 + i * 8 + (hh(row * 31 + i) > 0.5 ? 1 : 0), 24 + row * 5);
      wizard(g, 73, 3, 0, 0);
      for (let i = 0; i < 9; i++) if ((Math.floor(s.f / 4) + i) % 3 === 0) PX(g, "#ffffff", [[1, 0, 1, 3], [0, 1, 3, 1]], 30 + Math.floor(hh(i, 5) * 100), 30 + Math.floor(hh(i, 9) * 70));
      hud(g, 99);
      break; }
    case "stuck": {
      field(g, 3);
      const bonk = Math.floor(s.f / 9) % 2;
      knight(g, 52, 64, false, bonk); goblin(g, 70, 44 - bonk * 4, 0, 2.4);
      if (bonk) PX(g, "#ffffff", [[50, 58, 3, 1], [62, 56, 3, 1], [56, 54, 1, 3]]);
      g.fillStyle = "rgba(20,24,40,0.78)"; g.fillRect(3, 3, 30, 11); heart(g, 6, 6, true); heart(g, 14, 6, false); heart(g, 22, 6, false);
      break; }
    case "shop": {
      g.fillStyle = "#241a3a"; g.fillRect(0, 0, 160, 120); PX(g, "#3a2c5a", [[14, 12, 132, 96]]); PX(g, "#f4e6c0", [[18, 16, 124, 88]]);
      PX(g, "#8a5a2a", [[40, 44, 34, 30]]); PX(g, "#6a4018", [[46, 38, 22, 8]]); PX(g, "#c9a66a", [[44, 48, 26, 3]]);   // a sack
      for (let i = 0; i < 7; i++) coin(g, 42 + i * 4 + (i % 2), 34 - (i % 3) * 3);
      PX(g, "#2f9a4a", [[90, 30, 40, 18]]); PX(g, "#1f7a3a", [[90, 30, 40, 2], [90, 46, 40, 2]]); digits(g, "$5", 100, 34, 2, "#eaffea");
      const p = s.press > 0 ? 2 : 0;
      PX(g, "#c98a12", [[86, 62 + p, 48, 20 - p]]); PX(g, p ? "#e8b020" : "#ffd83a", [[88, 62 + p, 44, 16]]); coin(g, 96, 68 + p); PX(g, "#7a4a08", [[106, 68 + p, 2, 6], [108, 70 + p, 6, 2], [112, 68 + p, 2, 6], [118, 68 + p, 2, 6], [122, 68 + p, 2, 6]]);
      const cx = 118 + Math.round(Math.sin(s.f * 0.08) * 2), cy = 82 - (s.press > 0 ? 4 : 0);
      PX(g, "#101018", [[0, 0, 2, 9], [2, 2, 2, 2], [4, 4, 2, 2], [2, 6, 3, 2]], cx, cy); PX(g, "#ffffff", [[0, 1, 1, 6], [1, 2, 1, 4], [2, 3, 1, 2]], cx + 0.5, cy);
      if (s.press > 0 && s.press < 1) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - s.press)})`; g.fillRect(0, 0, 160, 120); }
      break; }
    case "win": {
      field(g, 3);
      knight(g, 52, 64, true); if (s.t < 0.55) goblin(g, 70, 44, s.t > 0.35 ? 1 : 0, 2.4); else PX(g, "#ffffff", [[76, 52, 4, 4], [92, 46, 5, 5], [84, 66, 4, 4], [100, 60, 3, 3], [70, 62, 3, 3]]);
      for (let i = 0; i < 14; i++) { const y = ((s.f * 2.2 + hh(i, 2) * 120) % 120); coin(g, Math.floor(hh(i, 4) * 150), Math.floor(y)); }
      g.fillStyle = "rgba(20,24,40,0.78)"; g.fillRect(3, 3, 30, 11); heart(g, 6, 6, true); heart(g, 14, 6, true); heart(g, 22, 6, true);
      break; }
    case "counter": {
      g.fillStyle = "#06120a"; g.fillRect(0, 0, 160, 120);
      for (let i = 0; i < 12; i++) PX(g, "#0e2a16", [[0, i * 10, 160, 1]]);
      const txt = "$" + Math.floor(s.v).toLocaleString("en-US");
      const k = txt.length > 9 ? 3 : 4; digits(g, txt, 80 - (txt.length * 4 * k) / 2, 30, k, "#58ff7a");
      g.strokeStyle = "#58ff7a"; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i <= 30; i++) { const x = 12 + i * 4.5, y = 108 - Math.pow(i / 30, 2.2) * 44 * Math.min(1, s.v / 4e5 + 0.2) - hh(i, 7) * 4; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      break; }
  }
};

export type Screen = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; g: G; draw: (s: Scene) => void };
export const makeScreen = (scale = 2): Screen => {
  const cv = document.createElement("canvas"); cv.width = 160 * scale; cv.height = 120 * scale;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const g = cv.getContext("2d")!;
  let last = "";
  return { cv, tex, g, draw: (s) => { const key = JSON.stringify(s); if (key === last) return; last = key; g.setTransform(scale, 0, 0, scale, 0, 0); drawScene(g, s); tex.needsUpdate = true; } };
};
