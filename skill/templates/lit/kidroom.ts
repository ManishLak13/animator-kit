// The kid's bedroom on the other side of the world (lit look): night, a warm lamp, fairy lights, the monitor's glow.
// Same layout idea as the hacker room: the desk faces the camera side, the monitor's screen faces the kid (-z).
import * as THREE from "three";
import { Kit, pbr, flat, prop, at, slab, rbox, tube, lightCone, dust } from "./pbr/kit";
import { crt, keyboard, mouse, canvasTex } from "./room";
import { Scene as Scr } from "./screens";

export const KROOM = { x0: -2.4, x1: 2.4, z0: -2.2, z1: 3.0, h: 2.6 };
export const KDESK = { top: 0.74 };
export const KMON = { x: -0.42, z: 0.34 };
export const KSEAT: [number, number, number] = [0.1, 0, -0.42];
export const KMOUSE: [number, number, number] = [0.42, KDESK.top, 0.06];
export type KidState = { screen: Scr; click: number; card: [number, number, number] | null; cardRot: number };

const poster = (kind: number) => canvasTex(300, 420, (g) => {
  const bg = ["#1c2a5a", "#e8b23a", "#2f8a6a"][kind]; g.fillStyle = bg; g.fillRect(0, 0, 300, 420);
  g.fillStyle = "rgba(255,255,255,0.12)"; for (let i = 0; i < 30; i++) g.fillRect((i * 97) % 300, (i * 61) % 420, 3, 3);
  if (kind === 0) { // a rocket
    g.fillStyle = "#f4f1ea"; g.beginPath(); g.moveTo(150, 60); g.quadraticCurveTo(200, 150, 190, 290); g.lineTo(110, 290); g.quadraticCurveTo(100, 150, 150, 60); g.fill();
    g.fillStyle = "#e2453c"; g.beginPath(); g.moveTo(110, 240); g.lineTo(70, 320); g.lineTo(110, 290); g.fill(); g.beginPath(); g.moveTo(190, 240); g.lineTo(230, 320); g.lineTo(190, 290); g.fill();
    g.fillStyle = "#58c0f0"; g.beginPath(); g.arc(150, 160, 22, 0, 6.3); g.fill(); g.fillStyle = "#ffb03a"; g.beginPath(); g.moveTo(120, 292); g.lineTo(150, 380); g.lineTo(180, 292); g.fill();
  } else if (kind === 1) { // a dragon head silhouette
    g.fillStyle = "#b8322c"; g.beginPath(); g.moveTo(60, 300); g.quadraticCurveTo(40, 140, 150, 110); g.lineTo(130, 60); g.lineTo(180, 110); g.lineTo(220, 70); g.lineTo(215, 140); g.quadraticCurveTo(280, 190, 250, 250); g.lineTo(190, 235); g.lineTo(200, 300); g.fill();
    g.fillStyle = "#fff3a0"; g.beginPath(); g.arc(185, 165, 12, 0, 6.3); g.fill(); g.fillStyle = "#241726"; g.beginPath(); g.arc(188, 165, 5, 0, 6.3); g.fill();
  } else { // a football
    g.fillStyle = "#f4f1ea"; g.beginPath(); g.arc(150, 210, 90, 0, 6.3); g.fill(); g.fillStyle = "#241726";
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 - 1.57; g.beginPath(); g.arc(150 + Math.cos(a) * 62, 210 + Math.sin(a) * 62, 20, 0, 6.3); g.fill(); } g.beginPath(); g.arc(150, 210, 26, 0, 6.3); g.fill();
  }
  g.strokeStyle = "rgba(255,255,255,0.7)"; g.lineWidth = 10; g.strokeRect(5, 5, 290, 410);
});
const cardTex = () => canvasTex(344, 216, (g) => {
  const bg = g.createLinearGradient(0, 0, 344, 216); bg.addColorStop(0, "#ffe07a"); bg.addColorStop(0.5, "#e8b020"); bg.addColorStop(1, "#b07a08"); g.fillStyle = bg; g.fillRect(0, 0, 344, 216);
  g.fillStyle = "#d8d0b8"; g.fillRect(34, 70, 56, 44); g.strokeStyle = "#8a7a48"; g.lineWidth = 3; g.strokeRect(34, 70, 56, 44); g.beginPath(); g.moveTo(34, 92); g.lineTo(90, 92); g.moveTo(62, 70); g.lineTo(62, 114); g.stroke();
  g.fillStyle = "#6a4a08"; for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) g.fillRect(34 + k * 72 + i * 14, 140, 10, 16);
  g.fillRect(34, 176, 120, 10); g.fillStyle = "rgba(255,255,255,0.5)"; g.beginPath(); g.arc(280, 60, 26, 0, 6.3); g.fill(); g.fillStyle = "rgba(255,120,40,0.6)"; g.beginPath(); g.arc(250, 60, 26, 0, 6.3); g.fill();
});

export class KidRoom {
  group = new THREE.Group();
  private mon: ReturnType<typeof crt>; private ms: ReturnType<typeof mouse>; private card: THREE.Mesh;
  private lamp: THREE.SpotLight; private glow: THREE.PointLight; private fairy: THREE.PointLight; private hemi: THREE.HemisphereLight; private moon: THREE.DirectionalLight;
  private motes: ReturnType<typeof dust>;
  constructor(kit: Kit) {
    const G = this.group, R = KROOM, W = R.x1 - R.x0, D = R.z1 - R.z0;
    const floor = slab(W, D, pbr(kit, "laminate_floor_02", { color: "#e2c9a4" }), 1.8); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (R.z0 + R.z1) / 2); floor.castShadow = false; G.add(floor);
    const ceil = slab(W, D, pbr(kit, "beige_wall_001", { color: "#d8d4cc" }), 2); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, R.h, (R.z0 + R.z1) / 2); G.add(ceil);
    const wallM = () => pbr(kit, "painted_plaster_wall", { color: "#7f9fd8" });
    for (const [len, x, z, ry] of [[W, 0, R.z0, 0], [D, R.x1, (R.z0 + R.z1) / 2, -Math.PI / 2], [D, R.x0, (R.z0 + R.z1) / 2, Math.PI / 2], [W, 0, R.z1, Math.PI]] as number[][]) {
      const w = slab(len, R.h, wallM(), 2); w.position.set(x, R.h / 2, z); w.rotation.y = ry; G.add(w);
      const sk = rbox(len, 0.1, 0.02, flat("#f1ece0", 0.5), 0.005); sk.position.set(x, 0.05, z); sk.rotation.y = ry; sk.translateZ(0.01); G.add(sk);
    }
    const rug = slab(2.2, 1.6, pbr(kit, "dirty_carpet", { color: "#d8604a" }), 1.2); rug.rotation.x = -Math.PI / 2; rug.position.set(0.9, 0.006, -0.9); rug.castShadow = false; G.add(rug);
    // window on the back wall: night sky and a moon
    const wx = -1.25, wy = 1.55, ww = 1.0, wh = 1.0;
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (g) => {
      const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, "#0a1238"); bg.addColorStop(1, "#27407a"); g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
      g.fillStyle = "#ffffff"; for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 256, (i * 53) % 200, 2, 2);
      g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(180, 70, 30, 0, 6.3); g.fill(); g.fillStyle = "#101a30"; g.fillRect(0, 216, 256, 40); for (let i = 0; i < 6; i++) g.fillRect(i * 46, 196 - (i % 3) * 14, 34, 60);
    }), color: new THREE.Color(1.5, 1.5, 1.7) })); sky.position.set(wx, wy, R.z0 + 0.012); G.add(sky);
    const fm = flat("#f1ece0", 0.5);
    for (const [x, y, w, h] of [[wx, wy + wh / 2, ww + 0.12, 0.07], [wx, wy - wh / 2, ww + 0.2, 0.07], [wx - ww / 2, wy, 0.07, wh], [wx + ww / 2, wy, 0.07, wh], [wx, wy, 0.04, wh], [wx, wy, ww, 0.04]] as number[][]) { const b = rbox(w, h, 0.06, fm, 0.008); b.position.set(x, y, R.z0 + 0.03); G.add(b); }
    for (const s of [-1, 1]) { const cur = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.35, 10, 1), new THREE.MeshStandardMaterial({ color: "#e8d27a", roughness: 0.95, side: THREE.DoubleSide })); const p = cur.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.025 * Math.sin(p.getX(i) * 50)); cur.geometry.computeVertexNormals(); cur.position.set(wx + s * (ww / 2 + 0.12), wy - 0.1, R.z0 + 0.09); cur.castShadow = true; cur.receiveShadow = true; G.add(cur); }
    // posters
    for (const [k, x, y] of [[0, 0.1, 1.75], [1, 1.0, 1.85], [2, 1.85, 1.65]] as number[][]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.84), new THREE.MeshStandardMaterial({ map: poster(k), roughness: 0.7 })); p.position.set(x, y, R.z0 + 0.012); p.rotation.z = (k - 1) * 0.03; G.add(p); }
    // bed along the back wall (right), pillows, a quilt
    G.add(at(prop(kit, "old_bed_frame", { h: 0.95 }), 1.25, 0, -1.6, Math.PI / 2));
    const mat = rbox(1.85, 0.2, 0.82, new THREE.MeshStandardMaterial({ color: "#f1ece0", roughness: 0.95 }), 0.06); mat.position.set(1.25, 0.42, -1.6); G.add(mat);
    const quilt = rbox(1.25, 0.08, 0.86, new THREE.MeshStandardMaterial({ color: "#3f6fd8", roughness: 0.95 }), 0.04); quilt.position.set(0.95, 0.54, -1.6); G.add(quilt);
    G.add(at(prop(kit, "throw_pillows_01", { h: 0.3 }), 1.95, 0.52, -1.6, 1.4));
    // bookshelf, console on the rug
    G.add(at(prop(kit, "wooden_bookshelf_worn", { h: 1.7 }), -2.05, 0, -1.2, Math.PI / 2));
    for (const [y, z] of [[0.48, -1.4], [0.92, -1.0], [1.34, -1.3]] as number[][]) G.add(at(prop(kit, "book_encyclopedia_set_01", { h: 0.24 }), -2.02, y, z, Math.PI / 2));
    G.add(at(prop(kit, "gaming_console", { h: 0.1 }), 1.1, 0.01, -0.6, 0.6)); G.add(at(prop(kit, "gamepad", { s: 0.5 }), 0.75, 0.012, -0.85, 2.2));
    G.add(at(prop(kit, "alarm_clock_01", { h: 0.13 }), 0.62, KDESK.top + 0.065, 0.55, -0.5));
    // desk: a wooden top on a drawer block and legs
    const wood = () => pbr(kit, "plywood", { color: "#c9a878", rep: [1.4, 0.6] });
    const top = rbox(1.7, 0.04, 0.8, wood(), 0.01); top.position.set(0, KDESK.top - 0.02, 0.32); G.add(top);
    const dr = rbox(0.42, 0.66, 0.7, flat("#f1ece0", 0.6), 0.012); dr.position.set(0.6, 0.35, 0.32); G.add(dr);
    for (const z of [0.0, 0.64]) { const leg = rbox(0.05, 0.7, 0.05, flat("#f1ece0", 0.6), 0.008); leg.position.set(-0.78, 0.35, z); G.add(leg); }
    for (const y of [0.52, 0.3]) { const h = rbox(0.12, 0.02, 0.02, flat("#c9b36a", 0.3, 1), 0.006); h.position.set(0.6, y, 0.68); G.add(h); }
    G.add(at(prop(kit, "plastic_monobloc_chair_01", { h: 0.86 }), KSEAT[0], 0, KSEAT[2] - 0.1, 0));
    this.mon = crt(0.44, "#3a3d48"); at(this.mon.g, KMON.x, KDESK.top, KMON.z, Math.PI); G.add(this.mon.g);
    G.add(at(keyboard("#3a3d48", "#22242c").g, -0.2, KDESK.top, 0.06, Math.PI));
    this.ms = mouse("#3a3d48"); G.add(at(this.ms.g, KMOUSE[0], KMOUSE[1], KMOUSE[2], Math.PI));
    const pad = rbox(0.24, 0.004, 0.2, flat("#2a4a9a", 0.9), 0.002); pad.position.set(KMOUSE[0], KDESK.top + 0.002, KMOUSE[2]); G.add(pad);
    G.add(at(prop(kit, "desk_lamp_arm_01", { h: 0.56 }), -0.72, KDESK.top, 0.62, 0.9));
    // a soda can and a bowl of snacks
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.12, 20), flat("#d8362e", 0.3, 0.6)); can.position.set(0.72, KDESK.top + 0.06, 0.28); can.castShadow = true; G.add(can);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 10, 0, 6.3, Math.PI / 2, Math.PI / 2), flat("#f1ece0", 0.4)); bowl.position.set(-0.75, KDESK.top + 0.09, 0.2); bowl.castShadow = true; G.add(bowl);
    for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), flat("#f0c040", 0.8)); c.position.set(-0.75 + Math.cos(i * 2.4) * 0.045, KDESK.top + 0.085 + (i % 3) * 0.008, 0.2 + Math.sin(i * 2.4) * 0.045); c.scale.y = 0.5; G.add(c); }
    // the credit card (shown when held up)
    const cm = flat("#c9960c", 0.35, 0.8);
    this.card = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.126, 0.004), [cm, cm, cm, cm, new THREE.MeshStandardMaterial({ map: cardTex(), roughness: 0.35, metalness: 0.6 }), cm]);
    this.card.castShadow = true; this.card.visible = false; G.add(this.card);
    // fairy lights along the back wall
    const pts: [number, number, number][] = []; for (let i = 0; i <= 12; i++) pts.push([R.x0 + 0.3 + (W - 0.6) * (i / 12), 2.38 - 0.1 * Math.abs(Math.sin(i * Math.PI / 3)), R.z0 + 0.05]);
    G.add(tube(pts, 0.004, flat("#22242c", 0.6)));
    const cols = ["#ffd27a", "#ff8a7a", "#8ad8ff", "#a8ff9a"];
    for (let i = 0; i < 24; i++) { const u = i / 23, k = u * 12, a = Math.floor(k), fr = k - a, p0 = pts[Math.min(12, a)], p1 = pts[Math.min(12, a + 1)]; const b = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(cols[i % 4]).multiplyScalar(3.2) })); b.position.set(p0[0] + (p1[0] - p0[0]) * fr, p0[1] + (p1[1] - p0[1]) * fr - 0.03, R.z0 + 0.06); G.add(b); }
    // ---- lights ----
    this.lamp = new THREE.SpotLight("#ffc98a", 6, 5, 1.0, 0.8, 1.5); this.lamp.position.set(-0.66, KDESK.top + 0.48, 0.5); this.lamp.target.position.set(0.1, KDESK.top, 0.0);
    this.lamp.castShadow = true; this.lamp.shadow.mapSize.set(2048, 2048); this.lamp.shadow.bias = -0.0005; this.lamp.shadow.normalBias = 0.02; this.lamp.shadow.camera.near = 0.05; this.lamp.shadow.camera.far = 5;
    G.add(this.lamp, this.lamp.target);
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4, 2.6) })); b2.position.copy(this.lamp.position); G.add(b2);
    const cone = lightCone(0.5, 0.55, "#ffd8a0", 0.22); cone.position.copy(this.lamp.position); cone.lookAt(this.lamp.target.position); cone.rotateX(-Math.PI / 2); G.add(cone);
    this.glow = new THREE.PointLight("#9fd8ff", 1.6, 3.2, 1.6); this.glow.position.set(KMON.x, KDESK.top + 0.3, KMON.z - 0.5); G.add(this.glow);
    this.fairy = new THREE.PointLight("#ffc9a0", 3.2, 6, 1.4); this.fairy.position.set(0.3, 2.2, R.z0 + 0.7); G.add(this.fairy);
    this.moon = new THREE.DirectionalLight("#8fa8ff", 0.7); this.moon.position.set(-1.6, 3, -6); this.moon.target.position.set(0.4, 0.4, 0.2); G.add(this.moon, this.moon.target);
    this.hemi = new THREE.HemisphereLight("#8f9ad8", "#4a3a34", 0.85); G.add(this.hemi);
    this.motes = dust(60, [1.4, 1.2, 1.4], "#ffe2b0", 5); this.motes.pts.position.set(-0.2, 1.1, 0.2); G.add(this.motes.pts);
  }
  update(st: KidState, f: number, scene: THREE.Scene, hpx: number) {
    scene.environmentIntensity = 0.4;
    this.mon.S.draw(st.screen);
    this.ms.btn.position.y = 0.021 - (st.click > 0 ? 0.004 : 0);
    this.card.visible = !!st.card;
    if (st.card) { this.card.position.set(...st.card); this.card.rotation.set(0.05, 0.2 + Math.sin(f * 0.12) * 0.12, st.cardRot); }
    this.glow.intensity = 1.6 + (st.click > 0 && st.click < 8 ? 3 * (1 - st.click / 8) : 0);
    this.motes.update(f / 30, hpx);
  }
}
