"""Contact sheet straight from an mp4 (checks real video frames, not stills).
usage: python scripts/vsheet.py video.mp4 out.jpg --first 217 --frames 0:188:3 [--cols 10] [--w 120]
  --first  film frame number of the clip's frame 0 (labels only)
  --frames start:stop:step in clip frames, or a comma list
"""
import argparse, subprocess
import numpy as np
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("out")
ap.add_argument("--first", type=int, default=0); ap.add_argument("--frames", default="0:60:1")
ap.add_argument("--cols", type=int, default=10); ap.add_argument("--w", type=int, default=120)
a = ap.parse_args()
w, h = a.w, round(a.w * 16 / 9)
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-vf", f"scale={w}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3)
if ":" in a.frames:
    s0, s1, st = (int(x) for x in a.frames.split(":"))
    idx = list(range(s0, min(s1, len(F)), st))
else:
    idx = [int(x) for x in a.frames.split(",")]
rows = -(-len(idx) // a.cols)
sheet = Image.new("RGB", (a.cols * w, rows * (h + 14)), "black")
d = ImageDraw.Draw(sheet)
for k, i in enumerate(idx):
    x, y = (k % a.cols) * w, (k // a.cols) * (h + 14)
    sheet.paste(Image.fromarray(F[i]), (x, y + 14))
    d.text((x + 2, y + 1), str(i + a.first), fill=(255, 230, 0))
sheet.save(a.out, quality=90)
print(a.out, sheet.size)
