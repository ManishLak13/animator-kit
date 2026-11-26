// "Hacker Gold": timing, shots, cameras and all story state, timed to voice/words.json (frames at 30 fps).
// Camera grammar (2026-11 standard): each shot is a flight; shots change by hard cut unless XFADE lists them; inside a
// shot the camera rests (slow creeping carriers) and only moves in short bursts.
import { KC, key, Key, V3, makeCameraRig, glide, clamp01 } from "./flow/camera";
import { makeTimeline } from "./flow/timeline";
import type { Scene as Scr } from "./screens";
import type { Light, RoomState } from "./room";
import type { KidState } from "./kidroom";
import type { Expr, Prop, Mouth } from "./toon";

export const FPS = 30, TOTAL = 2015;
export { clamp01 };
const ramp = (f: number, a: number, b: number) => clamp01((f - a) / (b - a));
const ease = (f: number, a: number, b: number) => glide(ramp(f, a, b));

// ---------------- places people stand ----------------
export const P = {
  hacker: [0.1, 0.28, -0.42] as V3, partner: [0.66, 0, -0.9] as V3, general: [1.3, 0, -0.55] as V3, door: [2.85, 0, -1.5] as V3,
  kid: [0.1, 0.2, -0.42] as V3,
};

// ---------------- shots ----------------
export type Shot = { id: number; a: number; b: number; place: "room" | "kid"; cInf: number; focus: V3; name: string };
type Def = [a: number, name: string, place: "room" | "kid", cInf: number, focus: V3, keys: (a: number) => Key[]];
const HEAD: V3 = [0.1, 1.42, -0.42], PHEAD: V3 = [0.66, 1.62, -0.9], GHEAD: V3 = [1.3, 1.45, -0.55], SCR: V3 = [-0.42, 1.1, 0.34], KHEAD: V3 = [0.1, 1.12, -0.42], KSCR: V3 = [-0.42, 1.05, 0.34];
/** a resting shot: a slow creep; shots longer than 50 f get one short punch-in burst half-way (a move between rests) */
const endOf = (a: number): number => { const i = DEFS.findIndex((d) => d[0] === a); return i >= 0 && i + 1 < DEFS.length ? DEFS[i + 1][0] : TOTAL; };
const rest = (a: number, pos: V3, look: V3, fov: number, drift = 2, rate = 0.004, roll = 0) => {
  const keys = [key(a, KC(a, pos, look, fov, roll, drift, rate))], b = endOf(Math.max(0, a) === a && DEFS.some((d) => d[0] === a) ? a : a + 6), n = b - a;
  if (n > 50) { const m = a + Math.round(n * 0.5), q = pos.map((v, i) => look[i] + (v - look[i]) * 0.84) as V3; keys.push(key(m, KC(m, q, look, fov, roll + 0.012 * Math.sign(drift), -drift, rate), 8)); }
  return keys;
};
/** over the hacker's shoulder at his screen, then an optional punch-in on a beat */
// framed so the monitor fills the top half and the keyboard and desk fill the caption band (captions sit at 61 %)
const scr = (a: number, drift = 0.8, punch?: number) => [key(a, KC(a, [-0.44, 1.74, -1.02], [-0.36, 0.93, 0.26], 36, 0, drift, 0.003)), ...(punch ? [key(punch, KC(punch, [-0.42, 1.62, -0.8], [-0.37, 0.96, 0.3], 34, 0.03 * Math.sign(drift), drift, 0.003), 10)] : [])];
const kscr = (a: number, drift = 0.8) => rest(a, [-0.44, 1.66, -1.02], [-0.36, 0.88, 0.26], 36, drift, 0.003);
const hackCU = (a: number, drift = 0.8) => rest(a, [0.5, 1.4, 1.5], [0.1, 1.27, -0.42], 32, drift, 0.003);
const partCU = (a: number, drift = 0.8) => rest(a, [1.0, 1.56, 1.2], [0.64, 1.46, -0.9], 32, drift, 0.0018);
const two = (a: number, drift = 1) => rest(a, [0.8, 1.42, 2.6], [0.36, 1.36, -0.6], 40, drift);
const DEFS: Def[] = [
  [0, "flag", "room", 4, HEAD, (a) => [key(a, KC(a, [0.7, 1.75, 1.3], [2.1, 2.2, -2.56], 34, 0, 1, 0.002)), key(26, KC(26, [0.72, 1.4, 2.1], [0.12, 1.26, -0.42], 34, 0, 1.2, 0.003), 26)]],
  [111, "screenBoot", "room", 3, SCR, (a) => scr(a, 0.5)],
  [188, "two", "room", 4, PHEAD, (a) => two(a)],
  [235, "partnerCU", "room", 8, PHEAD, (a) => partCU(a)],
  [313, "hackerCU", "room", 8, HEAD, (a) => hackCU(a, -0.8)],
  [337, "screenKill", "room", 3, SCR, (a) => scr(a, 0.6, 374)],
  [442, "keys", "room", 10, [-0.2, 0.82, 0.04], (a) => rest(a, [0.42, 1.12, -0.06], [-0.2, 0.82, 0.04], 30, -1.5, 0.004)],
  [486, "screenAuto", "room", 3, SCR, (a) => scr(a, -0.6, 548)],
  [613, "screenTwo", "room", 3, SCR, (a) => scr(a, 0.8)],
  [679, "rackTen", "room", 3, [-0.6, 1.15, -2.28], (a) => rest(a, [-1.2, 1.25, -0.1], [-0.6, 1.15, -2.28], 54, 2, 0.003)],
  [706, "wideThousand", "room", 0, [-0.2, 1.2, -2.28], (a) => [key(a, KC(a, [0.7, 1.45, 2.3], [-0.2, 1.2, -2.28], 54, 0, -1, -0.004))]],
  [742, "rackPan", "room", 2, [0, 1.2, -2.28], (a) => [key(a, (f) => { const k = ease(f, a - 4, 796), x = -1.7 + 1.7 * k; return { pos: [x, 1.3, -1.02], look: [x + 0.2, 1.2, -2.28], fov: 62, roll: 0 }; })]],
  [792, "hackerMug", "room", 6, HEAD, (a) => rest(a, [0.72, 1.4, 2.1], [0.12, 1.24, -0.42], 34, 1.2, 0.003)],
  [835, "two2", "room", 4, PHEAD, (a) => two(a, -1)],
  [874, "partnerCU2", "room", 8, PHEAD, (a) => partCU(a, -0.8)],
  [952, "hackerCU2", "room", 8, HEAD, (a) => hackCU(a)],
  [980, "morningWide", "room", 0, HEAD, (a) => rest(a - 6, [2.2, 1.55, 2.75], [-0.5, 1.05, -0.7], 52, 2, 0.002)],
  [1003, "screenMountain", "room", 3, SCR, (a) => scr(a, 0.8)],
  [1049, "two3", "room", 4, PHEAD, (a) => two(a)],
  [1087, "door", "room", 2, GHEAD, (a) => [key(a, KC(a, [0.3, 1.5, 1.7], [2.4, 1.4, -1.3], 44, 0, 0, 0.001)), key(1100, KC(1100, [0.5, 1.5, 1.7], [1.5, 1.45, -0.7], 40, 0, -1, 0.002), 24)]],
  [1127, "rackPOV", "room", 0, [-0.2, 1.2, -2.28], (a) => rest(a, [1.2, 1.5, 1.9], [-0.4, 1.15, -2.28], 56, -2, 0.004)],
  [1183, "generalRed", "room", 8, GHEAD, (a) => rest(a, [1.55, 1.42, 1.75], [1.3, 1.3, -0.55], 32, 0.6, 0.005)],
  [1211, "generalYell", "room", 8, GHEAD, (a) => rest(a, [1.5, 1.4, 1.25], [1.3, 1.31, -0.55], 32, -0.6, 0.004, 0.05)],
  [1284, "turnScreen", "room", 3, SCR, (a) => [key(a, KC(a, [-0.95, 1.3, 2.1], [-0.36, 0.98, 0.3], 34, 0, 1, 0.003)), key(1316, KC(1316, [-0.46, 1.16, 1.05], [-0.42, 1.04, 0.34], 30, 0, 0, 0.012), 18)]],
  [1335, "kidScreen", "kid", 3, KSCR, (a) => [key(a - 6, KC(a - 6, [-0.47, 1.1, -0.35], [-0.42, 1.065, 0.34], 30, 0, 0, -0.001)), key(1348, KC(1348, [-0.44, 1.66, -1.02], [-0.36, 0.88, 0.26], 36, 0, -1.2, 0.002), 30)]],
  [1392, "kidCU", "kid", 8, KHEAD, (a) => rest(a, [0.5, 1.12, 1.6], [0.1, 0.99, -0.42], 32, 0.8, 0.003)],
  [1476, "kidCard", "kid", 6, KHEAD, (a) => rest(a, [0.66, 1.18, 1.9], [0.24, 1.07, -0.42], 34, -1, 0.004)],
  [1521, "kidShop", "kid", 3, KSCR, (a) => kscr(a)],
  [1592, "kidRelief", "kid", 8, KHEAD, (a) => rest(a, [0.5, 1.12, 1.6], [0.1, 0.99, -0.42], 32, -0.8, 0.003)],
  [1647, "click", "kid", 10, [0.42, 0.78, 0.06], (a) => rest(a, [0.98, 1.0, -0.22], [0.42, 0.77, 0.06], 26, 1, 0.006)],
  [1678, "kidWin", "kid", 3, KSCR, (a) => kscr(a, -0.8)],
  [1723, "cash", "room", 6, [0.62, 0.92, 0.36], (a) => rest(a - 6, [1.3, 1.32, 1.35], [0.62, 0.95, 0.36], 34, 1.5, 0.003)],
  [1777, "flagPortraits", "room", 0, [1.2, 2.2, -2.56], (a) => rest(a, [1.25, 1.75, 0.9], [1.9, 2.25, -2.56], 44, -1.5, 0.004)],
  [1840, "generalWatch", "room", 8, GHEAD, (a) => rest(a, [1.55, 1.42, 1.75], [1.3, 1.3, -0.55], 32, 0.6, 0.003)],
  [1894, "generalSit", "room", 5, GHEAD, (a) => [key(a, KC(a, [1.6, 1.4, 2.2], [1.3, 1.28, -0.55], 34, 0, -0.8, 0.002)), key(1900, KC(1900, [1.6, 1.14, 2.2], [1.3, 1.0, -0.55], 34, 0, -0.8, 0.003), 12)]],
  [1961, "generalAsk", "room", 8, [1.3, 1.14, -0.55], (a) => rest(a, [1.52, 1.12, 1.7], [1.3, 1.0, -0.55], 32, 0.6, 0.004)],
];
export const FLIGHTS: Shot[] = DEFS.map((d, i) => ({ id: i + 1, a: d[0], b: i + 1 < DEFS.length ? DEFS[i + 1][0] : TOTAL, place: d[2], cInf: d[3], focus: d[4], name: d[1] }));
const idOf = (name: string) => FLIGHTS.find((s) => s.name === name)!.id;
export const XFADE: Record<number, number> = { [idOf("morningWide")]: 12, [idOf("kidScreen")]: 10, [idOf("cash")]: 10 };
export const KICKS: [number, number][] = [[361, 0.5], [568, 0.4], [1250, 0.9], [1667, 0.6]];
const CAMS: Record<number, Key[]> = {};
DEFS.forEach((d, i) => { CAMS[i + 1] = d[5](d[0]); });
export const timeline = makeTimeline(FLIGHTS, XFADE);
export const rig = makeCameraRig(CAMS, KICKS);

// ---------------- screens ----------------
const fight1 = (f: number): Scr => ({ k: "fight", kill: f < 346 ? 0 : (f - 346) / 15, coins: 3, drop: ramp(f, 378, 424), f });
/** the hacker's own monitor */
export const heroScreen = (f: number): Scr => {
  if (f < 149) return { k: "desk" };
  if (f < 170) return { k: "boot", t: ramp(f, 149, 168) };
  if (f < 442) return fight1(f);
  if (f < 494) return { k: "fight", kill: 2, coins: 3, drop: 1, typed: ramp(f, 455, 478), f };
  if (f < 613) return { k: "fight", kill: f < 551 ? 0 : (f - 551) / 17, coins: 6, drop: ramp(f, 585, 606), auto: true, walk: ramp(f, 494, 532), f };
  if (f < 679) return { k: "grid", n: 2, f, seed: 0, open: f < 628 ? 0 : ramp(f, 628, 640) };
  if (f < 706) return { k: "grid", n: 4, f, seed: 0 };
  if (f < 1003) return { k: "grid", n: 16, f, seed: 0 };
  if (f < 1723) return { k: "mountain", f };
  return { k: "counter", v: counterAt(f), f };
};
export const counterAt = (f: number) => 5 * Math.pow(Math.max(0, f - 1723) / 12, 2.6) + 5;
/** the rack TVs (0-13) and the extra monitors (14-19): null = off */
export const tvScreen = (f: number) => (i: number): Scr | null => {
  if (f < 679) return null;
  if (f < 706) return i < 14 && (i * 5) % 14 < ramp(f, 679, 700) * 10 ? { k: "loop", f, seed: i + 1 } : null;
  const on = f >= 706 + ((i * 7) % 20) * 0.8;
  if (!on) return i < 14 && (i * 5) % 14 < 10 ? { k: "loop", f, seed: i + 1 } : null;
  if (f >= 1723) return { k: "counter", v: counterAt(f) * (0.2 + ((i * 37) % 10) / 12), f };
  return { k: "grid", n: i < 14 ? 9 : 4, f, seed: i + 1 };
};
export const roomState = (f: number): RoomState => ({
  light: (f < 980 ? "night" : "morning") as Light, hero: heroScreen(f), tv: tvScreen(f),
  monYaw: Math.PI * (1 - ease(f, 1298, 1322)), cash: f < 1730 ? 0 : Math.min(90, Math.floor((f - 1730) / 2) + 1), cashT: (i) => f - (1730 + i * 2),
  keys: f >= 452 && f < 480 ? f - 452 : -1, door: 0.8 * ease(f, 1080, 1094),
});
export const kidState = (f: number): KidState => ({
  screen: f < 1521 ? { k: "stuck", f } : f < 1678 ? { k: "shop", f, press: f < 1663 ? 0 : (f - 1663) / 10 } : { k: "win", f, t: ramp(f, 1678, 1716) },
  click: f >= 1663 ? f - 1663 : 0, card: f >= 1476 && f < 1521 ? [P.kid[0] + 0.36, 1.26 + 0.06 * (1 - ease(f, 1476, 1486)), P.kid[2] + 0.06] : null, cardRot: -0.18,
});

// ---------------- the cast ----------------
type Line = { w: number[]; end: number };
const LINES: Record<string, Line[]> = {
  partner: [{ w: [235, 238, 244, 253], end: 266 }, { w: [272, 276, 280, 284, 290, 297], end: 310 }, { w: [874, 883, 892, 899], end: 913 }, { w: [920, 925, 932, 938, 945], end: 955 }],
  hacker: [{ w: [957, 961, 967], end: 978 }],
  general: [{ w: [1211, 1215, 1223, 1231, 1235, 1242, 1250, 1258], end: 1276 }, { w: [1961, 1964, 1970, 1976, 1987, 1995, 1999], end: 2008 }],
};
const SHAPES: Mouth[] = ["grin", "o", "laugh", "smile", "O", "grin"];
/** the mouth for a speaking character at frame f, or null when not in a line */
export const lip = (who: string, f: number): Mouth | null => {
  for (const L of LINES[who] ?? []) {
    if (f < L.w[0] - 1 || f >= L.end) continue;
    let i = 0; while (i + 1 < L.w.length && f >= L.w[i + 1]) i++;
    const t = f - L.w[i];
    if (t < 0) return "dash";
    return SHAPES[(i * 2 + Math.floor(t / 3)) % SHAPES.length];
  }
  return null;
};
export type Act = { pos: V3; expr: Expr; mode: "stand" | "sit" | "march"; prop?: Prop; look?: number; tilt?: number; headTilt?: number; phase?: number; red?: number; blink?: boolean; show: boolean };
const blinkAt = (f: number, seed: number) => ((f + seed * 37) % 97) < 4 || ((f + seed * 53) % 141) < 4;
export const hackerAt = (f: number): Act => {
  let expr: Expr = "stern", prop: Prop | undefined, look = 0;
  if (f >= 95) { expr = "sly"; look = -0.6; }
  if (f >= 313 && f < 337) { expr = "knowing"; look = 0; }
  if (f >= 792 && f < 835) { expr = "smug"; prop = "mug"; look = 0; }
  if (f >= 835 && f < 980) { expr = "smug"; look = f >= 952 ? 0.4 : -0.4; if (f >= 940) prop = "folded"; }
  if (f >= 980 && f < 1087) { expr = "sly"; prop = "folded"; look = -0.5; }
  if (f >= 1087 && f < 1284) { expr = "knowing"; prop = "folded"; look = 0.7; }
  if (f >= 1284 && f < 1335) { expr = "sly"; look = -0.6; }
  if (f >= 1723) { expr = "smug"; prop = "folded"; look = 0.3; }
  return { pos: P.hacker, expr, mode: "sit", prop, look, blink: blinkAt(f, 1), show: true };
};
export const partnerAt = (f: number): Act => {
  let expr: Expr = "puzzled", prop: Prop | undefined, look = -0.7, tilt = 0, dx = 0;
  if (f < 188) expr = "neutral";
  if (f >= 188 && f < 313) { tilt = -0.1 * ease(f, 190, 204); dx = -0.08 * ease(f, 190, 204); if (f >= 235) { prop = "shrug"; look = -0.3; } }
  if (f >= 313 && f < 679) expr = "puzzled";
  if (f >= 679 && f < 835) { expr = "agape"; look = 0; }
  if (f >= 835 && f < 952) { tilt = -0.12 * ease(f, 843, 858); dx = -0.1 * ease(f, 843, 858); expr = "puzzled"; look = -0.5; if (f >= 874) prop = "palm"; }
  if (f >= 952 && f < 980) { expr = "eyeroll"; }
  if (f >= 980 && f < 1087) { expr = f < 1049 ? "sleep" : "puzzled"; look = -0.6; }
  if (f >= 1087 && f < 1335) { expr = "nervous"; look = 0.8; }
  if (f >= 1723) { expr = f < 1840 ? "jawdrop" : "grin"; look = -0.2; }
  return { pos: [P.partner[0] + dx, 0, P.partner[2]], expr, mode: "stand", prop, look, tilt, blink: blinkAt(f, 2), show: true };
};
export const generalAt = (f: number): Act => {
  const show = f >= 1087;
  const k = ease(f, 1087, 1124);
  const pos: V3 = [P.door[0] + (P.general[0] - P.door[0]) * k, 0, P.door[2] + (P.general[2] - P.door[2]) * k];
  let expr: Expr = "stern", prop: Prop | undefined, look = -0.4, mode: Act["mode"] = k < 1 ? "march" : "stand", red = 0;
  if (f >= 1127 && f < 1183) { expr = "shock"; look = -0.6; }
  if (f >= 1183 && f < 1284) { expr = "stern"; red = ease(f, 1186, 1206); look = -0.3; if (f >= 1211) prop = "point"; }
  if (f >= 1284 && f < 1335) { expr = "puzzled"; red = 0.5; look = -0.8; }
  if (f >= 1723 && f < 1840) { expr = "agape"; look = -0.7; }
  if (f >= 1840 && f < 1916) { expr = "jawdrop"; look = -0.7; }
  if (f >= 1916) { expr = f >= 1961 ? "grin" : "sly"; look = -0.4; }
  if (f >= 1900) mode = "sit";
  return { pos, expr, mode, prop, look, phase: (f - 1087) / 15, red, blink: blinkAt(f, 3), show };
};
export const kidAt = (f: number): Act => {
  let expr: Expr = "pained", prop: Prop | undefined, look = -0.5;
  if (f >= 1451 && f < 1476) { expr = "sleep"; look = 0; }
  if (f >= 1476 && f < 1521) { expr = "sly"; prop = ["raise", 1]; look = 0.5; }
  if (f >= 1521 && f < 1592) { expr = "agape"; }
  if (f >= 1592 && f < 1663) { expr = "relief_open"; look = 0; }
  if (f >= 1663) { expr = "laugh"; look = -0.3; }
  return { pos: P.kid, expr, mode: "sit", prop, look, blink: blinkAt(f, 4), show: true };
};

// ---------------- thumbnails (no text): one character big, waist-up, facing the lens, in a rich story setting ----------------
export type Thumb = { name: string; place: "room" | "kid"; tf: number; cInf: number; focus: V3; cam: [V3, V3, number]; only: "hacker" | "general" | "kid"; act: Partial<Act> };
export const THUMBS: Thumb[] = [
  { name: "hacker_wizards", place: "room", tf: 800, cInf: 5, focus: HEAD, cam: [[0.1, 1.38, 1.85], [0.1, 1.22, -0.42], 36], only: "hacker", act: { expr: "cocky", prop: ["thumb", 1], look: 0 } },
  { name: "general_red", place: "room", tf: 1257, cInf: 5, focus: GHEAD, cam: [[1.2, 1.42, 1.55], [1.42, 1.52, -0.55], 40], only: "general", act: { red: 1, look: 0 } },
  { name: "hacker_cash", place: "room", tf: 1800, cInf: 4, focus: HEAD, cam: [[0.22, 1.42, 1.95], [0.22, 1.14, -0.3], 40], only: "hacker", act: { expr: "laugh", prop: "cheer", look: 0 } },
  { name: "kid_card", place: "kid", tf: 1500, cInf: 6, focus: KHEAD, cam: [[0.26, 1.16, 1.75], [0.24, 1.04, -0.42], 36], only: "kid", act: { expr: "grin", look: 0 } },
];
export const THUMB_ID0 = FLIGHTS.length + 1;
THUMBS.forEach((t, i) => { CAMS[THUMB_ID0 + i] = [key(0, () => ({ pos: t.cam[0], look: t.cam[1], fov: t.cam[2], roll: 0 }))]; });
export const THUMB_TL = { flights: [...FLIGHTS, ...THUMBS.map((_, i) => ({ id: THUMB_ID0 + i, a: 0, b: 1 }))], xfade: {} };
