// Per-flight lighting (references/CAMERA_FLOW.md section 6, gotcha 1). Tested on the flowtest sandbox, 2026-11-08.
//
// The look keeps the sun CAMERA-RELATIVE: it comes from `az` degrees toward screen right of the mean view direction,
// `el` degrees up, so every picture is lit from a good side. With hard cuts it was frozen per shot. A flow camera moves
// continuously through what used to be several shots, so a per-shot sun JUMPS mid-move. Freeze it per FLIGHT instead:
// one world-space sun direction per flight, from the mean view direction over the whole flight.
//
// Every light value is set again on every frame from the flight's preset. The base canvas reuses one World when the
// flight changes after a dissolve, so any value set only "when needed" would leak the previous flight's light into the
// next one.
//
// Usage (inside the World's update, once per frame, after the camera is placed):
//   const L = new FlightLighting(root);                       // once, in the World constructor
//   L.apply(scene, cam, focus, preset, L.sunFor(rig, flight, preset));
// Look files (lights.ts / shade.ts tone uniforms, character tint) belong in the same per-frame block: set them all
// from `preset` every frame too.
import * as THREE from "three";
import type { CameraRig } from "./camera";
import type { Flight } from "./timeline";

/** the plain three.js part of a light preset; a short's lights.ts adds its tone/character values on top */
export type LightPreset = {
  az: number; el: number;                  // sun: degrees toward screen right of the flight's mean view, degrees up
  sunCol: string; sunI: number;            // directional key
  sky: string; ground: string; hemiI: number; // hemisphere fill
  fog: string; fogNear: number; fogFar: number; // fog colour = horizon colour
  bias?: number; normalBias?: number;      // shadow acne controls (defaults -0.0004 / 0.02)
};
/** a flight can override the preset's sun angles (e.g. a backlit golden flight) */
export type SunOverride = { sunAz?: number; sunEl?: number };

export class FlightLighting {
  readonly hemi = new THREE.HemisphereLight();
  readonly sun = new THREE.DirectionalLight();
  readonly fog = new THREE.Fog("#ffffff", 25, 300);
  private cache = new Map<number, THREE.Vector3>();

  constructor(root: THREE.Object3D, shadowMap = 2048) {
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(shadowMap, shadowMap);
    root.add(this.hemi, this.sun, this.sun.target);
  }

  /** the flight's sun direction (unit vector toward the sun), computed once per flight from camBase and cached */
  sunFor(rig: CameraRig, flight: Flight & SunOverride, L: LightPreset) {
    let v = this.cache.get(flight.id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = flight.a; f < flight.b; f += 3) {
      const c = rig.camBase(flight.id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(flight.sunAz ?? L.az), el = THREE.MathUtils.degToRad(flight.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.cache.set(flight.id, v);
    return v;
  }

  /**
   * sets EVERY light value for this frame: hemisphere, sun colour/intensity/position, a shadow box fitted around the
   * focus point, and fog. `big` widens the shadow box for aerials and very large sets.
   */
  apply(scene: THREE.Scene, cam: THREE.PerspectiveCamera, focus: THREE.Vector3, L: LightPreset, sunDir: THREE.Vector3, big = false) {
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    const dist = cam.position.distanceTo(focus);
    const R = THREE.MathUtils.clamp(dist * 1.15 + 7, 8, big ? 420 : 40);
    this.sun.position.copy(focus).addScaledVector(sunDir, big ? 900 : 220);
    this.sun.target.position.copy(focus); this.sun.target.updateMatrixWorld();
    const sc = this.sun.shadow.camera;
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.near = 20; sc.far = big ? 1800 : 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias ?? -0.0004; this.sun.shadow.normalBias = (L.normalBias ?? 0.02) * (R / 12);
    this.fog.color.set(L.fog); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog;
  }
}
