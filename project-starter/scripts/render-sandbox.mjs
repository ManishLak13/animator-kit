// usage: node scripts/render-sandbox.mjs <entry.tsx> <CompId> <out.mp4> [scale=0.5] [crf=20]   (PUBLIC_DIR picks the public folder)
import fs from "node:fs";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [entry, id, out, scale = "0.5", crf = "20"] = process.argv.slice(2);
const chromiumOptions = { gl: process.env.REMOTION_GL || "angle" };
const inputProps = process.env.INPUT_PROPS ? JSON.parse(process.env.INPUT_PROPS) : {};
const serveUrl = await bundle({ entryPoint: path.resolve(entry), publicDir: path.resolve(process.env.PUBLIC_DIR || "public") });
const composition = await selectComposition({ serveUrl, id, chromiumOptions, inputProps });
let last = 0;
await renderMedia({ composition, serveUrl, codec: "h264", crf: Number(crf), scale: Number(scale), outputLocation: out, inputProps, chromiumOptions, concurrency: Number(process.env.CONC || 3), ...(process.env.FRAMES ? { frameRange: process.env.FRAMES.split("-").map(Number) } : {}), timeoutInMilliseconds: 240000,
  onProgress: ({ renderedFrames }) => { if (renderedFrames - last >= 300) { last = renderedFrames; console.log("frames", renderedFrames); } } });
console.log("done", out);
