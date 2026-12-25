// 共用 3D 工具：雜訊、材質、水面、樹木、人物、動物、船隻與建築構件
import * as THREE from 'three';

// ---------- 雜訊 ----------
const hash2 = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, oct = 4) => {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) {
    s += noise2(x, y) * a;
    t += a;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
    a *= 0.5;
  }
  return s / t;
};
/** 固定種子的亂數，讓每次進場的擺設一致 */
export function rng(seed = 1) {
  let s = seed * 16807 % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

export const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...o });

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

export function mesh(geo, material, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = shadow;
  return m;
}
export const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
export const cyl = (rt, rb, h, m, x, y, z, seg = 12) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);
export const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const b = mesh(new THREE.SphereGeometry(r, 14, 10), m, x, y, z);
  b.scale.set(sx, sy, sz);
  return b;
};
/** 兩點之間的桿件（欄杆、纜索、支架） */
export function rod(a, b, r, m) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const o = mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 6), m);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize());
  return o;
}
export const group = (...c) => {
  const g = new THREE.Group();
  if (c.length) g.add(...c);
  return g;
};

/** 不規則岩塊 */
export function rock(r, m, seed = 1, detail = 3, rough = 0.35) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
    const k = 1 + (fbm(x * 1.7 + seed * 3.1 + y, z * 1.7 + y * 1.3 + seed, 4) - 0.5) * 2 * rough;
    p.setXYZ(i, x * r * k, y * r * k, z * r * k);
  }
  g.computeVertexNormals();
  return mesh(g, m);
}

// ---------- 屋頂與建築 ----------
/** 雙坡屋頂；lift 為兩端起翹高度（閩南燕尾、宮殿飛簷），curve 為屋面凹曲 */
export function gableRoof(w, d, h, m, { lift = 0, curve = 0.15, ridge = null } = {}) {
  const nx = 16, nz = 10;
  const g = new THREE.PlaneGeometry(1, 1, nx, nz);
  const p = g.attributes.position, uv = g.attributes.uv;
  const yAt = (u, s) => h * (1 - Math.abs(s)) - h * curve * Math.sin(Math.abs(s) * Math.PI) + lift * Math.pow(Math.abs(u), 5);
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, s = p.getY(i) * 2;
    p.setXYZ(i, (u * w) / 2, yAt(u, s), (-s * d) / 2);
    uv.setXY(i, ((u + 1) / 2) * w * 2, s * d);
  }
  g.computeVertexNormals();
  const mm = m.clone();
  mm.side = THREE.DoubleSide;
  const out = group(mesh(g, mm));
  if (ridge) {
    const pts = [];
    for (let i = 0; i <= 14; i++) {
      const u = (i / 14) * 2 - 1;
      pts.push(new THREE.Vector3((u * w) / 2 * 1.03, yAt(u, 0) + 0.04 + lift * 0.35 * Math.pow(Math.abs(u), 7), 0));
    }
    out.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.055, 6), ridge));
  }
  return out;
}
/** 四坡（攢尖／廡殿）屋頂，四角起翹 */
export function hipRoof(w, d, h, m, lift = 0.18, top = 0.12) {
  const n = 14;
  const g = new THREE.PlaneGeometry(2, 2, n, n);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    const r = Math.max(Math.abs(u), Math.abs(v));
    const k = Math.max(0, (r - top) / (1 - top));
    p.setXYZ(i, (u * w) / 2, h * Math.pow(1 - k, 1.35) + lift * Math.pow(Math.abs(u * v), 3), (-v * d) / 2);
  }
  g.computeVertexNormals();
  const mm = m.clone();
  mm.side = THREE.DoubleSide;
  return mesh(g, mm);
}

/** 有窗戶的牆面材質；夜間窗戶發光（回傳材質掛在 night 清單） */
export function windowWall({ base = '#e7e2d6', glass = '#5b7688', cols = 4, rows = 2, arch = false, brick = false, door = false }) {
  const W = 256, H = 256;
  const cell = (ctx, fn) => {
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const cw = W / cols, ch = H / rows;
        const x = c * cw + cw * 0.24, y = r * ch + ch * 0.24, w = cw * 0.52, h = ch * 0.5;
        const isDoor = door && r === rows - 1 && c === Math.floor(cols / 2);
        fn(x, isDoor ? y - ch * 0.02 : y, w, isDoor ? ch * 0.8 : h, isDoor);
      }
  };
  const path = (ctx, x, y, w, h) => {
    ctx.beginPath();
    if (arch) {
      ctx.moveTo(x, y + h + H * 0.06);
      ctx.lineTo(x, y + w / 2);
      ctx.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
      ctx.lineTo(x + w, y + h + H * 0.06);
    } else ctx.rect(x, y, w, h);
    ctx.closePath();
  };
  const map = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    if (brick) {
      ctx.strokeStyle = 'rgba(255,235,215,.28)';
      for (let y = 0; y < H; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        for (let x = (y / 8) % 2 ? 0 : 10; x < W; x += 20) {
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + 8);
        }
        ctx.stroke();
      }
    }
    cell(ctx, (x, y, w, h, isDoor) => {
      ctx.fillStyle = isDoor ? '#5a3a22' : glass;
      path(ctx, x, y, w, h);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(255,255,255,.75)';
      ctx.stroke();
      if (!arch && !isDoor) {
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + w / 2, y);
        ctx.lineTo(x + w / 2, y + h);
        ctx.stroke();
      }
    });
  });
  const emissiveMap = canvasTex(W, H, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffcf7a';
    cell(ctx, (x, y, w, h, isDoor) => {
      if (isDoor) return;
      path(ctx, x, y, w, h);
      ctx.fill();
    });
  });
  return new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.8 });
}

/** 文字牌面 */
export function signTex(lines, { w = 512, h = 256, bg = '#6b4423', fg = '#fff8e1', size = 72, vertical = false, border = true } = {}) {
  return canvasTex(w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    if (border) {
      ctx.strokeStyle = fg;
      ctx.lineWidth = 6;
      ctx.strokeRect(12, 12, w - 24, h - 24);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${size}px "Noto Serif TC","Noto Sans TC",serif`;
    if (vertical) {
      const cs = [...lines[0]];
      cs.forEach((c, i) => ctx.fillText(c, w / 2, (h * (i + 0.7)) / (cs.length + 0.4)));
    } else lines.forEach((l, i) => {
      if (i) ctx.font = `600 ${size * 0.55}px "Noto Sans TC",sans-serif`;
      ctx.fillText(l, w / 2, (h * (i + 1)) / (lines.length + 1), w - 50);
    });
  });
}
export function signBoard(lines, w, h, opt = {}) {
  const wood = mat('#5b3b22');
  const face = new THREE.MeshStandardMaterial({ map: signTex(lines, { w: Math.round((256 * w) / h), h: 256, ...opt }), roughness: 0.7 });
  const post = h + 0.55;
  return group(
    box(0.09, post, 0.09, wood, -w / 2, post / 2, 0),
    box(0.09, post, 0.09, wood, w / 2, post / 2, 0),
    mesh(new THREE.BoxGeometry(w, h, 0.08), [wood, wood, wood, wood, face, face], 0, post - h / 2, 0)
  );
}

// ---------- 粒子貼圖：雲、霧、蒸氣 ----------
let puffTex = null;
export function softTexture() {
  if (puffTex) return puffTex;
  puffTex = canvasTex(128, 128, (ctx) => {
    const r = rng(7);
    for (let i = 0; i < 26; i++) {
      const a = r() * 6.28, d = r() * 26, R = 16 + r() * 20;
      const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.8;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(255,255,255,.3)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }
  });
  puffTex.userData = { shared: true };
  return puffTex;
}
/** 雲霧亮度：夜間壓暗 */
export const puffLight = { v: 1 };
export function puffSprite(opacity = 0.8, color = '#ffffff') {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color, transparent: true, opacity, depthWrite: false }));
  s.material.rotation = Math.random() * 6.28;
  // 靠近鏡頭時淡出，避免雲霧整片蓋住畫面
  const day = new THREE.Color(color);
  s.onBeforeRender = (r, sc, cam) => { s.material.color.copy(day).multiplyScalar(puffLight.v); s.material.opacity *= Math.min(1, Math.max(0, (cam.position.distanceTo(s.position) - 5) / 9)); };
  return s;
}
/** 飄動雲霧帶：回傳 {group, set(opacity), update} */
export function cloudBank(list, base = 0.55) {
  const g = group();
  const items = list.map(([x, y, z, s], i) => {
    const p = puffSprite(base);
    p.position.set(x, y, z);
    p.scale.set(s * 1.7, s, 1);
    g.add(p);
    return { p, x, y, i };
  });
  let k = 1;
  return {
    group: g,
    set(v) { k = v; },
    update(t) {
      for (const c of items) {
        c.p.position.x = c.x + Math.sin(t * 0.12 + c.i * 1.7) * 1.8;
        c.p.position.y = c.y + Math.sin(t * 0.21 + c.i) * 0.18;
        c.p.material.opacity = Math.min(0.95, base * k * (0.8 + 0.2 * Math.sin(t * 0.3 + c.i * 2.2)));
        c.p.visible = c.p.material.opacity > 0.03;
      }
    }
  };
}
/** 持續上升的粒子（噴氣、炊煙、水霧） */
export function plume(n, { x, y, z, spread = 0.5, rise = 5, size = 1, drift = 1, color = '#ffffff', opacity = 0.5, speed = 0.3 }) {
  const g = group();
  const r = rng(n + 3);
  const items = Array.from({ length: n }, (_, i) => {
    const p = puffSprite(0, color);
    g.add(p);
    return { p, k: i / n, ox: (r() - 0.5) * 2 * spread, oz: (r() - 0.5) * 2 * spread };
  });
  return {
    group: g,
    update(dt, t, power = 1) {
      g.visible = power > 0.03;
      for (const c of items) {
        c.k = (c.k + dt * speed * (0.5 + power * 0.5)) % 1;
        const k = c.k;
        c.p.position.set(x + c.ox * (1 + k) + k * k * drift, y + k * rise * (0.5 + power * 0.5), z + c.oz * (1 + k) + Math.sin(t + c.ox * 9) * 0.2 * k);
        c.p.scale.setScalar(size * (0.5 + k * 2.4));
        c.p.material.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI) * opacity * Math.min(1.4, power);
      }
    }
  };
}

// ---------- 水面 ----------
/** 依地形深淺變色、岸邊有浪花的水面。heightTex：R 為世界高度；size 為涵蓋邊長 [x, z] */
export function makeWater({ size = [42, 42], seg = 96, heightTex = null, texSize = size, texOffset = [0, 0], shallow = '#3fd0c9', deep = '#0b5f8f', amp = 1, clarity = 1.6, opacity = 0.92 }) {
  const geo = new THREE.PlaneGeometry(size[0], size[1], seg, seg);
  geo.rotateX(-Math.PI / 2);
  const u = {
    uT: { value: 0 }, uAmp: { value: amp }, uH: { value: heightTex }, uHas: { value: heightTex ? 1 : 0 },
    uTex: { value: new THREE.Vector4(texSize[0], texSize[1], texOffset[0], texOffset[1]) },
    uShallow: { value: new THREE.Color(shallow) }, uDeep: { value: new THREE.Color(deep) }, uClar: { value: clarity }
  };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.13, metalness: 0.05, transparent: true, opacity });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    const wave = `
      uniform float uT,uAmp;
      float wv(vec2 p){return (sin(p.x*.55+uT*1.5)+sin(p.y*.48+uT*1.2+1.)+sin((p.x+p.y)*.9+uT*2.1)*.5)*.045*uAmp;}`;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${wave}\nvarying vec3 vWp;`)
      .replace('#include <beginnormal_vertex>', `
        vec2 wp0=(modelMatrix*vec4(position,1.)).xz; float e=.2;
        vec3 objectNormal=normalize(vec3(wv(wp0-vec2(e,0.))-wv(wp0+vec2(e,0.)),2.*e,wv(wp0-vec2(0.,e))-wv(wp0+vec2(0.,e))));`)
      .replace('#include <begin_vertex>', `vec3 transformed=position; transformed.y+=wv(wp0); vWp=(modelMatrix*vec4(transformed,1.)).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uT,uHas,uClar,uAmp; uniform sampler2D uH; uniform vec4 uTex; uniform vec3 uShallow,uDeep; varying vec3 vWp;
        float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
        float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
        float foamV=0.;`)
      .replace('#include <color_fragment>', `
        float dep=3.;
        if(uHas>.5){vec2 q=(vWp.xz-uTex.zw)/uTex.xy+.5; if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.) dep=vWp.y-texture2D(uH,q).r;}
        float k=1.-exp(-max(dep,0.)*uClar);
        diffuseColor.rgb=mix(uShallow,uDeep,k);
        float nn=n1(vWp.xz*2.3+uT*.25)+n1(vWp.xz*5.1-uT*.3)*.5;
        float band=smoothstep(.34,.0,dep-.05-.07*sin(uT*1.1+nn*3.));
        foamV=clamp(band*smoothstep(.55,1.,nn),0.,1.)*min(1.,.4+uAmp*.6);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),foamV);
        diffuseColor.a=mix(opacity*mix(.5,1.,k),.95,foamV);`)
      .replace('#include <normal_fragment_maps>', `
        vec2 rp=vWp.xz*3.; float re=.12;
        float r0=n1(rp+uT*.6)+n1(rp*1.9-uT*.5);
        vec2 rg=vec2(n1(rp+vec2(re,0.)+uT*.6)+n1((rp+vec2(re,0.))*1.9-uT*.5)-r0,n1(rp+vec2(0.,re)+uT*.6)+n1((rp+vec2(0.,re))*1.9-uT*.5)-r0);
        normal=normalize(normal+(viewMatrix*vec4(-rg.x,0.,-rg.y,0.)).xyz*.45*min(1.3,.4+uAmp*.5));`);
  };
  const w = new THREE.Mesh(geo, m);
  w.receiveShadow = true;
  w.renderOrder = 1;
  return { mesh: w, uniforms: u };
}

/** 以高度函式產生 R32F 高度貼圖（供水面判斷深淺） */
export function heightTexture(fn, n, size) {
  const d = new Float32Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) d[j * n + i] = fn(((i + 0.5) / n - 0.5) * size, ((j + 0.5) / n - 0.5) * size);
  const half = new Uint16Array(n * n);
  for (let i = 0; i < d.length; i++) half[i] = THREE.DataUtils.toHalfFloat(d[i]);
  const t = new THREE.DataTexture(half, n, n, THREE.RedFormat, THREE.HalfFloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/** 瀑布／急流：向下流動的半透明布幕 */
export function waterfall(points, width, segs = 24) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.PlaneGeometry(1, 1, 4, segs);
  const p = g.attributes.position;
  const side = new THREE.Vector3(points.at(-1)[2] - points[0][2], 0, points[0][0] - points.at(-1)[0]);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  for (let i = 0; i < p.count; i++) {
    const v = 0.5 - p.getY(i), a = p.getX(i);
    const q = c.getPoint(v).addScaledVector(side, a * width * (0.7 + v * 0.6));
    p.setXYZ(i, q.x, q.y, q.z);
  }
  g.computeVertexNormals();
  const u = { uT: { value: 0 }, uF: { value: 1 } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float uT,uF;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float s=n(vec2(v.x*16.,v.y*5.+uT*2.6))*.6+n(vec2(v.x*34.,v.y*11.+uT*4.2))*.4;
        float e=smoothstep(0.,.18,v.x)*smoothstep(1.,.82,v.x);
        gl_FragColor=vec4(mix(vec3(.62,.82,.88),vec3(1.),s),e*(.35+s*.65)*clamp(uF,.15,1.));}`
  });
  const o = new THREE.Mesh(g, m);
  o.renderOrder = 2;
  return { mesh: o, uniforms: u };
}

// ---------- 植栽（實例化） ----------
const windU = { value: 0 };
export const setWindTime = (t) => { windU.value = t; };
function leafMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, ...o });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = windU;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `vec3 transformed=position;
        #ifdef USE_INSTANCING
        float ph=instanceMatrix[3][0]*.7+instanceMatrix[3][2]*.5; float sw=max(0.,position.y)*.035;
        transformed.x+=sin(uWind*1.6+ph)*sw; transformed.z+=cos(uWind*1.3+ph)*sw;
        #endif`);
  };
  return m;
}
function mergeGeos(list) {
  // 只合併 position / normal，足夠給純色植栽使用
  let n = 0;
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  parts.forEach((g) => (n += g.attributes.position.count));
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  let o = 0;
  for (const g of parts) {
    P.set(g.attributes.position.array, o);
    N.set(g.attributes.normal.array, o);
    o += g.attributes.position.array.length;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return out;
}
const lump = (r, x, y, z, seed, sy = 0.85) => {
  const g = new THREE.IcosahedronGeometry(r, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.86 + 0.28 * hash2(Math.round(p.getX(i) * 50) + seed, Math.round(p.getY(i) * 50 + p.getZ(i) * 91));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * sy, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g.translate(x, y, z);
};
const SPECIES = {
  broadleaf: { trunk: [0.06, 0.1, 0.8, '#5d4632'], colors: ['#3f7f3d', '#4f8f42', '#2f6b38', '#6a9a45'],
    crown: () => mergeGeos([lump(0.5, 0, 1.05, 0, 1), lump(0.36, 0.34, 0.9, 0.1, 2), lump(0.36, -0.3, 0.95, -0.16, 3), lump(0.3, 0.02, 1.38, 0.08, 4)]) },
  pine: { trunk: [0.05, 0.1, 1.1, '#4a382c'], colors: ['#1f4f3a', '#2a5c40', '#17402f', '#356548'],
    crown: () => mergeGeos([[0.62, 0.9, 0.85], [0.52, 0.85, 1.3], [0.4, 0.75, 1.75], [0.25, 0.65, 2.15]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 8).translate(0, y, 0))) },
  mangrove: { trunk: [0.05, 0.09, 0.6, '#6b5140'], colors: ['#3d7a3a', '#4c8a3f', '#2f6a37'],
    crown: () => mergeGeos([lump(0.55, 0, 0.85, 0, 5, 0.7), lump(0.42, 0.38, 0.75, 0, 6, 0.7), lump(0.42, -0.36, 0.78, 0.1, 7, 0.7),
      ...[0, 1, 2, 3, 4].map((i) => new THREE.CylinderGeometry(0.018, 0.018, 0.55, 4).rotateZ(0.5).rotateY(i * 1.26).translate(Math.cos(-i * 1.26) * 0.17, 0.2, Math.sin(-i * 1.26) * 0.17))]) },
  palm: { trunk: [0.045, 0.075, 1.7, '#8a7358'], colors: ['#5f9c43', '#4c8b3f', '#76aa4d'],
    crown: () => mergeGeos(Array.from({ length: 9 }, (_, i) => {
      const g = new THREE.PlaneGeometry(0.2, 0.95, 1, 4).rotateX(-Math.PI / 2).translate(0, 0, 0.48);
      const p = g.attributes.position;
      for (let k = 0; k < p.count; k++) p.setY(k, 1.72 + 0.16 * p.getZ(k) - 0.55 * p.getZ(k) ** 2 - Math.abs(p.getX(k)) * 0.4);
      g.computeVertexNormals();
      return g.rotateY((i / 9) * 6.283);
    })) },
  shrub: { trunk: null, colors: ['#5b8f43', '#4a7f3e', '#7a9d4c'], crown: () => mergeGeos([lump(0.34, 0, 0.16, 0, 8, 0.6), lump(0.24, 0.26, 0.12, 0.08, 9, 0.6)]) },
  grass: { trunk: null, colors: ['#b8a55a', '#a9a457', '#8fa04e', '#cbb873'],
    crown: () => mergeGeos(Array.from({ length: 5 }, (_, i) => new THREE.ConeGeometry(0.035, 0.6, 3).translate(0, 0.3, 0).rotateX(0.28).rotateY(i * 1.26))) }
};
/** 種植一批植物。spots: [[x, y, z, scale]] */
export function plant(species, spots, seed = 1) {
  const S = SPECIES[species];
  const g = group();
  if (!spots.length) return g;
  const r = rng(seed + 11);
  const crown = new THREE.InstancedMesh(S.crown(), leafMat({ side: species === 'palm' ? THREE.DoubleSide : THREE.FrontSide }), spots.length);
  const trunk = S.trunk && new THREE.InstancedMesh(new THREE.CylinderGeometry(S.trunk[0], S.trunk[1], S.trunk[2], 6).translate(0, S.trunk[2] / 2 - 0.05, 0), mat(S.trunk[3], { roughness: 0.95 }), spots.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, y, z, s = 1], i) => {
    o.position.set(x, y - 0.03, z);
    o.rotation.y = r() * 6.28;
    o.scale.set(s, s * (0.88 + r() * 0.3), s);
    o.updateMatrix();
    crown.setMatrixAt(i, o.matrix);
    trunk?.setMatrixAt(i, o.matrix);
    crown.setColorAt(i, c.set(S.colors[Math.floor(r() * S.colors.length)]).multiplyScalar(0.88 + r() * 0.24));
  });
  crown.castShadow = species !== 'grass';
  crown.receiveShadow = true;
  g.add(crown);
  if (trunk) {
    trunk.castShadow = true;
    g.add(trunk);
  }
  return g;
}
/** 相同小物件的實例化（石塊、花、蚵架…） */
export function instances(geo, m, transforms) {
  const im = new THREE.InstancedMesh(geo, m, transforms.length);
  const o = new THREE.Object3D();
  transforms.forEach(({ p, r = [0, 0, 0], s = 1 }, i) => {
    o.position.set(...p);
    o.rotation.set(...r);
    Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s);
    o.updateMatrix();
    im.setMatrixAt(i, o.matrix);
  });
  im.castShadow = im.receiveShadow = true;
  return im;
}

// ---------- 人物 ----------
const SKIN = ['#e8b98f', '#d9a57c', '#c98f66'];
export function person({ shirt = '#2f7fb5', pants = '#2b3442', hat = '#e8d27a', pack = '#4a5a3a', skin = 0, scale = 1, hatStyle = 'brim' } = {}) {
  const g = group();
  const M = { s: mat(shirt), p: mat(pants), k: mat(SKIN[skin % 3], { roughness: 0.6 }), h: mat(hat), b: mat(pack), d: mat('#2a211c') };
  const limb = (m, r, len, x, y, end) => {
    const p = group();
    p.position.set(x, y, 0);
    p.add(mesh(new THREE.CapsuleGeometry(r, len, 3, 8), m, 0, -len / 2, 0), end);
    return p;
  };
  const legL = limb(M.p, 0.085, 0.52, -0.105, 0.72, box(0.13, 0.09, 0.25, M.d, 0, -0.66, 0.05));
  const legR = limb(M.p, 0.085, 0.52, 0.105, 0.72, box(0.13, 0.09, 0.25, M.d, 0, -0.66, 0.05));
  const torso = mesh(new THREE.CapsuleGeometry(0.2, 0.4, 4, 12), M.s, 0, 1.03, 0);
  torso.scale.z = 0.72;
  const armL = limb(M.s, 0.06, 0.42, -0.265, 1.28, ball(0.065, M.k, 0, -0.5, 0));
  const armR = limb(M.s, 0.06, 0.42, 0.265, 1.28, ball(0.065, M.k, 0, -0.5, 0));
  const head = group(ball(0.165, M.k, 0, 0, 0, 0.92, 1.08, 0.96), ball(0.172, M.d, 0, 0.035, -0.022, 0.95, 1, 0.95));
  head.position.y = 1.6;
  for (const x of [-0.058, 0.058]) head.add(ball(0.018, M.d, x, 0.01, 0.155));
  head.add(ball(0.022, M.k, 0, -0.03, 0.165));
  if (hatStyle === 'cone') head.add(mesh(new THREE.ConeGeometry(0.33, 0.2, 18), M.h, 0, 0.19, 0));
  else if (hatStyle === 'helmet') head.add(ball(0.195, M.h, 0, 0.055, -0.01, 1, 0.9, 1.05));
  else {
    head.add(cyl(0.29, 0.3, 0.025, M.h, 0, 0.1, 0, 20), ball(0.175, M.h, 0, 0.1, 0, 1, 0.75, 1));
  }
  g.add(legL, legR, torso, armL, armR, head);
  if (pack) g.add(mesh(new THREE.CapsuleGeometry(0.14, 0.24, 3, 8), M.b, 0, 1.08, -0.22));
  g.scale.setScalar(scale);
  return {
    group: g, head, armL, armR,
    pose(t, walk = 0, wave = 0) {
      const s = Math.sin(t * 7) * 0.55 * walk;
      legL.rotation.x = s;
      legR.rotation.x = -s;
      armL.rotation.x = -s * 0.8;
      armR.rotation.x = wave ? 0 : s * 0.8;
      armL.rotation.z = -0.1;
      armR.rotation.z = wave ? 2.55 + Math.sin(t * 8) * 0.32 : 0.1;
      torso.position.y = 1.03 + Math.sin(t * 1.8) * 0.006 + Math.abs(s) * 0.03;
      head.rotation.y = walk ? 0 : Math.sin(t * 0.6) * 0.25;
    }
  };
}

// ---------- 四足動物 ----------
/** size 為肩高；回傳 {group, step(t, speed)} */
export function quadruped({ color, belly, size = 0.6, len = 1.5, girth = 0.42, neck = 0.35, neckUp = 0.9, headLen = 0.32, tail = 0.2, legR = 0.055, ears = 0.09, horns = null, spots = null, muzzle } = {}) {
  const g = group();
  const m = mat(color, { roughness: 0.9 }), mb = belly ? mat(belly) : m, dk = mat('#1c1713');
  const bodyY = 1 - girth / 2;
  g.add(mesh(new THREE.CapsuleGeometry(girth / 2, len - girth, 5, 12).rotateX(Math.PI / 2), m, 0, bodyY, 0));
  if (belly) g.add(mesh(new THREE.CapsuleGeometry(girth / 2 - 0.02, len - girth - 0.08, 4, 10).rotateX(Math.PI / 2), mb, 0, bodyY - 0.045, 0));
  const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sz]) => {
    const p = group();
    p.position.set(sx * girth * 0.3, bodyY - girth * 0.2, sz * (len / 2 - girth * 0.55));
    const L = bodyY - girth * 0.2;
    p.add(cyl(legR * 1.25, legR * 0.8, L, m, 0, -L / 2, 0, 7), box(legR * 2, 0.05, legR * 2.4, dk, 0, -L + 0.025, 0.01));
    g.add(p);
    return p;
  });
  const nk = group();
  nk.position.set(0, bodyY + girth * 0.18, len / 2 - girth * 0.35);
  const nx = Math.cos(neckUp) * neck, ny = Math.sin(neckUp) * neck;
  nk.add(rod([0, 0, 0], [0, ny, nx], girth * 0.26, m));
  const head = group(ball(headLen * 0.42, m, 0, 0, 0, 0.8, 0.85, 1.1), ball(headLen * 0.28, muzzle ? mat(muzzle) : m, 0, -0.03, headLen * 0.45, 0.8, 0.75, 1.25), ball(headLen * 0.09, dk, 0, -0.01, headLen * 0.8));
  head.position.set(0, ny + 0.03, nx + headLen * 0.2);
  for (const s of [-1, 1]) {
    head.add(ball(headLen * 0.07, dk, s * headLen * 0.28, headLen * 0.12, headLen * 0.26));
    const e = ball(ears, m, s * headLen * 0.34, headLen * 0.36, -headLen * 0.1, 0.45, 1, 0.3);
    e.rotation.z = -s * 0.5;
    head.add(e);
  }
  horns?.(head, headLen);
  nk.add(head);
  g.add(nk);
  if (tail) {
    const tl = rod([0, bodyY + girth * 0.15, -len / 2 + 0.05], [0, bodyY + girth * 0.15 - tail * 0.8, -len / 2 - tail * 0.4], legR * 0.55, m);
    g.add(tl);
  }
  if (spots) {
    const r = rng(5), T = [];
    for (let i = 0; i < 34; i++) {
      const a = (r() - 0.5) * 2.3 + (i % 2 ? Math.PI / 2 : -Math.PI / 2), R = girth / 2 + 0.002;
      T.push({ p: [Math.sin(a) * R, bodyY + Math.cos(a) * R, (r() - 0.5) * (len - girth) * 1.05], s: 0.7 + r() * 0.5 });
    }
    g.add(instances(new THREE.SphereGeometry(0.028, 6, 5), mat(spots), T));
  }
  g.scale.setScalar(size);
  return {
    group: g, head, neck: nk,
    step(t, v = 1, graze = 0) {
      legs.forEach((l, i) => (l.rotation.x = Math.sin(t * 6 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 * v));
      nk.rotation.x = graze ? graze + Math.sin(t * 2.4) * 0.07 : Math.sin(t * 3) * 0.05;
    }
  };
}

// ---------- 鳥類 ----------
export function bird({ color = '#ffffff', wing = color, beak = '#e0a030', span = 0.9, body = 0.2 } = {}) {
  const m = mat(color), w = mat(wing, { side: THREE.DoubleSide });
  const g = group(ball(body * 0.5, m, 0, 0, 0, 0.75, 0.75, 1.9), ball(body * 0.3, m, 0, body * 0.12, body * 1.05));
  const bk = mesh(new THREE.ConeGeometry(body * 0.09, body * 0.5, 5).rotateX(Math.PI / 2), mat(beak), 0, body * 0.1, body * 1.45);
  g.add(bk);
  const mk = (s) => {
    const geo = new THREE.BufferGeometry();
    const h = span / 2, c = body * 0.95;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, c * 0.5, 0, 0, -c * 0.6, s * h * 0.55, 0, -c * 0.45, 0, 0, c * 0.5, s * h * 0.55, 0, -c * 0.45, s * h * 0.55, 0, c * 0.45, s * h * 0.55, 0, c * 0.45, s * h * 0.55, 0, -c * 0.45, s * h, 0, -c * 0.6], 3));
    geo.computeVertexNormals();
    const o = mesh(geo, w);
    g.add(o);
    return o;
  };
  const L = mk(-1), R = mk(1);
  const tl = mesh(new THREE.ConeGeometry(body * 0.3, body * 0.9, 4).rotateX(Math.PI / 2), m, 0, 0, -body * 1.2);
  tl.scale.y = 0.25;
  g.add(tl);
  return { group: g, flap(t, k = 1) { const a = Math.sin(t) * 0.6 * k + 0.12; L.rotation.z = -a; R.rotation.z = a; } };
}
/** 一群沿圓周飛行的鳥 */
export function flock(n, opt, { cx, cy, cz, r = 4, speed = 0.4, spread = 1.2, vee = false, flap = 9, glide = false }) {
  const g = group();
  const rd = rng(n + 5);
  const bs = Array.from({ length: n }, (_, i) => {
    const b = bird(opt);
    g.add(b.group);
    const k = i - (n - 1) / 2;
    return { b, off: vee ? Math.abs(k) * 0.085 : rd() * 6.28, dr: vee ? k * 0.5 : (rd() - 0.5) * 2 * spread, dy: vee ? 0 : (rd() - 0.5) * 1.6 * spread, ph: rd() * 6 };
  });
  let a = 0;
  return {
    group: g,
    update(dt, t, k = 1) {
      a += dt * speed * k;
      const s = Math.sign(speed);
      for (const o of bs) {
        const q = a - o.off * s;
        o.b.group.position.set(cx + Math.cos(q) * (r + o.dr), cy + o.dy + Math.sin(t * 0.8 + o.ph) * 0.25, cz + Math.sin(q) * (r + o.dr));
        o.b.group.rotation.y = -q + (s > 0 ? 0 : Math.PI);
        o.b.group.rotation.z = -0.22 * s;
        o.b.flap(t * flap + o.ph, glide ? 0.12 : 1);
      }
    }
  };
}

// ---------- 魚 ----------
export function fish({ color, belly = color, len = 0.5, h = 0.28, w = 0.2, dorsal = 0.3, stripe }) {
  const m = mat(color, { roughness: 0.35 });
  const g = group(ball(0.5, m, 0, 0, 0, w, h, 1), ball(0.5, mat(belly, { roughness: 0.35 }), 0, -0.025, 0.02, w * 0.9, h * 0.85, 0.94));
  if (stripe) g.add(ball(0.5, mat(stripe, { roughness: 0.4 }), 0, 0.012, 0, w * 1.03, h * 0.2, 0.9));
  const fin = (geo, x, y, z) => mesh(geo, m, x, y, z);
  const d = fin(new THREE.ConeGeometry(0.09, dorsal, 3), 0, h * 0.5 + dorsal * 0.25, 0);
  d.scale.x = 0.2;
  d.rotation.x = -0.4;
  const tail = group();
  tail.position.z = -0.46;
  const tf = fin(new THREE.ConeGeometry(0.17, 0.26, 3), 0, 0, -0.1);
  tf.rotation.x = Math.PI / 2;
  tf.scale.x = 0.18;
  tail.add(tf);
  const pec = [-1, 1].map((s) => {
    const p = fin(new THREE.ConeGeometry(0.06, 0.22, 3), s * w * 0.55, -0.05, 0.16);
    p.rotation.set(0.5, 0, s * 1.9);
    p.scale.z = 0.25;
    return p;
  });
  g.add(d, tail, ...pec);
  g.scale.setScalar(len);
  return { group: g, swim(t, k = 1) { tail.rotation.y = Math.sin(t) * 0.55 * k; } };
}

// ---------- 船 ----------
export function hullGeo(l, w, h, bow = 0.35) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -l / 2);
  s.lineTo(w / 2, -l / 2);
  s.lineTo(w / 2, l / 2 - l * bow);
  s.quadraticCurveTo(w / 2, l / 2 - l * bow * 0.4, 0, l / 2);
  s.quadraticCurveTo(-w / 2, l / 2 - l * bow * 0.4, -w / 2, l / 2 - l * bow);
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(Math.PI / 2);
  g.scale(1, 1, 1);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * 0.7, p.getY(i), p.getZ(i) * 0.93);
  g.computeVertexNormals();
  return g; // 船頭朝 +z
}
export function boat({ l = 2.4, w = 0.9, hull = '#f5f7fa', stripe = '#1277b8', cabin = '#ffffff', style = 'patrol' }) {
  const g = group(mesh(hullGeo(l, w, 0.42), mat(hull, { roughness: 0.4 }), 0, 0.12, 0));
  const st = mesh(hullGeo(l * 1.005, w * 1.02, 0.1), mat(stripe), 0, 0.2, 0);
  g.add(st, mesh(hullGeo(l * 0.92, w * 0.86, 0.03), mat('#b9a78a'), 0, 0.335, 0));
  if (style !== 'open') {
    const c = mat(cabin, { roughness: 0.4 }), gl = mat('#16364a', { roughness: 0.15, metalness: 0.4 });
    g.add(box(w * 0.62, 0.36, l * 0.34, c, 0, 0.5, -l * 0.04), box(w * 0.64, 0.13, l * 0.345, gl, 0, 0.56, -l * 0.04), box(w * 0.72, 0.05, l * 0.42, c, 0, 0.71, -l * 0.06));
    const mast = cyl(0.02, 0.03, 0.6, mat('#d9dee3'), 0, 1.0, -l * 0.08, 6);
    const radar = box(0.42, 0.05, 0.07, mat('#e2e8f0'), 0, 1.12, -l * 0.08);
    g.add(mast, radar, box(0.02, 0.2, 0.3, mat('#d3222a'), 0, 0.62, -l * 0.47));
    g.userData.radar = radar;
  }
  return g;
}
/** 沿封閉路徑移動；path(a) → [x, z] */
export function follow(o, path, a, y, bank = 0) {
  const p = path(a), q = path(a + 0.03);
  o.position.set(p[0], y, p[1]);
  o.rotation.y = Math.atan2(q[0] - p[0], q[1] - p[1]);
  if (bank) o.rotation.z = Math.sin(a * 20) * bank;
}

// ---------- 車 ----------
export function car(color = '#e9edf0', bus = false) {
  const m = mat(color, { roughness: 0.35, metalness: 0.2 }), gl = mat('#1b2f3d', { roughness: 0.15 }), k = mat('#16181b');
  const L = bus ? 1.5 : 0.9, H = bus ? 0.52 : 0.24;
  const g = group(box(0.46, H, L, m, 0, 0.12 + H / 2, 0), bus ? box(0.475, 0.2, L * 0.93, gl, 0, 0.47, 0.01) : box(0.4, 0.2, L * 0.55, gl, 0, 0.45, -0.03));
  if (!bus) g.add(box(0.38, 0.03, L * 0.5, m, 0, 0.56, -0.03));
  const wheels = [];
  for (const x of [-0.22, 0.22]) for (const z of [-L * 0.31, L * 0.31]) {
    const w = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 12).rotateZ(Math.PI / 2), k, x, 0.1, z);
    wheels.push(w);
    g.add(w);
  }
  g.userData.roll = (d) => wheels.forEach((w) => (w.rotation.x += d / 0.1));
  return g;
}

/** 發光錐形光束（燈塔） */
export function beam(len, r, color = '#fff1b8') {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(color) }, o: { value: 0.5 } },
    vertexShader: 'varying float k;uniform float o;void main(){k=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float k;uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c,o*pow(k,1.6));}'
  });
  const g = new THREE.ConeGeometry(r, len, 24, 1, true).translate(0, -len / 2, 0).rotateZ(Math.PI / 2);
  return new THREE.Mesh(g, m); // 由原點向 +x 射出
}
/** 木棧道：沿折線鋪設，y 由高度函式決定 */
export function boardwalk(points, hAt, { w = 0.6, lift = 0.16, rail = true, color = '#8a6a48' } = {}) {
  const wood = mat(color), g = group();
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const n = Math.ceil(c.getLength() / 0.26);
  const pl = [], posts = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n);
    const a = Math.atan2(t.x, t.z), y = hAt(p.x, p.z) + lift;
    pl.push({ p: [p.x, y, p.z], r: [0, a, 0] });
    if (rail && i % 4 === 0) for (const s of [-1, 1]) posts.push({ p: [p.x + Math.cos(a) * s * w * 0.48, y + 0.2, p.z - Math.sin(a) * s * w * 0.48] });
  }
  g.add(instances(new THREE.BoxGeometry(w, 0.05, 0.22), wood, pl));
  if (posts.length) g.add(instances(new THREE.BoxGeometry(0.05, 0.45, 0.05), wood, posts));
  g.userData.curve = c;
  return g;
}

/** 沙盤剖面與木質底座：h(x,z) 為地表高度 */
export function plinth(h, size, n, base, side = '#6b6257') {
  const pos = [], col = [], c1 = new THREE.Color(side), c2 = new THREE.Color('#3c332b'), e = size / 2;
  for (let s = 0; s < 4; s++) {
    const at = (k) => { const t = (k / n - 0.5) * size; return [[t, e], [e, -t], [-t, -e], [-e, t]][s]; };
    for (let i = 0; i < n; i++) {
      const [ax, az] = at(i), [bx, bz] = at(i + 1), ay = h(ax, az), by = h(bx, bz);
      pos.push(ax, base, az, bx, base, bz, bx, by, bz, ax, base, az, bx, by, bz, ax, ay, az);
      for (const c of [c2, c2, c1, c2, c1, c1]) col.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return group(
    mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), 0, 0, 0, false),
    mesh(new THREE.BoxGeometry(size + 0.9, 0.5, size + 0.9), mat('#3a2a1e', { roughness: 0.6 }), 0, base - 0.24, 0, false),
    mesh(new THREE.BoxGeometry(size + 1.5, 0.22, size + 1.5), mat('#251a12', { roughness: 0.5 }), 0, base - 0.55, 0, false)
  );
}
