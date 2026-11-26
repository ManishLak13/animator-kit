"""Download CC0 assets from Poly Haven into public/pbr (textures: 1k jpg colour / GL normal / ARM; models: 1k glTF with
their textures; HDRIs: 1k .hdr). Skips files that already exist.

usage: python scripts/polyhaven.py tex <id> [<id> ...] | model <id> ... | hdri <id> ...   [--max-mb 60]
"""
import json, os, sys, urllib.request

ROOT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "pbr")
UA = {"User-Agent": "asset-fetch/1.0"}


def get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()


def save(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return 0
    os.makedirs(os.path.dirname(path), exist_ok=True)
    data = get(url)
    open(path, "wb").write(data)
    return len(data)


def tex(i):
    f = json.loads(get(f"https://api.polyhaven.com/files/{i}"))
    n = 0
    for key, out in [("Diffuse", "col"), ("nor_gl", "nor"), ("arm", "arm")]:
        if key not in f:
            print("  missing", key, i); continue
        n += save(f[key]["1k"]["jpg"]["url"], os.path.join(ROOT, "tex", i, out + ".jpg"))
    return n


def model(i, max_mb):
    f = json.loads(get(f"https://api.polyhaven.com/files/{i}"))
    g = f["gltf"]["1k"]["gltf"]
    total = g["size"] + sum(v["size"] for v in g.get("include", {}).values())
    if total > max_mb * 1e6:
        print(f"  SKIP {i}: {total / 1e6:.0f} MB"); return 0
    d = os.path.join(ROOT, "models", i)
    n = save(g["url"], os.path.join(d, i + ".gltf"))
    for rel, v in g.get("include", {}).items():
        n += save(v["url"], os.path.join(d, rel))
    return n


def hdri(i):
    f = json.loads(get(f"https://api.polyhaven.com/files/{i}"))
    return save(f["hdri"]["1k"]["hdr"]["url"], os.path.join(ROOT, "hdri", i + ".hdr"))


if __name__ == "__main__":
    args = sys.argv[1:]
    max_mb = 60
    if "--max-mb" in args:
        k = args.index("--max-mb"); max_mb = float(args[k + 1]); del args[k:k + 2]
    kind, ids = args[0], args[1:]
    tot = 0
    for i in ids:
        try:
            n = tex(i) if kind == "tex" else model(i, max_mb) if kind == "model" else hdri(i)
            tot += n; print(f"{kind} {i}: {n / 1e6:.1f} MB")
        except Exception as e:  # noqa
            print(f"{kind} {i}: FAILED {e}")
    print(f"total {tot / 1e6:.1f} MB")
