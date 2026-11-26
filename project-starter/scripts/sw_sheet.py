# usage: python scripts/sw_sheet.py <prefix> <n> <cols> <out.jpg>   (look-test sheet + mean brightness per still)
import sys
from PIL import Image
import numpy as np
pre, n, cols, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
ims = [Image.open(f"{pre}{i}.jpg") for i in range(n)]
w, h = ims[0].size
rows = (n + cols - 1) // cols
s = Image.new("RGB", (w * cols, h * rows), "#111")
for i, im in enumerate(ims):
    s.paste(im, ((i % cols) * w, (i // cols) * h))
    a = np.asarray(im.convert("L"), dtype=float) / 255
    print(i, "brightness %.2f  blown %.1f%%" % (a.mean(), 100 * (a > 0.97).mean()))
s.save(out, quality=86)
