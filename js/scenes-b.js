// 互動縮景（二）：金門、東沙環礁、台江、澎湖南方四島、壽山
import * as THREE from 'three';
import {
  mat, mesh, box, cyl, ball, rod, group, rock, gableRoof, hipRoof, windowWall, signBoard, signTex, cloudBank, plume,
  plant, instances, quadruped, flock, bird, fish, boat, hullGeo, follow, car, boardwalk, rng, person
} from './kit.js';
import { scatter, lighthouse } from './scenes-a.js';

/** 閩南燕尾古厝：紅磚牆、花崗石裙堵、燕尾脊、埕 */
function minnanHouse(S, w = 2.5, d = 1.5) {
  const g = group();
  g.add(mesh(new THREE.BoxGeometry(w, 1, d), S.lit(windowWall({ base: '#a8442f', brick: true, cols: 5, rows: 1, door: true, glass: '#4a3a30' })), 0, 0.5, 0));
  g.add(box(w + 0.04, 0.28, d + 0.04, mat('#cfc4b0'), 0, 0.14, 0));
  const r = gableRoof(w + 0.5, d + 0.55, 0.62, mat('#b4532f', { roughness: 0.7 }), { lift: 0.4, curve: 0.2, ridge: mat('#d8cbb6') });
  r.position.y = 0.98;
  g.add(r);
  const gs = new THREE.Shape([[-d / 2, 0], [d / 2, 0], [d * 0.22, 0.4], [0, 0.6], [-d * 0.22, 0.4]].map((p) => new THREE.Vector2(...p)));
  for (const s of [-1, 1]) {
    const e = mesh(new THREE.ExtrudeGeometry(gs, { depth: 0.06, bevelEnabled: false }).rotateY(Math.PI / 2), mat('#a8442f'), s * (w / 2 - 0.03) - 0.03, 0.98, 0);
    g.add(e);
  }
  const lm = new THREE.MeshStandardMaterial({ color: '#d8352a', emissive: '#ff5a2a', emissiveIntensity: 0.15, roughness: 0.6 });
  S.lampMat(lm, 0.15, 2.4, 'lanternGlow');
  for (const x of [-0.42, 0.42]) g.add(ball(0.11, lm, x, 0.86, d / 2 + 0.16, 1, 1.2, 1), rod([x, 1, d / 2 + 0.16], [x, 1.12, d / 2 + 0.1], 0.008, mat('#333')));
  return g;
}

export const SCENES_B = {
  // ==================== 金門 ====================
  kinmen(S) {
    const { g, h } = S;
    const road = [[-15, 1], [-9, 2.4], [-4, 3.6], [1, 2.8], [6, 1.4], [12, 1.6], [14.8, -2]];
    S.road(road);
    const r = rng(23);
    // 得月樓：槍樓＋洋樓
    const dy = h(-9, 5);
    const t = group(mesh(new THREE.BoxGeometry(1.15, 3.7, 1.15), S.lit(windowWall({ base: '#cdb592', cols: 2, rows: 5, glass: '#3a332a' })), 0, 1.85, 0), box(1.42, 0.12, 1.42, mat('#d9cdb7'), 0, 3.72, 0));
    for (let i = 0; i < 4; i++) for (const s of [-0.5, 0, 0.5]) {
      const a = (i * Math.PI) / 2, x = Math.cos(a) * 0.64 - Math.sin(a) * s, z = Math.sin(a) * 0.64 + Math.cos(a) * s;
      t.add(box(0.2, 0.26, 0.2, mat('#a8442f'), x, 3.9, z));
    }
    t.position.set(-9, dy, 5);
    g.add(t);
    const yang = group(mesh(new THREE.BoxGeometry(2, 1.7, 1.3), S.lit(windowWall({ base: '#e6d9bd', cols: 5, rows: 2, arch: true, glass: '#54656b' })), 0, 0.85, 0), box(2.2, 0.1, 1.5, mat('#d6c7a4'), 0, 1.74, 0));
    const ped = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 20, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), mat('#e6d9bd'), 0, 1.8, 0.7);
    yang.add(ped);
    yang.position.set(-6.8, h(-6.8, 5.2), 4.8);
    g.add(yang);
    [[-12, 5.4, 0], [-12, 7.9, 0], [-9.2, 7.9, 0], [-9.2, 10.2, 0], [-12, 10.2, 0]].forEach(([x, z, a]) => {
      const m = minnanHouse(S);
      m.position.set(x, h(x, z), z);
      m.rotation.y = a;
      g.add(m);
    });
    S.lightAt(-10.5, dy + 1.3, 9.2, '#ff8a4a', 14);

    // 風獅爺
    const gr = mat('#c9c2b4', { roughness: 0.9 });
    const lion = group(box(0.7, 0.34, 0.7, gr, 0, 0.17, 0), cyl(0.21, 0.27, 0.85, gr, 0, 0.75, 0, 14), ball(0.27, gr, 0, 1.28, 0, 1, 1, 0.95));
    const cape = mesh(new THREE.CylinderGeometry(0.26, 0.46, 0.72, 18, 1, true, 0.7, 4.9), mat('#c8202a', { side: THREE.DoubleSide }), 0, 0.85, 0);
    lion.add(cape);
    for (const s of [-1, 1]) lion.add(ball(0.055, mat('#fff'), s * 0.1, 1.34, 0.23), ball(0.028, mat('#111'), s * 0.1, 1.34, 0.28), ball(0.08, gr, s * 0.22, 1.45, 0));
    lion.add(ball(0.07, gr, 0, 1.25, 0.26), box(0.22, 0.06, 0.06, mat('#8e1b20'), 0, 1.14, 0.24));
    lion.position.set(8.5, h(8.5, -3.5), -3.5);
    lion.rotation.y = 0.4;
    lion.scale.setScalar(1.25);
    g.add(lion);

    // 太武山「毋忘在莒」勒石
    const tw = rock(1.3, mat('#b9a386', { roughness: 0.95 }), 3, 4, 0.18);
    tw.position.set(0.8, h(0.8, -4.6) + 0.55, -4.6);
    tw.scale.set(1.05, 1.1, 0.7);
    g.add(tw);
    const ins = new THREE.MeshStandardMaterial({ map: signTex(['毋忘在莒'], { w: 512, h: 160, bg: '#b9a386', fg: '#b3201c', size: 112, border: false }), roughness: 0.95 });
    const ip = mesh(new THREE.PlaneGeometry(1.5, 0.47), ins, 0.8, h(0.8, -4.6) + 0.75, -3.72);
    ip.rotation.x = -0.08;
    g.add(ip);
    g.add(instances(new THREE.IcosahedronGeometry(1, 2), mat('#b29a7c', { roughness: 0.95 }), Array.from({ length: 70 }, () => { const a = r() * 6.28, d = 0.6 + r() * 4.6, x = Math.cos(a) * d, z = -7 + Math.sin(a) * d; return { p: [x, h(x, z) + 0.05, z], r: [r() * 3, r() * 3, 0], s: [0.2 + r() * 0.5, 0.15 + r() * 0.35, 0.2 + r() * 0.45] }; })));

    // 古寧頭軌條砦與播音牆
    const rails = [];
    for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) { const a = -2.1 - i * 0.036, R = 18.6 + k * 0.7, x = Math.cos(a) * R, z = Math.sin(a) * R; rails.push({ p: [x, h(x, z) + 0.35, z], r: [0.75, -a - Math.PI / 2, 0], s: [1, 0.9 + r() * 0.3, 1] }); }
    g.add(instances(new THREE.BoxGeometry(0.07, 1.25, 0.1), mat('#6d4a37', { metalness: 0.45, roughness: 0.75 }), rails));
    const sp = group(box(1.9, 2.1, 0.7, mat('#b9b3a4'), 0, 1.05, 0));
    const holes = [];
    for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) holes.push({ p: [-0.72 + i * 0.29, 0.36 + k * 0.29, 0.36], r: [Math.PI / 2, 0, 0] });
    sp.add(instances(new THREE.CylinderGeometry(0.1, 0.07, 0.05, 14), mat('#33373a'), holes));
    sp.position.set(-12.6, h(-12.6, -9.6), -9.6);
    sp.rotation.y = Math.PI * 0.85;
    g.add(sp);

    // 翟山坑道與登陸小艇
    const tr = rock(2.1, mat('#a58d70', { roughness: 0.95 }), 7, 4, 0.2);
    tr.position.set(16.2, 0.9, 7.3);
    tr.scale.set(0.95, 0.95, 1);
    const dark = mat('#14110e', { roughness: 1 });
    const mouth = mesh(new THREE.CircleGeometry(0.82, 24, 0, Math.PI), dark, 18.42, -0.05, 7.4);
    mouth.rotation.y = Math.PI / 2;
    const ring = mesh(new THREE.TorusGeometry(0.88, 0.14, 8, 24, Math.PI), mat('#8f8a80'), 18.44, -0.05, 7.4);
    ring.rotation.y = Math.PI / 2;
    const portal = mesh(new THREE.CylinderGeometry(1, 1, 1.6, 24, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), mat('#8f8a80', { side: THREE.DoubleSide }), 17.6, -0.05, 7.4);
    portal.rotation.y = Math.PI / 2;
    g.add(tr, mouth, ring, portal);
    const lcm = group(mesh(hullGeo(1.9, 0.85, 0.42, 0.12), mat('#4c5c3a'), 0, 0.14, 0), box(0.7, 0.03, 1.5, mat('#39462c'), 0, 0.33, 0), box(0.5, 0.34, 0.4, mat('#55663f'), 0, 0.5, -0.6), box(0.7, 0.36, 0.05, mat('#5e7046'), 0, 0.4, 0.86));
    g.add(lcm);

    // 慈湖水獺與鸕鶿
    const ot = quadruped({ color: '#6b4c35', belly: '#b99b7a', size: 0.42, len: 1.9, girth: 0.42, neck: 0.18, neckUp: 0.5, headLen: 0.36, tail: 0.9, legR: 0.06, ears: 0.05 });
    g.add(ot.group);
    const corm = flock(17, { color: '#17191d', wing: '#22262b', span: 0.95, body: 0.2 }, { cx: 6, cy: 8.5, cz: -3, r: 9, speed: 0.22, vee: true, flap: 7 });
    g.add(corm.group);
    const perch = [0, 1, 2, 3].map((i) => {
      const b = bird({ color: '#17191d', span: 0.8, body: 0.2 }), x = 9 + i * 0.6, z = -7.4 + (i % 2) * 0.4;
      b.group.position.set(x, 0.95, z);
      b.group.rotation.x = -0.9;
      g.add(b.group, cyl(0.03, 0.04, 1.5, mat('#6b5038'), x, 0.1, z, 6));
      return b;
    });

    g.add(plant('broadleaf', scatter(S, 180, 61, (x, z, y) => y > 1.3 && y < 5.5 && Math.hypot(x + 9.5, z - 7) > 6 && Math.hypot(x, z) < 17), 25));
    g.add(plant('pine', scatter(S, 40, 62, (x, z, y) => y > 1.2 && y < 3 && Math.hypot(x + 9.5, z - 7) > 6), 26));
    g.add(plant('grass', scatter(S, 90, 63, (x, z, y) => y > 1.1 && y < 2.2 && x > -3 && z > 0, [0.4, 0.8]), 27)); // 高粱
    const bus = car('#e8e4d8', true);
    g.add(bus);
    S.drive(bus, road, 1.1);
    S.walkers(4, [[-10.6, 6.7], [-7.4, 6.8], [-7.2, 9.1], [-10.6, 9.1]], 0.45);
    S.props([['jar', -6.4, 8, '高粱酒甕'], ['jar', -5.8, 7.4, '高粱酒甕'], ['crate', 9.6, 8.6, '戰備木箱'], ['rock', 7.2, -1.6, '花崗岩塊']]);
    S.tick((dt, tt, cv) => {
      cape.rotation.y = Math.sin(tt * 1.4) * 0.05;
      const k = cv.tunnelBoat ?? 1.2;
      const a = S.phase('lcm', dt * 0.35 * k);
      lcm.position.set(19.9 + Math.sin(a) * 0.7, S.waterY + 0.02 + Math.sin(tt * 2) * 0.04, 7.6 + Math.sin(a) * -0.4);
      lcm.rotation.y = Math.PI / 2 + 0.2;
      corm.update(dt, tt, 0.5 + 0.5 * (cv.cormorantFlock ?? 1.4));
      perch.forEach((b, i) => b.flap(tt * 3 + i, 0.35));
      const q = tt * 0.25, x = 10 + Math.cos(q) * 3.1, z = -6 + Math.sin(q) * 2.9;
      ot.group.position.set(x, Math.max(h(x, z), S.waterY - 0.12), z);
      ot.group.rotation.y = -q;
      ot.step(tt * 1.4, 0.8);
    });
  },

  // ==================== 東沙環礁 ====================
  dongsha(S) {
    const { g, h } = S;
    const r = rng(31);
    // 研究站、雷達、南海屏藩碑
    const st = group(mesh(new THREE.BoxGeometry(2.4, 0.8, 1.1), S.lit(windowWall({ base: '#f2f1ea', cols: 6, rows: 1, door: true })), 0, 0.4, 0), box(2.6, 0.08, 1.3, mat('#4b8aa3'), 0, 0.85, 0));
    for (let i = 0; i < 3; i++) st.add(box(0.6, 0.03, 0.5, mat('#17336b', { metalness: 0.5, roughness: 0.2 }), -0.75 + i * 0.7, 0.98, 0.1));
    const steel = mat('#d5dbe0', { metalness: 0.5, roughness: 0.4 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) st.add(rod([1.7 + x * 0.24, 0, z * 0.24], [1.7 + x * 0.1, 2, z * 0.1], 0.025, steel));
    const rad = group(box(1, 0.14, 0.1, mat('#f8fafc'), 0, 0, 0));
    rad.position.set(1.7, 2.15, 0);
    st.add(ball(0.3, mat('#f8fafc'), -0.9, 1.15, 0), box(0.4, 0.05, 0.4, steel, 1.7, 2, 0), rad);
    st.position.set(-13.2, h(-13, 1), 0.8);
    g.add(st);
    const stele = group(box(0.7, 0.16, 0.5, mat('#cfcabb'), 0, 0.08, 0));
    const sf = new THREE.MeshStandardMaterial({ map: signTex(['南海屏藩'], { w: 128, h: 420, bg: '#d9d5c8', fg: '#8c1d18', size: 74, vertical: true, border: false }) }), sm = mat('#d9d5c8');
    stele.add(mesh(new THREE.BoxGeometry(0.34, 1.05, 0.14), [sm, sm, sm, sm, sf, sf], 0, 0.66, 0));
    stele.position.set(-11.6, h(-11.6, 3.5), 3.5);
    g.add(stele);
    // 灌叢與椰樹
    const isle = (x, z, y) => y > 0.75;
    g.add(plant('shrub', scatter(S, 90, 71, isle, [0.6, 1.1]), 31), plant('palm', scatter(S, 16, 72, (x, z, y) => y > 0.95, [0.6, 0.9]), 32));
    // 海草床
    const blades = Array.from({ length: 700 }, () => { const x = -11 + r() * 9, z = 4.2 + r() * 6; return { p: [x, h(x, z), z], r: [(r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5], s: [1, 0.6 + r() * 0.8, 1] }; }).filter((b) => b.p[1] < -0.2);
    g.add(instances(new THREE.PlaneGeometry(0.05, 0.5).translate(0, 0.22, 0), mat('#3f9a4a', { side: THREE.DoubleSide }), blades));
    // 環礁珊瑚
    const cs = Array.from({ length: 330 }, () => { const a = r() * 6.28, R = 13 + r() * 2.6, x = Math.cos(a) * R, z = Math.sin(a) * R; return { p: [x, h(x, z) + 0.02, z], r: [0, r() * 6, 0], s: 0.16 + r() * 0.3 }; });
    ['#d97b66', '#c9a24a', '#a86bb0', '#5fa8a0'].forEach((c, i) => g.add(instances(i % 2 ? new THREE.CylinderGeometry(1, 0.2, 0.45, 10) : new THREE.IcosahedronGeometry(0.7, 1), mat(c), cs.filter((_, k) => k % 4 === i))));
    // 沉船遺構
    const wr = mat('#5b4632', { roughness: 1 });
    const wreck = group();
    for (let i = 0; i < 8; i++) {
      const m = mesh(new THREE.TorusGeometry(0.62 - Math.abs(i - 3.5) * 0.08, 0.045, 6, 14, Math.PI), wr, 0, 0, i * 0.42);
      m.rotation.z = Math.PI;
      wreck.add(m);
    }
    wreck.add(rod([0, -0.6, -0.2], [0, -0.55, 3.2], 0.06, wr), rod([0, -0.3, 1.4], [0.7, 1.1, 1.7], 0.045, wr));
    wreck.position.set(6, -0.35, 4);
    wreck.rotation.set(0.1, 0.7, 0.35);
    g.add(wreck);

    const sharks = Array.from({ length: 7 }, (_, i) => {
      const f = fish({ color: '#a39363', belly: '#e6dcc0', len: 1 + (i % 3) * 0.16, h: 0.18, w: 0.17, dorsal: 0.26 });
      g.add(f.group);
      return { f, a: i * 0.9, r: 1.2 + (i % 3) * 0.75 };
    });
    const turtles = [0, 1, 2].map((i) => {
      const m = mat('#6f7d45'), t = group(ball(0.34, mat('#5d5a33', { roughness: 0.5 }), 0, 0.02, 0, 1, 0.42, 1.2), ball(0.1, m, 0, 0.03, 0.46, 0.9, 0.8, 1.2));
      const fl = [-1, 1].map((s) => { const p = group(ball(0.24, m, s * 0.22, 0, 0, 1, 0.12, 0.42)); p.position.set(s * 0.24, 0, 0.22); t.add(p); return p; });
      for (const s of [-1, 1]) t.add(ball(0.1, m, s * 0.24, 0, -0.34, 1, 0.2, 1));
      g.add(t);
      return { t, fl, a: i * 2.1 };
    });
    const school = Array.from({ length: 26 }, (_, i) => { const f = fish({ color: ['#e8b62f', '#3f8fd0', '#e0683f'][i % 3], len: 0.26, h: 0.42, w: 0.16, dorsal: 0.14 }); g.add(f.group); return { f, a: r() * 6.28, R: 12 + r() * 1.2, y: r() * 0.12 }; });
    const cut = boat({ l: 3.4, w: 1.1, stripe: '#d9342b' });
    g.add(cut, ...S.crew(cut, 1, '#f59e0b'));
    const boobies = flock(9, { color: '#f4f1ea', wing: '#8a7660', span: 0.75, body: 0.17 }, { cx: -9, cy: 6, cz: 2, r: 4.6, speed: 0.4, flap: 5 });
    g.add(boobies.group);
    S.walkers(2, [[-11.6, 4.1], [-12.6, 3.6], [-13.6, 3], [-12.6, 2.6]], 0.4);
    S.props([['crate', -12.4, 4, '海水採樣箱'], ['buoy', -8.6, 4.4, '水溫浮標'], ['buoy', -5.6, -3.4, '聲學接收浮標'], ['ball', -10.6, 4.4, '玻璃浮球']]);
    S.tick((dt, t, cv) => {
      rad.rotation.y = t * 1.8;
      const k = cv.sharkPatrol ?? 1.4;
      sharks.forEach((s) => {
        s.a += dt * 0.32 * k;
        const x = -6.5 + Math.cos(s.a) * s.r * 1.5, z = -2.2 + Math.sin(s.a) * s.r;
        s.f.group.position.set(x, S.waterY - 0.14, z);
        s.f.group.rotation.y = -s.a;
        s.f.swim(t * 6 * k + s.r * 9, 0.8);
      });
      turtles.forEach((o, i) => {
        o.a += dt * 0.12;
        const x = -5.6 + Math.cos(o.a) * 3.2, z = 6.6 + Math.sin(o.a) * 2.2;
        o.t.position.set(x, S.waterY - 0.1 + Math.sin(t * 0.7 + i) * 0.06, z);
        o.t.rotation.y = -o.a;
        o.fl.forEach((p, q) => (p.rotation.z = Math.sin(t * 2.4 + i) * 0.5 * (q ? 1 : -1)));
      });
      school.forEach((s, i) => {
        s.a += dt * 0.12;
        s.f.group.position.set(Math.cos(s.a) * s.R, S.waterY - 0.16 + s.y, Math.sin(s.a) * s.R);
        s.f.group.rotation.y = -s.a;
        s.f.swim(t * 12 + i);
      });
      follow(cut, (a) => [Math.cos(a) * 18.2, Math.sin(a) * 18.2], S.phase('cut', dt * 0.1 * (cv.patrolShip ?? 1.1)), S.waterY + 0.12 + Math.sin(t * 1.8) * 0.05, 0.03);
      if (cut.userData.radar) cut.userData.radar.rotation.y = t * 3;
      boobies.update(dt, t);
    });
  },

  // ==================== 台江 ====================
  taijiang(S) {
    const { g, h } = S;
    const r = rng(41);
    const wood = mat('#8a6a48');
    // 台江學園高腳屋
    const pil = [], ph = mat('#d5dadd');
    [[-8, 6, 2.3, 1.25, 1.7], [-5.3, 5.4, 1.9, 1.05, 1.5], [-10.4, 4, 1.8, 1.15, 1.5], [-7, 2.9, 2.1, 1, 1.4], [-4.6, 3, 1.5, 0.9, 1.2]].forEach(([x, z, w, H, d], i) => {
      const b = group(mesh(new THREE.BoxGeometry(w, H, d), S.lit(windowWall({ base: '#f8f8f4', cols: 4, rows: 1, glass: '#6f97a6' })), 0, 1.15 + H / 2, 0), box(w + 0.3, 0.08, d + 0.3, wood, 0, 1.12, 0));
      const rf = gableRoof(w + 0.1, d + 0.1, 0.42, mat('#f3f4f1'), { curve: 0 });
      rf.position.y = 1.15 + H;
      b.add(rf);
      for (const a of [-1, 0, 1]) for (const c of [-1, 1]) pil.push({ p: [x + a * w * 0.4, 0.3, z + c * d * 0.4] });
      b.position.set(x, 0, z);
      b.rotation.y = 0;
      g.add(b);
    });
    g.add(instances(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), ph, pil));
    g.add(boardwalk([[-10.4, 5.4], [-8.6, 4.6], [-6.4, 4.3], [-4.8, 4.2], [-3, 5], [-3.2, 7.4], [-6.5, 8.6]], () => 0.98, { lift: 0.1, w: 0.55 }));

    // 四草綠色隧道：兩岸紅樹林拱頂
    const mg = [];
    for (let z = 0.6; z <= 13.6; z += 0.55) for (const s of [-1, 1]) for (const o of [1.75, 2.7, 3.7]) { const x = 8 + s * (o + r() * 0.4); mg.push([x, h(x, z), z + r() * 0.3, (o < 2 ? 1.6 : 1.2) + r() * 0.4]); }
    g.add(plant('mangrove', mg, 41));
    const bough = mat('#5b4635');
    for (let z = 1; z <= 13; z += 1) {
      const pts = [-1, -0.5, 0, 0.5, 1].map((k) => new THREE.Vector3(8 + k * 1.75, 1.2 + (1 - k * k) * 1.25, z + Math.sin(k * 3 + z) * 0.2));
      g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.035, 5), bough));
    }
    g.add(instances(new THREE.IcosahedronGeometry(0.5, 1), mat('#4d8f45', { transparent: true, opacity: 0.93 }), Array.from({ length: 80 }, () => { const k = r() * 2 - 1; return { p: [8 + k * 1.5, 1.55 + (1 - k * k) * 1.2 + r() * 0.2, 0.8 + r() * 12.4], r: [r() * 3, r() * 3, 0], s: [0.8, 0.32, 0.8] }; })));

    // 竹筏與乘客
    const raft = group();
    for (let i = 0; i < 7; i++) raft.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.9, 8).rotateX(Math.PI / 2), mat('#3f7d58'), -0.45 + i * 0.15, 0, 0));
    raft.add(box(1.05, 0.04, 2.5, wood, 0, 0.09, 0));
    for (let i = 0; i < 6; i++) {
      const p = person({ shirt: ['#e4572e', '#2e86ab', '#f2b134', '#7a5cc2'][i % 4], hat: '#e3c878', hatStyle: 'cone', pack: null, scale: 0.42, skin: i });
      p.group.position.set(i % 2 ? 0.24 : -0.24, 0, 0.75 - Math.floor(i / 2) * 0.62);
      raft.add(p.group);
    }
    const guide = person({ shirt: '#2f7d5b', hat: '#e3c878', hatStyle: 'cone', pack: null, scale: 0.6 });
    guide.group.position.set(0, 0.1, -1.15);
    raft.add(guide.group);
    g.add(raft);

    // 蚵架
    const racks = [], posts = [];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) for (let q = 0; q < 6; q++) { const x = 9.6 + i * 2.2, z = -6.4 - k * 2.4 + q * 0.3; racks.push({ p: [x, 0.26, z] }); if (q % 5 === 0) for (const s of [-0.8, 0.8]) posts.push({ p: [x + s, 0, z] }); }
    g.add(instances(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6).rotateZ(Math.PI / 2), mat('#b59a63'), racks), instances(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 6), mat('#8b754a'), posts));
    g.add(instances(new THREE.IcosahedronGeometry(0.07, 0), mat('#b9bbb4'), racks.flatMap(({ p }) => [-0.6, -0.2, 0.2, 0.6].map((d) => ({ p: [p[0] + d, 0.12, p[2]], s: 1 + r() * 0.5 })))));
    // 國聖燈塔（鋼架、黑白）
    const gl = group(), bk = mat('#22272b'), wh = mat('#f3f4f1');
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.78, w0 = 0.62, w1 = 0.24, a2 = a + Math.PI / 2;
      for (let k = 0; k < 4; k++) {
        const f = (j) => w0 + ((w1 - w0) * j) / 4, y = (j) => j * 0.8;
        gl.add(rod([Math.cos(a) * f(k), y(k), Math.sin(a) * f(k)], [Math.cos(a) * f(k + 1), y(k + 1), Math.sin(a) * f(k + 1)], 0.04, k % 2 ? wh : bk), rod([Math.cos(a) * f(k), y(k), Math.sin(a) * f(k)], [Math.cos(a2) * f(k + 1), y(k + 1), Math.sin(a2) * f(k + 1)], 0.02, k % 2 ? wh : bk));
      }
    }
    const lm = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd666', emissiveIntensity: 0.4 });
    S.lampMat(lm, 0.4, 3.2);
    gl.add(box(0.6, 0.06, 0.6, bk, 0, 3.22, 0), cyl(0.13, 0.13, 0.28, lm, 0, 3.4, 0));
    gl.position.set(14.5, h(14.5, -9.6), -9.6);
    g.add(gl);
    // 鹿耳門廟宇
    const tp = group(box(2.7, 0.2, 2, mat('#cfc7b5'), 0, 0.1, 0), mesh(new THREE.BoxGeometry(2, 0.95, 1.2), S.lit(windowWall({ base: '#b5362a', cols: 3, rows: 1, door: true, glass: '#e0b04a' })), 0, 0.68, -0.1));
    for (const x of [-1, -0.4, 0.4, 1]) tp.add(cyl(0.06, 0.06, 0.95, mat('#c79a3a'), x, 0.68, 0.75, 10));
    const r1 = gableRoof(2.9, 2, 0.6, mat('#d08a2c', { roughness: 0.45 }), { lift: 0.42, curve: 0.22, ridge: mat('#2f7d6b') });
    r1.position.y = 1.15;
    const r2 = gableRoof(1.6, 1.1, 0.42, mat('#d08a2c', { roughness: 0.45 }), { lift: 0.32, curve: 0.22, ridge: mat('#2f7d6b') });
    r2.position.y = 1.72;
    tp.add(r1, r2);
    tp.position.set(-14, h(-14, -5), -5);
    tp.rotation.y = 0.8;
    g.add(tp);
    const inc = plume(6, { x: -13, y: h(-14, -5) + 0.6, z: -3.7, spread: 0.04, rise: 1.6, size: 0.25, drift: 0.7, opacity: 0.35, speed: 0.22 });
    g.add(inc.group);

    // 黑面琵鷺
    const bills = Array.from({ length: 13 }, (_, i) => {
      const w = mat('#fbfaf4', { roughness: 0.6 }), k = mat('#17181b');
      const b = group(ball(0.2, w, 0, 0.5, 0, 0.8, 0.85, 1.4));
      for (const s of [-0.06, 0.06]) b.add(cyl(0.012, 0.012, 0.42, k, s, 0.2, 0, 5));
      const n = group(rod([0, 0, 0], [0, 0.26, 0.14], 0.04, w), ball(0.075, w, 0, 0.3, 0.17), ball(0.06, k, 0, 0.29, 0.22), rod([0, 0.29, 0.24], [0, 0.17, 0.5], 0.017, k), ball(0.05, k, 0, 0.16, 0.52, 1, 0.3, 1.2));
      n.position.set(0, 0.58, 0.2);
      b.add(n);
      const x = -4.6 + (i % 5) * 1.15 + r() * 0.4, z = -5.4 - Math.floor(i / 5) * 1.5 + r() * 0.4;
      b.position.set(x, h(x, z), z);
      b.rotation.y = r() * 6;
      b.scale.setScalar(1.15);
      g.add(b);
      return { b, n, ph: r() * 6, x, z };
    });
    const fl = flock(8, { color: '#fbfaf4', span: 1.05, body: 0.2, beak: '#17181b' }, { cx: -2, cy: 6.4, cz: -6, r: 5.5, speed: 0.3, flap: 6 });
    g.add(fl.group);
    // 招潮蟹
    const crabs = Array.from({ length: 12 }, (_, i) => { const c = group(ball(0.09, mat('#d6612e'), 0, 0.07, 0, 1.3, 0.6, 1)), cl = ball(0.08, mat('#f4e6d2'), 0.13, 0.1, 0.08, 0.7, 1, 0.6); c.add(cl); const x = -5.4 + r() * 6.4, z = -10.6 + r() * 1.4; c.position.set(x, h(x, z), z); c.rotation.y = r() * 6; g.add(c); return { cl, i }; });
    // 魚塭水車
    const aer = [[-12.8, 7.6], [-1.5, 9.4], [0.6, 6]].map(([x, z]) => {
      const w = group();
      for (let i = 0; i < 6; i++) w.add(Object.assign(box(0.5, 0.02, 0.3, mat('#e8edf0')), {}));
      w.children.forEach((c, i) => { const a = (i / 6) * 6.283; c.position.set(0, Math.cos(a) * 0.18, Math.sin(a) * 0.18); c.rotation.x = a; });
      const f = group(w, box(0.12, 0.16, 0.9, mat('#2b6cb0'), 0.4, -0.02, 0), box(0.12, 0.16, 0.9, mat('#2b6cb0'), -0.4, -0.02, 0));
      f.position.set(x, 0.12, z);
      g.add(f);
      const sp = plume(6, { x, y: 0.1, z, spread: 0.3, rise: 0.7, size: 0.22, drift: 0.1, opacity: 0.5, speed: 0.9 });
      g.add(sp.group);
      return { w, f, sp };
    });
    g.add(plant('mangrove', scatter(S, 40, 81, (x, z, y) => y > 0.5 && x < 0 && z < 8, [0.5, 0.9]), 42), plant('grass', scatter(S, 60, 82, (x, z, y) => y > 0.7 && (x > 12 || x < -11), [0.4, 0.7]), 43));
    S.walkers(3, [[-9.4, 9.6], [-7, 9.6], [-6.8, 11.6], [-9, 12]], 0.4);
    S.props([['basket', -8.6, 9.2, '虱目魚簍'], ['buoy', 3, -4, '水質浮標'], ['crate', -6.4, 11, '賞鳥望遠鏡箱'], ['ball', -9.6, 11.4, '漁網浮球']]);
    S.tick((dt, t, cv) => {
      const a = S.phase('raft', dt * 0.26 * (cv.raftSpeed ?? 1.1));
      raft.position.set(8, S.waterY + 0.08, 7 + Math.sin(a) * 5.4);
      raft.rotation.y = THREE.MathUtils.lerp(raft.rotation.y, Math.cos(a) >= 0 ? 0 : Math.PI, Math.min(1, dt * 1.5));
      guide.pose(t, 0, 0);
      const k = cv.spoonbillDance ?? 1.4;
      bills.forEach((b, i) => {
        const rest = i % 4 === 3;
        b.n.rotation.x = rest ? 0 : 1.05 + Math.sin(t * 1.1 + b.ph) * 0.12;
        b.n.rotation.y = rest ? Math.sin(t * 0.5 + b.ph) * 0.4 : Math.sin(t * 2.4 * k + b.ph) * 0.65;
      });
      fl.update(dt, t);
      crabs.forEach((c) => (c.cl.position.y = 0.1 + Math.max(0, Math.sin(t * 2.6 + c.i)) * 0.13));
      aer.forEach((o) => { o.w.rotation.x = t * 6; o.f.position.y = S.waterY + 0.08; o.sp.update(dt, t, 1); });
      inc.update(dt, t, 0.8);
    });
  },

  // ==================== 澎湖南方四島 ====================
  penghu(S) {
    const { g, h } = S;
    const r = rng(53);
    // 柱狀玄武岩海崖
    const cols = [];
    const ringCols = (cx, cz, ax, az, R, n, top, skip) => {
      for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
        const a = ((i + k * 0.5) / n) * 6.283;
        if (skip?.(a)) continue;
        const x = cx + (Math.cos(a) * (R + k * 0.3)) / ax, z = cz + (Math.sin(a) * (R + k * 0.3)) / az;
        const H = top * (k ? 0.45 + r() * 0.4 : 0.86 + r() * 0.16);
        cols.push({ p: [x, H / 2 - 0.5, z], r: [0, r() * 0.4, 0], s: [1, H + 1, 1] });
      }
    };
    ringCols(9.2, 6.5, 0.85, 0.8, 4.35, 74, 4.2);
    ringCols(-9.2, -6.2, 0.8, 0.95, 4.0, 72, 4.7, (a) => a > 1.05 && a < 1.75);
    ringCols(0.5, 12.2, 1, 1, 2.7, 40, 1.1);
    for (let i = 0; i < 50; i++) { const a = r() * 6.28, d = r() * 1.5, x = -3.2 + Math.cos(a) * d, z = -8.8 + Math.sin(a) * d, H = 4.6 - d * 2 + r() * 0.4; cols.push({ p: [x, H / 2 - 0.5, z], r: [0, r(), 0], s: [1, H + 1, 1] }); }
    g.add(instances(new THREE.CylinderGeometry(0.24, 0.25, 1, 6), mat('#4b4740', { roughness: 0.9, flatShading: true }), cols));

    // 西吉藍洞：天井、寶藍水面、光束
    const cave = group();
    cave.position.set(-10.2, 0, -1.9);
    const cc = [];
    for (let i = 0; i < 30; i++) { const a = (i / 30) * 6.283; if (a > 1.15 && a < 2) continue; for (let k = 0; k < 2; k++) { const R = 1.6 + k * 0.38, H = 3.7 + r() * 0.7 - k * 0.3; cc.push({ p: [Math.cos(a + k * 0.1) * R, H / 2 - 0.4, Math.sin(a + k * 0.1) * R], r: [0, r(), 0], s: [1, H + 0.8, 1] }); } }
    cave.add(instances(new THREE.CylinderGeometry(0.22, 0.23, 1, 6), mat('#3b3833', { roughness: 0.9, flatShading: true }), cc));
    const poolM = new THREE.MeshBasicMaterial({ color: '#17b8ff', transparent: true, opacity: 0.75, depthWrite: false });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32).rotateX(-Math.PI / 2), poolM);
    pool.position.y = 0.2;
    pool.renderOrder = 2;
    const shaftM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { o: { value: 0.3 } }, vertexShader: 'varying float k;void main(){k=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;uniform float o;void main(){gl_FragColor=vec4(.45,.85,1.,o*(.25+k*.75)*smoothstep(1.,.8,k));}' });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 5, 24, 1, true), shaftM);
    shaft.position.y = 2.6;
    cave.add(pool, shaft);
    g.add(cave);

    // 東吉嶼燈塔
    const L = lighthouse({ h: 3.6, r0: 0.6, r1: 0.42, stripes: 5 });
    L.group.position.set(9.8, h(9.8, 4.8), 4.8);
    g.add(L.group);
    S.lampMat(L.lamp, 0.5, 3);
    // 菜宅石牆
    const stones = [], veg = [];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      const x0 = 7.3 + i * 1.15, z0 = 7 + k * 1.05;
      for (let q = 0; q < 8; q++) for (let y = 0; y < 3; y++) {
        const e = q * 0.14;
        for (const [x, z] of [[x0 + e, z0], [x0, z0 + e]]) stones.push({ p: [x, h(x, z) + 0.05 + y * 0.12, z], r: [r() * 3, r() * 3, 0], s: 0.075 + r() * 0.03 });
      }
      for (let q = 0; q < 4; q++) { const x = x0 + 0.3 + (q % 2) * 0.42, z = z0 + 0.3 + (q >> 1) * 0.38; veg.push([x, h(x, z), z, 0.45]); }
    }
    g.add(instances(new THREE.IcosahedronGeometry(1, 0), mat('#a49c8c', { roughness: 1 }), stones), plant('shrub', veg, 51));
    // 東吉老屋（硓𥑮厝）
    [[6.4, 6, 0.3], [6.6, 3.2, -0.2], [11.8, 7.4, 0.9]].forEach(([x, z, a], i) => {
      const c = group(mesh(new THREE.BoxGeometry(1.3, 0.62, 0.85), S.lit(windowWall({ base: '#b9ad97', cols: 3, rows: 1, door: true })), 0, 0.31, 0));
      const q = gableRoof(1.5, 1.1, 0.34, mat(i === 1 ? '#6f5a4b' : '#a34f35'));
      q.position.y = 0.6;
      c.add(q);
      c.position.set(x, h(x, z), z);
      c.rotation.y = a;
      g.add(c);
    });
    // 珊瑚與魚群
    const cs = Array.from({ length: 220 }, () => { const x = -4 + r() * 11, z = 1 + r() * 8.6; return { p: [x, h(x, z) + 0.75, z], r: [0, r() * 6, 0], s: 0.18 + r() * 0.3 }; }).filter((c) => c.p[1] < -0.3);
    ['#a884c9', '#d98b63', '#8c6bb5', '#d3b25a'].forEach((c, i) => g.add(instances(i === 3 ? new THREE.CylinderGeometry(1.2, 0.2, 0.3, 12) : new THREE.IcosahedronGeometry(0.75, 1), mat(c), cs.filter((_, k) => k % 4 === i))));
    const sch = Array.from({ length: 24 }, (_, i) => { const f = fish({ color: i % 2 ? '#f1c531' : '#3a8fd6', len: 0.3, h: 0.42, w: 0.15, dorsal: 0.13 }); g.add(f.group); return { f, a: r() * 6.28, R: 1.5 + r() * 2.2, y: r() * 0.14 }; });

    g.add(plant('grass', scatter(S, 240, 91, (x, z, y) => y > 3.4 && !(x > 6.8 && x < 11 && z > 6.6 && z < 10.4), [0.35, 0.65]), 52), plant('shrub', scatter(S, 40, 92, (x, z, y) => y > 3.6 && !(x > 6.8 && x < 11 && z > 6.6 && z < 10.4), [0.4, 0.8]), 53));
    const terns = flock(20, { color: '#f7f8f8', wing: '#c9d1d6', span: 0.62, body: 0.14, beak: '#e8b52c' }, { cx: -3.2, cy: 6, cz: -8.8, r: 2.6, speed: 0.7, spread: 1.6, flap: 9 });
    g.add(terns.group);
    const b1 = boat({ l: 2.5, w: 0.95, stripe: '#e88b2e' });
    g.add(b1, ...S.crew(b1, 2, '#e4572e'));
    const snork = [0, 1, 2].map((i) => { const p = group(ball(0.1, mat('#e9b98f'), 0, 0, 0.24), ball(0.2, mat('#ef7d22'), 0, 0.02, 0, 0.8, 0.5, 1.1), rod([0.06, 0, 0.28], [0.08, 0.2, 0.26], 0.012, mat('#f33')), rod([-0.07, 0, -0.2], [-0.09, -0.02, -0.55], 0.04, mat('#223')), rod([0.07, 0, -0.2], [0.09, -0.02, -0.55], 0.04, mat('#223'))); g.add(p); return p; });
    S.walkers(3, [[8.6, 4], [10.8, 3.4], [12, 5.4], [10.6, 6.4], [8.4, 5.8]], 0.4);
    S.props([['crate', 8.4, 3.4, '離島補給箱'], ['buoy', 3.4, 5, '保護區浮標'], ['basket', 11, 6.6, '菜宅收成籃'], ['ball', 1.2, 10.6, '玻璃浮球']]);
    S.tick((dt, t, cv) => {
      const noon = Math.max(0, 1 - Math.abs(S.hour - 12) / 4.5), k = cv.blueCaveSun ?? 1.6;
      shaftM.uniforms.o.value = (0.05 + noon * 0.42) * k * 0.6;
      poolM.opacity = Math.min(0.92, 0.25 + noon * 0.35 * k);
      L.pivot.rotation.y = t * 0.8;
      L.setBeam(S.night ? 0.75 : 0.06);
      terns.update(dt, t, 0.6 + 0.4 * (cv.ternFlock ?? 1.4));
      follow(b1, (a) => [Math.cos(a) * 4.4 - 0.5, -0.5 + Math.sin(a) * 4.2], S.phase('b', dt * 0.14), S.waterY + 0.1 + Math.sin(t * 2) * 0.05 * (cv.oceanSwell ?? 1), 0.04);
      sch.forEach((s, i) => { s.a += dt * 0.35; s.f.group.position.set(1.4 + Math.cos(s.a) * s.R, S.waterY - 0.2 + s.y, 6 + Math.sin(s.a) * s.R * 0.7); s.f.group.rotation.y = -s.a; s.f.swim(t * 12 + i); });
      snork.forEach((p, i) => { p.position.set(2.6 + i * 1.1 + Math.sin(t * 0.3 + i) * 0.3, S.waterY + 0.03 + Math.sin(t * 1.7 + i) * 0.04, 7.6 + Math.cos(t * 0.25 + i * 2) * 0.5); p.rotation.y = t * 0.12 + i * 2; });
    });
  },

  // ==================== 壽山 ====================
  shoushan(S) {
    const { g, h } = S;
    const r = rng(67);
    // 打狗英國領事館：紅磚拱廊
    const br = S.lit(windowWall({ base: '#a5452f', brick: true, arch: true, cols: 6, rows: 1, glass: '#3c2a22' }));
    const cons = group(box(3.4, 0.16, 2.3, mat('#cbbfa8'), 0, 0.08, 0), mesh(new THREE.BoxGeometry(3, 1.05, 1.9), br, 0, 0.68, 0), box(3.12, 0.08, 2.02, mat('#d9cdb6'), 0, 1.22, 0));
    const cr = hipRoof(3.4, 2.3, 0.62, mat('#7e5142', { roughness: 0.7 }), 0, 0.3);
    cr.position.y = 1.26;
    cons.add(cr, box(0.22, 0.5, 0.22, mat('#a5452f'), -0.7, 1.85, 0));
    const flagM = mat('#e9eef2', { side: THREE.DoubleSide });
    cons.add(cyl(0.02, 0.025, 1.9, mat('#eee'), 1.9, 0.95, 0.9, 6));
    const flag = mesh(new THREE.PlaneGeometry(0.5, 0.28, 8, 1).translate(0.25, 0, 0), flagM, 1.9, 1.75, 0.9);
    cons.add(flag);
    cons.position.set(-9, h(-9, 8.8), 8.8);
    cons.rotation.y = 0.3;
    g.add(cons);
    // 旗後燈塔
    const L = lighthouse({ h: 2.1, r0: 0.55, r1: 0.44, seg: 8 });
    L.group.position.set(-4, h(-4, 13.8), 13.8);
    L.group.add(mesh(new THREE.BoxGeometry(1.7, 0.6, 0.8), S.lit(windowWall({ base: '#f4f2ea', cols: 4, rows: 1, door: true })), 0, 0.3, 0.85));
    g.add(L.group);
    S.lampMat(L.lamp, 0.5, 3);
    // 觀景台與 LOVE
    const vy = h(8, 5), wood = mat('#8a6440');
    const vd = group(box(3.4, 0.12, 2.3, wood, 0, 0.12, 0));
    for (let i = 0; i < 10; i++) vd.add(box(0.05, 0.42, 0.05, wood, -1.6 + i * 0.355, 0.36, 1.08));
    vd.add(box(3.4, 0.05, 0.06, wood, 0, 0.58, 1.08));
    const lm = new THREE.MeshStandardMaterial({ color: '#e2262e', emissive: '#ff2a3a', emissiveIntensity: 0.1, roughness: 0.4 });
    S.lampMat(lm, 0.1, 1.8);
    const L3 = (parts, x) => parts.forEach(([a, b, w, k, rz = 0]) => { const m = box(w, k, 0.16, lm, x + a, 0.2 + b, 0.35); m.rotation.z = rz; vd.add(m); });
    L3([[-0.12, 0.35, 0.12, 0.7], [0.05, 0.06, 0.4, 0.12]], -0.95);
    vd.add(mesh(new THREE.TorusGeometry(0.27, 0.065, 8, 24), lm, -0.32, 0.55, 0.35));
    L3([[-0.12, 0.35, 0.1, 0.74, 0.32], [0.1, 0.35, 0.1, 0.74, -0.32]], 0.34);
    L3([[-0.14, 0.35, 0.12, 0.7], [0.04, 0.06, 0.38, 0.11], [0.03, 0.35, 0.34, 0.1], [0.04, 0.64, 0.38, 0.11]], 0.95);
    vd.position.set(8, vy, 5);
    vd.rotation.y = 0.5;
    g.add(vd);
    // 港都天際線
    const tower = (x, z, w, H, cols, rows, base) => { const m = mesh(new THREE.BoxGeometry(w, H, w), S.lit(windowWall({ base, cols, rows, glass: '#46657a' }), 'cityGlow'), x, h(x, z) + H / 2, z); g.add(m); return m; };
    [[12.2, 13.8, 0.9, 1.9], [13.3, 11.2, 0.9, 2.3], [16.2, 12, 1, 2.8], [17.4, 14.2, 0.9, 1.7], [15.2, 16.6, 1, 2.1], [12.6, 16.4, 0.9, 1.5], [18.4, 10.8, 0.8, 1.9], [17.8, 17, 0.9, 1.6]].forEach(([x, z, w, H], i) => tower(x, z, w, H, 5, 9, ['#9fb0ba', '#c2b8a6', '#8b98a8', '#b9c4c9'][i % 4]));
    tower(14.15, 14, 0.62, 2.6, 4, 12, '#71889a');
    tower(15.05, 14, 0.62, 2.6, 4, 12, '#71889a');
    tower(14.6, 14, 0.7, 4.6, 4, 18, '#71889a');
    g.add(mesh(new THREE.ConeGeometry(0.42, 0.7, 4).rotateY(0.785), mat('#71889a'), 14.6, h(14.6, 14) + 4.9, 14), cyl(0.02, 0.04, 0.8, mat('#ddd'), 14.6, h(14.6, 14) + 5.5, 14, 6));
    // 石灰岩柱與洞穴
    g.add(instances(new THREE.IcosahedronGeometry(1, 2), mat('#a8a89e', { roughness: 0.95 }), Array.from({ length: 110 }, () => { const a = r() * 6.28, d = 1.5 + r() * 6, x = 0.5 + Math.cos(a) * d, z = -2 + Math.sin(a) * d; return { p: [x, h(x, z) + 0.1, z], r: [r() * 0.5, r() * 3, 0], s: [0.18 + r() * 0.3, 0.25 + r() * 0.75, 0.18 + r() * 0.3] }; })));
    // 貨櫃輪與渡輪
    const ship = group(mesh(hullGeo(4.4, 1.15, 0.6, 0.2), mat('#1f3f6b', { roughness: 0.5 }), 0, 0.2, 0), mesh(hullGeo(4.42, 1.17, 0.1, 0.2), mat('#a8322a'), 0, 0.02, 0));
    const cb = ['#d9622b', '#2f7fb5', '#3d9a6b', '#d9a92b', '#b83b3b', '#e6e6e0'];
    cb.forEach((c, q) => ship.add(instances(new THREE.BoxGeometry(0.32, 0.17, 0.44), mat(c), Array.from({ length: 63 }, (_, i) => i).filter((i) => (i * 7 + (i >> 2)) % 6 === q).map((i) => ({ p: [-0.34 + (i % 3) * 0.34, 0.6 + Math.floor(i / 21) * 0.175, -0.85 + (Math.floor(i / 3) % 7) * 0.46] })))));
    ship.add(mesh(new THREE.BoxGeometry(0.95, 0.95, 0.42), S.lit(windowWall({ base: '#f5f5f0', cols: 5, rows: 4 })), 0, 0.98, -1.5), cyl(0.1, 0.12, 0.35, mat('#a8322a'), 0, 1.6, -1.6));
    g.add(ship);
    const ferry = boat({ l: 1.7, w: 0.85, stripe: '#2f9d6b' });
    g.add(ferry);
    // 獼猴
    const mk = Array.from({ length: 6 }, (_, i) => {
      const f = mat('#8b7355'), p = mat('#e0a59a');
      const m = quadruped({ color: '#8b7355', size: i > 3 ? 0.3 : 0.48, len: 1, girth: 0.4, neck: 0.2, neckUp: 0.9, headLen: 0.34, tail: 0.6, legR: 0.055, ears: 0.05, muzzle: '#e0a59a' });
      m.head.add(ball(0.1, p, 0, 0.02, 0.09, 1, 1.1, 0.6));
      g.add(m.group);
      return { m, a: i * 1.05, r: 1.8 + (i % 3) * 0.8 };
    });
    // 猛禽盤旋
    const hawk = flock(3, { color: '#7b6248', wing: '#8c7256', span: 0.85, body: 0.18 }, { cx: 2, cy: 14, cz: -2, r: 5, speed: 0.25, flap: 3, glide: true });
    g.add(hawk.group);
    g.add(boardwalk([[7, 7.6], [5.6, 6], [5.2, 3.6], [4.2, 1.6], [2.4, 1], [0.6, 1.6]], h));
    g.add(plant('broadleaf', scatter(S, 300, 101, (x, z, y) => y > 1.7 && y < 13 && Math.hypot(x - 14.5, z - 14) > 5.2 && Math.hypot(x + 9, z - 8.8) > 2.6 && Math.hypot(x + 4, z - 13.8) > 1.6 && S.slope(x, z) < 2.2), 61), plant('palm', scatter(S, 14, 102, (x, z, y) => y > 1 && y < 2 && x > 6 && z > 8 && Math.hypot(x - 14.5, z - 14) > 4, [0.6, 0.8]), 62));
    g.add(plant('shrub', scatter(S, 40, 103, (x, z, y) => Math.hypot(x - 9, z + 4.8) > 2 && Math.hypot(x - 9, z + 4.8) < 3.4, [0.5, 0.9]), 63));
    const eg = [0, 1, 2].map((i) => { const b = bird({ color: '#fbfaf5', span: 0.7, body: 0.17, beak: '#e6b02e' }); const x = 8 + i * 0.7, z = -4.6 + (i % 2) * 0.7; b.group.position.set(x, 0.4, z); b.group.rotation.set(-0.5, i, 0); g.add(b.group, cyl(0.012, 0.012, 0.5, mat('#333'), x, 0.1, z, 5)); return b; });
    S.walkers(4, [[6.6, 4.2], [8, 6], [9.4, 5.6], [8.4, 4]], 0.3);
    S.props([['crate', 6.8, 8.6, '步道維修箱'], ['pack', 9.8, 7.4, '登山背包'], ['rock', 5, 8.8, '珊瑚礁石灰岩'], ['ball', 11, 8.8, '皮球']]);
    S.tick((dt, t, cv) => {
      const a = S.phase('ship', dt * 0.05 * (cv.harborShip ?? 1.1)) % 1;
      ship.position.set(-24 + a * 34, S.waterY + 0.08 + Math.sin(t) * 0.02, 11.35);
      ship.rotation.y = Math.PI / 2;
      ship.visible = a > 0.12 && a < 0.72;
      ferry.position.set(-0.5 + Math.sin(t * 0.18) * 0.6, S.waterY + 0.08, 17 + Math.sin(t * 0.18) * 2.6);
      ferry.rotation.y = Math.cos(t * 0.18) > 0 ? 0.2 : Math.PI + 0.2;
      const p = flag.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9 - t * 6) * 0.06 * p.getX(i) * 2);
      p.needsUpdate = true;
      L.pivot.rotation.y = t * 0.7;
      L.setBeam(S.night ? 0.6 : 0.05);
      const k = cv.macaqueAct ?? 1.3;
      mk.forEach((o, i) => {
        const sit = Math.sin(t * 0.35 + i * 1.7) > 0.4;
        if (!sit) o.a += dt * 0.3 * k;
        const x = 4.4 + Math.cos(o.a) * o.r, z = 0.4 + Math.sin(o.a) * o.r;
        o.m.group.position.set(x, h(x, z) + (sit ? 0 : Math.abs(Math.sin(t * 4 * k + i)) * 0.12), z);
        o.m.group.rotation.set(sit ? -0.7 : 0, -o.a, 0);
        o.m.step(t * 1.5 * k + i, sit ? 0 : 1);
      });
      hawk.update(dt, t);
      eg.forEach((b, i) => b.flap(t * 1.5 + i, 0.15));
    });
  }
};
