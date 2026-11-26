// The flow composition shell: one three.js canvas per visible flight, stacked for dissolves, each with the camera
// motion blur in its post chain. Tested layout from the flowtest sandbox (2026-11-08).
//
//   <FlowStack layers={timeline.layersAt(f)} background="#cfe3f2" render={(l) =>
//     <FlowShot id={l.id} alpha={l.alpha} rig={rig} timeline={timeline} makeWorld={makeWorld} makePost={makePost} />}>
//     {flash and captions go here, on top of every canvas}
//   </FlowStack>
//
// FlowShot, per frame:
//   1. places the render camera from rig.camAt(id, f) (kicks included);
//   2. calls world.update(id, f, cam, scene) to pose the set, cast and lights (it returns the focus point, or nothing to
//      use the camera's look point);
//   3. places the previous camera from rig.camBase(id, f - 0.5) and feeds CamBlur (blurOn turns it off across hard cuts);
//   4. calls post.frame(...) so the short can set lens focus, grade, etc.
// Post order: post.before (ink, lens pre, lens main) -> CamBlur -> post.after (bloom, tone mapping, grade).
// Without makePost the chain is just CamBlur -> NEUTRAL tone mapping (enough for tests).
//
// makeWorld and makePost must be STABLE functions (module level, or a useCallback in the parent). A new function each
// render rebuilds the world and the passes every frame.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer as RawComposer } from "@react-three/postprocessing";
import { Effect, Pass, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { CameraRig, FAR, NEAR, placeCamera } from "./camera";
import { CamBlur, blurOn } from "./motionblur";
import type { Flight, Layer } from "./timeline";

const EffectComposer = RawComposer as unknown as React.FC<{ multisampling: number; children: React.ReactNode }>;

/** what a short's world must provide: one root object, posed every frame */
export type FlowWorld = {
  root: THREE.Object3D;
  update: (id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) => THREE.Vector3 | void;
};
/** a short's post chain around the blur (effects or whole passes such as InkPass); `frame` runs every frame after the blur is set */
export type PostChain = {
  before?: (Effect | Pass)[];
  after?: (Effect | Pass)[];
  /** a DepthCopyPass texture for the camera blur to read (put the pass first in `before`) */
  depth?: THREE.Texture;
  /** longest camera-blur smear for a flight, in frame heights (overrides the maxLen prop) */
  maxLen?: (id: number) => number;
  frame?: (ctx: { id: number; f: number; cam: THREE.PerspectiveCamera; focus: THREE.Vector3 }) => void;
  dispose?: () => void;
};
type TimelineLike = { flights: Flight[]; xfade: Record<number, number> };

export type FlowShotProps = {
  id: number;                  // flight id
  alpha: number;               // layer opacity (from layersAt)
  rig: CameraRig;
  timeline: TimelineLike;
  makeWorld: () => FlowWorld;
  makePost?: (scene: THREE.Scene, cam: THREE.PerspectiveCamera) => PostChain;
  blur?: boolean;              // default true; false renders a no-blur copy for A/B
  maxLen?: number;             // longest smear, in frame heights (default 0.12)
  width?: number; height?: number;
  dpr?: number;                // test stills only: R3F clamps dpr to >= 1 unless it is set
};

const Inner: React.FC<Omit<FlowShotProps, "alpha" | "width" | "height" | "dpr">> = ({ id, rig, timeline, makeWorld, makePost, blur = true, maxLen = 0.12 }) => {
  const f = useCurrentFrame();
  const { camera, scene } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const world = useMemo(makeWorld, [makeWorld]);
  const chain = useMemo<PostChain>(() => makePost?.(scene, cam) ?? { after: [new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })] }, [makePost, scene, cam]);
  const camBlur = useMemo(() => { const b = new CamBlur({ maxLen }); if (chain.depth) b.depthCopy = chain.depth; return b; }, [maxLen, chain]);
  const prevCam = useMemo(() => new THREE.PerspectiveCamera(), []);
  const focus = useMemo(() => new THREE.Vector3(), []);
  // the dissolve layer unmounts its canvas when the dissolve ends: free the passes' render targets
  useEffect(() => () => chain.dispose?.(), [chain]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      {[...(chain.before ?? []), ...(blur ? [camBlur] : []), ...(chain.after ?? [])].map((e, i) => <primitive key={i} object={e} dispose={null} />)}
    </EffectComposer>
  ), [chain, camBlur, blur]);

  const c = rig.camAt(id, f);
  placeCamera(cam, c, cam.aspect);
  const p = world.update(id, f, cam, scene);
  if (p) focus.copy(p); else focus.set(...c.look);
  placeCamera(prevCam, rig.camBase(id, f - 0.5), cam.aspect);
  camBlur.set(cam, prevCam, blurOn(rig, timeline.flights, timeline.xfade, id, f));
  if (chain.maxLen) camBlur.uniforms.get("maxLen")!.value = chain.maxLen(id);
  chain.frame?.({ id, f, cam, focus });
  return (
    <>
      <primitive object={world.root} dispose={null} />
      {post}
    </>
  );
};

/** one flight's canvas at a given opacity */
export const FlowShot: React.FC<FlowShotProps> = ({ alpha, width = 1080, height = 1920, dpr, ...rest }) => (
  <AbsoluteFill style={{ opacity: alpha }}>
    <ThreeCanvas width={width} height={height} {...(dpr ? { dpr } : {})} shadows
      gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
      camera={{ fov: 40, near: NEAR, far: FAR }}>
      <Inner {...rest} />
    </ThreeCanvas>
  </AbsoluteFill>
);

/**
 * the dissolve stack: draws layersAt(f) in order (outgoing underneath at alpha 1, incoming on top fading in), then
 * `children` (flash, captions) above everything. The React keys are "base" and "over", NOT the flight id: the base
 * canvas survives every flight change (the world is not rebuilt, so no blank first frame), and only the top canvas
 * mounts for the dissolve.
 */
export const FlowStack: React.FC<{ layers: Layer[]; render: (l: Layer) => React.ReactNode; background?: string; children?: React.ReactNode }> = ({ layers, render, background = "#000000", children }) => (
  <AbsoluteFill style={{ background }}>
    {layers.map((l, i) => <React.Fragment key={i ? "over" : "base"}>{render(l)}</React.Fragment>)}
    {children}
  </AbsoluteFill>
);
