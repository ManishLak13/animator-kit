"""usage: python scripts/sb_sheets.py <dir with f_<frame>.jpg> <out prefix> [per_row=11]  -> labelled contact sheets"""
import subprocess, glob, re, sys, os
d, out = sys.argv[1], sys.argv[2]; per = int(sys.argv[3]) if len(sys.argv) > 3 else 11
num = lambda p: int(re.findall(r"(\d+)\.jpg$", p)[0])
fs = sorted(glob.glob(os.path.join(d, "f_*.jpg")), key=num)
for k in range(0, len(fs), per):
    grp = fs[k:k + per]
    ins = sum([["-i", f] for f in grp], [])
    lab = "".join("[%d:v]scale=270:480[v%d];" % (i, i) for i, g in enumerate(grp))
    subprocess.run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", lab + "".join("[v%d]" % i for i in range(len(grp))) + "hstack=inputs=%d" % len(grp), "-q:v", "3", "%s%d.jpg" % (out, k // per)], check=True)
print(len(fs), "stills")
