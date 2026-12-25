"""產生 data/dem/*.png 與 data/dem/index.json：臺灣全島與十座園區的真實數值高程。

資料來源：Terrain Tiles（Mapzen / Tilezen，公開資料，AWS Open Data）。
編碼：R*256+G = 公尺 + 10000。範圍為 Web Mercator 正方形（臺灣為長方形），列由北往南。
用法：python tools/build_dem.py        需要 numpy、Pillow
"""
import io, json, math, pathlib, urllib.request
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "dem"
CACHE = pathlib.Path(__import__("tempfile").gettempdir()) / "np3d_terrarium"
CACHE.mkdir(exist_ok=True)

# id: (中心經度, 中心緯度, 邊長公里)
PARKS = {
    "kenting": (120.795, 21.992, 28),
    "yushan": (121.038, 23.400, 50),
    "yangmingshan": (121.555, 25.175, 19),
    "taroko": (121.475, 24.213, 50),
    "sheipa": (121.170, 24.390, 37),
    "kinmen": (118.345, 24.450, 27),
    "dongsha": (116.815, 20.705, 32),
    "taijiang": (120.115, 23.050, 28),
    "penghu": (119.590, 23.262, 22),
    "shoushan": (120.280, 22.655, 13),
}
SIZE = 257
TAIWAN = (119.15, 21.70, 122.15, 25.50)
TW_W = 385


def merc(lon, lat):
    return (lon + 180) / 360, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2


def tile(z, x, y):
    f = CACHE / f"{z}_{x}_{y}.png"
    if not f.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
        f.write_bytes(urllib.request.urlopen(url, timeout=60).read())
    a = np.asarray(Image.open(io.BytesIO(f.read_bytes())).convert("RGB")).astype(float)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def sample(box, w, h):
    x0, y0, x1, y1 = box
    z = min(13, max(5, round(math.log2(w / (256 * (x1 - x0))) + 0.6)))
    n = 256 * 2 ** z
    tx0, ty0, tx1, ty1 = (int(v * n // 256) for v in (x0, y0, x1, y1))
    m = np.block([[tile(z, x, y) for x in range(tx0, tx1 + 1)] for y in range(ty0, ty1 + 1)])
    # 雙線性取樣，像素比大於 1 時先做面積平均
    ss = 3
    gx = (np.linspace(x0, x1, w)[:, None] + (np.arange(ss) - 1) / ss * (x1 - x0) / (w - 1)).ravel() * n - tx0 * 256 - 0.5
    gy = (np.linspace(y0, y1, h)[:, None] + (np.arange(ss) - 1) / ss * (y1 - y0) / (h - 1)).ravel() * n - ty0 * 256 - 0.5
    gx = gx.clip(0, m.shape[1] - 1.001); gy = gy.clip(0, m.shape[0] - 1.001)
    ix, iy = gx.astype(int), gy.astype(int); fx, fy = gx - ix, (gy - iy)[:, None]
    r0 = m[iy][:, ix] * (1 - fx) + m[iy][:, ix + 1] * fx
    r1 = m[iy + 1][:, ix] * (1 - fx) + m[iy + 1][:, ix + 1] * fx
    v = (r0 * (1 - fy) + r1 * fy).reshape(h, ss, w, ss)
    return v.mean(axis=(1, 3)), z


def save(name, v):
    e = np.clip(np.round(v) + 10000, 0, 65535).astype(np.uint16)
    Image.fromarray(np.dstack([e >> 8, e & 255, np.zeros_like(e)]).astype(np.uint8)).save(OUT / f"{name}.png", optimize=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    idx = {}
    for pid, (lon, lat, km) in PARKS.items():
        cx, cy = merc(lon, lat)
        half = km * 1000 / (40075016.686 * math.cos(math.radians(lat))) / 2
        box = (cx - half, cy - half, cx + half, cy + half)
        v, z = sample(box, SIZE, SIZE)
        # 原始圖磚在海域有極端無效值；海面以下在網站上都由水面遮住，保留淺海即可
        v = np.where(v < -400, -30, v)
        save(pid, v)
        idx[pid] = {"box": box, "km": km, "w": SIZE, "h": SIZE, "min": round(v.min()), "max": round(v.max())}
        print(pid, "z", z, idx[pid]["min"], idx[pid]["max"])
    x0, y1 = merc(TAIWAN[0], TAIWAN[1]); x1, y0 = merc(TAIWAN[2], TAIWAN[3])
    h = round(TW_W * (y1 - y0) / (x1 - x0))
    v, z = sample((x0, y0, x1, y1), TW_W, h)
    v = np.maximum(v, -400)
    save("taiwan", v)
    idx["taiwan"] = {"box": (x0, y0, x1, y1), "km": 0, "w": TW_W, "h": h, "min": round(v.min()), "max": round(v.max())}
    print("taiwan", z, TW_W, h, v.min(), v.max())
    (OUT / "index.json").write_text(json.dumps(idx), encoding="utf-8")


main()
