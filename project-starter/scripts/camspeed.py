"""Camera speed per frame of a vertical mp4, in px/f at 720x1280 (the units of references/reports/motion.md and
references/CAMERA_FLOW.md). Same method used on the flow reference: frames scaled to 72x128 grey, 9 tiles (caption
band 52-72 % of the height left out), integer SAD search +-12 px with parabolic sub-pixel peaks, robust least-squares
translation + zoom fit, speed = |t| + |zoom| x 734 px, Gaussian smoothing sigma 1.2 f.

usage: python scripts/camspeed.py video.mp4 [start_s] [dur_s]   -> stats + per-second means (json-ish text)
"""
import subprocess, sys, json
import numpy as np

W, H, T, R = 72, 128, 14, 12


def frames(path, ss=None, t=None):
    cmd = ["ffmpeg", "-v", "error"] + (["-ss", str(ss)] if ss is not None else []) + ["-i", path] + (["-t", str(t)] if t is not None else [])
    cmd += ["-vf", f"scale={W}:{H}:flags=area,format=gray", "-f", "rawvideo", "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)


def tiles():
    ys = []
    for a, b in [(0.06, 0.26), (0.27, 0.5), (0.74, 0.96)]:
        for y in (round(a * H), round((a + b) / 2 * H - T / 2)):
            ys.append(max(R, min(y, H - T - R - 1)))
    xs = [R, round(W / 2 - T / 2), W - T - R]
    return [(x, y) for y in ys for x in xs]


def fit(A, B, tl):
    pts = []
    for x, y in tl:
        a = A[y:y + T, x:x + T]
        if np.abs(a - a.mean()).mean() < 4:
            continue
        S = np.full((2 * R + 1, 2 * R + 1), np.inf)
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                S[dy + R, dx + R] = np.abs(a - B[y + dy:y + dy + T, x + dx:x + dx + T]).sum()
        by, bx = np.unravel_index(np.argmin(S), S.shape)

        def g(l, c, r):
            d = l - 2 * c + r
            return 0.5 * (l - r) / d if d > 0 else 0.0
        sx = g(S[by, bx - 1], S[by, bx], S[by, bx + 1]) if 0 < bx < 2 * R else 0.0
        sy = g(S[by - 1, bx], S[by, bx], S[by + 1, bx]) if 0 < by < 2 * R else 0.0
        pts.append((x + T / 2 - W / 2, y + T / 2 - H / 2, bx - R + sx, by - R + sy))
    if len(pts) < 3:
        return None
    P = np.array(pts)
    use = np.ones(len(P), bool)
    for _ in range(3):
        p = P[use]
        n = len(p)
        sx, sy = p[:, 0].sum(), p[:, 1].sum()
        sp = (p[:, 0] ** 2 + p[:, 1] ** 2).sum()
        spd = (p[:, 0] * p[:, 2] + p[:, 1] * p[:, 3]).sum()
        den = sp - (sx * sx + sy * sy) / n or 1
        z = (spd - (sx * p[:, 2].sum() + sy * p[:, 3].sum()) / n) / den
        tx, ty = (p[:, 2].sum() - z * sx) / n, (p[:, 3].sum() - z * sy) / n
        res = np.hypot(P[:, 2] - tx - z * P[:, 0], P[:, 3] - ty - z * P[:, 1])
        thr = max(1.0, 2.5 * np.median(res[use]))
        nu = res <= thr
        if nu.sum() < 3:
            break
        use = nu
    return tx * 10, ty * 10, z  # 720p px, 720p px, zoom fraction


def main():
    path = sys.argv[1]
    ss = float(sys.argv[2]) if len(sys.argv) > 2 else None
    t = float(sys.argv[3]) if len(sys.argv) > 3 else None
    F = frames(path, ss, t)
    tl = tiles()
    out = [fit(F[i - 1], F[i], tl) or (0.0, 0.0, 0.0) for i in range(1, len(F))]
    sp = np.array([np.hypot(a, b) + abs(z) * 734 for a, b, z in out])
    # hard cuts: grey histogram jump > 0.2 (reference cuts 0.36-0.39, dissolves and moves stay below); the pair across a
    # cut has no camera motion, so it takes the mean of its neighbours and is left out of the stats
    hist = np.stack([np.histogram(f, 32, (0, 256))[0] for f in F]) / (W * H)
    hd = np.abs(np.diff(hist, axis=0)).sum(1) / 2
    cut = hd > 0.2
    for i in np.where(cut)[0]:
        nb = [sp[j] for j in (i - 1, i + 1) if 0 <= j < len(sp) and not cut[j]]
        sp[i] = np.mean(nb) if nb else 0.0
    k = np.exp(-np.arange(-3, 4) ** 2 / (2 * 1.44)); k /= k.sum()
    sm = np.convolve(np.pad(sp, 3, mode="edge"), k, mode="valid")
    keep = ~cut
    zz = np.array([o[2] for o in out])
    peaks = [i for i in range(3, len(sm) - 3) if sm[i] >= 6 and sm[i] == sm[max(0, i - 8):i + 9].max()]
    cuts = [int(i) + 1 for i in np.where(cut)[0]]
    sm_all, sm = sm, sm[keep]
    zz = zz[keep]
    peaks = [i for i in peaks if keep[i]]
    st = {
        "frames": len(F), "hard_cuts_at": cuts, "still_lt0.3": round(float((sm < 0.3).mean()), 3), "drift_0.3_2": round(float(((sm >= 0.3) & (sm < 2)).mean()), 3),
        "move_ge2": round(float((sm >= 2).mean()), 3), "median": round(float(np.median(sm)), 1), "p75": round(float(np.percentile(sm, 75)), 1),
        "p90": round(float(np.percentile(sm, 90)), 1), "max": round(float(sm.max()), 1), "moves_per_10s": round(len(peaks) / (len(F) / 300), 1),
        "peak_speeds": [round(float(sm_all[i]), 0) for i in peaks], "push_in_frac": round(float((zz > 0.0005).mean()), 2),
        "median_abs_zoom_pct": round(float(np.median(np.abs(zz)) * 100), 2),
        "per_second": [round(float(sm_all[i:i + 30].mean()), 1) for i in range(0, len(sm_all), 30)],
    }
    print(json.dumps(st))
    np.save(path.rsplit(".", 1)[0] + "_speed.npy", sm_all)


if __name__ == "__main__":
    main()
