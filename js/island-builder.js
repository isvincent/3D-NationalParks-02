// 全臺灣立體島嶼：以真實高程建構臺灣與澎湖；金門、東沙以海上附圖示意位置
import * as THREE from 'three';
import { PARKS, geoToIslandXZ } from './data/parks.js';
import { latToY, lngToX } from './dem.js';
import { mat, mesh, box, cyl, ball, group, makeWater, heightTexture, cloudBank, boat, follow, flock, rock, canvasTex, fbm } from './kit.js';

const X = 10.81, Z = 11.8, LNG = 120.95, LAT = 23.65;
const W = 32.4, D = 44.6; // 119.15–122.15°E、21.7–25.5°N
const CX = (120.65 - LNG) * X, CZ = -(23.6 - LAT) * Z;
const RAMP = [[0, '#e6d9ab'], [12, '#a9c97c'], [120, '#7db262'], [500, '#4d8f4c'], [1300, '#2f7142'], [2200, '#3c6a48'], [2900, '#7a8468'], [3350, '#a3a29b'], [3700, '#eef3f6']];

export function buildTaiwanIslandWorld({ onSelectPark, dem }) {
  const g = group(), interactive = [], labels = [];
  const metres = (x, z) => {
    if (!dem) return -30;
    const lng = LNG + x / X, lat = LAT - z / Z;
    if (lng < 119.95 && lat > 24) return -200; // 資料範圍西北角的福建沿海不顯示
    const u = (lngToX(lng) - dem.box[0]) / (dem.box[2] - dem.box[0]), v = (latToY(lat) - dem.box[1]) / (dem.box[3] - dem.box[1]);
    return u < 0 || u > 1 || v < 0 || v > 1 ? -200 : dem.at(u, v);
  };
  const up = (m) => (m > 0.6 ? 0.14 + (m / 1000) * 1.5 : Math.max(-1.6, -0.12 + m * 0.012));

  // ---------- 臺灣本島與澎湖 ----------
  const nx = 288, nz = 396;
  const geo = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2);
  const P = geo.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Color();
  const R = RAMP.map(([m, k]) => [m, new THREE.Color(k)]), sea = new THREE.Color('#4f9d95');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) + CX, z = P.getZ(i) + CZ, m = metres(x, z);
    P.setXYZ(i, x, up(m), z);
    if (m <= 0.6) c.copy(sea);
    else {
      const q = m * (0.85 + fbm(x * 2.2, z * 2.2, 3) * 0.3);
      let k = 0;
      while (k < R.length - 2 && q > R[k + 1][0]) k++;
      c.copy(R[k][1]).lerp(R[k + 1][1], Math.min(1, (q - R[k][0]) / (R[k + 1][0] - R[k][0])));
      c.multiplyScalar(0.92 + fbm(x * 9, z * 9, 2) * 0.16);
    }
    c.toArray(C, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(C, 3));
  geo.computeVertexNormals();
  if (dem) g.add(mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));

  // ---------- 海面 ----------
  const span = 56;
  const depth = (x, z) => {
    const a = metres(x, z);
    if (a > 0.6) return up(a);
    // 近岸淺、外海深；東岸陡降
    const near = Math.max(metres(x + 0.5, z), metres(x - 0.5, z), metres(x, z + 0.5), metres(x, z - 0.5), metres(x + 0.35, z + 0.35), metres(x - 0.35, z - 0.35));
    const y = near > 0.6 ? -0.18 : Math.max(-0.95, -0.6 - Math.max(0, -a) * 0.004), e = Math.min(1, Math.max(0, (Math.max(Math.abs(x), Math.abs(z)) - 13) / 12));
    return y + (-3 - y) * e * e * (3 - 2 * e); // 往外漸深，與遠海同色
  };
  const water = makeWater({ size: [220, 220], seg: 110, heightTex: heightTexture(depth, 220, span), texSize: [span, span], shallow: '#58cfc6', deep: '#0b4f7c', clarity: 1.35, amp: 0.7, opacity: 0.97 });
  g.add(water.mesh);

  // ---------- 金門與東沙附圖（非實際距離） ----------
  const inset = (x, z, w, d, title) => {
    const m = new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.55, depthWrite: false });
    const t = 0.045;
    for (const [bx, bz, bw, bd] of [[0, d / 2, w, t], [0, -d / 2, w, t], [w / 2, 0, t, d], [-w / 2, 0, t, d]]) {
      const o = mesh(new THREE.BoxGeometry(bw, 0.03, bd), m, x + bx, 0.13, z + bz, false);
      o.renderOrder = 3;
      g.add(o);
    }
    const p = mesh(new THREE.PlaneGeometry(w, w / 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 64, (k) => {
      k.fillStyle = '#f2fbff';
      k.font = '600 34px "Noto Sans TC",sans-serif';
      k.textAlign = 'center';
      k.fillText(title, 256, 44, 500);
    }) }), x, 0.16, z + d / 2 + 0.55, false);
    p.renderOrder = 3;
    g.add(p);
  };
  const [kx, kz] = geoToIslandXZ(118.38, 24.45), [dx, dz] = geoToIslandXZ(116.73, 20.7);
  inset(kx, kz, 6, 4.4, '金門（附圖，非實際距離）');
  inset(dx, dz, 6, 5.4, '東沙環礁（附圖，非實際距離）');
  // 金門本島為中間細、兩端寬的啞鈴形
  const island = (cx, cz, fn, n, w, d, top, sand) => {
    const q = new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2), p = q.attributes.position, cc = new Float32Array(p.count * 3);
    const A = new THREE.Color(sand), B = new THREE.Color(top);
    for (let i = 0; i < p.count; i++) {
      const y = fn(p.getX(i), p.getZ(i));
      p.setY(i, y);
      c.copy(A).lerp(B, Math.min(1, Math.max(0, (y - 0.12) * 6))).toArray(cc, i * 3);
    }
    q.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    q.computeVertexNormals();
    g.add(mesh(q, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), cx, 0, cz));
  };
  island(kx, kz, (x, z) => {
    const e = (a, b, r, s) => Math.max(0, 1 - ((x - a) / r) ** 2 - ((z - b) / s) ** 2);
    const k = Math.max(e(1.1, 0, 1.25, 1.25), e(-0.75, -0.05, 0.95, 1.05), e(0.1, 0, 1.1, 0.5), e(-2.3, 0.35, 0.5, 0.6));
    return -0.35 + Math.min(0.55, k * 1.5) + Math.exp(-((x - 0.75) ** 2 + (z - 0.05) ** 2) * 6) * 0.55 + (fbm(x * 3, z * 3, 3) - 0.5) * 0.12;
  }, 70, 5.8, 4.2, '#6f9c57', '#dccb9c');
  const lagoon = mesh(new THREE.CircleGeometry(1.9, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#39c5bb', transparent: true, opacity: 0.6, depthWrite: false }), dx, 0.1, dz, false);
  const reef = mesh(new THREE.TorusGeometry(1.95, 0.13, 10, 80, 5.3).rotateX(-Math.PI / 2), mat('#e8dfb6'), dx, 0.07, dz);
  reef.rotation.y = 3.4;
  reef.scale.y = 0.5;
  lagoon.renderOrder = 2;
  g.add(lagoon, reef);
  island(dx - 2, dz + 0.05, (x, z) => -0.3 + Math.max(0, 1 - (x / 0.62) ** 2 - (z / 0.26) ** 2) * 0.6, 30, 1.5, 0.8, '#8db268', '#f7ecca');

  // ---------- 園區標柱 ----------
  const beacons = PARKS.map((park, i) => {
    const [x, z] = geoToIslandXZ(...park.coords);
    let y = 0.3;
    for (let a = 0; a < 6.3; a += 0.7) y = Math.max(y, up(metres(x + Math.cos(a) * 0.25, z + Math.sin(a) * 0.25)));
    if (park.id === 'kinmen') y = 0.7;
    if (park.id === 'dongsha') y = 0.35;
    const col = park.themeColor;
    const gemM = mat('#ffffff', { color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.2 });
    const gem = mesh(new THREE.OctahedronGeometry(0.42, 0), gemM, 0, 1.75, 0);
    gem.scale.y = 1.35;
    const ringM = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40).rotateX(-Math.PI / 2), ringM);
    ring.position.y = 0.1;
    ring.renderOrder = 3;
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.9, 10), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.y = 1.3;
    const o = group(cyl(0.045, 0.06, 1.3, mat('#f4f7fa', { roughness: 0.35 }), 0, 0.65, 0, 10), gem, ring, hit);
    o.position.set(x, y, z);
    o.userData = { interactiveType: 'parkPin', park, onHover: (on) => { o.scale.setScalar(on ? 1.25 : 1); gemM.emissiveIntensity = on ? 1.2 : 0.55; } };
    g.add(o);
    interactive.push(o);
    labels.push({ id: park.id, kind: 'park', prio: 5, title: `${park.order}. ${park.name}`, sub: park.badge, color: col, pos: [x, y + 2.55, z], onClick: () => onSelectPark(park) });
    return { park, o, gem, ring, ringM, i };
  });

  // ---------- 船隻、海鳥、雲 ----------
  const ships = [
    { cx: -13.5, cz: 4, rx: 3, rz: 9, v: 0.05, p: 0, c: ['#f5f7fa', '#1277b8'] },
    { cx: 15, cz: 0, rx: 3.2, rz: 14, v: -0.04, p: 2.1, c: ['#c8453a', '#f2d16b'] },
    { cx: 3, cz: -26, rx: 10, rz: 2.4, v: 0.05, p: 4, c: ['#28527a', '#f1f5f9'] }
  ].map((s) => {
    const b = boat({ l: 1.5, w: 0.5, hull: s.c[0], stripe: s.c[1] });
    for (let k = 0; k < 3; k++) b.add(box(0.3, 0.16, 0.2, mat(['#e07a3f', '#3f8fb0', '#e5c14f'][k]), 0, 0.44, 0.15 + k * 0.17));
    g.add(b);
    return { b, ...s };
  });
  const birds = flock(9, { span: 0.5, body: 0.1 }, { cx: 11, cy: 3.2, cz: 8, r: 5, speed: 0.12, vee: true });
  g.add(birds.group);
  const clouds = cloudBank([[1.5, 6.6, -3, 2.4], [2.6, 6.9, 1.5, 2], [-13, 5.5, -3, 3], [12, 6, 12, 3.6], [15, 7, -14, 3.4], [-4, 6, 16, 2.2], [6.8, 5.6, -11, 2]], 0.42);
  g.add(clouds.group);

  return {
    type: 'island', half: 60, group: g, interactive, labels, waterY: 0.1,
    heightAt: (x, z) => Math.max(0, up(metres(x, z))),
    filterByCategory(id) {
      for (const b of beacons) {
        const on = id === 'all' || b.park.category === id;
        b.o.visible = on;
        labels.find((l) => l.id === b.park.id).hidden = !on;
      }
    },
    update(dt, t) {
      water.uniforms.uT.value = t;
      for (const b of beacons) {
        b.gem.rotation.y = t * 0.9 + b.i;
        b.gem.position.y = 1.75 + Math.sin(t * 1.8 + b.i) * 0.08;
        const k = (t * 0.45 + b.i * 0.31) % 1;
        b.ring.scale.setScalar(1 + k * 1.2);
        b.ringM.opacity = 0.65 * (1 - k);
      }
      for (const s of ships) follow(s.b, (a) => [s.cx + Math.cos(a) * s.rx, s.cz + Math.sin(a) * s.rz * Math.sign(s.v)], Math.abs(t * s.v) + s.p, 0.02 + Math.sin(t * 1.6 + s.p) * 0.03);
      birds.update(dt, t, 1);
      clouds.update(t);
    },
    dispose() { water.uniforms.uH.value?.dispose(); }
  };
}
