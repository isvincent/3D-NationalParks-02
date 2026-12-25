// 園區互動縮景組裝：地形、水面、道路、人物、看板、物理與標籤；各園區的建築與動物在 scenes-a.js / scenes-b.js
import * as THREE from 'three';
import { terrainHeight } from './heights.js';
import { SCENES_A } from './scenes-a.js';
import { SCENES_B } from './scenes-b.js';
import { Physics } from './physics.js';
import { SHOTS } from './data/shots.js';
import { getWeather } from './weather.js';
import { mat, mesh, box, cyl, group, person, makeWater, heightTexture, canvasTex, setWindTime, fbm, plinth } from './kit.js';

export { initPhysicsEngine } from './physics.js';
const SCENES = { ...SCENES_A, ...SCENES_B };
const SIZE = 42, N = 168;

// 各園區地表配色：[高度上限, 顏色]，由低至高；rock 為陡坡岩色
const GROUND = {
  kenting: { rock: '#a39a86', steep: 1.5, ramp: [[-0.6, '#cdb98a'], [0.4, '#ecd9aa'], [0.95, '#cdbd84'], [1.5, '#86a552'], [6, '#5f8f45'], [9, '#7f8a5a']] },
  yushan: { rock: '#85868a', steep: 1.35, ramp: [[1, '#4d7a45'], [5, '#3f6b40'], [9.5, '#365e3e'], [12, '#647556'], [14, '#8b8d86'], [20, '#9b9da0']], snow: 11.5 },
  yangmingshan: { rock: '#77705f', steep: 1.7, ramp: [[1.5, '#5d8f49'], [5, '#4f8644'], [9, '#648f4a'], [14, '#93a058']] },
  taroko: { rock: '#c3c6c8', steep: 0.85, marble: 1, ramp: [[-0.4, '#a9b3b4'], [0.3, '#c3c9ca'], [3, '#a4aba6'], [7, '#6f8f5f'], [12, '#4c7a48'], [17, '#8b9a58']] },
  sheipa: { rock: '#807d78', steep: 1.4, ramp: [[-0.4, '#8f958e'], [0.5, '#a3a58f'], [1.3, '#5c8c49'], [5, '#416f42'], [11, '#355d3d'], [14, '#77805f'], [20, '#94948f']], snow: 13 },
  kinmen: { rock: '#b89f80', steep: 1.5, ramp: [[-0.5, '#cbb488'], [0.6, '#ecdcb2'], [1, '#c9b67c'], [1.6, '#7d9b52'], [4, '#628a48'], [9, '#a8977a']] },
  dongsha: { rock: '#e8dcbc', steep: 3, ramp: [[-1.2, '#5e9d9a'], [-0.7, '#c9c09a'], [-0.1, '#d9cba0'], [0.3, '#fbf3dd'], [0.95, '#f4e8c6'], [1.6, '#8fac62']] },
  taijiang: { rock: '#a08e6c', steep: 3, ramp: [[-0.5, '#7d7760'], [0, '#8e8567'], [0.32, '#a89a74'], [0.7, '#9a9a62'], [1.1, '#6f9650'], [1.6, '#dcc994']] },
  penghu: { rock: '#4d4941', steep: 1.1, ramp: [[-1, '#9aa98f'], [0, '#c7b88d'], [0.6, '#5a554b'], [3.4, '#5f594d'], [4, '#9aa256'], [7, '#87994e']] },
  shoushan: { rock: '#a9a698', steep: 1.4, ramp: [[-0.6, '#b6a780'], [0.2, '#cbbd93'], [0.9, '#a3a87a'], [1.6, '#76955a'], [6, '#4a7f45'], [12, '#7f9565']] }
};
const WATER = {
  kenting: ['#46d3cf', '#0a5b94', 1.15], taroko: ['#a9d6d0', '#3f8f94', 2.2], sheipa: ['#9fd8c9', '#3c8a83', 2], kinmen: ['#6cc7bb', '#1d6f8f', 1.1],
  dongsha: ['#7ff0dd', '#0e8fb5', 1.9], taijiang: ['#8fb8a0', '#3f8583', 1.7], penghu: ['#4fe0d4', '#0b5f9c', 1.3], shoushan: ['#6cc2bd', '#1a648c', 1.3]
};
const BOARD = { dongsha: [-11, -1], penghu: [7.4, 4.5], taijiang: [-10.6, 10.4], taroko: [10.4, 13.6] };

function groundMaterial(cfg) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const u = { uSnow: { value: 0 }, uSnowY: { value: cfg.snow ?? 99 }, uRock: { value: new THREE.Color(cfg.rock) }, uSteep: { value: cfg.steep }, uMarble: { value: cfg.marble || 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;vN2=normal;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vP,vN2;uniform float uSnow,uSnowY,uSteep,uMarble;uniform vec3 uRock;
        float hh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);}
        float nn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1)),f.x),f.y),f.z);}
        float ff(vec3 p){return nn(p)*.5+nn(p*2.1)*.28+nn(p*4.3)*.15+nn(p*9.)*.07;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 N0=normalize(vN2); float tan0=sqrt(max(0.,1.-N0.y*N0.y))/max(.05,N0.y); float g1=ff(vP*1.6),g2=nn(vP*14.);
        float rk=smoothstep(uSteep*.75,uSteep*1.35,tan0+(g1-.5)*.9);
        vec3 rc=uRock*(.68+g1*.5+g2*.12);
        float band=sin((vP.y+vP.x*.25+ff(vP*.6)*2.6)*5.5)*.5+.5;
        rc=mix(rc,mix(vec3(.88,.89,.9),vec3(.42,.46,.5),smoothstep(.6,1.,band*(.55+g1*.7))),uMarble*.5);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.78+g1*.32+g2*.14),rc,rk);
        float sn=smoothstep(0.,1.6,vP.y-(uSnowY+(1.-uSnow)*7.)+(g1-.5)*4.)*smoothstep(2.6,1.1,tan0)*step(.05,uSnow);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,1.),sn);`);
  };
  return { m, u };
}

/** 現場電子看板：即時氣象＋園區重點輪播 */
function billboard(park) {
  const g = group();
  const pole = mat('#4b5563', { metalness: 0.5, roughness: 0.4 });
  g.add(cyl(0.06, 0.08, 2.2, pole, -0.95, 1.1, 0), cyl(0.06, 0.08, 2.2, pole, 0.95, 1.1, 0), box(2.5, 1.5, 0.14, mat('#101c28', { roughness: 0.4 }), 0, 1.75, 0));
  const sol = box(1.7, 0.05, 0.6, mat('#17336b', { metalness: 0.5, roughness: 0.2 }), 0, 2.72, -0.05);
  sol.rotation.x = 0.4;
  g.add(sol);
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 376;
  const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const sm = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  for (const s of [1, -1]) {
    const p = mesh(new THREE.PlaneGeometry(2.36, 1.38), sm, 0, 1.75, s * 0.075, false);
    if (s < 0) p.rotation.y = Math.PI;
    g.add(p);
  }
  const wrap = (str, w) => {
    const out = [''];
    for (const ch of str) x.measureText(out.at(-1) + ch).width > w ? out.push(ch) : (out[out.length - 1] += ch);
    return out;
  };
  let acc = 9;
  const F = '"Noto Sans TC",sans-serif';
  const draw = (time, hour) => {
    const w = getWeather(park.id);
    x.fillStyle = '#08131d';
    x.fillRect(0, 0, 640, 376);
    x.fillStyle = park.themeColor;
    x.fillRect(0, 0, 640, 60);
    x.fillStyle = '#fff';
    x.font = `700 30px ${F}`;
    x.fillText(park.name, 20, 41);
    x.font = `600 22px ${F}`;
    x.textAlign = 'right';
    x.fillText(w ? `氣象 ${w.time}` : '離線示意', 620, 39);
    x.textAlign = 'left';
    const cell = (i, l, v, u, col) => {
      const X = 20 + i * 205;
      x.fillStyle = '#8fa6b8';
      x.font = `500 20px ${F}`;
      x.fillText(l, X, 96);
      x.fillStyle = col;
      x.font = `700 46px ${F}`;
      x.fillText(v, X, 146);
      const W = x.measureText(v).width;
      x.font = `500 20px ${F}`;
      x.fillText(u, X + W + 6, 146);
    };
    const T = park.telemetry;
    cell(0, '氣溫', (w ? w.temp : T.tempBase).toFixed(1), '°C', '#7dd3fc');
    cell(1, '風速', (w ? w.wind : T.windSpeed).toFixed(1), 'm/s', '#86efac');
    w?.wave != null ? cell(2, '浪高', w.wave.toFixed(1), 'm', '#fcd34d') : cell(2, '相對濕度', String(w ? w.hum : T.humidity), '%', '#fcd34d');
    x.fillStyle = '#132433';
    x.fillRect(16, 168, 608, 192);
    const ch = park.chapters[Math.floor(time / 7) % park.chapters.length];
    x.fillStyle = '#fde68a';
    x.font = `700 25px ${F}`;
    x.fillText(wrap(ch.title, 580)[0], 32, 206);
    x.fillStyle = '#e2e8f0';
    x.font = `500 23px ${F}`;
    wrap(ch.metrics, 576).slice(0, 4).forEach((l, i) => x.fillText(l, 32, 244 + i * 32));
    t.needsUpdate = true;
  };
  g.userData = { interactiveType: 'billboard', park, onHover: (on) => g.scale.setScalar(on ? 1.06 : 1) };
  return { g, update(dt, time, hour) { acc += dt; if (acc > 1) { acc = 0; draw(time, hour); } } };
}

export function buildParkWorld(park, cb = {}) {
  const id = park.id, g = group(), interactive = [], labels = [], ticks = [], lamps = [], night = [], roadPts = [];
  const cv = Object.fromEntries((park.controls || []).map((c) => [c.key, c.default]));
  const cfg = GROUND[id];

  // ---------- 地形 ----------
  const H = new Float32Array((N + 1) ** 2);
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, N, N).rotateX(-Math.PI / 2);
  const P = geo.attributes.position, C = new Float32Array(P.count * 3);
  const ramp = cfg.ramp.map(([y, c]) => [y, new THREE.Color(c)]), col = new THREE.Color();
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = terrainHeight(id, x, z);
    H[i] = y;
    P.setY(i, y);
    const q = y + (fbm(x * 0.55 + 3, z * 0.55, 3) - 0.5) * Math.min(2.2, 0.25 + Math.max(0, y) * 0.35);
    let k = 0;
    while (k < ramp.length - 1 && q > ramp[k + 1][0]) k++;
    if (q <= ramp[0][0] || k === ramp.length - 1) col.copy(ramp[q <= ramp[0][0] ? 0 : k][1]);
    else col.copy(ramp[k][1]).lerp(ramp[k + 1][1], (q - ramp[k][0]) / (ramp[k + 1][0] - ramp[k][0]));
    if (id === 'yangmingshan') {
      const d = Math.hypot(x + 7.2, z - 3.8);
      if (d < 3.6) col.lerp(new THREE.Color(d < 1.6 ? '#d9cd84' : '#b9b09a'), Math.min(1, (3.6 - d) / 1.3));
    }
    col.toArray(C, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.computeVertexNormals();
  /** 由網格雙線性內插取得地面高度，與畫面完全一致 */
  const h = (x, z) => {
    const fx = THREE.MathUtils.clamp((x / SIZE + 0.5) * N, 0, N - 0.001), fz = THREE.MathUtils.clamp((z / SIZE + 0.5) * N, 0, N - 0.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * (N + 1) + i;
    return (H[a] * (1 - u) + H[a + 1] * u) * (1 - v) + (H[a + N + 1] * (1 - u) + H[a + N + 2] * u) * v;
  };
  const gm = groundMaterial(cfg);
  const terrain = mesh(geo, gm.m);
  g.add(terrain);

  g.add(plinth(h, SIZE, N, -2.6, `#${new THREE.Color(cfg.rock).multiplyScalar(0.62).getHexString()}`));

  // ---------- 水面 ----------
  let water = null;
  const S = {
    park, g, h, cv, night: false, hour: 14.5, waterY: -99,
    tex: canvasTex,
    tick: (fn) => ticks.push(fn),
    slope: (x, z) => Math.hypot(h(x + 0.3, z) - h(x - 0.3, z), h(x, z + 0.3) - h(x, z - 0.3)) / 0.6,
    lampMat: (m, day, nightV, key) => (lamps.push({ m, day, night: nightV, key }), m),
    lit: (m, key) => (lamps.push({ m, day: 0, night: 0.95, key }), m),
    lightAt(x, y, z, color, power) {
      const l = new THREE.PointLight(color, 0, 12, 1.8);
      l.position.set(x, y, z);
      l.userData.power = power;
      g.add(l);
      night.push(l);
    },
    setSnow: (v) => (gm.u.uSnow.value = v),
    _ph: {},
    phase: (k, d) => (S._ph[k] = (S._ph[k] || 0) + d)
  };
  if (WATER[id]) {
    const [shallow, deep, clarity] = WATER[id];
    water = makeWater({ size: [SIZE - 0.1, SIZE - 0.1], heightTex: heightTexture(h, 192, SIZE), shallow, deep, clarity });
    S.waterY = 0.05;
    water.mesh.position.y = 0.05;
    g.add(water.mesh);
  }

  // ---------- 道路、步道、行人與車輛 ----------
  const curveOf = (pts, closed = false) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), closed);
  const ribbon = (curve, w, m, lift, yFix) => {
    const n = Math.ceil(curve.getLength() / 0.2), pos = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), t = curve.getTangentAt(i / n);
      for (let k = 0; k < 4; k++) {
        const o = (k / 3 - 0.5) * w, x = THREE.MathUtils.clamp(p.x + t.z * o, -20.95, 20.95), z = THREE.MathUtils.clamp(p.z - t.x * o, -20.95, 20.95);
        pos.push(x, yFix ?? h(x, z) + lift, z);
        uv.push(k / 3, i * 0.2);
        if (i && k) { const a = i * 4 + k; ix.push(a - 5, a - 4, a - 1, a - 4, a, a - 1); }
      }
      if (i % 3 === 0) roadPts.push([p.x, p.z, w * 0.5 + 0.35]);
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    q.setIndex(ix);
    q.computeVertexNormals();
    m.side = THREE.DoubleSide;
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -4;
    const o = mesh(q, m);
    o.castShadow = false;
    g.add(o);
  };
  const asphalt = () => new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTex(64, 128, (c) => {
    c.fillStyle = '#54575a'; c.fillRect(0, 0, 64, 128);
    c.fillStyle = '#e8e6dc'; c.fillRect(3, 0, 2, 128); c.fillRect(59, 0, 2, 128);
    c.fillStyle = '#e0b83a'; c.fillRect(31, 0, 3, 70);
  }, [1, 1]) });
  S.road = (pts) => ribbon(curveOf(pts), 0.95, asphalt(), 0.05);
  S.trail = (pts) => ribbon(curveOf(pts), 0.3, mat('#b59a72', { roughness: 1 }), 0.045);
  S.shelfRoad = (pts, y) => {
    const c = curveOf(pts);
    ribbon(c, 0.9, asphalt(), 0, y);
    const post = [], n = 70;
    for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n), t = c.getTangentAt(i / n); post.push([p.x + t.z * 0.5, p.z - t.x * 0.5]); }
    const rail = mat('#d9dcdc', { metalness: 0.4, roughness: 0.4 });
    g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(post.map(([x, z]) => new THREE.Vector3(x, y + 0.2, z))), 160, 0.022, 5), rail));
    return { c, y };
  };
  const drive = (o, c, k, yOf) => {
    const p = c.getPointAt(k), t = c.getTangentAt(k), y = yOf(p.x, p.z), y2 = yOf(p.x + t.x * 0.4, p.z + t.z * 0.4);
    const side = 0.2 * (o.userData.dir || 1);
    o.position.set(p.x + t.z * -side, y, p.z + t.x * side);
    o.rotation.set(0, Math.atan2(t.x, t.z) + ((o.userData.dir || 1) < 0 ? Math.PI : 0), 0);
    o.rotateX(-Math.atan2(y2 - y, 0.4) * (o.userData.dir || 1));
  };
  S.drive = (o, pts, v) => {
    const c = curveOf(pts), L = c.getLength();
    S.tick((dt) => { drive(o, c, (S.phase('car', (dt * v) / L)) % 1, (x, z) => h(x, z) + 0.06); o.userData.roll?.(dt * v); });
  };
  S.driveShelf = (list, { c, y }, v) => {
    const L = c.getLength();
    list.forEach((o, i) => { o.userData.dir = i ? -1 : 1; });
    S.tick((dt) => list.forEach((o, i) => { const k = (S.phase('sc' + i, (dt * v * (i ? 0.75 : 1)) / L) + i * 0.4) % 1; drive(o, c, i ? 1 - k : k, () => y + 0.02); o.userData.roll?.(dt * v); }));
  };
  const SHIRTS = ['#e4572e', '#2e86ab', '#f2b134', '#7a5cc2', '#3d9a6b', '#d65a8a'];
  S.walkers = (n, pts, v, { file = false, pack = '#4a5a3a' } = {}) => {
    const c = curveOf(pts, !file), L = c.getLength();
    for (let i = 0; i < n; i++) {
      const p = person({ shirt: SHIRTS[(i * 2 + id.length) % 6], hat: ['#e8d27a', '#f4f1e8', '#5d7a4c'][i % 3], pack: file ? pack : i % 2 ? '#4a5a3a' : null, skin: i, scale: 0.46 });
      g.add(p.group);
      let k = file ? 0.12 + i * (0.42 / L) : i / n, dir = 1;
      S.tick((dt, t) => {
        const rest = !file && Math.sin(t * 0.22 + i * 2.1) > 0.45;
        if (!rest) k += ((dt * v) / L) * dir;
        if (file) { if (k > 0.98) dir = -1; if (k < 0.02) dir = 1; } else k = ((k % 1) + 1) % 1;
        const q = c.getPointAt(THREE.MathUtils.clamp(k, 0, 1)), d = c.getTangentAt(THREE.MathUtils.clamp(k, 0, 1));
        p.group.position.set(q.x, h(q.x, q.z) + 0.03, q.z);
        p.group.rotation.y = Math.atan2(d.x * dir, d.z * dir);
        p.pose(t + i, rest ? 0 : 1, 0);
      });
    }
  };
  S.crew = (boatG, n, shirt) => {
    for (let i = 0; i < n; i++) {
      const p = person({ shirt, hat: '#f4f1e8', pack: null, scale: 0.36, skin: i });
      p.group.position.set(i % 2 ? 0.16 : -0.14, 0.33, 0.55 - i * 0.3);
      boatG.add(p.group);
    }
    return [];
  };
  const phys = new Physics({ h, root: g, water: water ? () => S.waterY : null });
  S.props = (list) => list.forEach(([type, x, z, label]) => {
    const b = phys.add(type, x, h(x, z) + 0.05, z, label);
    interactive.push(b.o);
    roadPts.push([x, z, 0.7]);
  });
  // 人物、看板附近不種樹
  const bp = BOARD[id] || [-4.5, 9.5];
  roadPts.push([bp[0], bp[1], 1.8], ...park.npcs.map((n) => [n.pos[0], n.pos[2], 1]));
  // 特寫鏡位前方保留視線
  for (const [cam, t] of Object.values(SHOTS[id] || {})) {
    const L = Math.hypot(cam[0] - t[0], cam[2] - t[2]);
    for (let d = 0; d < Math.min(L, 8); d += 1) roadPts.push([t[0] + ((cam[0] - t[0]) * d) / L, t[2] + ((cam[2] - t[2]) * d) / L, 1.5]);
  }
  S.reserved = (x, z) => roadPts.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);

  SCENES[id](S);

  // ---------- 看板 ----------
  const bb = billboard(park), by = Math.max(S.waterY + 0.1, h(bp[0], bp[1]));
  bb.g.position.set(bp[0], by, bp[1]);
  bb.g.rotation.y = { taroko: 0.4, dongsha: -0.5 }[id] || 0;
  bb.g.userData.pos = [bp[0], by + 1.75, bp[1]];
  g.add(bb.g);
  interactive.push(bb.g);
  labels.push({ id: 'live-billboard', kind: 'sensor', prio: 2, title: '環境看板', sub: '氣象與園區重點', color: '#22d3ee', pos: [bp[0], by + 2.95, bp[1]], onClick: () => cb.onSelectBillboard?.(bb.g.userData) });

  // ---------- 地標與人物 ----------
  for (const lm of park.landmarks) {
    const y = Math.max(lm.pos[1], h(lm.pos[0], lm.pos[2]) + 1.6);
    labels.push({ id: lm.id, kind: 'landmark', prio: 4, title: lm.name, sub: lm.sub, color: park.themeColor, pos: [lm.pos[0], y, lm.pos[2]], onClick: () => cb.onSelectLandmark?.(lm) });
  }
  const npcs = park.npcs.map((d, i) => {
    const y = Math.max(S.waterY + 0.15, h(d.pos[0], d.pos[2]));
    const p = person({ shirt: d.color, hat: d.hatColor || '#fde047', skin: i, scale: 0.8, pack: '#334155' });
    const ringM = new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40).rotateX(-Math.PI / 2), ringM);
    ring.position.y = 0.07;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2, 8), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 0.95;
    const w = group(p.group, ring, hit);
    if (y > h(d.pos[0], d.pos[2]) + 0.12) w.add(box(1, 0.08, 1, mat('#8a6a48'), 0, -0.02, 0));
    w.position.set(d.pos[0], y, d.pos[2]);
    w.rotation.y = Math.atan2(-d.pos[0] * 0.2, 1);
    w.userData = { interactiveType: 'npc', npcIndex: i, onHover: (on) => ringM.color.set(on ? '#38bdf8' : '#fde047') };
    g.add(w);
    interactive.push(w);
    labels.push({ id: `npc-${i}`, kind: 'npc', prio: 3, title: d.name, sub: d.role, color: '#fde047', pos: [d.pos[0], y + 1.8, d.pos[2]], onClick: () => cb.onSelectNPC?.(i) });
    return { w, p, ring, ringM, talk: false, i, pos: [d.pos[0], y, d.pos[2]] };
  });

  const balls = [], peak = Math.max(4, ...labels.map((l) => l.pos[1]));
  const applyLamps = () => {
    for (const l of lamps) l.m.emissiveIntensity = S.night ? l.night * (l.key ? cv[l.key] ?? 1 : 1) : l.day;
    for (const l of night) l.intensity = S.night ? l.userData.power : 0;
  };
  applyLamps();

  return {
    type: 'park', half: SIZE / 2, park, group: g, interactive, labels, heightAt: h, waterY: S.waterY, physics: phys,
    npcPos: (i) => npcs[i].pos,
    overview: { cam: [22, 17 + peak * 0.75, 29 + peak * 0.35], target: [0, peak * 0.32, 0] },
    spawnPhysicsProbe() {
      const a = Math.random() * 6.28, r = 2 + Math.random() * 6, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const b = phys.add('buoy', x, h(x, z) + 9, z, '觀測浮標球', { x: 0, y: -1, z: 0 });
      interactive.push(b.o);
      balls.push(b);
      if (balls.length > 12) {
        const old = balls.shift();
        interactive.splice(interactive.indexOf(old.o), 1);
        phys.remove(old);
      }
      return [x, h(x, z), z];
    },
    setTalkingNPC(k) { npcs.forEach((n) => (n.talk = n.i === k)); },
    setControl(key, v) { cv[key] = v; applyLamps(); },
    onNightChange(n, hour) { S.night = n; S.hour = hour; applyLamps(); },
    dispose() { phys.dispose(); water?.uniforms.uH.value?.dispose(); },
    update(dt, t, camera) {
      setWindTime(t);
      if (water) {
        water.uniforms.uT.value = t;
        water.uniforms.uAmp.value = cv.waveIntensity ?? cv.lagoonWave ?? cv.oceanSwell ?? cv.riverFlow ?? cv.streamFlow ?? 0.8;
        S.waterY = 0.05 + (cv.tideLevel || 0) * 0.3;
        water.mesh.position.y = S.waterY;
      }
      for (const n of npcs) {
        n.ring.scale.setScalar(1 + Math.sin(t * 2.4 + n.i) * 0.08);
        n.ringM.opacity = n.talk ? 0.95 : 0.55;
        n.p.pose(t + n.i * 2, 0, n.talk || Math.sin(t * 0.4 + n.i * 2) > 0.8 ? 1 : 0);
        if (n.talk) {
          const a = Math.atan2(camera.position.x - n.w.position.x, camera.position.z - n.w.position.z);
          n.w.rotation.y += Math.atan2(Math.sin(a - n.w.rotation.y), Math.cos(a - n.w.rotation.y)) * Math.min(1, dt * 5);
        }
      }
      for (const fn of ticks) fn(dt, t, cv);
      phys.step(dt);
      bb.update(dt, t, S.hour);
    }
  };
}
