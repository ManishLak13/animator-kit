# usage: python scripts/plan_sheet.py <story.ts> <prefix> <frames.txt> <out_prefix> [cols]
# contact sheets of shot-plan stills, each tile labelled "f<frame> s<shot> <beat>" (review only, never in the video)
import re, sys
from PIL import Image, ImageDraw, ImageFont
story, prefix, frames_txt, outp = sys.argv[1:5]
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 6
src = open(story).read()
shots = [(int(i), int(a), b, beat) for i, a, b, beat in re.findall(r'\{ id: (\d+), a: (\d+), b: (\w+),[^}]*?beat: "([^"]*)"', src)]
def shot_of(f):
    best = shots[0]
    for s in shots:
        if f >= s[1]: best = s
    return best
frames = [int(x) for x in open(frames_txt).read().strip().split(",")]
tiles = []
for f in frames:
    im = Image.open(f"{prefix}{f}.jpg"); im = im.resize((im.width // 2, im.height // 2))
    s = shot_of(f)
    lab = Image.new("RGB", (im.width, 46), "white"); d = ImageDraw.Draw(lab)
    try: font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial.ttf", 14)
    except Exception: font = ImageFont.load_default()
    d.text((4, 2), f"f{f}  shot {s[0]}", fill="black", font=font)
    d.text((4, 22), s[3][:38], fill="#444", font=font)
    t = Image.new("RGB", (im.width, im.height + 46), "white"); t.paste(lab, (0, 0)); t.paste(im, (0, 46)); tiles.append(t)
per = cols * 2
for k in range(0, len(tiles), per):
    chunk = tiles[k:k + per]; w, h = chunk[0].size; rows = (len(chunk) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), "#888")
    for i, t in enumerate(chunk): sheet.paste(t, ((i % cols) * (w + 4), (i // cols) * (h + 4)))
    sheet.save(f"{outp}{k // per + 1}.jpg", quality=88); print(f"{outp}{k // per + 1}.jpg", sheet.size)
