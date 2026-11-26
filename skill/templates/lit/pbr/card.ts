// Character cards for the lit world: a flat drawing that takes the scene's real lights (lamp pools, monitor glow,
// window sun), with a rounded fake normal so the body gets a soft inner shade, a small self-lit floor so faces never
// go muddy, and an invisible body-shaped shadow caster so every lamp throws a believable shadow.
import * as THREE from "three";

export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();

export const cardMaterial = (floor = 0.12) => {
  const m = new THREE.MeshStandardMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, metalness: 0,
    emissive: "#ffffff", emissiveMap: blank, emissiveIntensity: floor, envMapIntensity: 1.6 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      {
        vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
        float sx = ( vMapUv.x - 0.5 ) * 2.6 * sign( dFdx( vMapUv.x ) + 1e-7 );   // -1..1 across the body, screen left..right
        normal = normalize( vec3( 0.0, 0.0, 1.0 ) + upV * 0.75 + vec3( 1.0, 0.0, 0.0 ) * clamp( sx, -1.0, 1.0 ) * 0.9 );
      }`);
  };
  m.customProgramCacheKey = () => "pbrCard2";
  return m;
};

// one shared shadow body: a head sphere on a tapered torso and thin legs (only ever drawn into shadow maps)
const shadowGeo = (() => {
  const parts: THREE.BufferGeometry[] = [];
  const head = new THREE.SphereGeometry(0.26, 16, 12); head.scale(1, 0.94, 0.8); head.translate(0, 1.44, 0); parts.push(head);
  const torso = new THREE.CapsuleGeometry(0.17, 0.3, 4, 12); torso.scale(1, 1, 0.7); torso.translate(0, 0.98, 0); parts.push(torso);
  for (const x of [-0.08, 0.08]) { const leg = new THREE.CylinderGeometry(0.022, 0.022, 0.7, 6); leg.translate(x, 0.35, 0); parts.push(leg); }
  let n = 0; for (const p of parts) n += p.toNonIndexed().attributes.position.count;
  const pos = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { const a = p.toNonIndexed().attributes.position.array as Float32Array; pos.set(a, o); o += a.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
})();
const shadowMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class Card {
  group = new THREE.Group();
  mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; caster: THREE.Mesh;
  private cv = document.createElement("canvas"); private tex: THREE.CanvasTexture; private key = "";
  constructor(parent: THREE.Object3D, res = 4) {
    this.cv.width = 600 * res; this.cv.height = 1000 * res;
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mat = cardMaterial(); this.mat.map = this.tex; this.mat.emissiveMap = this.tex;
    this.mesh = new THREE.Mesh(BODY, this.mat);
    this.mesh.receiveShadow = true; this.mesh.castShadow = false; this.mesh.renderOrder = 1;
    this.caster = new THREE.Mesh(shadowGeo, shadowMat);
    this.caster.castShadow = true; this.caster.receiveShadow = false;
    this.group.add(this.mesh, this.caster);
    parent.add(this.group);
  }
  /** redraws only when the key changes; draw works in 600 x 1000 design units */
  draw(key: string, fn: (g: CanvasRenderingContext2D) => void) {
    if (key === this.key) return;
    this.key = key;
    const g = this.cv.getContext("2d")!, k = this.cv.width / 600;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(k, 0, 0, k, 0, 0);
    fn(g);
    this.tex.needsUpdate = true;
  }
  /** stands the card at a point, turned to the camera about the vertical axis; seat lowers the shadow body */
  place(x: number, y: number, z: number, cam: THREE.Camera, scale = 1, mirror = false, seat = 0) {
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, Math.atan2(cam.position.x - x, cam.position.z - z), 0);
    this.mesh.scale.set(mirror ? -scale : scale, scale, scale);
    this.caster.scale.setScalar(scale); this.caster.position.y = -seat;
  }
}
