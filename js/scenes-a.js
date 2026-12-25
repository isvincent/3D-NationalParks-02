// 互動縮景（一）：墾丁、玉山、陽明山、太魯閣、雪霸
import * as THREE from 'three';
import {
  mat, mesh, box, cyl, ball, rod, group, rock, gableRoof, hipRoof, windowWall, signBoard, signTex, cloudBank, plume,
  waterfall, plant, instances, quadruped, flock, fish, boat, follow, car, beam, boardwalk, rng, fbm, person
} from './kit.js';

/** 在範圍內撒點；ok(x, z, y) 決定可否種植 */
export function scatter(S, n, seed, ok, scale = [0.7, 1.25], R = 20) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n * 14 && out.length < n; i++) {
    const x = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R, y = S.h(x, z);
    if (ok(x, z, y) && !S.reserved(x, z)) out.push([x, y, z, scale[0] + r() * (scale[1] - scale[0])]);
  }
  return out;
}
const slope = (S, x, z) => Math.hypot(S.h(x + 0.3, z) - S.h(x - 0.3, z), S.h(x, z + 0.3) - S.h(x, z - 0.3)) / 0.6;

/** 燈塔塔身：白牆、陽台欄杆、燈室、圓頂 */
export function lighthouse({ h = 5, r0 = 0.95, r1 = 0.62, seg = 32, white = mat('#f7f7f2', { roughness: 0.45 }), black = mat('#23282d'), stripes = 0 }) {
  const g = group();
  if (stripes) {
    for (let i = 0; i < stripes; i++) {
      const a = r0 + ((r1 - r0) * i) / stripes, b = r0 + ((r1 - r0) * (i + 1)) / stripes;
      g.add(cyl(b, a, h / stripes, i % 2 ? white : black, 0, (h * (i + 0.5)) / stripes, 0, seg));
    }
  } else g.add(cyl(r1, r0, h, white, 0, h / 2, 0, seg));
  g.add(box(0.36, 0.7, 0.12, mat('#4b5a63'), 0, 0.36, r0 - 0.03));
  for (let i = 1; i < 4; i++) g.add(box(0.16, 0.24, 0.1, mat('#2f3b44'), 0, (h * i) / 4 + 0.3, r0 + ((r1 - r0) * i) / 4 - 0.02));
  g.add(cyl(r1 * 1.42, r1 * 1.1, 0.14, black, 0, h + 0.05, 0, seg));
  const rail = mesh(new THREE.TorusGeometry(r1 * 1.38, 0.018, 6, 36).rotateX(Math.PI / 2), black, 0, h + 0.42, 0);
  g.add(rail);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    g.add(cyl(0.012, 0.012, 0.34, black, Math.cos(a) * r1 * 1.38, h + 0.27, Math.sin(a) * r1 * 1.38, 5));
  }
  const lamp = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd666', emissiveIntensity: 0.6, transparent: true, opacity: 0.85 });
  g.add(cyl(r1 * 0.74, r1 * 0.74, 0.62, lamp, 0, h + 0.44, 0, 12));
  g.add(mesh(new THREE.SphereGeometry(r1 * 0.82, 20, 10, 0, 6.283, 0, Math.PI / 2), black, 0, h + 0.74, 0), ball(0.07, black, 0, h + 0.78 + r1 * 0.8, 0));
  const pivot = group();
  pivot.position.y = h + 0.45;
  const b1 = beam(13, 1.7), b2 = beam(13, 1.7);
  b2.rotation.y = Math.PI;
  pivot.add(b1, b2);
  g.add(pivot);
  return { group: g, pivot, lamp, setBeam(v) { b1.material.uniforms.o.value = b2.material.uniforms.o.value = v; } };
}

const hornBuffalo = (head, L) => {
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([[0.05, 0.12, 0], [0.24, 0.16, -0.06], [0.36, 0.22, -0.2], [0.33, 0.3, -0.34]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)));
    head.add(mesh(new THREE.TubeGeometry(c, 10, 0.035, 6), mat('#8b8478')));
  }
};
const antlers = (head) => {
  const m = mat('#a8865c');
  for (const s of [-1, 1]) head.add(rod([s * 0.06, 0.12, 0], [s * 0.2, 0.45, -0.1], 0.016, m), rod([s * 0.13, 0.28, -0.05], [s * 0.15, 0.4, 0.1], 0.012, m), rod([s * 0.2, 0.45, -0.1], [s * 0.17, 0.62, 0.02], 0.012, m));
};

export const SCENES_A = {
  // ==================== 墾丁 ====================
  kenting(S) {
    const { g, h } = S;
    const road = [[-19, -3], [-12, 3], [-6, 6.3], [1, 6.8], [5.2, 3.6], [6, -3], [4.8, -10], [6, -19]];
    S.road(road);
    // 鵝鑾鼻燈塔：塔身、圍牆槍眼、營房
    const L = lighthouse({ h: 5, r0: 0.98, r1: 0.62 });
    const white = mat('#f4f3ec', { roughness: 0.6 });
    const lh = group(L.group);
    lh.position.set(10, h(10, 8), 8);
    const wall = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, map: S.tex(1024, 64, (c) => {
      c.fillStyle = '#f3f1e8'; c.fillRect(0, 0, 1024, 64);
      c.fillStyle = '#3a4146';
      for (let i = 0; i < 32; i++) c.fillRect(i * 32 + 12, 22, 7, 20);
    }) });
    lh.add(mesh(new THREE.CylinderGeometry(2.7, 2.75, 0.85, 48, 1, true, 0.25, 5.8), wall, 0, 0.42, 0), mesh(new THREE.TorusGeometry(2.7, 0.06, 6, 48, 5.8).rotateX(Math.PI / 2).rotateY(-0.25 - Math.PI / 2 + Math.PI), white, 0, 0.86, 0));
    const barrack = group(mesh(new THREE.BoxGeometry(1.5, 0.62, 0.8), S.lit(windowWall({ base: '#f3f0e6', cols: 4, rows: 1, door: true })), 0, 0.31, 0));
    const br = gableRoof(1.7, 1.05, 0.35, mat('#8c4a35'));
    br.position.y = 0.62;
    barrack.add(br);
    barrack.position.set(-0.4, 0, -1.75);
    lh.add(barrack);
    g.add(lh);
    S.lampMat(L.lamp, 0.5, 3);

    // 船帆石：立於海中的珊瑚礁巨岩
    const sail = rock(1.7, mat('#a39a88', { roughness: 0.95 }), 4, 4, 0.42);
    sail.scale.set(0.8, 1.75, 0.95);
    sail.position.set(-14, 1.7, 11);
    g.add(sail, plant('shrub', [[-14.2, 4.35, 11, 1.4], [-13.7, 4.0, 11.3, 1.1], [-14.4, 3.8, 10.6, 1.1], [-13.5, 3.2, 10.7, 0.9]], 3));
    // 裙礁
    const reef = [];
    const r = rng(8);
    for (let i = 0; i < 46; i++) {
      const x = -19 + r() * 24, z = 12.2 + r() * 4.5;
      if (Math.hypot(x + 14, z - 11) > 1.6) reef.push({ p: [x, h(x, z) + 0.3 + r() * 0.35, z], r: [r() * 3, r() * 3, 0], s: [0.3 + r() * 0.4, 0.16 + r() * 0.3, 0.3 + r() * 0.4] });
    }
    g.add(instances(new THREE.IcosahedronGeometry(1, 1), mat('#7d7466', { roughness: 0.95 }), reef));
    // 淺水珊瑚
    const cor = Array.from({ length: 40 }, () => { const x = 1 + r() * 14, z = 14.5 + r() * 4; return { p: [x, h(x, z) + 0.12, z], r: [0, r() * 6, 0], s: 0.2 + r() * 0.25 }; });
    ['#e07a6a', '#d9a13f', '#b06ab3'].forEach((c, i) => g.add(instances(i === 1 ? new THREE.CylinderGeometry(1, 0.25, 0.5, 9) : new THREE.IcosahedronGeometry(0.8, 1), mat(c), cor.filter((_, k) => k % 3 === i))));

    // 植被：海岸林、草原、棕櫚
    g.add(plant('broadleaf', scatter(S, 150, 3, (x, z, y) => y > 1 && y < 6.5 && !(x > 5 && z < 2) && z < 7 && slope(S, x, z) < 1.3), 5));
    g.add(plant('palm', scatter(S, 26, 9, (x, z, y) => y > 0.45 && y < 1.6 && z > 2 && z < 10.5), 6));
    g.add(plant('shrub', scatter(S, 60, 12, (x, z, y) => y > 1.1 && slope(S, x, z) < 1, [0.5, 1]), 7));
    g.add(plant('grass', scatter(S, 130, 14, (x, z, y) => x > 6 && z < 2 && y > 3 && slope(S, x, z) < 0.8, [0.5, 0.9]), 8));

    // 梅花鹿
    const deer = [0, 1, 2, 3, 4].map((i) => {
      const d = quadruped({ color: '#b9713a', belly: '#e9d3b2', size: i === 4 ? 0.5 : 0.78, len: 1.25, girth: 0.38, neck: 0.5, neckUp: 1.05, headLen: 0.3, tail: 0.14, legR: 0.042, spots: '#f7ead2', horns: i % 2 ? null : antlers });
      g.add(d.group);
      return { d, a: i * 1.3, r: 2 + (i % 2) * 1.2 };
    });
    // 保育巡邏艇
    const pb = boat({ l: 2.6, w: 0.95 });
    g.add(pb, ...S.crew(pb, 1, '#e4572e'));
    // 陸蟹過馬路
    const crabs = Array.from({ length: 7 }, () => {
      const m = mat('#b5452c', { roughness: 0.5 });
      const c = group(ball(0.1, m, 0, 0.08, 0, 1.3, 0.6, 1), ball(0.045, m, 0.15, 0.09, 0.08), ball(0.045, m, -0.15, 0.09, 0.08));
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) c.add(rod([s * 0.1, 0.08, -0.05 + k * 0.05], [s * 0.2, 0, -0.08 + k * 0.07], 0.009, m));
      g.add(c);
      return c;
    });
    const hawks = flock(9, { color: '#6d5138', wing: '#7c5d42', span: 0.8, body: 0.18 }, { cx: -4, cy: 12.5, cz: 0, r: 5, speed: 0.22, spread: 2, flap: 3, glide: true });
    g.add(hawks.group);
    // 潛水浮球與浮潛者
    const buoys = [0, 1, 2, 3].map((i) => { const b = ball(0.16, mat(i % 2 ? '#f59e0b' : '#ef4444'), 3 + i * 1.4, 0.1, 16.6); g.add(b); return b; });
    const cv1 = car('#d94f3d');
    g.add(cv1);
    S.drive(cv1, road, 1.5);
    S.walkers(3, [[7, 11.2], [7.3, 5.6], [12.6, 5.2], [13.3, 9.6]], 0.6);

    S.props([['crate', 5.4, 9.6, '救生器材箱'], ['buoy', 6.2, 10.6, '海域浮標'], ['ball', -6, 8.6, '沙灘球'], ['rock', 4, 8.2, '珊瑚礁石']]);
    S.tick((dt, t, cv) => {
      L.pivot.rotation.y = t * 0.63; // 約 10 秒一閃（雙面光束）
      L.setBeam((S.night ? 0.62 : 0.1) * (cv.lighthouseBeam ?? 1.4));
      const a = S.phase('boat', dt * 0.22 * (cv.boatSpeed ?? 1));
      follow(pb, (q) => [-1 + Math.cos(q) * 11, 16.4 + Math.sin(q) * 2.2], a, S.waterY + 0.1 + Math.sin(t * 2) * 0.05, 0.05);
      deer.forEach(({ d, r: R }, i) => {
        const e = deer[i];
        const graze = Math.sin(t * 0.25 + i * 2) > 0.35;
        if (!graze) e.a += dt * 0.28;
        const x = 0.6 + Math.cos(e.a) * R, z = -5.4 + Math.sin(e.a) * R;
        d.group.position.set(x, h(x, z), z);
        d.group.rotation.y = -e.a;
        d.step(t + i, graze ? 0 : 0.9, graze ? 1.35 : 0);
      });
      crabs.forEach((c, i) => {
        const k = (t * 0.05 + i / 7) % 1;
        const x = -2.5 + i * 0.45 + Math.sin(t * 5 + i) * 0.03, z = 5 + k * 5.6;
        c.position.set(x, h(x, z) + 0.02, z);
        c.rotation.y = 1.57;
      });
      hawks.update(dt, t);
      buoys.forEach((b, i) => (b.position.y = S.waterY + 0.05 + Math.sin(t * 1.8 + i) * 0.07));
    });
  },

  // ==================== 玉山 ====================
  yushan(S) {
    const { g, h } = S;
    const trail = [[-5, 7.4], [-3.4, 5.4], [-3.9, 3], [-1.8, 2.6], [-2.4, 0.6], [0.6, 0.6], [1.3, -1]];
    S.trail(trail);
    const py = h(0, -2);
    // 主峰石碑與岩塊
    const stone = mat('#b9b6ad', { roughness: 0.9 });
    const face = new THREE.MeshStandardMaterial({ map: signTex(['玉山主峰', '標高 3952 公尺'], { w: 256, h: 420, bg: '#aaa79d', fg: '#7c1f16', size: 56, border: false }), roughness: 0.9 });
    g.add(mesh(new THREE.BoxGeometry(0.55, 0.9, 0.18), [stone, stone, stone, stone, face, face], 0, py + 0.62, -2), box(0.8, 0.2, 0.42, stone, 0, py + 0.1, -2));
    const r = rng(4);
    g.add(instances(new THREE.IcosahedronGeometry(1, 0), mat('#6f747a', { roughness: 0.95 }), Array.from({ length: 90 }, () => {
      const a = r() * 6.28, d = 0.9 + r() * 5, p = r() < 0.7 ? [0, -2] : [9, -11];
      const x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d;
      return { p: [x, h(x, z), z], r: [r() * 3, r() * 3, 0], s: 0.07 + r() * 0.22 };
    })));

    // 北峰氣象站
    const st = group();
    st.position.set(9, h(9, -11), -11);
    st.add(mesh(new THREE.BoxGeometry(2.1, 0.85, 1.1), S.lit(windowWall({ base: '#dfe3e2', cols: 5, rows: 1, door: true })), 0, 0.42, 0), box(2.3, 0.12, 1.3, mat('#4a6f86'), 0, 0.9, 0));
    st.add(ball(0.36, mat('#f1f5f7', { roughness: 0.3 }), -0.65, 1.2, 0));
    const steel = mat('#cfd6da', { metalness: 0.6, roughness: 0.35 });
    st.add(cyl(0.03, 0.04, 1.7, steel, 0.7, 1.75, 0, 8));
    const cups = group();
    cups.position.set(0.7, 2.62, 0);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.283, x = Math.cos(a) * 0.32, z = Math.sin(a) * 0.32;
      cups.add(rod([0, 0, 0], [x, 0, z], 0.012, steel), ball(0.085, mat('#d8442e'), x, 0, z));
    }
    const vane = group(box(0.5, 0.025, 0.025, steel, 0, 0, 0), box(0.16, 0.16, 0.012, mat('#e0b02c'), -0.27, 0, 0));
    vane.position.set(0.7, 2.35, 0);
    st.add(cups, vane);
    g.add(st);

    // 排雲山莊
    const lodge = group();
    lodge.position.set(-6, h(-6, 5), 5);
    lodge.rotation.y = -0.5;
    lodge.add(mesh(new THREE.BoxGeometry(3.3, 1.5, 1.5), S.lit(windowWall({ base: '#9c8f7f', cols: 7, rows: 2, door: true })), 0, 0.75, 0));
    const lr = gableRoof(3.7, 2.1, 0.85, mat('#8d2f28', { roughness: 0.55 }));
    lr.position.y = 1.48;
    lodge.add(lr, box(0.3, 0.7, 0.3, mat('#6c6f70'), 1.1, 2.3, -0.3));
    for (let i = 0; i < 4; i++) {
      const p = box(0.62, 0.04, 0.72, mat('#17336b', { metalness: 0.5, roughness: 0.2 }), -1.15 + i * 0.68, 1.98, 0.55);
      p.rotation.x = 0.68;
      lodge.add(p);
    }
    lodge.add(box(3.6, 0.1, 0.9, mat('#8a6a48'), 0, 0.06, 1.2));
    g.add(lodge);
    const smoke = plume(9, { x: -5, y: h(-6, 5) + 2.7, z: 4.4, spread: 0.06, rise: 2.4, size: 0.4, drift: 1.4, opacity: 0.3, speed: 0.2 });
    g.add(smoke.group);
    S.lightAt(-6, h(-6, 5) + 1.4, 7, '#ffb45c', 16);

    // 塔塔加白木林
    const dead = mat('#d8d2c4', { roughness: 0.95 });
    const wood = (x, z, k) => {
      const y = h(x, z), t = group(cyl(0.05 * k, 0.24 * k, 2.8 * k, dead, 0, 1.4 * k, 0, 8));
      [[0.7, 1.5, 0.3], [-0.6, 1.8, -0.2], [0.45, 2.2, -0.3], [-0.35, 2.45, 0.25]].forEach(([bx, by, bz]) => t.add(rod([0, by * k, 0], [bx * k, (by + 0.5) * k, bz * k], 0.035 * k, dead)));
      t.position.set(x, y, z);
      t.rotation.z = (x + 14) * -0.05;
      g.add(t);
    };
    wood(-14.6, 12, 1.15);
    wood(-13.3, 12.2, 1);
    wood(-15.6, 10.4, 0.6);

    // 吊橋：塔柱、主纜、吊索、木板
    const by = h(9.2, 9) + 0.5, sag = (k) => -0.45 * Math.sin(k * Math.PI);
    const rp = [], red = mat('#b03a2a'), cab = mat('#4c5156', { metalness: 0.5 });
    for (let i = 0; i <= 26; i++) rp.push({ p: [9.6 + (i / 26) * 5, by + sag(i / 26), 9] });
    const planks = instances(new THREE.BoxGeometry(0.15, 0.04, 0.62), mat('#8a6440'), rp);
    g.add(planks);
    for (const x of [9.5, 14.7]) for (const z of [8.66, 9.34]) g.add(box(0.13, 1.9, 0.13, red, x, by + 0.35, z));
    for (const x of [9.5, 14.7]) g.add(box(0.14, 0.12, 0.8, red, x, by + 1.25, 9));
    for (const z of [8.68, 9.32]) {
      const pts = Array.from({ length: 13 }, (_, i) => new THREE.Vector3(9.5 + (i / 12) * 5.2, by + 1.25 - 1.25 * Math.sin((i / 12) * Math.PI), z));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.022, 5), cab));
      for (let i = 1; i < 12; i++) g.add(rod([9.5 + (i / 12) * 5.2, by + sag(i / 12), z], [pts[i].x, pts[i].y, z], 0.007, cab));
    }

    // 臺灣黑熊母子
    const bears = [1, 0.55].map((k) => {
      const b = quadruped({ color: '#17161a', size: 0.92 * k, len: 1.5, girth: 0.66, neck: 0.24, neckUp: 0.5, headLen: 0.42, tail: 0.04, legR: 0.095, ears: 0.1, muzzle: '#7a5c42' });
      const v = mat('#f4e9cf');
      b.group.add(rod([0, 0.5, 0.74], [0.17, 0.72, 0.7], 0.028, v), rod([0, 0.5, 0.74], [-0.17, 0.72, 0.7], 0.028, v));
      g.add(b.group);
      return b;
    });

    // 植被垂直分布
    g.add(plant('pine', scatter(S, 330, 21, (x, z, y) => y > 1.6 && y < 11.5 && slope(S, x, z) < 2.4 && fbm(x * 0.25, z * 0.25) > 0.4), 9));
    g.add(plant('broadleaf', scatter(S, 60, 22, (x, z, y) => y > 1 && y < 4 && slope(S, x, z) < 1.2), 10));
    g.add(plant('shrub', scatter(S, 80, 23, (x, z, y) => y > 10.5 && y < 15 && slope(S, x, z) < 3, [0.4, 0.8]), 11)); // 圓柏灌叢
    g.add(plant('grass', scatter(S, 120, 24, (x, z, y) => x < -9 && z > 6 && slope(S, x, z) < 1, [0.4, 0.8]), 12));

    const clouds = cloudBank(Array.from({ length: 26 }, (_, i) => [-17 + (i % 9) * 3.4 + r() * 2, 4.6 + r() * 1.7, 9 + Math.floor(i / 9) * 4 + r() * 2, 3.4 + r() * 2]), 0.6);
    g.add(clouds.group);
    const birds = flock(5, { color: '#22304a', wing: '#33456a', span: 0.55, body: 0.16 }, { cx: -9, cy: 13, cz: 4, r: 4, speed: 0.35 });
    g.add(birds.group);

    // 主峰步道與登山隊
    S.walkers(5, trail, 0.42, { file: true, pack: '#c2402b' });
    S.props([['pack', -4.6, 8, '登山背包'], ['crate', -7.6, 7.6, '山屋補給箱'], ['rock', 2.6, 9.6, '板岩塊'], ['log', -11.8, 11.6, '枯木段']]);
    let cupsV = 0;
    S.tick((dt, t, cv) => {
      cupsV += dt * 5 * (cv.windTurbine ?? 1.2);
      cups.rotation.y = cupsV;
      vane.rotation.y = Math.sin(t * 0.5) * 0.5;
      S.setSnow(cv.snowCap ?? 0.7);
      clouds.set(cv.cloudSea ?? 1.1);
      clouds.update(t);
      birds.update(dt, t);
      smoke.update(dt, t, 0.8);
      bears.forEach((b, i) => {
        const a = t * 0.16 - i * 0.55, x = 3.6 + Math.cos(a) * 2.5, z = 11.8 + Math.sin(a) * 2.1;
        b.group.position.set(x, h(x, z), z);
        b.group.rotation.y = -a;
        b.step(t * 0.8 + i, 0.7);
      });
    });
  },

  // ==================== 陽明山 ====================
  yangmingshan(S) {
    const { g, h } = S;
    const road = [[-20, 13], [-12, 10.6], [-8, 11.6], [-1, 12.4], [4, 9.8], [6, 12.8], [12, 14.4], [20, 13]];
    S.road(road);
    const r = rng(6);
    const vents = [[-7, 4, 1.3], [-8.1, 3.1, 0.8], [-6.2, 2.7, 0.9], [-7.6, 5.2, 0.7]].map(([x, z, k], i) => {
      const p = plume(12, { x, y: h(x, z) + 0.05, z, spread: 0.18 * k, rise: 5.2 * k, size: 0.62 * k, drift: 2.2, opacity: 0.5, speed: 0.26 + i * 0.03 });
      g.add(p.group);
      const cone = mesh(new THREE.CylinderGeometry(0.16 * k, 0.5 * k, 0.32, 14, 1, true), mat('#e8cf3a', { roughness: 0.9, side: THREE.DoubleSide }), x, h(x, z) + 0.08, z);
      g.add(cone);
      return p;
    });
    g.add(instances(new THREE.IcosahedronGeometry(1, 0), mat('#ecd84f', { roughness: 0.8 }), Array.from({ length: 70 }, () => { const a = r() * 6.28, d = r() * 2.4, x = -7.2 + Math.cos(a) * d, z = 3.8 + Math.sin(a) * d; return { p: [x, h(x, z), z], r: [r() * 3, r() * 3, 0], s: 0.04 + r() * 0.11 }; })));
    g.add(instances(new THREE.IcosahedronGeometry(1, 1), mat('#a7a297', { roughness: 0.95 }), Array.from({ length: 40 }, () => { const x = -10.5 + r() * 7, z = 1 + r() * 6; return { p: [x, h(x, z), z], r: [r() * 3, r() * 3, 0], s: 0.12 + r() * 0.3 }; })));
    g.add(boardwalk([[-4.6, 8.2], [-4.4, 6.4], [-5, 5.4], [-5.2, 3.9]], h));

    // 擎天崗：水牛、柵門、草原
    const buf = [0, 1, 2, 3, 4].map((i) => {
      const b = quadruped({ color: i === 4 ? '#6a5f58' : '#3d3c40', size: i === 4 ? 0.62 : 1.0, len: 1.75, girth: 0.66, neck: 0.36, neckUp: 0.25, headLen: 0.42, tail: 0.5, legR: 0.075, ears: 0.1, horns: i === 4 ? null : hornBuffalo, muzzle: '#2a282b' });
      g.add(b.group);
      return { b, a: i * 1.25, r: 1.6 + (i % 3) * 0.95 };
    });
    const fence = mat('#8b6b49');
    for (let i = 0; i < 16; i++) {
      const a = 1.9 + (i / 15) * 3, x = 11 + Math.cos(a) * 5, z = 6 + Math.sin(a) * 5;
      if (Math.abs(x) > 20) continue;
      g.add(box(0.08, 0.62, 0.08, fence, x, h(x, z) + 0.28, z));
      if (i) {
        const a0 = 1.9 + ((i - 1) / 15) * 3, x0 = 11 + Math.cos(a0) * 5, z0 = 6 + Math.sin(a0) * 5;
        for (const y of [0.28, 0.5]) g.add(rod([x0, h(x0, z0) + y, z0], [x, h(x, z) + y, z], 0.022, fence));
      }
    }
    g.add(plant('grass', scatter(S, 260, 31, (x, z, y) => (Math.hypot(x - 11, z - 6) > 3 && Math.hypot(x - 11, z - 6) < 7.5) || (y > 6 && y < 12 && fbm(x * 0.5, z * 0.5) > 0.5), [0.45, 0.85]), 13));

    // 竹子湖海芋田
    const L = [], SP = [], LF = [];
    for (let i = -3; i <= 3; i++) for (let k = -8; k <= 8; k++) {
      const x = -13 + k * 0.29 + r() * 0.08, z = -6 + i * 0.68 + r() * 0.1, y = h(x, z), a = r() * 6.28, ty = 0.26 + r() * 0.1;
      LF.push({ p: [x, y + 0.08, z], r: [0, a, 0], s: 0.8 + r() * 0.4 });
      if (r() > 0.35) { L.push({ p: [x, y + ty, z], r: [0.4, a, 0] }); SP.push({ p: [x, y + ty + 0.02, z], r: [0.4, a, 0] }); }
    }
    g.add(instances(new THREE.ConeGeometry(0.15, 0.24, 6), mat('#3f8a45'), LF));
    const lilyG = new THREE.CylinderGeometry(0.085, 0.012, 0.17, 12, 1, true);
    g.add(instances(lilyG, mat('#fffdf5', { side: THREE.DoubleSide, roughness: 0.4 }), L), instances(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 5), mat('#f0c030'), SP));
    const farm = group(mesh(new THREE.BoxGeometry(1.5, 0.7, 0.9), S.lit(windowWall({ base: '#d8cdb8', cols: 3, rows: 1, door: true })), 0, 0.35, 0));
    const fr = gableRoof(1.75, 1.2, 0.42, mat('#54606a'));
    fr.position.y = 0.7;
    farm.add(fr);
    farm.position.set(-13, h(-13, -9), -9);
    g.add(farm);

    // 火山觀測站
    const tvo = group(mesh(new THREE.BoxGeometry(2.6, 1.1, 1.6), S.lit(windowWall({ base: '#eceae2', cols: 5, rows: 2, door: true })), 0, 0.55, 0), box(2.8, 0.1, 1.8, mat('#6a7a84'), 0, 1.14, 0));
    tvo.position.set(6, h(6, -10), -10);
    const dish = group(mesh(new THREE.SphereGeometry(0.42, 20, 8, 0, 6.283, 0, 0.95).rotateX(-Math.PI / 2 - 0.0).translate(0, 0, 0.1), mat('#f8fafc', { side: THREE.DoubleSide, roughness: 0.3 }), 0, 0, 0), rod([0, 0, -0.3], [0, 0, 0.12], 0.014, mat('#888')));
    dish.position.set(0.8, 1.65, 0);
    tvo.add(cyl(0.04, 0.06, 0.5, mat('#8a949b'), 0.8, 1.4, 0, 8), dish);
    const drum = group(cyl(0.2, 0.2, 0.5, mat('#f6f1df'), 0, 0, 0, 20));
    drum.rotation.z = Math.PI / 2;
    drum.position.set(-0.8, 1.42, 0.3);
    tvo.add(drum, box(0.7, 0.1, 0.5, mat('#3c454c'), -0.8, 1.22, 0.3));
    g.add(tvo);

    // 七星山主峰碑
    const py = h(0, -3);
    g.add(box(0.14, 1.1, 0.14, mat('#8b6b49'), 0, py + 0.5, -3));
    const sg = signBoard(['七星山主峰', '1120 公尺'], 1.2, 0.5, { size: 74 });
    sg.position.set(0.9, py - 0.05, -2.8);
    g.add(sg);

    g.add(plant('broadleaf', scatter(S, 210, 33, (x, z, y) => y > 1.4 && y < 8.5 && Math.hypot(x + 7, z - 4) > 3.2 && Math.hypot(x - 11, z - 6) > 5.6 && slope(S, x, z) < 1.8), 14));
    g.add(plant('shrub', scatter(S, 70, 34, (x, z, y) => y > 6 && y < 12, [0.5, 0.9]), 15));
    const mist = cloudBank(Array.from({ length: 18 }, (_, i) => [-16 + r() * 32, 6.5 + r() * 4, -14 + r() * 26, 3.5 + r() * 2.5]), 0.34);
    g.add(mist.group);

    const bus = car('#d8a22a', true);
    g.add(bus);
    S.drive(bus, road, 1.3);
    S.walkers(4, [[-4.6, 7.6], [-3.2, 7], [-0.8, 8.2], [-2.4, 10.4]], 0.5);
    S.props([['crate', -3, 8.6, '氣體採樣箱'], ['rock', -5.4, 7, '安山岩塊'], ['ball', 1.4, 9.6, '觀測浮球'], ['basket', -10.6, -4.6, '海芋採收籃']]);
    let seis = 0;
    S.tick((dt, t, cv) => {
      const k = cv.steamPower ?? 1.3;
      vents.forEach((v) => v.update(dt, t, k));
      buf.forEach((o, i) => {
        const graze = Math.sin(t * 0.16 + i * 1.9) > 0.1;
        const v = cv.cattleWalk ?? 1;
        if (!graze) o.a += dt * 0.16 * v;
        const x = 11 + Math.cos(o.a) * o.r, z = 6 + Math.sin(o.a) * o.r;
        o.b.group.position.set(x, h(x, z), z);
        o.b.group.rotation.y = -o.a;
        o.b.step(t * 0.7 + i, graze ? 0 : Math.min(1, 0.7 * v), graze ? 0.75 : 0);
      });
      mist.set(cv.fogDensity ?? 0.6);
      mist.update(t);
      dish.rotation.y = Math.sin(t * 0.3) * 1.2;
      seis += dt;
      drum.rotation.x = seis;
    });
  },

  // ==================== 太魯閣 ====================
  taroko(S) {
    const { g, h } = S;
    const r = rng(12);
    // 東西橫貫公路牌樓：四柱三間、琉璃瓦、彩繪額枋
    const arch = group();
    arch.position.set(13, h(13, 12), 12);
    arch.rotation.y = 0.55;
    const red = mat('#b3291f', { roughness: 0.5 }), tile = mat('#c98b22', { roughness: 0.4 }), blue = mat('#23679a'), st = mat('#cfc9bb');
    for (const x of [-1.95, -0.85, 0.85, 1.95]) {
      const H = Math.abs(x) < 1 ? 2.35 : 1.8;
      arch.add(cyl(0.1, 0.11, H, red, x, H / 2, 0, 14), box(0.32, 0.3, 0.44, st, x, 0.15, 0));
    }
    arch.add(box(1.8, 0.2, 0.18, blue, 0, 2.0, 0), box(1.0, 0.16, 0.16, blue, -1.42, 1.55, 0), box(1.0, 0.16, 0.16, blue, 1.42, 1.55, 0));
    const plate = new THREE.MeshStandardMaterial({ map: signTex(['東西橫貫公路'], { w: 640, h: 150, bg: '#1d4f7c', fg: '#ffe9a8', size: 84 }) });
    arch.add(mesh(new THREE.BoxGeometry(1.3, 0.3, 0.1), [blue, blue, blue, blue, plate, plate], 0, 2.28, 0));
    const r1 = gableRoof(2.3, 0.85, 0.36, tile, { lift: 0.24, ridge: tile });
    r1.position.y = 2.42;
    arch.add(r1);
    for (const x of [-1.5, 1.5]) {
      const q = gableRoof(1.35, 0.75, 0.3, tile, { lift: 0.18, ridge: tile });
      q.position.set(x, 1.85, 0);
      arch.add(q);
    }
    g.add(arch);

    // 長春祠：祠堂、迴廊、飛瀑
    const cy = h(6, 6);
    const shrine = group(box(2.2, 0.22, 1.6, st, 0, 0.1, 0));
    shrine.position.set(6, cy, 6);
    shrine.rotation.y = -1.2;
    for (const x of [-0.75, -0.25, 0.25, 0.75]) for (const z of [-0.45, 0.45]) shrine.add(cyl(0.05, 0.05, 0.75, red, x, 0.58, z, 10));
    shrine.add(box(1.3, 0.7, 0.7, mat('#ece7da'), 0, 0.56, -0.05));
    const sr = hipRoof(2.2, 1.55, 0.62, mat('#c9762b', { roughness: 0.45 }), 0.26);
    sr.position.y = 0.95;
    shrine.add(sr);
    g.add(shrine);
    const falls = [[[6.6, 8.2, 4.2], [5.3, 5.2, 4.7], [4.6, 3.2, 5], [2.9, 0.1, 5.1]], [[-3.2, 8.6, -7], [-2.6, 5, -6.6], [-1.2, 0.1, -6.2]]].map((p, i) => {
      p[0][1] = Math.max(p[0][1], h(p[0][0], p[0][2]) + 0.1);
      for (let k = 1; k < p.length - 1; k++) p[k][1] = Math.max(p[k][1], h(p[k][0], p[k][2]) + 0.25);
      const w = waterfall(p, i ? 0.7 : 1);
      g.add(w.mesh);
      return w;
    });
    const spray = plume(10, { x: 2.7, y: 0.1, z: 5.1, spread: 0.5, rise: 1.4, size: 0.5, drift: 0.3, opacity: 0.35, speed: 0.4 });
    g.add(spray.group);

    // 中橫公路：沿溪谷半山腰的路廊、隧道口、行進車輛
    const cx = (z) => Math.sin(z * 0.16) * 2.2;
    const roadPts = [];
    for (let z = 15; z >= -18; z -= 0.6) roadPts.push([cx(z) + 3.15, z]);
    const shelf = S.shelfRoad(roadPts, 2.35, 1.0);
    const tun = mat('#7d8288', { roughness: 0.95 });
    for (const z of [-1.5, -8.5]) {
      const x = cx(z) + 3.15;
      const a = mesh(new THREE.TorusGeometry(0.72, 0.18, 8, 20, Math.PI), tun, x, 2.35, z);
      g.add(a, box(0.36, 0.5, 1.5, tun, x + 0.76, 2.5, z - 0.6));
      const roof = mesh(new THREE.CylinderGeometry(0.88, 0.88, 1.8, 18, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat('#8d9196', { side: THREE.DoubleSide }), x, 2.35, z - 0.9);
      g.add(roof);
    }
    const c1 = car('#e4e8ea'), c2 = car('#3f9d6b', true);
    g.add(c1, c2);
    S.driveShelf([c1, c2], shelf, 1.3);

    // 吊橋跨溪
    const bz = 2.4, bx = cx(bz), by = 4.3, cable = mat('#a5392b');
    const span = Array.from({ length: 30 }, (_, i) => ({ p: [bx - 3.4 + (i / 29) * 6.8, by - 0.3 * Math.sin((i / 29) * Math.PI), bz] }));
    g.add(instances(new THREE.BoxGeometry(0.2, 0.04, 0.6), mat('#9a7a52'), span));
    for (const z of [bz - 0.3, bz + 0.3]) {
      const pts = Array.from({ length: 11 }, (_, i) => new THREE.Vector3(bx - 3.4 + i * 0.68, by + 1 - 0.9 * Math.sin((i / 10) * Math.PI), z));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.025, 5), cable));
      pts.forEach((p, i) => g.add(rod([p.x, by - 0.3 * Math.sin((i / 10) * Math.PI), z], [p.x, p.y, z], 0.01, cable)));
    }

    // 武嶺觀景台與標高牌
    const w = group(box(2.8, 0.14, 2, mat('#8a6a48'), 0, 0.1, 0));
    w.position.set(-14, h(-14, -10), -10);
    w.rotation.y = 0.7;
    for (let i = 0; i < 9; i++) w.add(box(0.05, 0.45, 0.05, mat('#7a5a3a'), -1.35 + i * 0.34, 0.38, 0.95));
    w.add(box(2.8, 0.05, 0.06, mat('#7a5a3a'), 0, 0.6, 0.95));
    const sb = signBoard(['武嶺', '標高 3275 公尺'], 1.5, 0.75, { bg: '#5a3a20', size: 88 });
    sb.position.set(0, 0.15, -0.5);
    w.add(sb);
    g.add(w);

    // 溪中大理岩巨石
    g.add(instances(new THREE.IcosahedronGeometry(1, 2), mat('#d9dcdc', { roughness: 0.6 }), Array.from({ length: 60 }, () => { const z = -19 + r() * 36; return { p: [cx(z) + (r() - 0.5) * 3.2, -0.1 + r() * 0.2, z], r: [r() * 3, r() * 3, 0], s: [0.15 + r() * 0.4, 0.12 + r() * 0.25, 0.15 + r() * 0.35] }; })));
    g.add(plant('broadleaf', scatter(S, 260, 41, (x, z, y) => y > 6.5 && slope(S, x, z) < 1.7 && x < 17.5), 16));
    g.add(plant('pine', scatter(S, 70, 42, (x, z, y) => x < -8 && y > 10 && slope(S, x, z) < 1.6), 17));
    g.add(plant('shrub', scatter(S, 70, 43, (x, z, y) => y > 2.5 && y < 9 && slope(S, x, z) < 3 && x < 17, [0.4, 0.8]), 18));
    const mist = cloudBank(Array.from({ length: 18 }, (_, i) => [cx(-18 + i * 2) + (r() - 0.5) * 3, 6 + r() * 5, -18 + i * 2, 2.6 + r() * 2]), 0.42);
    g.add(mist.group);
    const swifts = flock(14, { color: '#2a2d33', wing: '#3a3f47', span: 0.34, body: 0.09 }, { cx: 0.5, cy: 5.5, cz: -3, r: 2, speed: 1.1, spread: 0.9, flap: 16 });
    g.add(swifts.group);
    const kayak = boat({ l: 2.2, w: 0.8, stripe: '#e4572e' });
    g.add(kayak);

    // 落石監測雷達
    const radar = group(cyl(0.05, 0.08, 0.7, mat('#8a949b'), 0, 0.35, 0, 8), box(0.36, 0.28, 0.16, mat('#f1f5f9'), 0, 0.82, 0));
    const rx = cx(9) + 2.6, ry = 2.4;
    radar.position.set(rx, ry, 9);
    const fanM = new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    const fan = group(new THREE.Mesh(new THREE.CircleGeometry(4.2, 20, -0.3, 0.6).rotateY(Math.PI / 2 * 0), fanM));
    fan.position.y = 0.82;
    radar.add(fan);
    g.add(radar);
    const pebbles = Array.from({ length: 8 }, (_, i) => { const p = rock(0.12 + r() * 0.14, mat('#b8bcbe'), i, 1); g.add(p); return { p, k: i / 8, z: -5 + r() * 9 }; });

    S.walkers(3, [[11, 13.6], [12.4, 14.4], [14.6, 13.6], [15, 11.6]], 0.55);
    S.props([['crate', 11.6, 14.6, '工程資材箱'], ['cone', 11.8, 11.4, '交通錐'], ['rock', 14.6, 14.6, '大理岩塊'], ['helmet', 10.4, 12.2, '安全帽']]);
    S.tick((dt, t, cv) => {
      const f = cv.riverFlow ?? 1.3;
      falls.forEach((q) => { q.uniforms.uT.value += dt * (0.5 + f * 0.6); q.uniforms.uF.value = 0.3 + f * 0.5; });
      spray.update(dt, t, f * 0.8);
      mist.set(cv.mistLevel ?? 0.8);
      mist.update(t);
      swifts.update(dt, t);
      follow(kayak, (a) => [19.4 + Math.cos(a) * 0.5, Math.sin(a) * 15], S.phase('ship', dt * 0.06), S.waterY + 0.1 + Math.sin(t * 2) * 0.05);
      const rk = cv.rockRadar ?? 1;
      fan.rotation.y = -Math.PI / 2 + Math.sin(t * 1.4 * rk) * 1.0;
      fanM.opacity = 0.1 + 0.12 * Math.min(2, rk);
      pebbles.forEach((o) => {
        o.k = (o.k + dt * 0.22) % 1;
        const x0 = cx(o.z) - 4.6 + o.k * 3.4;
        o.p.position.set(x0, Math.max(0.1, h(x0, o.z) + 0.1), o.z);
        o.p.rotation.z = -o.k * 24;
        o.p.visible = o.k < 0.96;
      });
    });
  },

  // ==================== 雪霸 ====================
  sheipa(S) {
    const { g, h } = S;
    const trail = [[-3.2, 6.6], [-2.2, 3.6], [-3.6, 0.8], [-1.8, -1.4], [-3.4, -4.4], [-5.9, -4.7]];
    S.trail(trail);
    const r = rng(17);
    const cx = (z) => 7 - (z - 10) * 0.45;
    // 觀魚台
    const wood = mat('#8a6440');
    const dk = group(box(2.5, 0.1, 1.7, wood, 0, 0.35, 0));
    dk.position.set(4.7, h(4.7, 10.8), 10.8);
    for (const x of [-1.15, 0, 1.15]) dk.add(box(0.1, 0.5, 0.1, wood, x, 0.12, 0.75), box(0.1, 0.5, 0.1, wood, x, 0.12, -0.75));
    for (const y of [0.6, 0.82]) dk.add(box(2.5, 0.05, 0.05, wood, 0, y, -0.82), box(0.05, 0.05, 1.65, wood, 1.22, y, 0));
    for (let i = 0; i < 6; i++) dk.add(box(0.06, 0.5, 0.06, wood, -1.22 + i * 0.49, 0.62, -0.82));
    const scope = group(cyl(0.03, 0.05, 0.6, mat('#444'), 0, 0.7, 0, 8), rod([-0.15, 1.05, 0], [0.2, 0.98, 0], 0.06, mat('#2c5a7a')));
    scope.position.set(0.9, 0, -0.5);
    dk.add(scope);
    g.add(dk);
    // 武陵小木屋與茶園
    [[11, 13.4, 0.3], [13, 14.8, -0.2]].forEach(([x, z, a]) => {
      const c = group(mesh(new THREE.BoxGeometry(1.4, 0.75, 1.05), S.lit(windowWall({ base: '#a77b4e', cols: 3, rows: 1, door: true })), 0, 0.38, 0));
      const q = gableRoof(1.7, 1.4, 0.55, mat('#4f5d46'));
      q.position.y = 0.74;
      c.add(q);
      c.position.set(x, h(x, z), z);
      c.rotation.y = a;
      g.add(c);
    });
    g.add(plant('shrub', Array.from({ length: 60 }, (_, i) => { const x = 13.5 + (i % 10) * 0.55, z = 8.5 + Math.floor(i / 10) * 0.6; return [x, h(x, z), z, 0.55]; }), 21));
    // 櫻花鉤吻鮭
    const salmon = Array.from({ length: 11 }, (_, i) => {
      const f = fish({ color: '#6d7a6a', belly: '#d9cfc0', stripe: '#c25a55', len: 0.62, h: 0.26, w: 0.17, dorsal: 0.16 });
      g.add(f.group);
      return { f, k: i / 11, lane: ((i % 4) - 1.5) * 0.42 };
    });
    g.add(instances(new THREE.IcosahedronGeometry(1, 1), mat('#8b9190', { roughness: 0.8 }), Array.from({ length: 70 }, () => { const z = 3.5 + r() * 17, x = cx(z) + (r() - 0.5) * 4.2; return { p: [x, h(x, z) + 0.06, z], r: [r() * 3, r() * 3, 0], s: 0.1 + r() * 0.24 }; })));
    // 觀霧巨木
    const bark = mat('#6a4634', { roughness: 1 });
    [[-14.2, 7.2, 1], [-12.2, 9.4, 0.85], [-15.6, 9.6, 0.75]].forEach(([x, z, k]) => {
      const t = group(cyl(0.2 * k, 0.6 * k, 4.6 * k, bark, 0, 2.2 * k, 0, 11));
      for (let i = 0; i < 6; i++) t.add(ball(0.75 * k, mat(i % 2 ? '#2f5c3c' : '#3a6b45'), Math.cos(i * 2.1) * 0.7 * k, (3 + i * 0.38) * k, Math.sin(i * 2.1) * 0.7 * k, 1.2, 0.55, 1.2));
      t.position.set(x, h(x, z) - 0.1, z);
      g.add(t);
    });
    // 山椒魚
    const sal = group(ball(0.1, mat('#5a4a3a', { roughness: 0.3 }), 0, 0.06, 0, 0.6, 0.5, 2.4), ball(0.07, mat('#5a4a3a'), 0, 0.07, 0.24, 1, 0.6, 1.1));
    sal.position.set(-10.6, h(-10.6, 7.6), 7.6);
    g.add(sal);
    // 雪山主峰標柱
    const px = -6.5, pz = -5.5;
    const sg = signBoard(['雪山主峰', '3886 公尺'], 1.1, 0.5, { size: 74 });
    sg.position.set(px, h(px, pz), pz);
    g.add(sg);
    // 大霸尖山酒桶岩柱
    const dab = rock(2.05, mat('#7b776f', { roughness: 0.95 }), 9, 5, 0.13);
    dab.scale.set(1, 1.35, 0.92);
    dab.position.set(11, 14.2, -9);
    g.add(dab);
    const xiao = rock(0.9, mat('#827d74', { roughness: 0.95 }), 5, 4, 0.2);
    xiao.position.set(14, h(14, -10) + 0.5, -10);
    xiao.scale.y = 1.3;
    g.add(xiao);

    g.add(plant('pine', scatter(S, 380, 51, (x, z, y) => y > 1.8 && y < 11.8 && slope(S, x, z) < 2.3 && Math.hypot(x - 11, z + 9) > 3.4 && fbm(x * 0.22 + 5, z * 0.22) > 0.4), 22));
    g.add(plant('broadleaf', scatter(S, 60, 52, (x, z, y) => y > 1 && y < 4 && slope(S, x, z) < 1.2), 23));
    g.add(plant('shrub', scatter(S, 60, 53, (x, z, y) => y > 11 && y < 16 && slope(S, x, z) < 2.6, [0.4, 0.8]), 24));
    const mist = cloudBank(Array.from({ length: 20 }, (_, i) => [-18 + r() * 12, 6 + r() * 2.6, 3 + r() * 12, 3 + r() * 2]), 0.5);
    g.add(mist.group);
    const birds = flock(6, { color: '#3b4a6b', wing: '#5a6da0', span: 0.45, body: 0.13 }, { cx: 2, cy: 12, cz: 6, r: 5, speed: 0.4 });
    g.add(birds.group);
    S.walkers(4, trail, 0.42, { file: true, pack: '#2d6da8' });
    S.props([['pack', -4, 8.2, '登山背包'], ['crate', 3.4, 11.6, '溪流監測箱'], ['rock', 5.6, 13.6, '溪石'], ['log', 9.6, 12.4, '漂流木']]);
    S.tick((dt, t, cv) => {
      const k = cv.salmonSwim ?? 1.3;
      S.setSnow(0.55);
      for (const s of salmon) {
        s.k = (s.k + dt * 0.035 * k) % 1;
        const z = 18.5 - s.k * 13, x = cx(z) + s.lane + Math.sin(t * 0.9 + s.lane * 9) * 0.2;
        const jump = Math.max(0, Math.sin(t * 0.5 + s.lane * 40)) ** 40;
        s.f.group.position.set(x, S.waterY - 0.09 + jump * 0.6, z);
        s.f.group.rotation.set(-jump * 0.6, Math.PI - 0.42 + Math.sin(t * 3 + s.lane * 5) * 0.12, 0);
        s.f.swim(t * 11 * k + s.lane * 9);
      }
      mist.set(cv.cloudMist ?? 1);
      mist.update(t);
      birds.update(dt, t);
      sal.rotation.y = Math.sin(t * 0.8) * 0.3;
    });
  }
};
export { person };
