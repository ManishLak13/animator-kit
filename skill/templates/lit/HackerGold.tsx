// "Hacker Gold": the film. One world (hacker room + kid's bedroom + four character cards) posed per frame from story.ts.
// Post per canvas: N8AO -> lens blur -> camera motion blur (FlowShot) -> bloom -> ACES tone map -> vignette. No ink.
import React, { useEffect, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, Pass, DepthCopyPass } from "postprocessing";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore n8ao ships no types
import { N8AOPostPass } from "n8ao";
import { Kit, loadKit } from "./pbr/kit";
import { Card } from "./pbr/card";
import { Room, TEX, MODELS } from "./room";
import { KidRoom } from "./kidroom";
import { LensBlur } from "./lensblur";
import { Pen, bodyFront, Outfit, SKINS, LIP, mix } from "./toon";
import { FlowStack, FlowShot, FlowWorld, PostChain } from "./flow/FlowShot";
import { Captions } from "./CaptionLayer";
import { TOTAL, FLIGHTS, timeline, rig, roomState, kidState, hackerAt, partnerAt, generalAt, kidAt, lip, Act, THUMBS, THUMB_ID0, THUMB_TL } from "./story";

export const HACKER_FRAMES = TOTAL;

const UNIFORM = { jacket: "#5f6d4c", pants: "#3c4233", boots: "#1e1a1c", collarCol: "#e9e3d2", buttons: "#c9b36a" };
const HACKER: Outfit = { ...UNIFORM, hat: "hair", hair: "#1c1418", specs: true, skin: SKINS[0] };
const PARTNER: Outfit = { ...UNIFORM, hat: "cap", cap: "#56633f", band: "#b8322c", skin: SKINS[2], build: "tall" };
const GENERAL: Outfit = { jacket: "#4d5a3c", pants: "#3c4233", boots: "#1e1a1c", hat: "cap", cap: "#4d5a3c", band: "#b8322c", braid: true, buttons: "#e8c45a", sash: "#b8322c", star: true, moustache: "#2a2024", skin: SKINS[1], build: "stout", waist: "#2a2420" };
const KID: Outfit = { jacket: "#f08a2c", pants: "#3b5b9a", boots: "#f4f1ea", hat: "hair", hair: "#7a4a22", skin: SKINS[0], build: "kid", tee: true };

let KIT: Kit | null = null;
const makeWorld = (): FlowWorld => {
  const root = new THREE.Group(), room = new Room(KIT!), kroom = new KidRoom(KIT!);
  root.add(room.group, kroom.group);
  const cards = { hacker: new Card(root), partner: new Card(root), general: new Card(root), kid: new Card(root) };
  const pose = (card: Card, who: "hacker" | "partner" | "general" | "kid", o: Outfit, a: Act, f: number, cam: THREE.Camera, on: boolean) => {
    card.group.visible = on && a.show;
    if (!card.group.visible) return;
    const back = cam.position.z < a.pos[2] - 0.15;
    const m = back ? null : lip(who, f);
    const skin = a.red ? mix(o.skin ?? SKINS[0], "#e2452f", a.red * 0.85) : o.skin;
    const key = [back, a.expr, a.mode, JSON.stringify(a.prop ?? 0), a.look ?? 0, (a.tilt ?? 0).toFixed(2), a.mode === "march" ? Math.round((a.phase ?? 0) * 12) : 0, m, a.blink && !m ? 1 : 0, skin].join("|");
    card.draw(key, (g) => {
      LIP.mouth = m;
      bodyFront(new Pen(g), { ...o, skin }, { mode: a.mode, expr: a.expr, prop: a.prop, look: back ? 0 : a.look, tilt: a.tilt, phase: a.phase, back, blink: !!a.blink && !m });
      LIP.mouth = null;
    });
    card.place(a.pos[0], a.pos[1], a.pos[2], cam, 1, false, a.mode === "sit" ? 0.35 : 0);
  };
  return {
    root,
    update: (id, f, cam, scene) => {
      const th = id >= THUMB_ID0 ? THUMBS[id - THUMB_ID0] : null;
      if (th) f = th.tf;
      const s = th ?? FLIGHTS[id - 1], inRoom = s.place === "room";
      const on = (who: string) => !th || th.only === who;
      const ov = (who: string, a: Act): Act => (th && th.only === who ? { ...a, ...th.act } : a);
      scene.environment = KIT!.env; scene.background = new THREE.Color("#05060a"); scene.fog = null;
      room.group.visible = inRoom; kroom.group.visible = !inRoom;
      if (inRoom) room.update(roomState(f), f, scene, 1920); else kroom.update(kidState(f), f, scene, 1920);
      pose(cards.hacker, "hacker", HACKER, ov("hacker", hackerAt(f)), f, cam, inRoom && on("hacker"));
      pose(cards.partner, "partner", PARTNER, partnerAt(f), f, cam, inRoom && on("partner"));
      pose(cards.general, "general", GENERAL, ov("general", generalAt(f)), f, cam, inRoom && on("general"));
      pose(cards.kid, "kid", KID, ov("kid", kidAt(f)), f, cam, !inRoom && on("kid"));
      return new THREE.Vector3(...s.focus);
    },
  };
};
const fwd = new THREE.Vector3(), fpt = new THREE.Vector3();
const makePost = (scene: THREE.Scene, cam: THREE.PerspectiveCamera): PostChain => {
  const ao = new N8AOPostPass(scene, cam, 1080, 1920) as Pass & { configuration: Record<string, unknown>; setQualityMode: (m: string) => void };
  Object.assign(ao.configuration, { aoRadius: 0.55, distanceFalloff: 1.0, intensity: 2.6, color: new THREE.Color("#0a0608"), halfRes: false, gammaCorrection: false, screenSpaceRadius: false });
  ao.setQualityMode("High");
  // the composer's depth texture is spoiled after the first pass that draws into its buffer (MSAA resolve), so the lens
  // and the camera blur read this copy, taken first
  const dcopy = new DepthCopyPass();
  const lens = new LensBlur({ maxCoC: 24, nearScale: 1.2 }); lens.depthCopy = dcopy.texture;
  const bloom = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.75, luminanceThreshold: 1.0, luminanceSmoothing: 0.25, mipmapBlur: true, levels: 7, radius: 0.72 });
  const mip = bloom.mipmapBlurPass, setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  const tone = new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC });
  const vig = new VignetteEffect({ offset: 0.28, darkness: 0.5 });
  return {
    before: [dcopy, ao, lens.pre, lens.main],
    depth: dcopy.texture,
    // the sideways pan along the screens must stay readable: almost no smear there
    maxLen: (id) => (FLIGHTS[id - 1]?.name === "rackPan" ? 0.003 : 0.08),
    after: [bloom, tone, vig],
    frame: ({ id, cam: c, focus }) => {
      c.getWorldDirection(fwd);
      lens.focus = Math.max(0.3, fpt.copy(focus).sub(c.position).dot(fwd));
      // x1.6: with true depth the wall behind a close-up only gets about half of cInf, so this keeps the approved softness
      lens.cInf = 1.6 * (id >= THUMB_ID0 ? THUMBS[id - THUMB_ID0] : FLIGHTS[id - 1]).cInf;
    },
    dispose: () => undefined,
  };
};

const Film: React.FC = () => {
  const f = useCurrentFrame();
  return <FlowStack layers={timeline.layersAt(f)} background="#05060a"
    render={(l) => <FlowShot id={l.id} alpha={l.alpha} rig={rig} timeline={timeline} makeWorld={makeWorld} makePost={makePost} maxLen={0.08} />} />;
};
export const HackerGoldShort: React.FC = () => {
  const [kit, setKit] = useState<Kit | null>(KIT);
  const [handle] = useState(() => delayRender("hacker gold kit", { timeoutInMilliseconds: 180000 }));
  useEffect(() => { loadKit({ tex: TEX, models: MODELS, hdri: "small_empty_room_1" }).then((k) => { KIT = k; setKit(k); continueRender(handle); }).catch((e) => console.error("kit failed", String(e))); }, [handle]);
  if (!kit) return null;
  const thumb = (getInputProps() as { thumb?: number }).thumb;
  if (thumb) return <AbsoluteFill><FlowStack layers={[{ id: THUMB_ID0 + thumb - 1, alpha: 1 }]} background="#05060a"
    render={(l) => <FlowShot id={l.id} alpha={1} rig={rig} timeline={THUMB_TL} makeWorld={makeWorld} makePost={makePost} blur={false} />} /></AbsoluteFill>;
  const caps = (getInputProps() as { captions?: boolean }).captions !== false;
  return <AbsoluteFill><Film />{caps && <Captions />}</AbsoluteFill>;
};
