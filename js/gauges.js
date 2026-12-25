// 儀表板：氣象錶盤、24 小時氣溫曲線、可點選的場景平面圖、音景頻譜；資料一律標示來源
import { getWeather } from './weather.js';
import { PARKS } from './data/parks.js';

const F = '"Noto Sans TC",system-ui,sans-serif';
const INK = '#eef5fa', DIM = '#a9bccb', LINE = 'rgba(169,188,203,.22)', TRACK = 'rgba(169,188,203,.18)';
const DIRS = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];

export class DashboardGauges {
  constructor({ dial, curve, map, spec, sound, onPick }) {
    Object.assign(this, { cv: { dial, curve, map, spec }, sound, park: null, hour: 14.5, sm: {}, hits: [] });
    map.addEventListener('click', (e) => {
      const r = map.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      const h = this.hits.map((q) => ({ ...q, d: Math.hypot(q.x - x, q.y - y) })).sort((a, b) => a.d - b.d)[0];
      if (h?.d < 26) onPick(h.id);
    });
  }
  setScene(park, world) {
    this.park = park;
    this.world = world;
    this.base = null;
    this.dirty = true;
  }
  _ctx(c) {
    const r = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight;
    if (!w) return null;
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
    const x = c.getContext('2d');
    x.setTransform(r, 0, 0, r, 0, 0);
    x.clearRect(0, 0, w, h);
    return [x, w, h];
  }
  _ease(k, v, s = 0.12) { return (this.sm[k] = this.sm[k] == null ? v : this.sm[k] + (v - this.sm[k]) * s); }
  static text(x, s, px, py, size = 13, color = INK, w = 500, align = 'left') {
    x.font = `${w} ${size}px ${F}`;
    x.fillStyle = color;
    x.textAlign = align;
    x.fillText(s, px, py);
  }
  source() {
    const w = getWeather(this.park?.id || 'yushan');
    return w ? { live: true, text: `氣象模式值 ${w.time}` } : { live: false, text: '離線示意值' };
  }
  draw(t, camera, target) {
    this.park ? this._dial() : this._bars();
    this._curve();
    this._map(t, camera, target);
    this._spec();
  }

  /** 園區：氣溫錶盤＋風向羅盤＋濕度、氣壓、浪高 */
  _dial() {
    const q = this._ctx(this.cv.dial);
    if (!q) return;
    const [x, W, H] = q, T = DashboardGauges.text, p = this.park, w = getWeather(p.id), d = p.telemetry;
    const temp = w ? w.temp : d.tempBase, wind = w ? w.wind : d.windSpeed;
    const u = Math.min(1.15, W / 262), cx = 54, cy = 64, R = 45, A = Math.PI * 0.78, B = Math.PI * 2.22;
    x.lineCap = 'round';
    x.lineWidth = 9;
    x.strokeStyle = TRACK;
    x.beginPath(); x.arc(cx, cy, R, A, B); x.stroke();
    const k = Math.min(1, Math.max(0, (this._ease('t' + p.id, temp) + 10) / 50)), g = x.createLinearGradient(cx - R, 0, cx + R, 0);
    g.addColorStop(0, '#5cb8ff'); g.addColorStop(0.55, '#5fd6a2'); g.addColorStop(1, '#ffb14a');
    x.strokeStyle = g;
    x.beginPath(); x.arc(cx, cy, R, A, A + (B - A) * Math.max(0.01, k)); x.stroke();
    for (const v of [-10, 0, 10, 20, 30, 40]) {
      const a = A + ((B - A) * (v + 10)) / 50;
      T(x, v, cx + Math.cos(a) * (R - 13), cy + Math.sin(a) * (R - 13) + 3, 9.5, DIM, 500, 'center');
    }
    T(x, temp.toFixed(1), cx, cy + 7, 21, INK, 700, 'center');
    T(x, '°C', cx, cy + 22, 12, DIM, 500, 'center');
    // 風向羅盤
    const wx = 104 + 44 * u, wy = 52, r = 31;
    x.lineWidth = 1.5;
    x.strokeStyle = LINE;
    x.beginPath(); x.arc(wx, wy, r, 0, 7); x.stroke();
    for (const [s, a] of [['北', -90], ['東', 0], ['南', 90], ['西', 180]]) T(x, s, wx + Math.cos((a * Math.PI) / 180) * (r - 8), wy + Math.sin((a * Math.PI) / 180) * (r - 8) + 4, 10, DIM, 500, 'center');
    if (w) {
      // 箭頭指向風吹去的方向
      const a = ((w.dir + 90) * Math.PI) / 180;
      x.strokeStyle = x.fillStyle = '#5fd6a2';
      x.lineWidth = 3;
      x.beginPath(); x.moveTo(wx - Math.cos(a) * 17, wy - Math.sin(a) * 17); x.lineTo(wx + Math.cos(a) * 12, wy + Math.sin(a) * 12); x.stroke();
      x.beginPath(); x.moveTo(wx + Math.cos(a) * 20, wy + Math.sin(a) * 20);
      x.lineTo(wx + Math.cos(a + 2.5) * 9, wy + Math.sin(a + 2.5) * 9); x.lineTo(wx + Math.cos(a - 2.5) * 9, wy + Math.sin(a - 2.5) * 9); x.fill();
    }
    T(x, `${w ? DIRS[Math.round(w.dir / 45) % 8] + '風 ' : '風速 '}${wind.toFixed(1)} m/s`, wx, wy + r + 17, 11.5, INK, 600, 'center');
    const rows = [['天氣', w ? w.sky : '—'], ['濕度', `${w ? w.hum : d.humidity}%`], ['氣壓', `${Math.round(w ? w.press : d.pressure)}`]];
    if (w?.wave != null) rows.push(['浪高', `${w.wave.toFixed(1)} m`]);
    rows.forEach(([a, b], i) => { const y = 24 + i * 25; if (i) T(x, a, W - 62, y, 11.5, DIM); T(x, b, W - 3, y, 12.5, INK, 700, 'right'); });
    if (H > 118) T(x, `代表海拔 ${d.altitude.toLocaleString()} 公尺${w?.sst != null ? `｜海面水溫 ${w.sst.toFixed(1)}°C` : ''}`, 8, H - 6, 12, DIM);
  }

  /** 全臺：十座園區目前氣溫比較 */
  _bars() {
    const q = this._ctx(this.cv.dial);
    if (!q) return;
    const [x, W] = q, T = DashboardGauges.text, rows = PARKS.map((p) => { const w = getWeather(p.id); return [p, w ? w.temp : p.telemetry.tempBase]; }).sort((a, b) => b[1] - a[1]);
    const lo = Math.min(0, ...rows.map((r) => r[1])), hi = Math.max(20, ...rows.map((r) => r[1])), L = 74, Rr = W - 46;
    rows.forEach(([p, v], i) => {
      const col = i % 2, y = 14 + i * 13.4, k = (this._ease('b' + p.id, v) - lo) / (hi - lo);
      T(x, p.name.replace(/國家(自然)?公園|南方四島/g, '') , 4, y, 11.5, col ? DIM : INK);
      x.fillStyle = TRACK;
      x.fillRect(L, y - 8, Rr - L, 7);
      x.fillStyle = '#5cb8ff';
      x.fillRect(L, y - 8, Math.max(2, (Rr - L) * k), 7);
      T(x, `${v.toFixed(1)}°`, W - 4, y, 12, INK, 600, 'right');
    });
  }

  /** 今日 24 小時氣溫（模式預報），標記場景時刻與日出日落 */
  _curve() {
    const q = this._ctx(this.cv.curve);
    if (!q) return;
    const [x, W, H] = q, T = DashboardGauges.text, id = this.park?.id || 'yushan', w = getWeather(id), P = this.park || PARKS.find((p) => p.id === id);
    const v = w ? w.temps.slice(0, 24) : Array.from({ length: 24 }, (_, h) => P.telemetry.tempBase + Math.sin(((h - 8.5) / 24) * Math.PI * 2) * 2.6);
    const lo = Math.floor(Math.min(...v) - 0.6), hi = Math.ceil(Math.max(...v) + 0.6), l = 30, r = W - 10, t = 26, b = H - 20;
    const X = (h) => l + ((r - l) * h) / 23.9, Y = (c) => b - ((b - t) * (c - lo)) / (hi - lo);
    const hm = (s) => +s.slice(0, 2) + +s.slice(3) / 60, rise = w ? hm(w.rise) : 6, set = w ? hm(w.set) : 18;
    T(x, `${this.park ? '' : '玉山園區 '}今日氣溫變化${w ? '' : '（示意）'}`, 4, 14, 12.5, INK, 600);
    x.fillStyle = 'rgba(255,205,110,.09)';
    x.fillRect(X(rise), t, X(set) - X(rise), b - t);
    x.strokeStyle = LINE;
    x.lineWidth = 1;
    for (const c of [lo, (lo + hi) / 2, hi]) { x.beginPath(); x.moveTo(l, Y(c)); x.lineTo(r, Y(c)); x.stroke(); T(x, c % 1 ? c.toFixed(1) : c, l - 5, Y(c) + 4, 10.5, DIM, 500, 'right'); }
    for (const h of [0, 6, 12, 18]) T(x, `${h}時`, X(h), H - 5, 10.5, DIM, 500, h ? 'center' : 'left');
    x.strokeStyle = '#ffb14a';
    x.lineWidth = 2;
    x.lineJoin = 'round';
    x.setLineDash(w ? [] : [4, 4]);
    x.beginPath();
    v.forEach((c, h) => (h ? x.lineTo(X(h), Y(c)) : x.moveTo(X(h), Y(c))));
    x.stroke();
    x.setLineDash([]);
    const h = Math.min(23, this.hour), i = Math.min(22, Math.floor(h)), c = v[i] + (v[i + 1] - v[i]) * (h - i);
    x.strokeStyle = 'rgba(238,245,250,.55)';
    x.lineWidth = 1;
    x.beginPath(); x.moveTo(X(h), t); x.lineTo(X(h), b); x.stroke();
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(X(h), Y(c), 4, 0, 7); x.fill();
    T(x, `${String(Math.floor(this.hour)).padStart(2, '0')}時 ${c.toFixed(1)}°C`, W - 4, 14, 12.5, '#ffcf8a', 700, 'right');
  }

  /** 目前 3D 場景的俯視圖：地標、鏡頭位置與視線方向 */
  _map(t, cam, target) {
    const q = this._ctx(this.cv.map);
    if (!q || !this.world) return;
    const [x, W, H] = q, T = DashboardGauges.text, w = this.world, isl = w.type === 'island', S = H - 8, half = isl ? 24 : w.half, ox = 4, oy = 4;
    if (!this.base) {
      const n = 96, c = (this.base = document.createElement('canvas'));
      c.width = c.height = n;
      const k = c.getContext('2d'), im = k.createImageData(n, n);
      const hs = [];
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hs.push(w.heightAt(((i + 0.5) / n - 0.5) * 2 * half, ((j + 0.5) / n - 0.5) * 2 * half));
      const top = Math.max(...hs), wy = isl ? 0.13 : w.type === 'terrain' ? 0.0001 : w.waterY;
      hs.forEach((h, i) => {
        const e = i % n ? h - hs[i - 1] : 0, s = Math.min(1.35, Math.max(0.6, 1 + (e / top) * 9)), u = Math.max(0, h / top);
        const col = h <= wy ? [22, 78, 104] : [70 + u * 120, 118 + u * 60 - (u > 0.5 ? (u - 0.5) * 30 : 0), 74 + u * 90];
        im.data.set([col[0] * s, col[1] * s, col[2] * s, 255], i * 4);
      });
      k.putImageData(im, 0, 0);
    }
    x.save();
    x.beginPath();
    x.roundRect(ox, oy, S, S, 8);
    x.clip();
    x.drawImage(this.base, ox, oy, S, S);
    const m = (a, b) => [ox + (a / half / 2 + 0.5) * S, oy + (b / half / 2 + 0.5) * S];
    // 視線扇形
    const [cx, cy] = m(cam.x, cam.z), a = Math.atan2(target.z - cam.z, target.x - cam.x);
    const mx = Math.min(ox + S - 5, Math.max(ox + 5, cx)), my = Math.min(oy + S - 5, Math.max(oy + 5, cy));
    x.fillStyle = 'rgba(255,255,255,.2)';
    x.beginPath(); x.moveTo(mx, my); x.arc(mx, my, 34, a - 0.4, a + 0.4); x.fill();
    this.hits = [];
    for (const l of w.labels) {
      if (l.hidden || l.kind === 'npc' || l.kind === 'sensor') continue;
      const [px, py] = m(l.pos[0], l.pos[2]);
      this.hits.push({ id: l.id, x: px, y: py });
      x.fillStyle = l.color || '#fff';
      x.strokeStyle = '#fff';
      x.lineWidth = 1.6;
      x.beginPath(); x.arc(px, py, l.id === this.focus ? 6 + Math.sin(t * 5) : 4.6, 0, 7); x.fill(); x.stroke();
    }
    x.fillStyle = '#fff';
    x.beginPath(); x.arc(mx, my, 3.4, 0, 7); x.fill();
    x.restore();
    T(x, '北', ox + S - 17, oy + 16, 12, '#fff', 700);
    const L = ox + S + 12;
    T(x, isl ? '全島平面圖' : w.type === 'terrain' ? '真實地形平面圖' : '縮景平面圖', L, 18, 12.5, INK, 600);
    T(x, '點選圓點前往', L, 35, 12, DIM);
    const f = w.labels.find((l) => l.id === this.focus), str = f ? f.title : '';
    if (str) {
      T(x, '目前焦點', L, 62, 12, DIM);
      x.font = `700 13px ${F}`;
      let line = '', y = 80;
      for (const ch of str) { if (x.measureText(line + ch).width > W - L - 2) { x.fillStyle = INK; x.fillText(line, L, y); y += 17; line = ''; if (y > H - 4) break; } line += ch; }
      if (y <= H - 2) { x.fillStyle = INK; x.fillText(line, L, y); }
    }
  }

  /** 音景頻譜（取自實際輸出） */
  _spec() {
    const q = this._ctx(this.cv.spec);
    if (!q) return;
    const [x, W, H] = q, T = DashboardGauges.text, b = this.sound.spectrum();
    T(x, '環境音景頻譜', 4, 14, 12.5, INK, 600);
    if (!b) return T(x, this.sound.enabled ? '點一下畫面後開始播放' : '音景已關閉', W - 4, 14, 12, DIM, 500, 'right');
    const w = (W - 8) / 24;
    b.forEach((v, i) => {
      const k = this._ease('s' + i, v, 0.35), h = Math.max(2, k * (H - 26));
      x.fillStyle = '#5fd6a2';
      x.globalAlpha = 0.45 + k * 0.55;
      x.fillRect(4 + i * w, H - 4 - h, w - 2.5, h);
    });
    x.globalAlpha = 1;
  }
}
