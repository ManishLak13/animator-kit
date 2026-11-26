// Burned-in caption layer over the picture (added after the bridge short: posted to Shorts, TikTok and Reels, often watched
// muted). Bold rounded white type (Arial Rounded Bold) with the cast's plum ink as a thick outline, 1-3 words at a time, the word being
// spoken in warm yellow, a small pop-in on every new chunk. Sits at ~64 % of the frame height: clear of the platform
// buttons on the right and the caption / username overlay at the bottom. Sized at 1080x1920 and scaled with the frame.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CAPTIONS } from "./captionData";

const INK = "#241726", ACTIVE = "#ffe330";
const FONT = "BeerFloodCaption";
/** a solid plum outline r px thick, drawn as a ring of 32 hard text shadows (the headless Chrome ignores
 *  -webkit-text-stroke + paint-order on HTML text) */
const ring = (r: number) => Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2;
  return `${(Math.cos(a) * r).toFixed(2)}px ${(Math.sin(a) * r).toFixed(2)}px 0 ${INK}`;
}).join(", ");

const useFont = () => {
  const [handle] = useState(() => delayRender("caption font"));
  useEffect(() => {
    const ff = new FontFace(FONT, `url(${staticFile("captions/caption.ttf")})`);
    ff.load().then((f) => { document.fonts.add(f); continueRender(handle); }).catch(() => continueRender(handle));
  }, [handle]);
};

export const Captions: React.FC = () => {
  useFont();
  const f = useCurrentFrame();
  const { height } = useVideoConfig();
  const k = height / 1920;
  const c = CAPTIONS.find((x) => f >= x.a && f < x.b);
  if (!c) return null;
  const age = f - c.a, pop = age < 3 ? [0.86, 0.95, 1.02][age] : 1;
  const active = c.w.reduce((acc, [, s], i) => (f >= s ? i : acc), 0);
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center" }}>
      <div style={{ position: "absolute", top: 1180 * k, width: 940 * k, textAlign: "center", transform: `scale(${pop})`,
        fontFamily: `${FONT}, "Arial Rounded MT Bold", sans-serif`, fontSize: 100 * k, lineHeight: 1.08, letterSpacing: 0.5 * k,
        filter: `drop-shadow(0 ${7 * k}px ${2 * k}px rgba(36,23,38,0.55))` }}>
        {c.w.map(([w], i) => (
          <span key={i} style={{ color: i === active ? ACTIVE : "#ffffff", textShadow: ring(11 * k), margin: `0 ${10 * k}px`, display: "inline-block" }}>{w}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
