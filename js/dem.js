// 數值高程（DEM）讀取：data/dem/*.png，公尺 = R*256 + G − 10000；座標為 Web Mercator 0..1
let index = null;
const cache = new Map();

export const lngToX = (lng) => (lng + 180) / 360;
export const latToY = (lat) => (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2;
export const xToLng = (x) => x * 360 - 180;
export const yToLat = (y) => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;

export async function loadDem(id) {
  if (cache.has(id)) return cache.get(id);
  index ??= await (await fetch('./data/dem/index.json')).json();
  const meta = index[id];
  const r = await fetch(`./data/dem/${id}.png`);
  if (!meta || !r.ok) throw new Error(`沒有 ${id} 的高程資料`);
  const bmp = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = document.createElement('canvas');
  c.width = meta.w;
  c.height = meta.h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(bmp, 0, 0);
  const px = x.getImageData(0, 0, meta.w, meta.h).data;
  const m = new Float32Array(meta.w * meta.h);
  for (let i = 0; i < m.length; i++) m[i] = px[i * 4] * 256 + px[i * 4 + 1] - 10000;
  const { w, h, box } = meta;
  const dem = {
    ...meta, data: m,
    /** u,v 為 0..1（西→東、北→南），雙線性內插 */
    at(u, v) {
      const fx = Math.min(w - 1.001, Math.max(0, u * (w - 1))), fy = Math.min(h - 1.001, Math.max(0, v * (h - 1)));
      const i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, k = j * w + i;
      return (m[k] * (1 - a) + m[k + 1] * a) * (1 - b) + (m[k + w] * (1 - a) + m[k + w + 1] * a) * b;
    },
    uv: (lng, lat) => [(lngToX(lng) - box[0]) / (box[2] - box[0]), (latToY(lat) - box[1]) / (box[3] - box[1])],
    ll: (u, v) => [xToLng(box[0] + u * (box[2] - box[0])), yToLat(box[1] + v * (box[3] - box[1]))]
  };
  cache.set(id, dem);
  return dem;
}

let bounds = null;
export async function loadBoundaries() {
  bounds ??= fetch('./data/geo/boundaries.json').then((r) => r.json()).catch(() => ((bounds = null), {}));
  return bounds;
}
