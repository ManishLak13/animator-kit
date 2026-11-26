// Smoke test for the flow starter: 4 s, two flights in two neutral block sets, a fast whip (blur), a moving 8 f
// dissolve, a light change between flights and one impact kick. No story content. Composition id `StarterTest`.
// Render:  npx remotion render src/index.ts StarterTest out/_startertest.mp4 --scale 0.5
// Delete this folder (and its line in src/Root.tsx) in a new short's copy.
import React from "react";
import * as THREE from "three";
import { useCurrentFrame } from "remotion";
import { KC, V3, add, key, makeCameraRig } from "../flow/camera";
import { makeTimeline } from "../flow/timeline";
import { FlightLighting, LightPreset } from "../flow/lighting";
import { FlowShot, FlowStack, FlowWorld } from "../flow/FlowShot";

const A: V3 = [0, 0, 0], B: V3 = [500, 0, 0]; // two sets far apart; each flight shows only its own
const LIGHT: Record<"day" | "golden", LightPreset & { bg: string }> = {
  day: { az: 75, el: 48, sunCol: "#fff4e0", sunI: 2.2, sky: "#bcd6f2", ground: "#8a7a5c", hemiI: 1.0, fog: "#b8d0ec", fogNear: 25, fogFar: 300, bg: "#b8d0ec" },
  golden: { az: 6, el: 9, sunCol: "#ffb36b", sunI: 2.6, sky: "#b49ab8", ground: "#6a4a5a", hemiI: 0.8, fog: "#e8b58a", fogNear: 20, fogFar: 260, bg: "#ffc47c" },
};
type Place = "a" | "b";
const FLIGHTS = [
  { id: 1, a: 0, b: 60, place: "a" as Place, light: "day" as const },
  { id: 2, a: 60, b: 120, place: "b" as Place, light: "golden" as const },
];
export const timeline = makeTimeline(FLIGHTS, { 2: 8 });
export const STARTER_FRAMES = timeline.total;

const a = (x: number, y: number, z: number) => add(A, x, y, z), b = (x: number, y: number, z: number) => add(B, x, y, z);
export const rig = makeCameraRig({
  // flight 1: drift in, then a fast whip on frame 30 (blurs), then a carrier that keeps moving through the dissolve
  1: [key(0, KC(0, a(0, 1.6, -9), a(0, 1.2, 0), 40, 0, 6)), key(30, KC(30, a(-1, 1.0, -4), a(-6, 2, 4), 50, 0.05, -8, 0.008), 10)],
  // flight 2: its carrier starts 4 f before a (= a - n/2) so it is already moving when the dissolve starts
  2: [key(56, KC(56, b(3, 1.2, -7), b(0, 1.3, 0), 44, 0, 7)), key(88, KC(88, b(-1, 0.6, -3.5), b(0, 1.5, 0), 38, -0.05, 5, 0.01), 14)],
}, [[100, 0.8]]);

/** neutral block town: ground, a grid of boxes, poles near the lens path for parallax */
class TestWorld implements FlowWorld {
  root = new THREE.Group();
  private light = new FlightLighting(this.root);
  private sets: Record<Place, THREE.Group> = { a: new THREE.Group(), b: new THREE.Group() };
  constructor() {
    const cols = ["#c96f4a", "#e0c27a", "#7fa36b", "#6f8fc0", "#b07ab0"];
    for (const [p, o] of [["a", A], ["b", B]] as [Place, V3][]) {
      const g = this.sets[p];
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: p === "a" ? "#9fb07a" : "#b59a78" }));
      ground.position.set(...o); ground.receiveShadow = true; g.add(ground);
      for (let i = -3; i <= 3; i++) for (let j = 0; j <= 6; j++) {
        if (Math.abs(i) < 1) continue; // keep a corridor clear down the middle for the camera
        const h = 1 + ((i * 7 + j * 3 + (p === "b" ? 2 : 0)) % 5);
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 1.6), new THREE.MeshLambertMaterial({ color: cols[(i + j + 10) % cols.length] }));
        m.position.set(o[0] + i * 3, h / 2, o[2] + j * 3 - 2); m.castShadow = m.receiveShadow = true; g.add(m);
      }
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 16), new THREE.MeshLambertMaterial({ color: "#f2f0ea" }));
      ball.position.set(o[0], 1.3, o[2]); ball.castShadow = true; g.add(ball);
      this.root.add(g);
    }
  }
  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const fl = FLIGHTS[id - 1], L = LIGHT[fl.light];
    for (const [k, g] of Object.entries(this.sets)) g.visible = k === fl.place;
    const look = rig.camBase(id, f).look, focus = new THREE.Vector3(...look);
    // per flight, every frame: sun frozen for the flight, every light value re-applied (no carry-over after a dissolve)
    this.light.apply(scene, cam, focus, L, this.light.sunFor(rig, fl, L));
    scene.background = new THREE.Color(L.bg);
    return focus;
  }
}
const makeWorld = () => new TestWorld();

export const StarterTest: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <FlowStack layers={timeline.layersAt(f)} background="#cfe3f2"
      render={(l) => <FlowShot id={l.id} alpha={l.alpha} rig={rig} timeline={timeline} makeWorld={makeWorld} />} />
  );
};
