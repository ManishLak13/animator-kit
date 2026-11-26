// Camera motion blur (references/CAMERA_FLOW.md 4c). Tested on the flowtest sandbox, 2026-11-08.
//
// Deterministic and camera-only: each pixel's world position is rebuilt from the depth buffer, projected with the camera
// from half a frame earlier (a 180-degree shutter), and the colour is averaged along the screen path between the two.
// No extra renders. Moving objects (cards, props) get only the camera's share of the blur.
//
// Usage (FlowShot.tsx does all of this):
//   const blur = new CamBlur({ maxLen: 0.12 });      // in the EffectComposer AFTER the lens blur, BEFORE bloom
//   each frame, after the render camera is placed:
//     placeCamera(prevCam, rig.camBase(id, f - 0.5)); // camBase = no kicks: impact shakes must not smear
//     blur.set(cam, prevCam, blurOn(rig, timeline, id, f));
//
// Settings that were tested:
//   - smear length is measured in frame-HEIGHT units: length(vel * vec2(9/16, 1)). The first draft used (9, 16), so
//     the maxLen clamp cut every smear to almost nothing.
//   - maxLen 0.12 caps a streak at 12 % of the frame (about the longest reference streak).
//   - smears under ~1.5 px at 720x1280 are skipped, so slow carriers and faces in holds stay sharp.
//   - 24 taps with interleaved-gradient-noise jitter (fixed per pixel, identical every render: no banding, no flicker).
// Check it on VIDEO frames (ffmpeg from the mp4), never on renderStill stills: a still shows nothing wrong when the blur
// is off, too weak or doubled.
import { Effect, EffectAttribute, BlendFunction } from "postprocessing";
import { Matrix4, PerspectiveCamera, Texture, Uniform } from "three";
import type { CameraRig } from "./camera";
import type { Flight } from "./timeline";

const frag = /* glsl */ `
uniform mat4 invProj;
uniform mat4 camToWorld;
uniform mat4 prevViewProj;
uniform float maxLen;
uniform float on;
uniform highp sampler2D depthCopy;
uniform float useCopy;
void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  if (on < 0.5) { outputColor = inputColor; return; }
  float dz = useCopy > 0.5 ? unpackRGBAToDepth(texture2D(depthCopy, uv)) : depth;
  vec4 v = invProj * vec4(uv * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0);
  v /= v.w;
  vec4 p = prevViewProj * (camToWorld * v);
  vec2 vel = uv - (p.xy / p.w * 0.5 + 0.5);
  float L = length(vel * vec2(9.0 / 16.0, 1.0));         // in frame-height units (uv.x spans the 9/16-as-wide width)
  if (L < 0.0012) { outputColor = inputColor; return; }  // < ~1.5 px at 720x1280: no visible smear
  vel *= min(1.0, maxLen / L);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 24; i++) acc += texture2D(inputBuffer, uv + vel * ((float(i) + 0.5 + j) / 24.0 - 0.5));
  outputColor = acc / 24.0;
}`;

/** the post effect. DEPTH | CONVOLUTION makes @react-three/postprocessing give it its own pass (it samples neighbours). */
export class CamBlur extends Effect {
  constructor({ maxLen = 0.12 } = {}) {
    super("CamBlur", frag, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH | EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, Uniform>([
        ["invProj", new Uniform(new Matrix4())], ["camToWorld", new Uniform(new Matrix4())], ["prevViewProj", new Uniform(new Matrix4())],
        ["maxLen", new Uniform(maxLen)], ["on", new Uniform(1)], ["depthCopy", new Uniform(null)], ["useCopy", new Uniform(0)],
      ]),
    });
  }
  /** read depth from a DepthCopyPass texture: the composer's own depth is spoiled once a pass draws into its buffer */
  set depthCopy(t: Texture) { this.uniforms.get("depthCopy")!.value = t; this.uniforms.get("useCopy")!.value = 1; }
  /** cam = this frame's camera (already placed); prev = the camera half a frame earlier, placed with placeCamera too */
  set(cam: PerspectiveCamera, prev: PerspectiveCamera, on: boolean) {
    (this.uniforms.get("invProj")!.value as Matrix4).copy(cam.projectionMatrixInverse);
    (this.uniforms.get("camToWorld")!.value as Matrix4).copy(cam.matrixWorld);
    (this.uniforms.get("prevViewProj")!.value as Matrix4).multiplyMatrices(prev.projectionMatrix, prev.matrixWorldInverse);
    this.uniforms.get("on")!.value = on ? 1 : 0;
  }
}

/**
 * whether to blur flight `id` at frame f. Off across a hard-cut key, and off on the first frame of a flight that is
 * entered by a hard cut (no dissolve): its half-frame-earlier camera belongs to another place, so it would smear the
 * whole frame. Inside a dissolve both flights stay on, because both cameras are moving.
 */
export const blurOn = (rig: CameraRig, flights: Flight[], xfade: Record<number, number>, id: number, f: number) => {
  const s = flights[id - 1];
  return !rig.cutBetween(id, f - 0.5, f) && !(f === s.a && !xfade[id]);
};
