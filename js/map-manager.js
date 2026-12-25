// 地圖中心：Google 地圖（衛星、街道、街景、導航）＋ MapLibre GL JS（國土測繪中心底圖、3D 地形、園區範圍）
import { PARKS } from './data/parks.js';
import { LANDMARK_GEO } from './data/geo.js';
import { loadBoundaries } from './dem.js';
import { loadScript } from './audio-speech.js';

const LAYERS = {
  emap: ['https://wmts.nlsc.gov.tw/wmts/EMAP/default/GoogleMapsCompatible/{z}/{y}/{x}', '臺灣通用電子地圖 © 內政部國土測繪中心'],
  photo: ['https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/{z}/{y}/{x}', '正射影像 © 內政部國土測繪中心'],
  osm: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap contributors']
};
const short = (p) => p.name.replace(/國家(自然)?公園/, '');

export class DualMapManager {
  constructor({ dialog, frame, box, nav, street, coord, chips, tabs, onSelectPark, onNotice }) {
    Object.assign(this, { dialog, frame, box, nav, street, coord, chips, onSelectPark, onNotice, mode: 'google-sat', park: null, lm: null });
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mapmode]');
      if (!b) return;
      this.mode = b.dataset.mapmode;
      tabs.querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', o === b));
      this.render();
    });
    chips.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.park !== undefined) { this.park = PARKS.find((p) => p.id === b.dataset.park) || null; this.lm = null; }
      if (b.dataset.lm !== undefined) this.lm = this.park.landmarks.find((l) => l.id === b.dataset.lm) || null;
      this.render();
    });
  }
  open(park = null, landmarkId = null) {
    this.park = park;
    this.lm = (landmarkId && LANDMARK_GEO[park?.id]?.[landmarkId] && park.landmarks.find((l) => l.id === landmarkId)) || null;
    if (!this.dialog.open) this.dialog.showModal();
    this.render();
  }
  _where() {
    const { park: p, lm } = this;
    if (lm) return { c: LANDMARK_GEO[p.id][lm.id], z: 15, name: `${short(p)}・${lm.name}` };
    if (p) return { c: p.coords, z: p.id === 'dongsha' ? 11 : 12, name: p.name };
    return { c: [120.95, 23.65], z: 7, name: '臺灣國家公園總覽' };
  }
  render() {
    const { park: p, lm } = this, w = this._where(), [lng, lat] = w.c, at = `${lat.toFixed(5)},${lng.toFixed(5)}`;
    const btn = (attr, on, txt) => `<button type="button" ${attr} aria-pressed="${on}">${txt}</button>`;
    this.chips.innerHTML = `<div>${btn('data-park=""', !p, '全臺總覽')}${PARKS.map((q) => btn(`data-park="${q.id}"`, q === p, short(q))).join('')}</div>` +
      (p ? `<div>${btn('data-lm=""', !lm, '園區全域')}${p.landmarks.filter((l) => LANDMARK_GEO[p.id]?.[l.id]).map((l) => btn(`data-lm="${l.id}"`, l === lm, l.name)).join('')}</div>` : '');
    this.coord.textContent = `${w.name}　${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
    this.nav.href = p ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(lm ? at : p.googleQuery)}` : 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent('臺灣國家公園');
    this.street.href = p ? `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${at}` : 'https://www.google.com/maps/@23.65,120.95,8z';
    const g = this.mode.startsWith('google');
    this.frame.hidden = !g;
    this.box.hidden = g;
    if (g) {
      const src = `https://maps.google.com/maps?q=${encodeURIComponent(at)}&hl=zh-TW&z=${w.z}&t=${this.mode === 'google-sat' ? 'k' : 'p'}&output=embed`;
      if (this.frame.dataset.src !== src) this.frame.src = this.frame.dataset.src = src;
      if (!navigator.onLine) this.onNotice('目前離線，Google 地圖需要網路連線');
    } else this._libre(w).catch(() => this.onNotice('地圖元件載入失敗，請確認網路連線'));
  }
  async _libre({ c, z }) {
    if (!window.maplibregl) {
      if (!document.querySelector('#mlcss')) document.head.append(Object.assign(document.createElement('link'), { id: 'mlcss', rel: 'stylesheet', href: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css', crossOrigin: 'anonymous' }));
      await loadScript('https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js');
    }
    const ml = window.maplibregl, key = this.mode.slice(9), view = { center: c, zoom: Math.max(6.6, z - 0.6), pitch: this.park ? 58 : 30, bearing: this.park ? -15 : 0 };
    if (this.map) {
      for (const k in LAYERS) if (this.map.getLayer(k)) this.map.setLayoutProperty(k, 'visibility', k === key ? 'visible' : 'none');
      this.map.resize();
      this.map.flyTo({ ...view, duration: 1400 });
      return;
    }
    const sources = { dem: { type: 'raster-dem', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], encoding: 'terrarium', tileSize: 256, maxzoom: 13, attribution: '高程 AWS Terrain Tiles' } };
    const layers = [];
    for (const [k, [url, by]] of Object.entries(LAYERS)) {
      sources[k] = { type: 'raster', tiles: [url], tileSize: 256, attribution: by, maxzoom: 19 };
      layers.push({ id: k, type: 'raster', source: k, layout: { visibility: k === key ? 'visible' : 'none' } });
    }
    const map = (this.map = new ml.Map({ container: this.box, style: { version: 8, sources, layers, terrain: { source: 'dem', exaggeration: 1.3 } }, maxPitch: 75, ...view }));
    map.addControl(new ml.NavigationControl({ visualizePitch: true }), 'top-right');
    map.addControl(new ml.ScaleControl(), 'bottom-left');
    map.on('load', async () => {
      const b = await loadBoundaries();
      const features = PARKS.filter((p) => b[p.id]).map((p) => ({ type: 'Feature', properties: { c: p.themeColor }, geometry: { type: 'MultiPolygon', coordinates: b[p.id].map((r) => [[...r, r[0]]]) } }));
      map.addSource('parks', { type: 'geojson', data: { type: 'FeatureCollection', features }, attribution: '園區範圍 © OpenStreetMap contributors' });
      map.addLayer({ id: 'pf', type: 'fill', source: 'parks', paint: { 'fill-color': ['get', 'c'], 'fill-opacity': 0.12 } });
      map.addLayer({ id: 'pl', type: 'line', source: 'parks', paint: { 'line-color': ['get', 'c'], 'line-width': 2.5 } });
    });
    const pin = (cls, color, text, at, html) => {
      const el = Object.assign(document.createElement('button'), { type: 'button', className: cls, textContent: text });
      el.style.setProperty('--pin', color);
      const pop = new ml.Popup({ offset: 20, maxWidth: '260px' }).setHTML(html);
      const m = new ml.Marker({ element: el, anchor: 'bottom' }).setLngLat(at).setPopup(pop).addTo(map);
      return m;
    };
    for (const p of PARKS) {
      pin('ml-pin', p.themeColor, short(p), p.coords, `<h4>${p.name}</h4><p>${p.badge}<br>${p.elevation}</p><button type="button" data-go="${p.id}">進入 3D 場景</button>`);
      for (const l of p.landmarks) {
        const at = LANDMARK_GEO[p.id]?.[l.id];
        if (at) pin('ml-dot', p.themeColor, '', at, `<h4>${l.name}</h4><p>${l.sub}</p><button type="button" data-go="${p.id}">進入 3D 場景</button>`).getElement().setAttribute('aria-label', l.name);
      }
    }
    const lod = () => this.box.classList.toggle('far', map.getZoom() < 9.5);
    map.on('zoom', lod);
    lod();
    this.box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      this.dialog.close();
      this.onSelectPark(PARKS.find((p) => p.id === b.dataset.go));
    });
  }
}
