// Drifting flow camera (animated-story-shorts skill, references/CAMERA_FLOW.md 4a-4b). Tested on the flowtest sandbox,
// 2026-11-08.
//
// A short is a list of FLIGHTS (3-8 s, one per place). Each flight has camera KEYS, one per voice beat, on the word.
// Each key is a framing function f => {pos, look, fov, roll}. The camera glides from the current framing into the
// next key over `dur` frames (6-14 f snaps, 18-30 f reveals, at least 24 f for big moves in a room).
// Between keys the framing is a CARRIER (KC): it keeps dollying in and orbiting sideways, so the camera never stops.
//
// Usage:
//   const CAMS: Record<number, Key[]> = {
//     1: [key(0, KC(0, [0, 1.6, -6], [0, 1.2, 0], 40)), key(36, KC(36, [2, 1.1, -3], [0, 1.3, 0], 46, 0.05, -5), 10)],
//   };
//   export const rig = makeCameraRig(CAMS, [[120, 0.8]]);   // kicks: [frame, strength]
//   rig.camAt(flightId, f)    the camera for this frame (with impact kicks), for world.update
//   rig.camBase(flightId, f)  the same path without kicks, for the motion blur's previous camera and the flight sun
//   rig.cutBetween(id, f0, f1) true when a hard-cut key sits in (f0, f1] (the blur turns off across it)
// placeCamera(threeCam, cam) builds a three.js camera from a Cam. Use it for EVERY camera that must match the render
// camera (render, previous-frame blur camera, culling camera), so they can't drift apart.
//
// Hard cuts are an option, used only when the user asks for "hard cuts": give a key `cut: true` (use cutKey) and it
// replaces the framing on its frame instead of gliding.
import * as THREE from "three";

export const FPS = 30;
export type V3 = [number, number, number];
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
/** a framing: pos and look are required; fov defaults to 40, roll to 0 (radians) */
export type Framing = Partial<Cam> & { pos: V3; look: V3 };
/** one camera key: from frame f, glide into framing s over dur frames (default 12); cut: true snaps instead */
export type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Framing };

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** smootherstep, the glide curve (symmetric ease in/out, ~6 f each side on a 12 f glide) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
export const add = (a: V3, x: number, y: number, z: number): V3 => [a[0] + x, a[1] + y, a[2] + z];

const full = (c: Framing): Cam => ({ fov: 40, roll: 0, ...c });
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});

/** a gliding key (the flow default). dur: 6-14 f snaps, 18-30 f reveals, >= 24 f for a big move inside a room. */
export const key = (f: number, s: (f: number) => Framing, dur?: number): Key => ({ f, s, dur });
/** a hard-cut key: only in "hard cuts" mode, or for a hidden cut (foreground wipe, push-through) */
export const cutKey = (f: number, s: (f: number) => Framing): Key => ({ f, s, cut: true });

/** evaluates a flight's keys at frame f (f may be fractional: the motion blur reads f - 0.5) */
export const runKeys = (keys: Key[], f: number): Cam => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 12)));
  }
  return cur;
};

/**
 * KC, the flow CARRIER: a framing that never stops.
 * - dollies toward `look` at `rate` per frame (0.004-0.008; ~0.012 on a punch word). Time is signed, so it is already
 *   moving BEFORE f0. That is what an incoming dissolve needs: start the incoming carrier at `a - n/2` or earlier.
 * - orbits the look point sideways at `drift` px/f at 720x1280 (negative = the other way). Use 4-12 outdoors and at most
 *   4 indoors: in a 7 m room every metre is huge on screen.
 * fov in degrees, roll in radians (0.04-0.08 on comic beats).
 */
export const KC = (f0: number, pos: V3, look: V3, fov = 40, roll = 0, drift = 6, rate = 0.006) => (f: number): Framing => {
  const x = f - f0, k = Math.exp(-rate * x);
  const dx = pos[0] - look[0], dz = pos[2] - look[2], r = Math.hypot(dx, dz) || 1;
  const wM = 2 * Math.tan((fov * Math.PI) / 360) * Math.hypot(dx, pos[1] - look[1], dz) * (1080 / 1920); // frame width in m at the look point
  const ang = Math.atan2(dx, dz) + ((drift / 720) * wM / r) * x;
  return { pos: [look[0] + Math.sin(ang) * r * k, look[1] + (pos[1] - look[1]) * k, look[2] + Math.cos(ang) * r * k], look, fov, roll };
};

/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (5 f soft edges) for the first n frames */
export const pushK = (f: number, f0: number, rate: number, punch = 0, n = 14) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 5, (n - i - 0.5) / 5));
  return Math.exp(-s);
};
/** K, a push-in hold with no sideways drift. Hard-cuts mode only: in flow, use KC so nothing ever settles. */
export const K = (f0: number, pos: V3, look: V3, fov = 40, roll = 0, rate = 0.004, punch = 0, n = 14) => (f: number): Framing => {
  const k = pushK(f, f0, rate, punch, n);
  return { pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, fov, roll };
};

/** impact flip-shake: [frame, strength] pairs; flips sign every frame and decays over 7 f. Never fed to the blur. */
export const makeKicks = (kicks: [number, number][]) => (f: number) => {
  let s = 0;
  for (const [f0, g] of kicks) {
    const n = Math.floor(f - f0 + 1e-6);
    if (n >= 0 && n < 7) s += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return s;
};
const applyKick = (cc: Cam, s: number): Cam => {
  if (!s) return cc;
  const d: V3 = [cc.look[0] - cc.pos[0], cc.look[1] - cc.pos[1], cc.look[2] - cc.pos[2]];
  const L = Math.hypot(...d), hz = Math.hypot(d[0], d[2]) || 1;
  const mm = (3 / 640) * Math.tan((cc.fov * Math.PI) / 360) * L * s;
  return { ...cc, look: [cc.look[0] - (d[2] / hz) * mm, cc.look[1] + 0.6 * mm, cc.look[2] + (d[0] / hz) * mm], roll: cc.roll + s * 0.004 };
};

export type CameraRig = {
  camAt: (id: number, f: number) => Cam;
  camBase: (id: number, f: number) => Cam;
  cutBetween: (id: number, f0: number, f1: number) => boolean;
  /** frame at which the current key's glide has finished (pick billboard views per key, not per frame) */
  keyEnd: (id: number, f: number) => number;
};
/** bundles a short's camera keys (by flight id) and impact kicks into the functions everything else reads */
export const makeCameraRig = (cams: Record<number, Key[]>, kicks: [number, number][] = []): CameraRig => {
  const kickAt = makeKicks(kicks);
  const keysOf = (id: number) => { const k = cams[id]; if (!k?.length) throw new Error(`no camera keys for flight ${id}`); return k; };
  return {
    camBase: (id, f) => runKeys(keysOf(id), f),
    camAt: (id, f) => applyKick(runKeys(keysOf(id), f), kickAt(f)),
    cutBetween: (id, f0, f1) => keysOf(id).some((k) => k.cut && k.f > f0 && k.f <= f1),
    keyEnd: (id, f) => { let e = 0; for (const k of keysOf(id)) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 12); return Math.max(f, e); },
  };
};

/** near/far stay constant: the ink, lens and blur passes read depth with the near/far they were built with */
export const NEAR = 0.2, FAR = 1500;
/** places a three.js camera from a Cam: pos, up, lookAt, roll, fov, constant near/far, matrices updated */
export const placeCamera = (cam: THREE.PerspectiveCamera, c: Cam, aspect = 1080 / 1920) => {
  cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
  cam.fov = c.fov; cam.aspect = aspect; cam.near = NEAR; cam.far = FAR;
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  return cam;
};
