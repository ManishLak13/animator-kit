// The 2026-11 world look kit: real texture sets (colour + normal + AO/rough/metal), CC0 models, image-based light,
// soft shadows. Assets live in public/pbr (downloaded with scripts/polyhaven.py). No ink pass on the world.
//   const kit = await loadKit({ tex: [...], models: [...], hdri: "small_empty_room_1" });
//   pbr(kit, "plywood", { rep: [2, 1] })          a MeshStandardMaterial with its own tiling
//   prop(kit, "metal_office_desk", { h: 0.76 })   a shadow-casting clone, base centred on the origin
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { staticFile } from "remotion";

type TexSet = { col: THREE.Texture; nor: THREE.Texture; arm: THREE.Texture | null };
export type Kit = { tex: Record<string, TexSet>; models: Record<string, THREE.Object3D>; env: THREE.Texture | null };

const loadTex = (url: string, srgb: boolean) => new Promise<THREE.Texture>((res, rej) => new THREE.TextureLoader().load(url, (t) => {
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; res(t);
}, undefined, () => rej(new Error("texture " + url))));

export const loadKit = async (want: { tex: string[]; models: string[]; hdri?: string; noArm?: string[] }): Promise<Kit> => {
  const kit: Kit = { tex: {}, models: {}, env: null };
  const jobs: Promise<unknown>[] = [];
  for (const id of want.tex) jobs.push((async () => {
    const base = staticFile(`pbr/tex/${id}/`);
    const [col, nor, arm] = await Promise.all([
      want.noArm?.includes(id) ? null : loadTex(base + "col.jpg", true).catch(() => null), loadTex(base + "nor.jpg", false),
      loadTex(base + "arm.jpg", false).catch(() => null)]);
    kit.tex[id] = { col: col ?? new THREE.Texture(), nor, arm };
  })());
  const gl = new GLTFLoader();
  for (const id of want.models) jobs.push(gl.loadAsync(staticFile(`pbr/models/${id}/${id}.gltf`)).then((g) => {
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        const s = mat as THREE.MeshStandardMaterial;
        if (s.map) s.map.anisotropy = 8;
        s.envMapIntensity = 1;
      }
    });
    kit.models[id] = g.scene;
  }));
  if (want.hdri) jobs.push(new RGBELoader().loadAsync(staticFile(`pbr/hdri/${want.hdri}.hdr`)).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; kit.env = t; }));
  await Promise.all(jobs);
  return kit;
};

export type PbrOpts = { rep?: [number, number]; color?: THREE.ColorRepresentation; rough?: number; metal?: number; bump?: number; rot?: number };
/** a lit material from a texture set; rep = tiles across the mesh's 0..1 UVs (use uvBox/uvPlane to give metres) */
export const pbr = (kit: Kit, id: string, o: PbrOpts = {}) => {
  const t = kit.tex[id];
  if (!t) throw new Error("texture set not loaded: " + id);
  const own = (x: THREE.Texture) => { const c = x.clone(); c.repeat.set(...(o.rep ?? [1, 1])); c.rotation = o.rot ?? 0; c.needsUpdate = true; return c; };
  const arm = t.arm ? own(t.arm) : null;
  const m = new THREE.MeshStandardMaterial({
    map: t.col.image ? own(t.col) : null, normalMap: own(t.nor), normalScale: new THREE.Vector2(o.bump ?? 1, o.bump ?? 1),
    aoMap: arm, roughnessMap: arm, metalnessMap: arm, roughness: o.rough ?? 1, metalness: o.metal ?? (arm ? 1 : 0), color: o.color ?? "#ffffff",
  });
  return m;
};
/** a plain lit material (painted metal, plastic, enamel) */
export const flat = (color: THREE.ColorRepresentation, rough = 0.6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });

const box3 = new THREE.Box3(), v3 = new THREE.Vector3();
/** a clone of a loaded model with its base centre on the origin; h scales it to a height in metres */
export const prop = (kit: Kit, id: string, o: { h?: number; s?: number; ry?: number } = {}) => {
  const src = kit.models[id];
  if (!src) throw new Error("model not loaded: " + id);
  const inner = src.clone(true);
  box3.setFromObject(inner);
  const size = box3.getSize(new THREE.Vector3()), c = box3.getCenter(v3);
  inner.position.set(-c.x, -box3.min.y, -c.z);
  const g = new THREE.Group();
  g.add(inner);
  const s = o.h ? o.h / size.y : o.s ?? 1;
  g.scale.setScalar(s);
  g.rotation.y = o.ry ?? 0;
  g.userData.size = size.multiplyScalar(s);
  return g;
};
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, ry?: number): T => { o.position.set(x, y, z); if (ry !== undefined) o.rotation.y = ry; return o; };

/** a wall / floor plane w x h metres whose texture tiles every `tile` metres */
export const slab = (w: number, h: number, mat: THREE.MeshStandardMaterial, tile = 2) => {
  const g = new THREE.PlaneGeometry(w, h, 1, 1);
  g.setAttribute("uv1", g.attributes.uv.clone());
  for (const k of ["map", "normalMap", "aoMap", "roughnessMap", "metalnessMap"] as const) { const t = mat[k]; if (t) { t.repeat.set(w / tile, h / tile); t.needsUpdate = true; } }
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true; m.castShadow = true;
  return m;
};
/** a box with softened edges (bevels catch the light) */
export const rbox = (w: number, h: number, d: number, mat: THREE.Material, r = 0.01, seg = 3) => {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2)), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
/** a cable / pipe through points */
export const tube = (pts: [number, number, number][], r: number, mat: THREE.Material) => {
  const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pts.length * 8, r, 8), mat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};

// ---------------- light volumes ----------------
/** a soft additive cone of light under a lamp (apex at the origin, opening downwards) */
export const lightCone = (radius: number, height: number, color: THREE.ColorRepresentation, k = 0.5) => {
  const g = new THREE.ConeGeometry(radius, height, 48, 1, true);
  g.translate(0, -height / 2, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: k }, h: { value: height } },
    vertexShader: "varying vec3 vN; varying vec3 vV; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = -position.y; gl_Position = projectionMatrix * mv; }",
    fragmentShader: "uniform vec3 c; uniform float k; uniform float h; varying vec3 vN; varying vec3 vV; varying float vY; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); float a = pow(f, 2.2) * k * (1.0 - smoothstep(0.35, 1.0, vY / h)) * smoothstep(0.0, 0.06, vY / h); gl_FragColor = vec4(c * a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 4;
  return m;
};
/** a slab of sunlight from a window: the rectangle (w x h, in the YZ plane at the origin, facing +x) swept `len` metres
 *  along dir; stripes = number of blind slats across the height (0 = none) */
export const lightShaft = (w: number, h: number, dir: THREE.Vector3, len: number, color: THREE.ColorRepresentation, k = 0.2, stripes = 0) => {
  const d = dir.clone().normalize().multiplyScalar(len);
  const P = (y: number, z: number, t: number) => [d.x * t, y + d.y * t, z + d.z * t];
  const pos: number[] = [], uv: number[] = [];
  const quad = (a: number[], b: number[], c2: number[], e: number[], ua: number[], ub: number[], uc: number[], ue: number[]) => { pos.push(...a, ...b, ...c2, ...a, ...c2, ...e); uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ue); };
  const n = 9; // sheets through the volume so it reads as depth, not as two faces
  for (let i = 0; i < n; i++) {
    const z = -w / 2 + (w * i) / (n - 1);
    quad(P(-h / 2, z, 0), P(h / 2, z, 0), P(h / 2, z, 1), P(-h / 2, z, 1), [0, 0], [0, 1], [1, 1], [1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, k: { value: k / n * 3.0 }, stripes: { value: stripes } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 c; uniform float k; uniform float stripes; varying vec2 vUv; void main(){ float s = stripes > 0.0 ? smoothstep(0.25, 0.6, abs(fract(vUv.y * stripes) - 0.5) * 2.0) : 1.0; float edge = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y); float a = k * s * edge * (1.0 - smoothstep(0.55, 1.0, vUv.x)) * smoothstep(0.0, 0.05, vUv.x); gl_FragColor = vec4(c * a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const m = new THREE.Mesh(g, mat);
  m.renderOrder = 4; m.frustumCulled = false;
  return m;
};
/** dust motes drifting in a box (additive soft points); call update(t) each frame */
export const dust = (count: number, size: [number, number, number], color: THREE.ColorRepresentation, px = 5) => {
  const pos = new Float32Array(count * 3), ph = new Float32Array(count);
  const h = (i: number, s: number) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i < count; i++) { pos[i * 3] = (h(i, 1) - 0.5) * size[0]; pos[i * 3 + 1] = (h(i, 2) - 0.5) * size[1]; pos[i * 3 + 2] = (h(i, 3) - 0.5) * size[2]; ph[i] = h(i, 4) * 6.28; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("ph", new THREE.BufferAttribute(ph, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, t: { value: 0 }, px: { value: px }, hpx: { value: 1920 } },
    vertexShader: "attribute float ph; uniform float t; uniform float px; uniform float hpx; varying float vA; void main(){ vec3 p = position + vec3(sin(t * 0.3 + ph) * 0.06, sin(t * 0.21 + ph * 1.7) * 0.05 + 0.02 * sin(t * 0.5 + ph), cos(t * 0.27 + ph * 1.3) * 0.06); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = px * (hpx / 1920.0) * (0.6 + 0.8 * fract(ph * 3.3)) * 2.2 / max(0.4, -mv.z); vA = 0.5 + 0.5 * sin(t * 1.3 + ph * 5.0); }",
    fragmentShader: "uniform vec3 c; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = (1.0 - smoothstep(0.2, 1.0, d)) * vA * 0.7; gl_FragColor = vec4(c * a, a); }",
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.renderOrder = 5; pts.frustumCulled = false;
  return { pts, update: (t: number, hpx: number) => { mat.uniforms.t.value = t; mat.uniforms.hpx.value = hpx; } };
};
