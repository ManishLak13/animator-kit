// The hacker room (2026-11 lit look): a drab two-tone office at night and in the morning. Desk with a CRT, keyboard and
// lamp, a rack of old televisions on the back wall, more monitors stacked by the window, portraits, a flag, a door.
// Everything is metres; the camera lives on the +z side looking toward -z. All state comes in through update().
import * as THREE from "three";
import { Kit, pbr, flat, prop, at, slab, rbox, tube, lightCone, lightShaft, dust } from "./pbr/kit";
import { Scene as Scr, Screen, makeScreen } from "./screens";

export const ROOM = { x0: -3.2, x1: 3.2, z0: -2.6, z1: 3.2, h: 2.9, dado: 1.1 };
export const DESK = { x: 0, z: 0.3, top: 0.79 };
export const MON = { x: -0.42, z: 0.34 };          // the hero CRT on the desk; yaw PI = screen toward -z (the hacker)
export const KEYB: [number, number, number] = [-0.2, DESK.top, 0.04]; // in front of the monitor so both share a portrait frame
export const SEAT: [number, number, number] = [0.1, 0, -0.42]; // the hacker's chair
export const RACK = { x: -0.2, z: -2.28, w: 3.3, levels: [0.42, 1.0, 1.58] };
export const DOOR = { z: -1.55, w: 0.95, h: 2.05 };
export const STOOL: [number, number, number] = [1.3, 0, -0.6];
export const CASH: [number, number, number] = [0.62, DESK.top, 0.36];
export type Light = "night" | "morning";
export type RoomState = {
  light: Light; hero: Scr; tv: (i: number) => Scr | null; monYaw: number; cash: number; cashT: (i: number) => number;
  keys: number;   // typing: frames since typing started (-1 = idle); keys dip in turn
  door: number;   // 0 shut .. 1 open
};

export const TEX = ["old_linoleum_flooring_01", "painted_plaster_wall", "plastered_wall_04", "beige_wall_001", "metal_plate", "plywood", "laminate_floor_02", "dirty_carpet"];
export const MODELS = ["metal_office_desk", "SchoolChair_01", "desk_lamp_arm_01", "Television_01", "television_02", "hanging_industrial_lamp",
  "cardboard_box_01", "metal_trash_can", "wall_clock", "security_camera_01", "ceiling_fan", "binder_notebook", "stationery_supplies", "drawer_cabinet",
  "vintage_radio_transceiver", "potted_plant_01", "fancy_picture_frame_01", "power_box_01", "tea_set_01", "cigarette_pack", "metal_stool_01", "utility_box_01",
  "old_bed_frame", "throw_pillows_01", "wooden_bookshelf_worn", "book_encyclopedia_set_01", "gaming_console", "gamepad", "alarm_clock_01", "plastic_monobloc_chair_01", "side_table_01"];

// ---------------- props shared with the kid's room ----------------
export const BEIGE = "#cfc6ad", BEIGE_D = "#b3aa90";
/** a chunky CRT monitor, screen facing +z, base on the origin */
export const crt = (w = 0.44, shellCol = BEIGE, res = 2) => {
  const g = new THREE.Group(), h = w * 0.86, d = w * 0.95;
  const shell = flat(shellCol, 0.55), dark = flat("#2a2a2c", 0.5);
  const front = rbox(w, h, 0.1, shell, 0.018); front.position.set(0, 0.07 + h / 2, d / 2 - 0.05);
  const back = rbox(w * 0.9, h * 0.88, d * 0.5, shell, 0.04); back.position.set(0, 0.07 + h / 2, 0.02);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.26, w * 0.52, d * 0.5, 4, 1), shell);
  cone.rotation.x = -Math.PI / 2; cone.rotateY(Math.PI / 4);
  cone.scale.set(1, 1, 0.86); cone.position.set(0, 0.07 + h / 2, -d * 0.36); cone.castShadow = true; cone.receiveShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.06, 20), shell); neck.position.set(0, 0.04, 0); neck.castShadow = true;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 28), shell); foot.position.set(0, 0.01, 0); foot.castShadow = true; foot.receiveShadow = true;
  const bezel = rbox(w * 0.84, h * 0.76, 0.02, dark, 0.012); bezel.position.set(0, 0.07 + h * 0.54, d / 2 - 0.004);
  const S = makeScreen(res);
  const smat = new THREE.MeshBasicMaterial({ map: S.tex, color: new THREE.Color(1.25, 1.25, 1.25) });
  const sg = new THREE.PlaneGeometry(w * 0.78, h * 0.7, 8, 8);
  const p = sg.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.004 * ((p.getX(i) / (w * 0.39)) ** 2 + (p.getY(i) / (h * 0.35)) ** 2));
  const screen = new THREE.Mesh(sg, smat); screen.position.set(0, 0.07 + h * 0.54, d / 2 + 0.012);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.006, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3, 0.6) })); led.position.set(w * 0.36, 0.07 + h * 0.09, d / 2 + 0.002);
  for (let i = 0; i < 6; i++) { const v = rbox(w * 0.5, 0.006, 0.016, dark, 0.002); v.position.set(0, 0.07 + h * 0.94 + 0.002, -0.06 + i * 0.03); g.add(v); }
  g.add(front, back, cone, neck, foot, bezel, screen, led);
  return { g, S, smat };
};
export const keyboard = (col = BEIGE, keyCol = BEIGE_D) => {
  const g = new THREE.Group();
  const base = rbox(0.46, 0.022, 0.17, flat(col, 0.6), 0.008); base.position.y = 0.011; g.add(base);
  const keys = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0235, 0.012, 0.0235), flat(keyCol, 0.65), 15 * 5 + 1); keys.castShadow = true; keys.receiveShadow = true;
  const P: [number, number, number][] = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) { if (r === 4 && c > 3 && c < 10) continue; P.push([-0.2 + c * 0.0285 + (r % 2) * 0.006, 0.028, -0.062 + r * 0.0285]); }
  const m = new THREE.Matrix4();
  const press = (t: number) => {
    P.forEach((p, i) => { const on = t >= 0 && Math.floor(t / 2) % P.length === (i * 37) % P.length; m.makeTranslation(p[0], p[1] - (on ? 0.006 : 0), p[2]); keys.setMatrixAt(i, m); });
    m.makeScale(6.2, 1, 1).setPosition(0.0, 0.028, 0.052); keys.setMatrixAt(P.length, m); keys.count = P.length + 1; keys.instanceMatrix.needsUpdate = true;
  };
  press(-1); g.add(keys);
  return { g, press };
};
export const mouse = (col = BEIGE) => {
  const g = new THREE.Group();
  const b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), flat(col, 0.5)); b.scale.set(1, 0.75, 1.6); b.castShadow = true; g.add(b);
  const btn = rbox(0.024, 0.006, 0.03, flat(col === BEIGE ? BEIGE_D : "#3a3a40", 0.5), 0.002); btn.position.set(-0.014, 0.021, -0.026); btn.rotation.x = -0.35; g.add(btn);
  g.add(tube([[0, 0.008, -0.05], [0.02, 0.006, -0.12], [-0.03, 0.005, -0.2], [-0.12, 0.005, -0.3]], 0.0035, flat("#d8d0bc", 0.6)));
  return { g, btn };
};
export const canvasTex = (w: number, h: number, fn: (g: CanvasRenderingContext2D) => void) => { const cv = document.createElement("canvas"); cv.width = w; cv.height = h; fn(cv.getContext("2d")!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const portrait = (seed: number) => canvasTex(360, 460, (g) => {
  const bg = g.createLinearGradient(0, 0, 0, 460); bg.addColorStop(0, seed ? "#b9b29a" : "#a9b3ae"); bg.addColorStop(1, seed ? "#8f8870" : "#7f8d88"); g.fillStyle = bg; g.fillRect(0, 0, 360, 460);
  g.fillStyle = seed ? "#3a4038" : "#2c2f36"; g.beginPath(); g.moveTo(40, 460); g.quadraticCurveTo(60, 300, 180, 290); g.quadraticCurveTo(300, 300, 320, 460); g.fill();
  g.fillStyle = "#f0d6b6"; g.beginPath(); g.ellipse(180, 190, 92, 104, 0, 0, 6.3); g.fill(); g.lineWidth = 9; g.strokeStyle = "#241726"; g.stroke();
  g.fillStyle = "#1c1418"; g.beginPath(); if (seed) g.ellipse(180, 112, 92, 46, 0, Math.PI, 0); else { g.moveTo(88, 150); g.quadraticCurveTo(110, 70, 200, 78); g.quadraticCurveTo(270, 84, 272, 150); g.quadraticCurveTo(200, 112, 88, 150); } g.fill();
  g.fillStyle = "#241726"; g.beginPath(); g.arc(148, 196, 9, 0, 6.3); g.arc(212, 196, 9, 0, 6.3); g.fill();
  g.lineCap = "round"; g.lineWidth = 8; g.beginPath(); g.moveTo(126, 168); g.lineTo(164, 176); g.moveTo(234, 168); g.lineTo(196, 176); g.stroke();
  g.beginPath(); g.moveTo(152, 248); g.lineTo(208, 248); g.stroke();
  if (seed) { g.lineWidth = 6; g.strokeRect(124, 180, 46, 34); g.strokeRect(190, 180, 46, 34); g.beginPath(); g.moveTo(170, 194); g.lineTo(190, 194); g.stroke(); }
});
const flagTex = () => canvasTex(720, 360, (g) => {
  g.fillStyle = "#024fa2"; g.fillRect(0, 0, 720, 360); g.fillStyle = "#ffffff"; g.fillRect(0, 60, 720, 240); g.fillStyle = "#ed1c27"; g.fillRect(0, 70, 720, 220);
  g.fillStyle = "#ffffff"; g.beginPath(); g.arc(240, 180, 80, 0, 6.3); g.fill();
  g.fillStyle = "#ed1c27"; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 30 : 77; g.lineTo(240 + Math.cos(a) * r, 180 + Math.sin(a) * r); }
  g.fill();
});
const billTex = () => canvasTex(256, 112, (g) => {
  g.fillStyle = "#a8d49a"; g.fillRect(0, 0, 256, 112); g.strokeStyle = "#3f7a48"; g.lineWidth = 6; g.strokeRect(8, 8, 240, 96);
  g.fillStyle = "#3f7a48"; g.beginPath(); g.ellipse(128, 56, 30, 36, 0, 0, 6.3); g.fill();
  g.fillStyle = "#d8f0c8"; g.font = "bold 50px Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", 128, 58);
  g.fillStyle = "#3f7a48"; g.font = "bold 26px Arial"; for (const [x, y] of [[30, 28], [226, 28], [30, 86], [226, 86]]) g.fillText("$", x, y);
  g.fillStyle = "#f4ecd8"; g.fillRect(104, 0, 48, 112); g.fillStyle = "#d8473b"; g.fillRect(104, 0, 48, 10); g.fillRect(104, 102, 48, 10);
});

export class Room {
  group = new THREE.Group();
  private lamp: THREE.SpotLight; private deskLamp: THREE.SpotLight; private glow: THREE.PointLight; private rackGlow: THREE.PointLight;
  private win: THREE.DirectionalLight; private hemi: THREE.HemisphereLight;
  private cone: THREE.Mesh; private cone2: THREE.Mesh; private shaft: THREE.Mesh; private motes: ReturnType<typeof dust>; private lampMotes: ReturnType<typeof dust>;
  private sky: THREE.MeshBasicMaterial; private bulb: THREE.MeshBasicMaterial; private bulb2: THREE.MeshBasicMaterial;
  private hero: ReturnType<typeof crt>; private tvs: { S: Screen; mat: THREE.MeshBasicMaterial }[] = [];
  private kb: ReturnType<typeof keyboard>; private cash: THREE.InstancedMesh; private leaf: THREE.Group;
  constructor(kit: Kit) {
    const G = this.group, R = ROOM, W = R.x1 - R.x0, D = R.z1 - R.z0;
    const wallLo = () => pbr(kit, "painted_plaster_wall", { color: "#6f9a8c", rough: 1 });
    const wallHi = () => pbr(kit, "plastered_wall_04", { color: "#efe6cf" });
    const floor = slab(W, D, pbr(kit, "old_linoleum_flooring_01", { color: "#cfc8b8" }), 1.6); floor.rotation.x = -Math.PI / 2; floor.position.set((R.x0 + R.x1) / 2, 0, (R.z0 + R.z1) / 2); floor.castShadow = false; G.add(floor);
    const ceil = slab(W, D, pbr(kit, "beige_wall_001", { color: "#d6d0c2" }), 2); ceil.rotation.x = Math.PI / 2; ceil.position.set((R.x0 + R.x1) / 2, R.h, (R.z0 + R.z1) / 2); G.add(ceil);
    const wall = (len: number, x: number, z: number, ry: number, y0 = 0, y1 = R.h) => {
      const lo0 = Math.max(y0, 0), lo1 = Math.min(y1, R.dado), hi0 = Math.max(y0, R.dado), hi1 = Math.min(y1, R.h);
      if (lo1 > lo0) { const a = slab(len, lo1 - lo0, wallLo(), 1.8); a.position.set(x, (lo0 + lo1) / 2, z); a.rotation.y = ry; G.add(a); }
      if (hi1 > hi0) { const b = slab(len, hi1 - hi0, wallHi(), 2.2); b.position.set(x, (hi0 + hi1) / 2, z); b.rotation.y = ry; G.add(b); }
    };
    const trim = (len: number, x: number, z: number, ry: number) => {
      const wood = pbr(kit, "plywood", { color: "#7a5a3c", rep: [len / 1.2, 0.06] });
      const rail = rbox(len, 0.06, 0.03, wood, 0.008); rail.position.set(x, R.dado, z); rail.rotation.y = ry; rail.translateZ(0.015); G.add(rail);
      const skirt = rbox(len, 0.12, 0.025, wood, 0.006); skirt.position.set(x, 0.06, z); skirt.rotation.y = ry; skirt.translateZ(0.0125); G.add(skirt);
    };
    wall(W, 0, R.z0, 0); trim(W, 0, R.z0, 0);
    wall(D, R.x1, (R.z0 + R.z1) / 2, -Math.PI / 2); trim(D, R.x1, (R.z0 + R.z1) / 2, -Math.PI / 2);
    wall(W, 0, R.z1, Math.PI);
    const wz0 = -1.3, wz1 = 0.5, wy1 = 2.3, lx = R.x0, lry = Math.PI / 2;
    wall(D, lx, (R.z0 + R.z1) / 2, lry, 0, R.dado); trim(D, lx, (R.z0 + R.z1) / 2, lry);
    wall(wz0 - R.z0, lx, (R.z0 + wz0) / 2, lry, R.dado, R.h); wall(R.z1 - wz1, lx, (wz1 + R.z1) / 2, lry, R.dado, R.h);
    wall(wz1 - wz0, lx, (wz0 + wz1) / 2, lry, wy1, R.h);
    const frameM = flat("#e4dcc8", 0.5);
    for (const [y, zc, w, h] of [[R.dado, (wz0 + wz1) / 2, wz1 - wz0 + 0.1, 0.05], [wy1, (wz0 + wz1) / 2, wz1 - wz0 + 0.1, 0.05], [(R.dado + wy1) / 2, wz0, 0.05, wy1 - R.dado], [(R.dado + wy1) / 2, wz1, 0.05, wy1 - R.dado], [(R.dado + wy1) / 2, (wz0 + wz1) / 2, 0.04, wy1 - R.dado]] as number[][]) {
      const f = rbox(0.1, h, w, frameM, 0.008); f.position.set(lx - 0.03, y, zc); G.add(f);
    }
    const sill = rbox(0.22, 0.04, wz1 - wz0 + 0.2, frameM, 0.01); sill.position.set(lx + 0.06, R.dado - 0.02, (wz0 + wz1) / 2); G.add(sill);
    const slatM = flat("#d9d2be", 0.7);
    for (let i = 0; i < 17; i++) { const s = rbox(0.045, 0.004, wz1 - wz0 - 0.06, slatM, 0.001); s.position.set(lx + 0.02, R.dado + 0.06 + i * 0.068, (wz0 + wz1) / 2); s.rotation.z = 0.5; G.add(s); }
    this.sky = new THREE.MeshBasicMaterial({ color: "#0a1430", fog: false });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), this.sky); sky.position.set(lx - 2.5, 1.9, -0.4); sky.rotation.y = Math.PI / 2; G.add(sky);

    // ---- the door in the right wall (drawn over the wall: a dark hallway, a frame, a leaf that swings in) ----
    const hall = new THREE.Mesh(new THREE.PlaneGeometry(DOOR.w, DOOR.h), new THREE.MeshBasicMaterial({ color: "#07080c" })); hall.position.set(R.x1 - 0.012, DOOR.h / 2, DOOR.z); hall.rotation.y = -Math.PI / 2; G.add(hall);
    const dwood = () => pbr(kit, "plywood", { color: "#6a4a30", rep: [0.5, 1] });
    for (const dz of [-DOOR.w / 2 - 0.04, DOOR.w / 2 + 0.04]) { const j = rbox(0.07, DOOR.h + 0.08, 0.08, dwood(), 0.008); j.position.set(R.x1 - 0.03, (DOOR.h + 0.08) / 2, DOOR.z + dz); G.add(j); }
    const lintel = rbox(0.07, 0.08, DOOR.w + 0.16, dwood(), 0.008); lintel.position.set(R.x1 - 0.03, DOOR.h + 0.04, DOOR.z); G.add(lintel);
    this.leaf = new THREE.Group(); this.leaf.position.set(R.x1 - 0.03, 0, DOOR.z - DOOR.w / 2);
    const lf = rbox(0.045, DOOR.h - 0.02, DOOR.w - 0.02, pbr(kit, "plywood", { color: "#8a6a48", rep: [0.6, 1.2] }), 0.006); lf.position.set(0, DOOR.h / 2, DOOR.w / 2); this.leaf.add(lf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), flat("#c9b36a", 0.3, 1)); knob.position.set(-0.05, 1.0, DOOR.w - 0.1); knob.castShadow = true; this.leaf.add(knob);
    G.add(this.leaf);

    // ---- desk group ----
    G.add(at(prop(kit, "metal_office_desk", { h: DESK.top }), DESK.x, 0, DESK.z));
    G.add(at(prop(kit, "SchoolChair_01", { h: 0.92 }), SEAT[0], 0, SEAT[2] - 0.12, 0));
    this.hero = crt(0.46);
    at(this.hero.g, MON.x, DESK.top, MON.z, Math.PI); G.add(this.hero.g);
    this.kb = keyboard(); G.add(at(this.kb.g, KEYB[0], KEYB[1], KEYB[2], Math.PI));
    G.add(at(mouse().g, KEYB[0] + 0.4, DESK.top, KEYB[2], Math.PI));
    G.add(at(prop(kit, "desk_lamp_arm_01", { h: 0.62 }), -0.92, DESK.top, 0.42, 0.9));
    G.add(at(prop(kit, "binder_notebook"), 0.62, DESK.top, -0.02, 0.3));
    G.add(at(prop(kit, "stationery_supplies"), 0.3, DESK.top + 0.04, 0.62, 0.4));
    G.add(at(prop(kit, "tea_set_01", { h: 0.13 }), -0.82, DESK.top, 0.66, 0.8));
    G.add(at(prop(kit, "cigarette_pack"), 0.2, DESK.top, 0.5, 1.1));
    const cableM = flat("#1c1c1e", 0.7);
    G.add(tube([[MON.x - 0.1, 0.4, DESK.z + 0.55], [MON.x - 0.3, 0.02, DESK.z + 0.8], [-1.6, 0.012, 1.0], [-2.6, 0.012, 0.2], [-3.1, 0.3, 0.1]], 0.008, cableM));
    G.add(tube([[MON.x + 0.3, 0.3, DESK.z + 0.56], [0.6, 0.012, 1.1], [1.8, 0.012, 0.6], [3.1, 0.012, -0.5]], 0.006, cableM));
    const tower = rbox(0.2, 0.44, 0.46, flat(BEIGE, 0.55), 0.012); tower.position.set(-1.3, 0.22, 0.3); G.add(tower);
    const tled = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 2.6, 0.5) })); tled.position.set(-1.24, 0.36, 0.532); G.add(tled);
    // cash bundles that land on the desk
    const bt = billTex();
    const bm = [flat("#9ac48c", 0.8), flat("#9ac48c", 0.8), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.8 }), flat("#9ac48c", 0.8), flat("#cfe6c0", 0.9), flat("#cfe6c0", 0.9)];
    this.cash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.045, 0.07), bm, 90); this.cash.castShadow = true; this.cash.receiveShadow = true; this.cash.count = 0; this.cash.frustumCulled = false; G.add(this.cash);

    // ---- the television rack on the back wall ----
    const steel = pbr(kit, "metal_plate", { color: "#6d7478", rep: [3, 0.3], rough: 0.9 });
    const board = () => pbr(kit, "plywood", { color: "#a58a62", rep: [3, 0.5] });
    for (const x of [-RACK.w / 2, -RACK.w / 6, RACK.w / 6, RACK.w / 2]) for (const dz of [-0.2, 0.2]) { const u = rbox(0.04, 2.1, 0.04, steel, 0.004); u.position.set(RACK.x + x, 1.05, RACK.z + dz); G.add(u); }
    for (const y of [...RACK.levels, 2.1]) { const b = rbox(RACK.w + 0.06, 0.03, 0.46, board(), 0.006); b.position.set(RACK.x, y - 0.015, RACK.z); G.add(b); }
    let ti = 0;
    for (let lv = 0; lv < 3; lv++) for (let c = 0; c < 5; c++) {
      const big = (lv + c) % 2 === 0, x = RACK.x - RACK.w / 2 + 0.36 + c * 0.645, y = RACK.levels[lv];
      if (lv === 2 && c === 4) { G.add(at(prop(kit, "vintage_radio_transceiver", { h: 0.3 }), x, y, RACK.z, 0.1)); continue; }
      const tv = at(prop(kit, big ? "Television_01" : "television_02", { h: big ? 0.44 : 0.4 }), x, y, RACK.z + 0.02, ((ti * 37) % 7 - 3) * 0.02); G.add(tv);
      const S = makeScreen(1), mat = new THREE.MeshBasicMaterial({ map: S.tex, color: new THREE.Color(0, 0, 0) });
      const sc = new THREE.Mesh(new THREE.PlaneGeometry(big ? 0.36 : 0.25, big ? 0.27 : 0.2), mat), k = 1 / tv.scale.x;
      sc.position.set((big ? -0.06 : -0.035) * k, (big ? 0.24 : 0.215) * k, ((tv.userData.size.z as number) / 2 + 0.004) * k); sc.scale.setScalar(k); tv.add(sc);
      this.tvs.push({ S, mat }); ti++;
    }
    // more monitors stacked on crates by the window and beside the door (they join in at "a thousand")
    for (const [x, z, ry, y, w] of [[-2.55, -1.75, 0.75, 0.34, 0.42], [-2.5, -1.15, 0.95, 0.34, 0.38], [-2.52, -1.72, 0.7, 0.76, 0.36], [2.2, 0.55, -0.9, 0.34, 0.42], [2.45, 0.0, -1.1, 0.34, 0.38], [2.25, 0.5, -0.85, 0.76, 0.36]] as number[][]) {
      if (y < 0.5) G.add(at(prop(kit, "cardboard_box_01", { h: 0.34 }), x, 0, z, ry + 0.2));
      const c = crt(w, y > 0.5 ? "#bdb6a0" : BEIGE, 1); at(c.g, x, y, z, ry); G.add(c.g); c.smat.color.setScalar(0);
      this.tvs.push({ S: c.S, mat: c.smat });
    }
    // ---- walls and corners ----
    for (const [i, x] of [[0, -0.75], [1, 0.35]] as number[][]) {
      G.add(at(prop(kit, "fancy_picture_frame_01", { h: 0.56 }), RACK.x + x, 2.24, R.z0 + 0.02));
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.4), new THREE.MeshStandardMaterial({ map: portrait(i), roughness: 0.6 })); pic.position.set(RACK.x + x, 2.52, R.z0 + 0.035); G.add(pic);
    }
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.65, 16, 4), new THREE.MeshStandardMaterial({ map: flagTex(), roughness: 0.9, side: THREE.DoubleSide }));
    { const p = flag.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.02 * Math.sin(p.getX(i) * 9) + 0.01 * Math.sin(p.getX(i) * 23 + 1)); flag.geometry.computeVertexNormals(); }
    flag.position.set(2.2, 2.2, R.z0 + 0.04); flag.castShadow = true; flag.receiveShadow = true; G.add(flag);
    const pole = rbox(1.4, 0.03, 0.03, flat("#c9b36a", 0.35, 1), 0.01); pole.position.set(2.2, 2.545, R.z0 + 0.05); G.add(pole);
    G.add(at(prop(kit, "wall_clock", { h: 0.34 }), -2.55, 2.2, R.z0 + 0.01));
    G.add(at(prop(kit, "drawer_cabinet", { h: 1.5 }), R.x1 - 0.3, 0, 2.2, -Math.PI / 2)); // on the right wall near the camera, clear of the door's swing
    G.add(at(prop(kit, "potted_plant_01", { h: 1.0 }), 2.75, 0, 1.6, 1));
    G.add(at(prop(kit, "metal_trash_can", { h: 0.5 }), -1.5, 0, 1.2, 0.4));
    G.add(at(prop(kit, "utility_box_01", { h: 0.9 }), -2.9, 0, -2.3, 0.2));
    G.add(at(prop(kit, "power_box_01", { h: 0.42 }), R.x1 - 0.06, 1.5, 1.2, -Math.PI / 2));
    G.add(at(prop(kit, "security_camera_01", { h: 0.2 }), R.x1 - 0.25, 2.62, R.z0 + 0.3, -2.3));
    G.add(at(prop(kit, "ceiling_fan", { h: 0.42 }), -1.4, R.h - 0.42, 1.3));
    for (const [x, z, ry, y] of [[-2.55, 1.5, 0.3, 0], [-2.1, 1.75, -0.2, 0], [-2.4, 1.6, 0.9, 0.34]] as number[][]) G.add(at(prop(kit, "cardboard_box_01", { h: 0.34 }), x, y, z, ry));
    G.add(at(prop(kit, "metal_stool_01", { h: 0.56 }), STOOL[0], 0, STOOL[2] - 0.1, 0.5));

    // ---- lights ----
    const lampP: [number, number, number] = [-0.95, R.h + 0.45, 0.2];
    G.add(at(prop(kit, "hanging_industrial_lamp"), lampP[0], lampP[1] - 1.34, lampP[2]));
    this.bulb = new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 4.6, 2.6) });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), this.bulb); bulb.position.set(lampP[0], lampP[1] - 1.27, lampP[2]); G.add(bulb);
    this.lamp = new THREE.SpotLight("#ffcf94", 13, 8, 1.1, 0.7, 1.4);
    this.lamp.position.set(lampP[0], lampP[1] - 1.2, lampP[2]); this.lamp.target.position.set(lampP[0] + 0.75, 0, lampP[2] - 0.1);
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(2048, 2048); this.lamp.shadow.bias = -0.0004; this.lamp.shadow.normalBias = 0.02; this.lamp.shadow.camera.near = 0.15; this.lamp.shadow.camera.far = 6;
    G.add(this.lamp, this.lamp.target);
    this.cone = lightCone(2.2, 2.15, "#ffc98a", 0.16); this.cone.position.copy(this.lamp.position); G.add(this.cone);
    this.deskLamp = new THREE.SpotLight("#ffe2b4", 1.6, 2.2, 0.8, 0.8, 1.6);
    this.deskLamp.position.set(-0.86, DESK.top + 0.5, 0.3); this.deskLamp.target.position.set(-0.3, DESK.top, -0.05);
    this.deskLamp.castShadow = true; this.deskLamp.shadow.mapSize.set(1024, 1024); this.deskLamp.shadow.bias = -0.0005; this.deskLamp.shadow.camera.near = 0.05; this.deskLamp.shadow.camera.far = 2.5;
    G.add(this.deskLamp, this.deskLamp.target);
    this.bulb2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.2, 2.8) });
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), this.bulb2); b2.position.copy(this.deskLamp.position); G.add(b2);
    this.cone2 = lightCone(0.42, 0.5, "#ffe0b0", 0.25); this.cone2.position.copy(this.deskLamp.position); this.cone2.lookAt(this.deskLamp.target.position); this.cone2.rotateX(-Math.PI / 2); G.add(this.cone2);
    this.glow = new THREE.PointLight("#a8f0c0", 1.4, 3.2, 1.6); G.add(this.glow);
    this.rackGlow = new THREE.PointLight("#a8e8ff", 0, 5, 1.4); this.rackGlow.position.set(RACK.x, 1.2, RACK.z + 0.9); G.add(this.rackGlow);
    this.win = new THREE.DirectionalLight("#9db4ff", 0.5);
    this.win.castShadow = true; this.win.shadow.mapSize.set(4096, 4096); this.win.shadow.bias = -0.0004; this.win.shadow.normalBias = 0.02;
    const sc = this.win.shadow.camera; sc.left = -5; sc.right = 5; sc.top = 4; sc.bottom = -4; sc.near = 0.5; sc.far = 16;
    const dir = new THREE.Vector3(0.78, -0.48, 0.28).normalize();
    this.win.target.position.set(-1.2, 0.6, 0.1); this.win.position.copy(this.win.target.position).addScaledVector(dir, -7); G.add(this.win, this.win.target);
    this.hemi = new THREE.HemisphereLight("#8fa0c8", "#3a3026", 0.2); G.add(this.hemi);
    this.shaft = lightShaft(wz1 - wz0 - 0.1, wy1 - R.dado - 0.1, dir, 4.6, "#ffe6b8", 1.3, 17);
    this.shaft.position.set(lx + 0.05, (R.dado + wy1) / 2, (wz0 + wz1) / 2); G.add(this.shaft);
    this.motes = dust(260, [3.2, 1.8, 2.4], "#fff0d0", 6); this.motes.pts.position.set(-1.6, 1.2, 0.2); G.add(this.motes.pts);
    this.lampMotes = dust(90, [1.6, 1.4, 1.6], "#ffe2b0", 5); this.lampMotes.pts.position.set(lampP[0] + 0.4, 1.0, lampP[2]); G.add(this.lampMotes.pts);
  }
  update(st: RoomState, f: number, scene: THREE.Scene, hpx: number) {
    const night = st.light === "night";
    this.lamp.intensity = night ? 8.5 : 0; this.cone.visible = night; this.bulb.color.setRGB(...(night ? [6, 4.6, 2.6] : [0.5, 0.45, 0.4]) as [number, number, number]);
    this.deskLamp.intensity = night ? 1.0 : 0; this.cone2.visible = night; this.bulb2.color.setRGB(...(night ? [5, 4.2, 2.8] : [0.6, 0.55, 0.5]) as [number, number, number]);
    this.lampMotes.pts.visible = night; this.lampMotes.update(f / 30, hpx);
    this.win.color.set(night ? "#8fa8ff" : "#ffd9a0"); this.win.intensity = night ? 0.5 : 7.5;
    this.hemi.intensity = night ? 1.05 : 0.9; this.hemi.color.set(night ? "#93a4d6" : "#ffe9cc"); this.hemi.groundColor.set(night ? "#2a241e" : "#8a7a64");
    this.sky.color.set(night ? "#101c44" : "#ffe9c0"); if (!night) this.sky.color.multiplyScalar(2.6);
    this.shaft.visible = !night; this.motes.pts.visible = !night; this.motes.update(f / 30, hpx);
    scene.environmentIntensity = night ? 0.42 : 0.55;
    // the hero monitor: content, swivel, its glow in front of the screen
    this.hero.S.draw(st.hero); this.hero.g.rotation.y = st.monYaw;
    this.glow.intensity = night ? 0.9 : 0.5;
    this.glow.position.set(MON.x + Math.sin(st.monYaw) * 0.5, DESK.top + 0.3, MON.z + Math.cos(st.monYaw) * 0.5);
    let on = 0;
    this.tvs.forEach((tv, i) => { const s = st.tv(i); tv.mat.color.setScalar(s ? 1.3 : 0.02); if (s) { tv.S.draw(s); on++; } });
    this.rackGlow.intensity = (night ? 1.6 : 0.4) * Math.min(1, on / 8);
    this.kb.press(st.keys);
    this.leaf.rotation.y = -st.door * 1.75;
    // cash pile: 3 x 2 per layer, each bundle drops in over 7 frames
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const n = Math.min(90, st.cash);
    for (let i = 0; i < n; i++) {
      const layer = Math.floor(i / 6), j = i % 6, t = Math.max(0, Math.min(1, st.cashT(i) / 7)), h = (k: number) => { const v = Math.sin((i * 12.9898 + k * 78.233)) * 43758.5453; return v - Math.floor(v); };
      p.set(CASH[0] + (j % 3 - 1) * 0.17 + (h(1) - 0.5) * 0.03, CASH[1] + 0.0225 + layer * 0.046 + (1 - t) * (1 - t) * 0.9, CASH[2] + (Math.floor(j / 3) - 0.5) * 0.085 + (h(2) - 0.5) * 0.02);
      e.set(0, (h(3) - 0.5) * 0.5, (1 - t) * (h(4) - 0.5) * 2); q.setFromEuler(e);
      m.compose(p, q, one); this.cash.setMatrixAt(i, m);
    }
    this.cash.count = n; this.cash.instanceMatrix.needsUpdate = true;
  }
}
