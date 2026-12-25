// 物理系統：Rapier3D（地形三角網碰撞、水面浮力、可拖曳物件）；載入失敗時改用簡化的重力與地形反彈
import * as THREE from 'three';
import { mat, mesh, box, cyl, ball, rock, group, canvasTex } from './kit.js';

let engine = null;
export function initPhysicsEngine() {
  engine ??= import('@dimforge/rapier3d-compat')
    .then(async (m) => {
      const R = m.default?.World ? m.default : m;
      await R.init();
      return R;
    })
    .catch((e) => (console.info('改用簡化物理：', e?.message || e), null));
  return engine;
}

const MAKE = {
  crate: (l) => {
    const t = canvasTex(256, 256, (c) => {
      c.fillStyle = '#a8794a'; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#6d4a29'; c.lineWidth = 5;
      for (let y = 0; y <= 256; y += 51) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }
      c.lineWidth = 22; c.strokeStyle = '#8a6038'; c.strokeRect(8, 8, 240, 240);
      c.fillStyle = '#2c1c0e'; c.font = '700 34px "Noto Sans TC",sans-serif'; c.textAlign = 'center'; c.fillText(l, 128, 140, 200);
    });
    return { o: group(mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }))), s: ['box', 0.31, 0.31, 0.31], d: 0.45 };
  },
  buoy: () => ({ o: group(ball(0.3, mat('#f2701d', { roughness: 0.4 })), cyl(0.31, 0.31, 0.08, mat('#fff'), 0, 0, 0, 20), cyl(0.03, 0.04, 0.5, mat('#444'), 0, 0.45, 0, 8), ball(0.07, new THREE.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffc233', emissiveIntensity: 1.2 }), 0, 0.73, 0)), s: ['ball', 0.32], d: 0.3 }),
  ball: () => {
    const cs = ['#e4572e', '#fff', '#2e86ab', '#fff', '#f2b134', '#fff'];
    return { o: group(...cs.map((c, i) => mesh(new THREE.SphereGeometry(0.32, 6, 14, (i / 6) * 6.283, 1.05), mat(c, { roughness: 0.4 })))), s: ['ball', 0.32], d: 0.15, bounce: 0.75 };
  },
  rock: () => ({ o: group(rock(0.34, mat('#8f8f8a', { roughness: 0.95 }), 6, 2, 0.25)), s: ['ball', 0.3], d: 2.6, bounce: 0.1 }),
  log: () => ({ o: group(mesh(new THREE.CylinderGeometry(0.16, 0.19, 1.2, 12), mat('#6f543c', { roughness: 1 })), cyl(0.15, 0.15, 0.01, mat('#c9a77a'), 0, 0.605, 0)), s: ['cyl', 0.6, 0.18], d: 0.6 }),
  pack: () => ({ o: group(mesh(new THREE.CapsuleGeometry(0.2, 0.32, 4, 12), mat('#2d6da8')), mesh(new THREE.CapsuleGeometry(0.13, 0.12, 4, 10), mat('#e08a2c'), 0, -0.08, 0.17), cyl(0.09, 0.09, 0.5, mat('#58724a'), 0, 0.42, 0).rotateZ(Math.PI / 2)), s: ['box', 0.22, 0.36, 0.22], d: 0.4 }),
  cone: () => ({ o: group(cyl(0.04, 0.2, 0.6, mat('#f2641d'), 0, 0.03, 0, 18), cyl(0.1, 0.14, 0.13, mat('#fff'), 0, 0.08, 0, 18), box(0.46, 0.05, 0.46, mat('#2a2a2a'), 0, -0.28, 0)), s: ['box', 0.23, 0.31, 0.23], d: 0.5 }),
  helmet: () => ({ o: group(mesh(new THREE.SphereGeometry(0.26, 20, 10, 0, 6.283, 0, 1.6), mat('#f2b705', { roughness: 0.35 }), 0, -0.1, 0), cyl(0.31, 0.31, 0.03, mat('#f2b705', { roughness: 0.35 }), 0, -0.1, 0.03, 24)), s: ['ball', 0.2], d: 0.4 }),
  jar: () => ({ o: group(mesh(new THREE.LatheGeometry([[0, -0.32], [0.17, -0.32], [0.29, -0.08], [0.27, 0.12], [0.13, 0.25], [0.14, 0.32], [0, 0.32]].map((p) => new THREE.Vector2(...p)), 24), mat('#6b3a22', { roughness: 0.3 })), cyl(0.16, 0.16, 0.06, mat('#c8202a'), 0, 0.33, 0, 16), box(0.24, 0.24, 0.02, mat('#d9b13b'), 0, -0.02, 0.28)), s: ['cyl', 0.33, 0.25], d: 0.9 }),
  basket: () => ({ o: group(mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.34, 18, 3, true), new THREE.MeshStandardMaterial({ color: '#c49a5a', side: THREE.DoubleSide, roughness: 0.95 })), cyl(0.22, 0.22, 0.02, mat('#a87f45'), 0, -0.16, 0), ...[0, 1, 2, 3, 4].map((i) => ball(0.1, mat('#e9efe2'), Math.cos(i * 1.26) * 0.13, 0.1, Math.sin(i * 1.26) * 0.13))), s: ['cyl', 0.17, 0.27], d: 0.4 })
};

export class Physics {
  constructor({ h, half = 21, water = null, root }) {
    Object.assign(this, { h, half, water, root, bodies: [], held: null, acc: 0, R: null, world: null, dead: false });
    this.ready = initPhysicsEngine().then((R) => {
      if (R && !this.dead) this._start(R);
      this.settled = true;
    });
  }
  _start(R) {
    this.R = R;
    this.world = new R.World({ x: 0, y: -9.81, z: 0 });
    const n = 84, v = new Float32Array((n + 1) ** 2 * 3), idx = new Uint32Array(n * n * 6);
    let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 2 * this.half, z = (j / n - 0.5) * 2 * this.half;
      v[k++] = x; v[k++] = this.h(x, z); v[k++] = z;
    }
    k = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i;
      idx.set([a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2], k);
      k += 6;
    }
    this.world.createCollider(R.ColliderDesc.trimesh(v, idx).setFriction(0.9));
    for (const s of [-1, 1]) {
      this.world.createCollider(R.ColliderDesc.cuboid(0.5, 30, this.half).setTranslation(s * (this.half - 0.3), 20, 0));
      this.world.createCollider(R.ColliderDesc.cuboid(this.half, 30, 0.5).setTranslation(0, 20, s * (this.half - 0.3)));
    }
    this.bodies.forEach((b) => this._body(b));
  }
  _body(b) {
    const { R, world } = this, p = b.o.position, q = b.o.quaternion;
    b.rb = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z).setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }).setLinearDamping(0.12).setAngularDamping(0.7).setCcdEnabled(true));
    const [t, x, y, z] = b.s;
    const c = t === 'box' ? R.ColliderDesc.cuboid(x, y, z) : t === 'ball' ? R.ColliderDesc.ball(x) : R.ColliderDesc.cylinder(x, y);
    world.createCollider(c.setDensity(b.d).setRestitution(b.bounce ?? 0.25).setFriction(0.8), b.rb);
    if (b.v) b.rb.setLinvel(b.v, true);
  }
  add(type, x, y, z, label, v = null) {
    const m = MAKE[type](label || '');
    const b = { ...m, label, r: m.s[0] === 'ball' ? m.s[1] : m.s[0] === 'box' ? m.s[2] : m.s[1], v };
    b.o.position.set(x, y + b.r, z);
    b.home = b.o.position.clone();
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    b.o.add(hit);
    b.o.userData = { interactiveType: 'prop', body: b, onHover: (on) => b.o.scale.setScalar(on ? 1.12 : 1) };
    this.root.add(b.o);
    this.bodies.push(b);
    if (this.world) this._body(b);
    return b;
  }
  remove(b) {
    if (b.rb) this.world.removeRigidBody(b.rb);
    this.root.remove(b.o);
    b.o.traverse((c) => { c.geometry?.dispose(); });
    this.bodies.splice(this.bodies.indexOf(b), 1);
  }
  grab(b) {
    this.held = b;
    b.target = b.o.position.clone();
    b.rb?.wakeUp();
  }
  drag(p) {
    const b = this.held;
    if (!b) return;
    const L = this.half - 1.4;
    b.target.set(THREE.MathUtils.clamp(p.x, -L, L), Math.max(p.y, this.h(p.x, p.z) + b.r + 0.35), THREE.MathUtils.clamp(p.z, -L, L));
  }
  /** 全部物件回到原位 */
  reset() {
    for (const b of this.bodies) {
      b.o.position.copy(b.home);
      b.o.quaternion.identity();
      b.v = null;
      if (!b.rb) continue;
      b.rb.setTranslation({ x: b.home.x, y: b.home.y, z: b.home.z }, true);
      b.rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
      b.rb.setLinvel({ x: 0, y: 0, z: 0 }, true);
      b.rb.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
  }
  /** 輕點物件：讓它彈跳一下 */
  hop(b) {
    const v = { x: (Math.random() - 0.5) * 3, y: 4.6, z: (Math.random() - 0.5) * 3 };
    if (b.rb) {
      b.rb.setLinvel(v, true);
      b.rb.setAngvel({ x: v.z * 2, y: 1, z: -v.x * 2 }, true);
    } else b.v = v;
  }
  release() {
    const b = this.held;
    this.held = null;
    if (b?.rb) {
      const v = b.rb.linvel(), n = Math.hypot(v.x, v.y, v.z);
      if (n > 9) b.rb.setLinvel({ x: (v.x / n) * 9, y: (v.y / n) * 9, z: (v.z / n) * 9 }, true);
    }
  }
  step(dt) {
    const wy = this.water ? this.water() : -99;
    if (!this.world) {
      if (this.settled) this._simple(dt, wy);
      return;
    }
    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 60) {
      this.acc -= 1 / 60;
      for (const b of this.bodies) {
        const p = b.rb.translation(), v = b.rb.linvel();
        if (b === this.held) {
          const k = 14;
          b.rb.setLinvel({ x: (b.target.x - p.x) * k, y: (b.target.y - p.y) * k, z: (b.target.z - p.z) * k }, true);
          continue;
        }
        if (p.y < this.h(p.x, p.z) - 1.2) b.rb.setTranslation({ x: p.x, y: this.h(p.x, p.z) + b.r + 0.3, z: p.z }, true);
        const sub = Math.min(1, Math.max(0, (wy + b.r - p.y) / (2 * b.r)));
        if (sub > 0 && this.h(p.x, p.z) < wy) {
          const m = b.rb.mass(), f = 9.81 * (sub / Math.max(0.1, b.d)) / 60;
          b.rb.applyImpulse({ x: -v.x * m * 0.03, y: m * (f - v.y * 0.09 * sub), z: -v.z * m * 0.03 }, true);
        }
      }
      this.world.step();
    }
    for (const b of this.bodies) {
      const p = b.rb.translation(), q = b.rb.rotation();
      b.o.position.set(p.x, p.y, p.z);
      b.o.quaternion.set(q.x, q.y, q.z, q.w);
    }
  }
  _simple(dt, wy) {
    for (const b of this.bodies) {
      const p = b.o.position, v = (b.v ??= { x: 0, y: 0, z: 0 });
      if (b === this.held) {
        const q = p.clone();
        p.lerp(b.target, Math.min(1, dt * 14));
        b.v = { x: (p.x - q.x) / dt, y: (p.y - q.y) / dt, z: (p.z - q.z) / dt };
        continue;
      }
      v.y -= 9.81 * dt;
      p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt;
      const L = this.half - 1.2;
      if (Math.abs(p.x) > L) { p.x = Math.sign(p.x) * L; v.x *= -0.5; }
      if (Math.abs(p.z) > L) { p.z = Math.sign(p.z) * L; v.z *= -0.5; }
      const gy = this.h(p.x, p.z) + b.r;
      if (p.y < gy) { p.y = gy; v.y = Math.abs(v.y) > 1 ? -v.y * 0.4 : 0; v.x *= 0.9; v.z *= 0.9; }
      if (b.d < 1 && p.y < wy && gy < wy) { v.y += (wy - p.y) * 40 * dt + 9.81 * dt; v.y *= 0.92; v.x *= 0.97; v.z *= 0.97; }
    }
  }
  dispose() {
    this.dead = true;
    this.world?.free();
    this.world = null;
    this.bodies = [];
  }
}
