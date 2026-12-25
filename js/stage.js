// 3D 舞台：天空與光影、運鏡、觸控、物件點選與拖曳、標籤避讓、畫質自動調整
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { puffLight } from './kit.js';

const clamp = THREE.MathUtils.clamp;
const K = (list) => list.map(([h, ...c]) => [h, ...c.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v))]);
// 時刻：天頂色、地平線色、直射光色、直射光強度、環境光強度、曝光
const SKY = K([
  [0, '#040a18', '#0c1c33', '#9dbcf2', 0.75, 0.42, 1.1],
  [4.8, '#081329', '#1b2c4c', '#9dbcf2', 0.65, 0.42, 1.1],
  [5.7, '#2a4470', '#e08f6a', '#ffb27a', 0.9, 0.55, 1.05],
  [6.8, '#4f8cc4', '#f4cfa2', '#ffd6a4', 2.1, 0.75, 1],
  [9, '#3f88cf', '#9acbec', '#fff0da', 2.9, 0.9, 1],
  [12, '#2f7ccb', '#8fc6ee', '#fffaf0', 3.2, 0.95, 1],
  [15.5, '#3b84c9', '#a6cde6', '#ffefd2', 2.9, 0.9, 1],
  [17, '#4a7fb5', '#f6cf98', '#ffcf94', 2.2, 0.75, 1],
  [17.9, '#3d4f86', '#f08a55', '#ff9a5c', 1.2, 0.6, 1.02],
  [18.7, '#152548', '#7c5570', '#a9b8ea', 0.7, 0.48, 1.08],
  [19.6, '#050c1c', '#0e1f38', '#9dbcf2', 0.75, 0.42, 1.1],
  [24, '#040a18', '#0c1c33', '#9dbcf2', 0.75, 0.42, 1.1]
]);

export class Stage3D {
  constructor(container, labelsEl) {
    this.container = container;
    this.labelsEl = labelsEl;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog('#c2e0f1', 60, 260);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.15, 700);
    this.camera.position.set(3, 44, 50);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.ratio = this.maxRatio;
    const R = this.renderer;
    R.setPixelRatio(this.ratio);
    R.shadowMap.enabled = true;
    R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.shadowMap.autoUpdate = false;
    R.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(R.domElement);

    this.insets = { top: 0, right: 0, bottom: 0, left: 0 };
    this.hour = 14.5;
    this.isNight = false;
    this.autoOrbit = false;
    this.directCut = false;
    this.flight = null;
    this.world = new THREE.Group();
    this.scene.add(this.world);
    this.currentWorld = null;
    this.items = [];
    this.showLabels = true;
    this.hovered = null;
    this.onSelectInteractive = this.onPickUp = this.onGround = null;
    this._v = new THREE.Vector3();
    this._frames = 0;
    this._slow = { t: 0, n: 0 };

    this._sky();
    this._pointer(); // 需先於 OrbitControls 註冊，抓取物件時才能停用鏡頭旋轉
    const c = (this.controls = new OrbitControls(this.camera, R.domElement));
    Object.assign(c, { enableDamping: true, dampingFactor: 0.07, rotateSpeed: 0.75, zoomSpeed: 0.95, panSpeed: 0.8, minDistance: 3.5, maxDistance: 105, maxPolarAngle: Math.PI * 0.485 });
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    c.addEventListener('start', () => this.stopFlight());
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.setHour(this.hour);
  }

  // ==================== 天空與光線 ====================
  _sky() {
    this.hemi = new THREE.HemisphereLight('#dff0ff', '#5b6b52', 0.9);
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = true;
    const small = Math.min(screen.width, screen.height) < 700;
    this.sun.shadow.mapSize.setScalar(small ? 1536 : 2048);
    Object.assign(this.sun.shadow.camera, { left: -31, right: 31, top: 31, bottom: -31, near: 10, far: 190 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.hemi, this.sun);
    this.skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 } };
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sunD;uniform float night;
        void main(){vec3 n=normalize(d);float y=n.y;float s=max(0.,dot(n,sunD));
        vec3 c=mix(hor,top,pow(clamp(y*1.25,0.,1.),.45));c=mix(c,mix(hor,top,.55)*.8,smoothstep(0.,-.75,y));
        float disc=mix(smoothstep(.99935,.9996,s),smoothstep(.99965,.99975,s),night);
        c+=sunC*(pow(s,9.)*.16+pow(s,240.)*.55)*(1.-night*.8)+sunC*disc*mix(5.,1.6,night);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 24), m);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.scene.add(this.dome);

    const n = 1600, p = new Float32Array(n * 3), k = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, y = 0.03 + Math.random() * 0.96, r = Math.sqrt(1 - y * y), b = 0.35 + Math.pow(Math.random(), 4) * 0.65;
      p.set([Math.cos(a) * r * 400, y * 400, Math.sin(a) * r * 400], i * 3);
      k.set([b, b, b * (0.9 + Math.random() * 0.2)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.BufferAttribute(k, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.9, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    this.stars.renderOrder = -9;
    this.scene.add(this.stars);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(this.dome.geometry, m));
  }

  _env() {
    this._envDirty = false;
    this._envAt = performance.now();
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 1, 500);
    this.scene.environment = this.envRT.texture;
    old?.dispose();
  }

  setHour(v) {
    const h = (this.hour = ((v % 24) + 24) % 24);
    let i = 0;
    while (i < SKY.length - 2 && h > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = (h - a[0]) / (b[0] - a[0]);
    const col = (k) => a[k].clone().lerp(b[k], t), num = (k) => a[k] + (b[k] - a[k]) * t;
    const day = h > 5.6 && h < 18.4;
    // 日出於東（+x）、日落於西（−x），中天偏南（+z）
    const ang = day ? ((h - 5.6) / 12.8) * Math.PI : ((((h - 18.4 + 24) % 24) / 11.2) * 0.8 + 0.1) * Math.PI;
    const d = this.skyU.sunD.value.set(Math.cos(ang), Math.max(0.05, Math.sin(ang) * 0.95), 0.42).normalize();
    this.sun.position.copy(d).multiplyScalar(90);
    if (d.y < 0.2) this.sun.position.y = 18;
    this.sun.color.copy(col(3));
    this.sun.intensity = num(4);
    this.hemi.intensity = num(5) * 0.75;
    this.hemi.color.copy(col(1)).lerp(new THREE.Color('#ffffff'), 0.45);
    this.renderer.toneMappingExposure = num(6);
    this.skyU.top.value.copy(col(1));
    this.skyU.hor.value.copy(col(2));
    this.skyU.sunC.value.copy(col(3));
    this.skyU.night.value = day ? 0 : 1;
    this.scene.fog.color.copy(col(2));
    this.scene.environmentIntensity = 0.55;
    this.stars.material.opacity = clamp(h < 12 ? (5.7 - h) * 1.1 : (h - 18.2) * 0.9, 0, 1);
    this.isNight = h < 5.9 || h > 18;
    puffLight.v = clamp(num(4) / 2.2, 0.22, 1);
    this._envDirty = true;
    this.currentWorld?.onNightChange?.(this.isNight, h);
  }

  // ==================== 點選與拖曳 ====================
  _pointer() {
    const el = this.renderer.domElement, ray = (this.ray = new THREE.Raycaster()), pt = new THREE.Vector2();
    const plane = new THREE.Plane(), hit = new THREE.Vector3(), n = new THREE.Vector3();
    let down = null, held = null, moved = 0;
    const aim = (e) => {
      const r = el.getBoundingClientRect();
      pt.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(pt, this.camera);
    };
    this._pick = () => {
      const w = this.currentWorld;
      if (!w) return null;
      for (const h of ray.intersectObjects(w.interactive, true)) {
        let o = h.object;
        while (o && !o.userData.interactiveType) o = o.parent;
        if (!o || !o.visible) continue;
        return this._blocked(h.point.x, h.point.y + 0.1, h.point.z) ? null : o;
      }
      return null;
    };
    const hover = (o) => {
      if (o === this.hovered) return;
      this.hovered?.userData.onHover?.(false);
      this.hovered = o;
      o?.userData.onHover?.(true);
      el.style.cursor = o ? (o.userData.interactiveType === 'prop' ? 'grab' : 'pointer') : '';
    };
    el.addEventListener('pointerdown', (e) => {
      if (held || down) { down = down && { ...down, multi: true }; return; }
      if (e.button) return;
      aim(e);
      const o = this._pick();
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), o };
      moved = 0;
      if (o?.userData.interactiveType === 'prop' && this.currentWorld.physics) {
        held = o.userData.body;
        this.controls.enabled = false;
        el.setPointerCapture(e.pointerId);
        this.currentWorld.physics.grab(held);
        this.stopFlight();
        this.camera.getWorldDirection(n);
        n.y *= 0.35;
        plane.setFromNormalAndCoplanarPoint(n.normalize(), o.position);
        el.style.cursor = 'grabbing';
        this.onPickUp?.(held);
      }
    }, { capture: true });
    let queued = null;
    el.addEventListener('pointermove', (e) => {
      if (down?.id === e.pointerId) moved = Math.max(moved, Math.hypot(e.clientX - down.x, e.clientY - down.y));
      if (held && down?.id === e.pointerId) {
        aim(e);
        if (moved > 5 && ray.ray.intersectPlane(plane, hit)) this.currentWorld?.physics?.drag(hit);
        return;
      }
      if (e.pointerType === 'touch' || e.buttons || queued) return;
      queued = requestAnimationFrame(() => {
        queued = null;
        aim(e);
        hover(this._pick());
        if (this.onGround && this.currentWorld?.readout) this.onGround(this._ground(ray.ray));
      });
    });
    const up = (e) => {
      if (!down || down.id !== e.pointerId) return;
      const d = down, tap = e.type === 'pointerup' && moved < 8 && performance.now() - d.t < 450 && !d.multi;
      down = null;
      if (held) {
        const ph = this.currentWorld?.physics;
        ph?.release();
        if (tap) ph?.hop(held);
        held = null;
        this.controls.enabled = true;
        el.style.cursor = '';
        return;
      }
      if (!tap) return;
      if (d.o) this.onSelectInteractive?.(d.o.userData, d.o);
      else if (this.onGround && this.currentWorld?.readout) { aim(e); this.onGround(this._ground(ray.ray)); }
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', () => hover(null));
  }

  /** 視線與地形的交點（沿射線步進後二分） */
  _ground({ origin: o, direction: d }) {
    const w = this.currentWorld;
    let a = 0;
    for (let s = 0.5; s < 160; s += 0.35) {
      const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
      if (Math.abs(x) <= w.half && Math.abs(z) <= w.half && y < w.heightAt(x, z)) {
        let b = s;
        for (let i = 0; i < 7; i++) { const m = (a + b) / 2; if (o.y + d.y * m < w.heightAt(o.x + d.x * m, o.z + d.z * m)) b = m; else a = m; }
        return { x: o.x + d.x * b, z: o.z + d.z * b };
      }
      a = s;
    }
    return null;
  }

  /** 鏡頭到該點之間是否被地形遮住 */
  _blocked(x, y, z) {
    const w = this.currentWorld;
    if (!w?.heightAt) return false;
    const c = this.camera.position, n = 26;
    for (let i = 1; i < n; i++) {
      const k = i / n, px = c.x + (x - c.x) * k, pz = c.z + (z - c.z) * k;
      if (Math.abs(px) < w.half && Math.abs(pz) < w.half && w.heightAt(px, pz) > c.y + (y - c.y) * k + 0.12) return true;
    }
    return false;
  }

  // ==================== 世界載入與釋放 ====================
  loadWorld(w) {
    this.stopFlight();
    this.hovered = null;
    this.controls.enabled = true;
    this.currentWorld?.dispose?.();
    const seen = new Set();
    const kill = (m) => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      for (const k of ['map', 'emissiveMap', 'alphaMap', 'normalMap']) if (m[k] && !m[k].userData?.shared) m[k].dispose();
      m.dispose();
    };
    for (const c of [...this.world.children]) {
      c.traverse((o) => {
        o.geometry?.dispose();
        o.isInstancedMesh && o.dispose();
        [].concat(o.material || []).forEach(kill);
      });
      this.world.remove(c);
    }
    this.currentWorld = w;
    this.world.add(w.group);
    this.setLabels(w.labels);
    this.scene.fog.near = w.type === 'island' ? 70 : 85;
    this.scene.fog.far = w.type === 'island' ? 170 : 320;
    w.onNightChange?.(this.isNight, this.hour);
    this._frames = 0;
  }

  // ==================== 標籤 ====================
  setLabels(labels) {
    this.labelsEl.replaceChildren();
    this.items = (labels || []).map((src) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `tag3d tag-${src.kind}`;
      el.style.setProperty('--tag-accent', src.color || '#38bdf8');
      el.title = `${src.title}${src.sub ? `｜${src.sub}` : ''}`;
      const dot = document.createElement('span');
      dot.className = 'tag-dot';
      const txt = document.createElement('span');
      txt.className = 'tag-txt';
      txt.append(Object.assign(document.createElement('strong'), { textContent: src.title }));
      if (src.sub) txt.append(Object.assign(document.createElement('small'), { textContent: src.sub }));
      el.append(dot, txt);
      el.addEventListener('click', (e) => { e.stopPropagation(); src.onClick?.(); });
      this.labelsEl.append(el);
      return { src, el, state: '', full: false, blocked: false };
    });
    for (const it of this.items) { it.w = it.el.offsetWidth || 120; it.h = it.el.offsetHeight || 34; }
    this._layoutAt = 0;
  }
  highlightLabel(id) {
    for (const it of this.items) it.el.classList.toggle('is-focus', (it.focus = it.src.id === id));
    this._layoutAt = 0;
  }
  setLabelsVisible(v) {
    this.showLabels = v;
    this.labelsEl.style.display = v ? '' : 'none';
  }
  _syncLabels(now) {
    if (!this.showLabels) return;
    const V = this._v;
    for (const it of this.items) {
      V.set(...it.src.pos);
      it.dist = V.distanceTo(this.camera.position);
      V.project(this.camera);
      it.on = !it.src.hidden && V.z < 1 && Math.abs(V.x) < 1.02 && Math.abs(V.y) < 1.02;
      it.x = (V.x * 0.5 + 0.5) * this.width;
      it.y = (-V.y * 0.5 + 0.5) * this.height;
      if (it.on) it.el.style.transform = `translate3d(${it.x.toFixed(1)}px,${it.y.toFixed(1)}px,0) translate(-50%,-100%)`;
    }
    // 每 0.18 秒重新排版：重要與較近的完整顯示，會重疊的縮成圓點
    if (now - (this._layoutAt || 0) < 180) return;
    this._layoutAt = now;
    const placed = [], I = this.insets;
    const score = (it) => (it.focus ? 100 : 0) + it.src.prio * 6 - it.dist * 0.35 + (it.full ? 4 : 0);
    for (const it of [...this.items].sort((a, b) => score(b) - score(a))) {
      let s = 'off';
      if (it.on) {
        const [x, y, z] = it.src.pos;
        it.blocked = this._blocked(x, y, z);
        const b = [it.x - it.w / 2 - 3, it.y - it.h - 3, it.x + it.w / 2 + 3, it.y + 3];
        const inside = b[0] > I.left && b[2] < this.width - I.right && b[1] > I.top && b[3] < this.height - I.bottom;
        const clash = placed.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]);
        it.full = !clash && (inside || (it.focus && b[1] > I.top - 4)) && (!it.blocked || it.focus);
        if (it.full) placed.push(b);
        s = it.full ? 'full' : it.blocked || !this._clear(it, placed) ? 'off' : 'dot';
      } else it.full = false;
      if (s !== it.state) { it.state = s; it.el.dataset.state = s; it.el.tabIndex = s === 'off' ? -1 : 0; }
    }
  }

  /** 圓點不壓在已放好的標籤或面板上 */
  _clear(it, placed) {
    const I = this.insets, x = it.x, y = it.y - 11;
    return x > I.left && x < this.width - I.right && y > I.top - 12 && y < this.height - I.bottom && !placed.some((q) => x + 11 > q[0] && x - 11 < q[2] && y + 11 > q[1] && y - 11 < q[3]);
  }

  // ==================== 運鏡 ====================
  /** 直式螢幕或面板占去寬度時，自動拉遠讓主體完整入鏡 */
  _fit() {
    const I = this.insets, a = (this.width - I.left - I.right) / Math.max(200, this.height - I.top - I.bottom);
    return clamp(1.25 / a, 1, 1.85);
  }
  /** 視線被山壁或樹叢擋住時，依序嘗試拉近、抬高、繞開，取第一個清楚的角度 */
  _openView(T, C) {
    const ray = (this._viewRay ??= new THREE.Raycaster()), solid = [], dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), side = new THREE.Vector3();
    this.currentWorld.group.traverseVisible((o) => { if (o.isMesh && (!o.material?.transparent || o.material.opacity > 0.85) && !o.material?.isShaderMaterial) solid.push(o); });
    // 檢查期間把背面也算進去，鏡頭落在樹冠裡才判斷得出來
    const sides = new Map();
    for (const o of solid) for (const m of [o.material].flat()) if (m && !sides.has(m)) { sides.set(m, m.side); m.side = THREE.DoubleSide; }
    const first = (from, d, far) => { ray.set(from, d); ray.far = far; let m = far; for (const o of solid) { ray.far = m; const h = ray.intersectObject(o, false)[0]; if (h) m = Math.min(m, h.distance); } return m; };
    const score = (c) => {
      const L = c.distanceTo(T);
      dir.copy(T).sub(c).normalize();
      side.crossVectors(dir, up).normalize();
      let s = Math.min(1, first(c, dir, L) / Math.max(1, L - Math.min(2.4, L * 0.16))) * 2;
      for (const [a, b] of [[-0.28, 0], [0.28, 0], [0, 0.3], [0, -0.3]]) s += Math.min(1, first(c, dir.clone().addScaledVector(side, a).addScaledVector(up, b).normalize(), 5) / Math.min(4.5, L * 0.55)) * 0.5;
      return s;
    };
    const base = new THREE.Spherical().setFromVector3(C.clone().sub(T)), s = new THREE.Spherical(), c = C.clone();
    let best = score(C), keep = C.clone();
    for (const [k, phi, th] of [[0.8, 0, 0], [0.65, 0, 0], [0.9, -0.2, 0], [0.8, -0.1, 0.35], [0.8, -0.1, -0.35], [0.65, -0.2, 0.7], [0.65, -0.2, -0.7], [0.5, -0.1, 0], [0.7, -0.45, 0], [0.7, -0.3, 1.2], [0.7, -0.3, -1.2]]) {
      if (best > 3.7) break;
      s.set(base.radius * k, clamp(base.phi + phi, 0.25, 1.52), base.theta + th);
      c.setFromSpherical(s).add(T);
      this._above(c);
      const v = score(c);
      if (v > best + 0.15) { best = v; keep.copy(c); }
    }
    C.copy(keep);
    sides.forEach((v, m) => { m.side = v; });
  }
  flyTo(cam, target, duration = 1.7, done = null) {
    this.stopFlight();
    const k = this._fit(), T = new THREE.Vector3(...target), C = new THREE.Vector3(...cam).sub(T).multiplyScalar(k).add(T);
    this._above(C);
    if (this.currentWorld?.type === 'park') this._openView(T, C);
    this.focusPoint = T.clone();
    if (this.directCut) {
      this.camera.position.copy(C);
      this.controls.target.copy(T);
      this.controls.update();
      done?.();
      return;
    }
    // 以球座標補間，鏡頭沿弧線移動而不會穿越山體
    const from = this.controls.target.clone(), s0 = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(from)), s1 = new THREE.Spherical().setFromVector3(C.clone().sub(T));
    let dth = s1.theta - s0.theta;
    dth = Math.atan2(Math.sin(dth), Math.cos(dth));
    const far = from.distanceTo(T), o = { k: 0 }, s = new THREE.Spherical();
    this.flight = gsap.to(o, {
      k: 1, duration: duration + Math.min(0.9, far * 0.03), ease: 'power2.inOut',
      onUpdate: () => {
        const q = o.k;
        this.controls.target.lerpVectors(from, T, q);
        s.set(s0.radius + (s1.radius - s0.radius) * q + Math.sin(q * Math.PI) * far * 0.22, s0.phi + (s1.phi - s0.phi) * q, s0.theta + dth * q);
        this.camera.position.setFromSpherical(s).add(this.controls.target);
      },
      onComplete: () => { this.flight = null; done?.(); }
    });
  }
  stopFlight() {
    this.flight?.kill();
    this.flight = null;
  }
  _above(p) {
    const w = this.currentWorld;
    if (!w?.heightAt || Math.abs(p.x) > w.half || Math.abs(p.z) > w.half) { p.y = Math.max(p.y, 0.6); return; }
    p.y = Math.max(p.y, w.heightAt(p.x, p.z) + 0.75, (w.waterY ?? -9) + 0.5);
  }
  spin(dt = 0, dp = 0) {
    const o = this.camera.position.clone().sub(this.controls.target), s = new THREE.Spherical().setFromVector3(o);
    s.theta += dt;
    s.phi = clamp(s.phi + dp, 0.12, Math.PI * 0.48);
    this.camera.position.setFromSpherical(s).add(this.controls.target);
  }
  zoom(f) {
    this.stopFlight();
    const o = this.camera.position.clone().sub(this.controls.target);
    o.setLength(clamp(o.length() * f, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(o);
  }
  /** 面板遮住的邊距；畫面中心會移到剩餘區域的正中央 */
  setInsets(i) {
    Object.assign(this.insets, i);
    this.resize();
  }
  resize() {
    this.width = this.container.clientWidth || innerWidth;
    this.height = this.container.clientHeight || innerHeight;
    const { width: w, height: h, insets: I } = this;
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, (I.right - I.left) / 2, (I.bottom - I.top) / 2, w, h);
    this.renderer.setSize(w, h);
    this._layoutAt = 0;
  }

  // ==================== 每幀 ====================
  _quality(dt) {
    // 每 2 秒依平均幀時調整解析度，舊手機也能順暢
    const q = this._slow;
    if (document.hidden || dt > 0.3 || this._frames < 40) { q.t = q.n = 0; return; }
    q.t += dt;
    if (++q.n < 20 || q.t < 2) return;
    const ms = (q.t / q.n) * 1000;
    q.t = q.n = 0;
    let r = this.ratio;
    if (ms > 30) r = Math.max(0.75, r * 0.82);
    else if (ms < 18 && r < this.maxRatio && !this._cut) r = Math.min(this.maxRatio, r * 1.15);
    if (ms > 30) this._cut = true; // 降過一次就不再往上跳，避免來回閃動
    if (Math.abs(r - this.ratio) > 0.02) {
      this.ratio = r;
      this.renderer.setPixelRatio(r);
    }
  }
  tick(dt, t, raw = dt) {
    this._frames++;
    this._quality(raw);
    if (this.autoOrbit && !this.flight) this.spin(dt * 0.16, 0);
    this.currentWorld?.update(dt, t, this.camera);
    if (!this.flight) this.controls.update();
    this._above(this.camera.position);
    if (this.flight) this.camera.lookAt(this.controls.target);
    this.dome.position.copy(this.camera.position);
    this.stars.position.copy(this.camera.position);
    if (this._envDirty && performance.now() - (this._envAt || 0) > 220) this._env();
    if (this._frames % 2 || this._frames < 4) this.renderer.shadowMap.needsUpdate = true;
    this._syncLabels(performance.now());
    this.renderer.render(this.scene, this.camera);
  }
}
