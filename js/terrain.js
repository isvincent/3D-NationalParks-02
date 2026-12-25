// 真實地形模式：數值高程網格＋正射影像／電子地圖貼圖、園區範圍線、地標座標與海拔讀值
import * as THREE from 'three';
import { loadDem, loadBoundaries } from './dem.js';
import { LANDMARK_GEO } from './data/geo.js';
import { plinth, canvasTex, mesh, cyl, ball, group, mat } from './kit.js';

const SIZE = 42, BASE = -2.2;
const TILES = {
  photo: { url: (z, x, y) => `https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/${z}/${y}/${x}`, by: '正射影像：內政部國土測繪中心' },
  esri: { url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`, by: '衛星影像：Esri World Imagery' },
  emap: { url: (z, x, y) => `https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/${z}/${y}/${x}`, by: '電子地圖：內政部國土測繪中心' }
};
const DEM_BY = '高程：AWS Terrain Tiles（SRTM 等）｜園區範圍：© OpenStreetMap 貢獻者';
// 平坦園區需要較大的垂直誇張才看得出起伏
const EXAG = { yushan: 1.5, taroko: 1.5, sheipa: 1.5, yangmingshan: 2, kenting: 3, shoushan: 3, kinmen: 5, taijiang: 12, penghu: 10, dongsha: 30 };
const MAXEX = { yushan: 3, taroko: 3, sheipa: 3, yangmingshan: 5, kenting: 8, shoushan: 7, kinmen: 14, taijiang: 30, penghu: 25, dongsha: 80 };
const HYPSO = [[-60, '#0f4c75'], [-5, '#2f8fb0'], [0, '#7cc6c4'], [1, '#c9d9a0'], [100, '#8fbf72'], [500, '#5f9e58'], [1200, '#4b8350'], [2000, '#8a8f58'], [2800, '#a98a62'], [3300, '#b8aaa0'], [3900, '#f4f7fa']];
const FLAT = [[-60, '#0f4c75'], [-5, '#2f8fb0'], [0, '#7cc6c4'], [1, '#d5dfae'], [15, '#a9cd84'], [40, '#74ad63'], [90, '#4f8a50'], [180, '#94895a'], [350, '#b59a70'], [900, '#cbb8a0']];

export async function buildTerrainWorld(park, cb = {}) {
  const id = park.id;
  const [dem, bounds] = await Promise.all([loadDem(id), loadBoundaries()]);
  const n = dem.w - 1, unit = SIZE / (dem.km * 1000), g = group();
  let ex = EXAG[id];
  const floor = dem.max < 700 ? -3 : -30; // 平緩園區誇張倍率高，海床只留淺淺一層
  const mAt = (x, z) => dem.at(x / SIZE + 0.5, z / SIZE + 0.5);
  const h = (x, z) => Math.max(floor, mAt(x, z)) * unit * ex;
  const at = (lng, lat) => { const [u, v] = dem.uv(lng, lat); return [(u - 0.5) * SIZE, (v - 0.5) * SIZE]; };

  // ---------- 地形網格 ----------
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, n, n).rotateX(-Math.PI / 2);
  const P = geo.attributes.position, base = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) base[i] = Math.max(floor, dem.data[i]) * unit;
  // 1x1 白底先頂替，避免影像載入前全黑
  const hyp = document.createElement('canvas');
  hyp.width = dem.w;
  hyp.height = dem.h;
  {
    const x = hyp.getContext('2d'), im = x.createImageData(dem.w, dem.h);
    const R = (dem.max > 1200 ? HYPSO : FLAT).map(([m, c]) => [m, [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))]);
    for (let i = 0; i < dem.data.length; i++) {
      const m = dem.data[i];
      let k = 0;
      while (k < R.length - 2 && m > R[k + 1][0]) k++;
      const t = Math.min(1, Math.max(0, (m - R[k][0]) / (R[k + 1][0] - R[k][0])));
      for (let c = 0; c < 3; c++) im.data[i * 4 + c] = R[k][1][c] + (R[k + 1][1][c] - R[k][1][c]) * t;
      im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
  }
  const canvas = document.createElement('canvas');
  const px = Math.min(2048, cb.maxTexture || 2048);
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const material = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  const terrain = mesh(geo, material);
  g.add(terrain);

  let dead = false, job = 0, layer = 'photo', frame = null, curtain = null, pins = [];
  const world = { type: 'terrain', half: SIZE / 2, park, group: g, interactive: [], labels: [], heightAt: h, waterY: -99, credit: '' };

  async function paint(kind) {
    const my = ++job;
    layer = kind;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(hyp, 0, 0, px, px);
    tex.needsUpdate = true;
    const src = kind === 'hypso' ? null : TILES[kind === 'photo' && id === 'dongsha' ? 'esri' : kind];
    world.credit = src ? `${src.by}｜${DEM_BY}` : DEM_BY;
    cb.onCredit?.(world.credit);
    if (!src) return;
    const [x0, y0, x1, y1] = dem.box, z = Math.min(17, Math.floor(Math.log2(px / 256 / (x1 - x0)) + 0.35)), s = 2 ** z;
    const jobs = [];
    for (let ty = Math.floor(y0 * s); ty <= Math.floor(y1 * s); ty++) for (let tx = Math.floor(x0 * s); tx <= Math.floor(x1 * s); tx++) jobs.push([tx, ty]);
    // 由中央往外載入
    const cx = ((x0 + x1) / 2) * s - 0.5, cy = ((y0 + y1) / 2) * s - 0.5;
    jobs.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
    let ok = 0, last = performance.now();
    const total = jobs.length, k = px / (x1 - x0);
    const one = async () => {
      while (jobs.length && !dead && my === job) {
        const [tx, ty] = jobs.shift();
        try {
          const r = await fetch(src.url(z, tx, ty));
          if (!r.ok) continue;
          const b = await createImageBitmap(await r.blob());
          if (dead || my !== job) return;
          const X = Math.round((tx / s - x0) * k), Y = Math.round((ty / s - y0) * k);
          ctx.drawImage(b, X, Y, Math.round(((tx + 1) / s - x0) * k) - X, Math.round(((ty + 1) / s - y0) * k) - Y);
          b.close?.();
          ok++;
          if (performance.now() - last > 350) { last = performance.now(); tex.needsUpdate = true; }
        } catch { /* 單張圖磚失敗時保留高程色彩 */ }
      }
    };
    await Promise.all(Array.from({ length: 8 }, one));
    if (dead || my !== job) return;
    tex.needsUpdate = true;
    if (!ok) {
      world.credit = DEM_BY;
      cb.onCredit?.(DEM_BY);
      cb.onNotice?.('目前無法取得線上影像，改以高程色彩顯示真實地形');
    } else if (ok < total * 0.8) cb.onNotice?.('部分影像圖磚載入失敗，空缺處以高程色彩補上');
  }

  // ---------- 園區範圍、地標、底座：隨垂直誇張重建 ----------
  const scaleTex = (() => {
    const km = [1, 2, 5, 10].filter((k) => k <= dem.km / 4).at(-1);
    const t = canvasTex(1024, 64, (c) => {
      c.fillStyle = '#251a12';
      c.fillRect(0, 0, 1024, 64);
      c.fillStyle = '#f3e3c3';
      c.font = '600 32px "Noto Sans TC",sans-serif';
      c.textBaseline = 'middle';
      c.fillText(`▲ 北方在後側　${park.name.replace(/國家(自然)?公園/, '')}　全圖寬 ${dem.km} 公里`, 16, 33, 600);
      const w = (km / dem.km) * 1024 * (SIZE / 40);
      c.fillRect(990 - w, 38, w, 7);
      c.fillRect(990 - w, 26, 4, 19);
      c.fillRect(986, 26, 4, 19);
      c.textAlign = 'right';
      c.fillText(`${km} km`, 974 - w, 33);
    });
    return t;
  })();
  const plate = mesh(new THREE.PlaneGeometry(40, 2.5), new THREE.MeshBasicMaterial({ map: scaleTex }), 0, BASE - 0.05, SIZE / 2 + 0.78, false);
  plate.position.set(0, BASE + 0.03, SIZE / 2 + 1.9);
  plate.rotation.x = -0.9;
  g.add(plate);

  const curtainMat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, depthWrite: false,
    uniforms: { c: { value: new THREE.Color(park.themeColor).lerp(new THREE.Color('#fff'), 0.35) } },
    vertexShader: 'attribute float k;varying float vK;void main(){vK=k;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 c;varying float vK;void main(){gl_FragColor=vec4(c,mix(.8,0.,sqrt(vK)));\n#include <colorspace_fragment>\n}'
  });
  function rebuild() {
    for (let i = 0; i < P.count; i++) P.setY(i, base[i] * ex);
    P.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    for (const o of [frame, curtain]) if (o) { g.remove(o); o.traverse((c) => c.geometry?.dispose()); }
    frame = plinth(h, SIZE, 128, BASE, '#6d6458');
    g.add(frame);
    const pos = [], k = [], L = SIZE / 2;
    for (const ring of bounds[id] || []) {
      const pts = ring.map(([a, b]) => at(a, b));
      for (let i = 0; i < pts.length; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
        const m = Math.max(1, Math.min(200, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25)));
        for (let j = 0; j < m; j++) {
          const p = [ax + ((bx - ax) * j) / m, az + ((bz - az) * j) / m], q = [ax + ((bx - ax) * (j + 1)) / m, az + ((bz - az) * (j + 1)) / m];
          if (Math.max(Math.abs(p[0]), Math.abs(p[1]), Math.abs(q[0]), Math.abs(q[1])) > L) continue;
          const y0 = h(...p), y1 = h(...q), H = 0.6;
          pos.push(p[0], y0, p[1], q[0], y1, q[1], q[0], y1 + H, q[1], p[0], y0, p[1], q[0], y1 + H, q[1], p[0], y0 + H, p[1]);
          k.push(0, 0, 1, 0, 1, 1);
        }
      }
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cg.setAttribute('k', new THREE.Float32BufferAttribute(k, 1));
    curtain = new THREE.Mesh(cg, curtainMat);
    curtain.renderOrder = 2;
    g.add(curtain);
    for (const p of pins) {
      const y = h(p.x, p.z);
      p.o.position.set(p.x, y, p.z);
      p.label.pos = [p.x, y + 1.75, p.z];
    }
    cb.onLayout?.(world);
  }
  const pinM = mat(park.themeColor, { emissive: park.themeColor, emissiveIntensity: 0.35, roughness: 0.35 }), white = mat('#ffffff', { roughness: 0.4 });
  for (const lm of park.landmarks) {
    const ll = LANDMARK_GEO[id]?.[lm.id];
    if (!ll) continue;
    const [x, z] = at(...ll);
    if (Math.max(Math.abs(x), Math.abs(z)) > SIZE / 2) continue;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1;
    const o = group(cyl(0.035, 0.035, 1.3, white, 0, 0.65, 0, 8), ball(0.2, pinM, 0, 1.42, 0), hit);
    o.userData = { interactiveType: 'landmark', landmark: lm, onHover: (on) => o.scale.setScalar(on ? 1.25 : 1) };
    g.add(o);
    const label = { id: lm.id, kind: 'landmark', prio: 4, title: lm.name, sub: `${ll[1].toFixed(4)}°N ${ll[0].toFixed(4)}°E`, color: park.themeColor, pos: [x, 0, z], onClick: () => cb.onSelectLandmark?.(lm) };
    world.interactive.push(o);
    world.labels.push(label);
    pins.push({ o, x, z, label, id: lm.id });
  }
  rebuild();
  paint('photo');

  const top = Math.max(3, dem.max * unit * ex);
  return Object.assign(world, {
    exag: { value: ex, max: MAXEX[id] },
    overview: { cam: [0, 26 + top, 38], target: [0, Math.min(3, top * 0.3), 0] },
    /** 章節運鏡：飛到地標真實位置；沒有座標時回到全景 */
    focus(fid) {
      const p = pins.find((q) => q.id === fid);
      if (!p) return null;
      const y = h(p.x, p.z), a = Math.atan2(p.x, p.z + 0.01) * 0.35;
      return { cam: [p.x + Math.sin(a) * 9, y + 6.4, p.z + Math.cos(a) * 9], target: [p.x, y + 0.6, p.z] };
    },
    setLayer: paint,
    get layer() { return layer; },
    setExag(v) { ex = v; world.exag.value = v; rebuild(); },
    readout(x, z) {
      const [lng, lat] = dem.ll(x / SIZE + 0.5, z / SIZE + 0.5), m = Math.round(mAt(x, z));
      return { lng, lat, m };
    },
    update(dt, t) { pinM.emissiveIntensity = 0.35 + Math.sin(t * 2.4) * 0.15; },
    dispose() { dead = true; }
  });
}
