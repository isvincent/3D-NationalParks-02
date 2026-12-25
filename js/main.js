// 主程式：場景切換、導覽流程、介面事件、網址與 PWA
import { PARKS, PARK_CATEGORIES, getParkById } from './data/parks.js';
import { Stage3D } from './stage.js';
import { buildTaiwanIslandWorld } from './island-builder.js';
import { buildParkWorld, initPhysicsEngine } from './park-builders.js';
import { buildTerrainWorld } from './terrain.js';
import { shotOf } from './data/shots.js';
import { loadDem } from './dem.js';
import { SoundscapeEngine, VoiceTourEngine } from './audio-speech.js';
import { DashboardGauges } from './gauges.js';
import { DualMapManager } from './map-manager.js';
import { loadWeather, getWeather } from './weather.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const short = (p) => p.name.replace(/國家(自然)?公園/, '');
const icon = (id) => `#i-${id}`;
const setIcon = (btn, id) => btn.querySelector('use').setAttribute('href', icon(id));
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* 略 */ } } };

const ISLAND = { cam: [2, 42, 47], target: [-2.2, 0, 1.6] };
const OVERVIEW = { cam: [26, 23, 31], target: [0, 2.4, 0] };
const state = { park: null, view: 'mini', chapter: 0, category: 'all', npc: null, tab: 'scene', panels: true, tour: { on: false, all: false, paused: false } };
let load = 0; // 場景載入序號，避免快速切換時舊場景蓋掉新場景
let taiwan = null;

const stage = new Stage3D($('#stage'), $('#labels'));
const sound = new SoundscapeEngine();
const voice = new VoiceTourEngine();
const gauges = new DashboardGauges({
  dial: $('#gaugeDial'), curve: $('#gaugeCurve'), map: $('#gaugeMap'), spec: $('#gaugeSpec'), sound,
  onPick: (id) => (state.park ? focusLandmark(state.park.landmarks.find((l) => l.id === id)) : enterPark(getParkById(id)))
});
const maps = new DualMapManager({
  dialog: $('#mapModal'), frame: $('#googleMapFrame'), box: $('#maplibreContainer'), nav: $('#linkGoogleNav'), street: $('#linkGoogleStreet'), coord: $('#mapCoordLabel'), chips: $('#mapChips'), tabs: $('#mapTabs'),
  onSelectPark: (p) => enterPark(p), onNotice: (m) => toast(m)
});

let toastT = 0;
function toast(msg, ms = 3400) {
  // 對話框開啟時，提示需放進對話框才看得到
  (document.querySelector('dialog[open]') || document.body).append($('#toast'));
  $('#toast').textContent = msg;
  $('#toast').hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('#toast').hidden = true), ms);
}
const veil = (text) => { $('#veil').hidden = !text; if (text) $('#veil span').textContent = text; };
const nextPaint = () => new Promise((r) => { const t = setTimeout(r, 90); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); r(); }, 0)); });

function writeHash() {
  const p = state.park;
  const h = p ? `#${p.id}/${state.chapter + 1}${state.view === 'real' ? '/real' : ''}` : location.pathname + location.search;
  history.replaceState(null, '', h);
}

// ==================== 全臺全景 ====================
function showIsland({ keepTour = false } = {}) {
  if (!keepTour) endTour();
  closeNpc(false);
  load++;
  veil('');
  state.park = null;
  document.body.classList.replace('mode-park', 'mode-island');
  $('#islandDirectoryView').hidden = false;
  $('#parkDetailView').hidden = $('#parkInteractiveSection').hidden = $('#viewbar').hidden = $('#credit').hidden = true;
  $('#breadcrumbText').textContent = '十座園區立體總覽';
  $('#telemetryTitle').textContent = '各園區目前氣溫';
  document.title = '臺灣國家公園 3D 導覽網｜山海場景與語音教學';
  $('#leftPanel').scrollTop = 0;
  const w = buildTaiwanIslandWorld({ onSelectPark: enterPark, dem: taiwan });
  w.filterByCategory(state.category);
  stage.loadWorld(w);
  gauges.setScene(null, w);
  gauges.focus = null;
  sound.setSoundscape('island');
  insets();
  stage.flyTo(ISLAND.cam, ISLAND.target, 1.6);
  writeHash();
  syncTour();
  syncWeather();
}

// ==================== 進入園區 ====================
async function enterPark(park, { chapter = 0, speak = false, view = state.view } = {}) {
  if (!park) return;
  if (!speak) endTour();
  closeNpc(false);
  state.park = park;
  state.chapter = chapter;
  document.body.classList.replace('mode-island', 'mode-park');
  $('#islandDirectoryView').hidden = true;
  $('#parkDetailView').hidden = $('#parkInteractiveSection').hidden = $('#viewbar').hidden = false;
  $('#breadcrumbText').textContent = `${park.name}・${park.badge}`;
  $('#telemetryTitle').textContent = `${short(park)}環境`;
  document.title = `${park.name}｜臺灣國家公園 3D`;
  $('#leftPanel').scrollTop = $('#rightPanel').scrollTop = 0;
  document.body.style.setProperty('--park', park.themeColor);
  fillPark(park);
  sound.setSoundscape(park.soundscape || 'alpine');
  sound.playChime();
  insets();
  await showView(view, { speak });
}

function fillPark(p) {
  $('#pkCategoryTag').textContent = p.categoryName;
  $('#pkEstTag').textContent = /成立/.test(p.established) ? p.established : `${p.established} 成立`;
  $('#pkTitle').textContent = p.name;
  $('#pkEnTitle').textContent = p.enName;
  $('#pkArea').textContent = p.area;
  $('#pkElev').textContent = p.elevation;
  $('#pkCounties').textContent = p.counties;
  $('#pkSummary').textContent = p.summary;
  $('#pkNotice').hidden = !p.notice;
  if (p.notice) $('#pkNotice').replaceChildren(el('strong', { textContent: '前往前請先確認' }), p.notice.text + ' ', el('a', { href: p.notice.url, target: '_blank', rel: 'noopener', textContent: '查看官方公告' }));
  $('#chapterPills').replaceChildren(...p.chapters.map((c, i) => {
    const b = el('button', { type: 'button', textContent: c.title });
    b.dataset.chap = i;
    return el('li', {}, b);
  }));
  $('#tourProgress').replaceChildren(...p.chapters.map((c, i) => {
    const b = el('button', { type: 'button', title: `第 ${i + 1} 幕：${c.title}` }, el('i', {}, el('b')));
    b.setAttribute('aria-label', b.title);
    b.dataset.chap = i;
    return b;
  }));
  $('#parkSlidersContainer').replaceChildren(...(p.controls || []).map((c) => {
    const input = el('input', { type: 'range', id: `c-${c.key}`, min: c.min, max: c.max, step: c.step, value: c.default });
    const out = el('output', { textContent: `${c.default} ${c.unit}` });
    input.oninput = () => { out.textContent = `${input.value} ${c.unit}`; stage.currentWorld?.setControl?.(c.key, +input.value); };
    return el('div', { className: 'slider' }, el('label', { htmlFor: input.id, textContent: c.label }), out, input);
  }));
  $('#npcRoster').replaceChildren(...p.npcs.map((n, i) => {
    const b = el('button', { type: 'button' }, face(n, i), el('div', {}, el('strong', { textContent: n.name }), el('small', { textContent: n.role })));
    b.dataset.npc = i;
    b.setAttribute('aria-pressed', 'false');
    return b;
  }));
  const i = PARKS.indexOf(p), a = PARKS[(i + 9) % 10], z = PARKS[(i + 1) % 10];
  $('#btnPrevPark span').textContent = short(a);
  $('#btnNextPark span').textContent = short(z);
}

/** 人物頭像：依衣帽顏色繪製 */
function face(n, i) {
  const skin = ['#f0c8a0', '#e0ad82', '#c98f63'][i % 3];
  const s = el('span', { className: 'face' });
  s.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 48c0-10 7-14 16-14s16 4 16 14z" fill="${n.color}"/><path d="M20 28h8v8c-2 3-6 3-8 0z" fill="${skin}"/><ellipse cx="24" cy="22" rx="8.500" ry="9.500" fill="${skin}"/><path d="M12 18.500c4-2.500 20-2.500 24 0-1 2-23 2-24 0z" fill="${n.hatColor || '#fde047'}"/><path d="M15.500 17.500c0-11 17-11 17 0-4 1.500-13 1.500-17 0z" fill="${n.hatColor || '#fde047'}"/><circle cx="20.700" cy="23" r="1.100" fill="#2b2320"/><circle cx="27.300" cy="23" r="1.100" fill="#2b2320"/><path d="M21 27c1.700 1.500 4.300 1.500 6 0" fill="none" stroke="#7a4a35" stroke-width="1.200" stroke-linecap="round"/></svg>`;
  return s;
}

/** 建立目前園區的縮景或真實地形 */
async function showView(view, { speak = false } = {}) {
  const my = ++load, park = state.park;
  state.view = view;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === view));
  $('#terrainTools').hidden = $('#credit').hidden = view !== 'real';
  $('#miniTools').hidden = view === 'real';
  veil(view === 'real' ? `讀取${short(park)}真實地形` : `前往${short(park)}`);
  await nextPaint();
  if (my !== load) return;
  try {
    let w;
    const cb = { onSelectNPC: openNpc, onSelectLandmark: focusLandmark, onSelectBillboard: focusBillboard };
    if (view === 'real') {
      w = await buildTerrainWorld(park, {
        ...cb, maxTexture: stage.renderer.capabilities.maxTextureSize,
        onCredit: (t) => { if (my === load) $('#credit').textContent = t; },
        onNotice: (t) => { if (my === load) toast(t); },
        onLayout: () => { gauges.base = null; }
      });
      if (my !== load) { w.dispose(); return; }
      Object.assign($('#exag'), { max: w.exag.max, step: w.exag.max > 10 ? 1 : 0.5, value: w.exag.value });
      $('#exagOut').textContent = `${w.exag.value}×`;
      $('#readout').textContent = '指向地形讀取海拔';
      document.querySelectorAll('[data-layer]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.layer === 'photo'));
    } else {
      w = buildParkWorld(park, cb);
      for (const c of park.controls || []) { const i = $(`#c-${c.key}`); if (i) w.setControl(c.key, +i.value); }
    }
    stage.loadWorld(w);
    gauges.setScene(park, w);
  } catch (e) {
    console.error(e);
    if (my !== load) return;
    if (view === 'real') { toast('真實地形讀取失敗，已回到互動縮景'); return showView('mini', { speak }); }
    toast('場景建立失敗，請重新整理頁面');
  }
  veil('');
  syncWeather();
  goChapter(state.chapter, speak);
  if (view === 'mini' && !store.get('np3d-tip')) {
    store.set('np3d-tip', '1');
    setTimeout(() => toast('場景裡的箱子、浮球、岩石都可以按住拖曳', 5000), 2600);
  }
}

// ==================== 章節與導覽 ====================
function goChapter(index, speak = false) {
  const p = state.park;
  if (!p) return;
  const n = p.chapters.length, i = (index + n) % n, c = p.chapters[i];
  state.chapter = i;
  closeNpc(false);
  $('#chapCounter').textContent = `${i + 1} / ${n}`;
  $('#chapSubtitle').textContent = c.subtitle;
  $('#chapTitle').textContent = c.title;
  $('#chapMetrics').textContent = c.metrics;
  $('#chapContent').textContent = c.content;
  $('#chapSpeech').textContent = c.speech;
  document.querySelectorAll('#chapterPills button').forEach((b, k) => b.setAttribute('aria-current', k === i));
  const shot = (state.view === 'real' && stage.currentWorld?.focus?.(c.focusId)) || (state.view === 'real' ? stage.currentWorld?.overview : null) || shotOf(p, i);
  if (shot) stage.flyTo(shot.cam, shot.target, 1.8);
  stage.highlightLabel(c.focusId);
  gauges.focus = c.focusId;
  writeHash();
  if (speak) voice.speak(`${i === 0 && state.tour.on ? `${p.name}。` : ''}${c.title}。${c.speech}`, state.tour.on ? nextStep : null);
  else voice.stop();
  progress(speak ? 0 : null);
  syncTour();
}
function nextStep() {
  const t = state.tour, p = state.park;
  if (!t.on || t.paused || !p) return;
  if (state.chapter < p.chapters.length - 1) return goChapter(state.chapter + 1, true);
  const i = PARKS.indexOf(p);
  if (t.all && i < PARKS.length - 1) return enterPark(PARKS[i + 1], { speak: true });
  const all = t.all;
  endTour();
  stage.flyTo(...overview());
  toast(all ? '十座園區導覽完成' : `${short(p)}六幕導覽完成`);
}
function startTour(all = false) {
  sound.ensureStarted();
  state.tour = { on: true, all, paused: false };
  if (all) enterPark(PARKS[0], { speak: true });
  else if (state.park) goChapter(state.chapter, true);
  else enterPark(PARKS[0], { speak: true });
  if (innerWidth <= 900) setTab('scene');
}
function endTour() {
  state.tour = { on: false, all: false, paused: false };
  voice.stop();
  progress(null);
  syncTour();
}
function toggleTour() {
  const t = state.tour;
  if (!t.on) return startTour(false);
  t.paused = !t.paused;
  if (t.paused) voice.pause();
  else {
    closeNpc(false);
    // 導覽途中若改聽人物或地標解說，恢復時重講目前這一幕
    if (voice.speaking && voice.paused && !t.cut) voice.resume();
    else goChapter(state.chapter, true);
    t.cut = false;
  }
  syncTour();
}
/** 導覽中插入其他解說：先暫停，稍後可接續 */
function interject(text) {
  const t = state.tour;
  if (t.on) { t.paused = true; t.cut = true; }
  sound.ensureStarted();
  voice.speak(text);
  syncTour();
}
function syncTour() {
  const { on, paused } = state.tour, run = on && !paused, label = run ? '暫停' : on ? '繼續' : '自動導覽';
  $('#lblAutoTour').textContent = $('#txtPlay').textContent = label;
  $('#btnDockPlay').setAttribute('aria-label', run ? '暫停導覽' : on ? '繼續導覽' : '開始自動導覽');
  setIcon($('#btnAutoTour'), run ? 'pause' : on ? 'play' : 'mic');
  setIcon($('#btnDockPlay'), run ? 'pause' : 'play');
  $('#btnDockStop').hidden = !on;
  const inPark = !!state.park;
  for (const id of ['#btnDockPrev', '#btnDockNext', '#tourProgress']) $(id).hidden = !inPark;
}
function progress(k) {
  document.querySelectorAll('#tourProgress b').forEach((b, i) => (b.style.width = i < state.chapter ? '100%' : i === state.chapter ? `${k == null ? 100 : k * 100}%` : '0'));
}
voice.onSubtitle = (s, i, n) => {
  $('#subtitleBar').hidden = !s;
  if (s) $('#subtitleText').textContent = s;
  if (state.tour.on && !state.tour.paused && n > 1) progress((i + 0.5) / n);
};
voice.onState = (v) => sound.duck(v.speaking && !v.paused);
voice.onNotice = (m) => toast(m, 5000);
voice.onVoices = (list, cur) => {
  const s = $('#selVoice');
  s.hidden = list.length < 2;
  s.replaceChildren(...list.map((v) => el('option', { value: v.voiceURI, textContent: v.name.replace(/Microsoft |Google |Online \(Natural\) /g, '').replace(/ - .*/, ''), selected: v === cur })));
};
voice.onVoices(voice.voices, voice.voice);

// ==================== 人物、地標、看板 ====================
function openNpc(i) {
  const p = state.park, n = p?.npcs[i];
  if (!n) return;
  if (state.view === 'real') { showView('mini').then(() => state.park === p && openNpc(i)); return; }
  sound.playClick();
  state.npc = i;
  const w = stage.currentWorld;
  w.setTalkingNPC(i);
  const [x, y, z] = w.npcPos(i);
  stage.flyTo([x + 2.2, y + 2.1, z + 5], [x, y + 1, z], 1.3);
  stage.highlightLabel(`npc-${i}`);
  document.querySelectorAll('#npcRoster button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  $('#npcAvatar').replaceWith(Object.assign(face(n, i), { id: 'npcAvatar' }));
  $('#npcName').textContent = n.name;
  $('#npcRole').textContent = n.role;
  $('#npcBubble').textContent = n.greeting;
  $('#npcQaList').replaceChildren(...n.qa.map((q) => {
    const b = el('button', { type: 'button', textContent: q.q });
    b.onclick = () => {
      $('#npcQaList').querySelectorAll('button').forEach((o) => o.setAttribute('aria-pressed', o === b));
      $('#npcBubble').textContent = q.a;
      $('#npcDialog').scrollTop = 0;
      interject(q.a);
    };
    return b;
  }));
  document.body.classList.add('talking');
  $('#npcDialog').hidden = false;
  insets();
  interject(n.greeting);
}
function closeNpc(quiet = true) {
  if (state.npc === null) return;
  state.npc = null;
  $('#npcDialog').hidden = true;
  document.body.classList.remove('talking');
  stage.currentWorld?.setTalkingNPC?.(null);
  document.querySelectorAll('#npcRoster button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  if (quiet) voice.stop();
  insets();
}
function focusLandmark(lm) {
  if (!lm) return;
  closeNpc(false);
  sound.playClick();
  stage.highlightLabel(lm.id);
  gauges.focus = lm.id;
  const w = stage.currentWorld, f = w.focus?.(lm.id);
  if (f) stage.flyTo(f.cam, f.target, 1.5);
  else {
    const [x, y, z] = lm.pos, a = Math.atan2(x, z + 6) * 0.6;
    stage.flyTo([x + Math.sin(a) * 11, Math.max(y, w.heightAt(x, z)) + 4.6, z + Math.cos(a) * 11], [x, Math.max(0.8, y - 1.6), z], 1.5);
  }
  interject(`${lm.name}。${lm.speech || lm.sub}`);
}
function focusBillboard(d) {
  sound.playClick();
  const [x, y, z] = d.pos, r = stage.currentWorld.group.children.find((o) => o.userData === d)?.rotation.y || 0;
  stage.flyTo([x + Math.sin(r) * 4.4, y + 0.5, z + Math.cos(r) * 4.4], [x, y, z], 1.3);
  stage.highlightLabel('live-billboard');
  if (innerWidth <= 1100) setTab('telemetry');
}
stage.onSelectInteractive = (u) => {
  if (u.interactiveType === 'parkPin') enterPark(u.park);
  else if (u.interactiveType === 'npc') openNpc(u.npcIndex);
  else if (u.interactiveType === 'billboard') focusBillboard(u);
  else if (u.interactiveType === 'landmark') focusLandmark(u.landmark);
};
stage.onPickUp = () => sound.playClick();
stage.onGround = (p) => {
  if (!p) return;
  const r = stage.currentWorld.readout(p.x, p.z);
  $('#readout').textContent = `${r.lat.toFixed(4)}°N ${r.lng.toFixed(4)}°E　${r.m > 0 ? `海拔約 ${r.m.toLocaleString()} 公尺` : '海面或潮間帶'}`;
};

// ==================== 版面 ====================
function overview() {
  if (!state.park) return [ISLAND.cam, ISLAND.target, 1.5];
  const o = stage.currentWorld?.overview || OVERVIEW;
  return [o.cam, o.target, 1.5];
}
/** 依面板位置調整畫面中心 */
function insets() {
  const w = innerWidth, h = innerHeight, vis = (s) => { const r = $(s).getBoundingClientRect(); return r.width && getComputedStyle($(s)).display !== 'none' ? r : null; };
  if (w <= 900) {
    const p = [vis('#leftPanel'), vis('#rightPanel'), vis('#npcDialog')].filter(Boolean), land = h < 520 && w > h;
    const top = p.length ? Math.min(...p.map((r) => r.top)) : h - 132;
    stage.setInsets(land && p.length ? { left: Math.max(...p.map((r) => r.right)), right: 0, top: 60, bottom: 60 } : { left: 0, right: 0, top: state.park ? 122 : 66, bottom: h - top });
  } else {
    const l = vis('#leftPanel'), r = vis('#rightPanel'), n = vis('#npcDialog');
    stage.setInsets({ left: l ? l.right : 0, right: r ? w - r.left : 0, top: 76, bottom: n ? h - n.top : 70 });
    stage.insets.top = state.park ? 126 : 76;
  }
}
function setTab(t) {
  if (t === 'map') return openMap();
  if (t === state.tab && t !== 'scene') t = 'scene';
  state.tab = t;
  document.body.classList.remove('m-scene', 'm-guide', 'm-telemetry');
  document.body.classList.add(`m-${t}`);
  document.querySelectorAll('[data-mtab]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mtab === t));
  insets();
}
const openMap = (lm = null) => { state.hold?.(true); maps.open(state.park, lm); };
function setHour(v) {
  stage.setHour(v);
  gauges.hour = v;
  const h = Math.floor(v), m = Math.floor((v % 1) * 60);
  $('#hourSlider').value = v;
  $('#hourOutput').textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function syncWeather() {
  const s = gauges.source();
  $('#wxSource').textContent = s.text;
  $('#wxSource').classList.toggle('live', s.live);
  document.querySelectorAll('#parkList button').forEach((b) => { const w = getWeather(b.dataset.park); b.querySelector('em').textContent = w ? `${Math.round(w.temp)}°C` : ''; });
}
function renderDirectory() {
  $('#categoryTabs').replaceChildren(...PARK_CATEGORIES.map((c) => { const b = el('button', { type: 'button', textContent: c.label.replace(/ \((\d+)\)/, ' $1') }); b.dataset.cat = c.id; b.setAttribute('aria-pressed', c.id === state.category); return b; }));
  $('#parkList').replaceChildren(...PARKS.filter((p) => state.category === 'all' || p.category === state.category).map((p) => {
    const b = el('button', { type: 'button' }, el('i', { textContent: p.order }), el('span', {}, el('strong', { textContent: p.name }), el('small', { textContent: p.badge })), el('em'));
    b.dataset.park = p.id;
    b.style.setProperty('--park', p.themeColor);
    return b;
  }));
  syncWeather();
}

// ==================== 事件 ====================
function bind() {
  const click = (s, f) => $(s).addEventListener('click', f), ui = (f) => (e) => { sound.playClick(); f(e); };
  const pick = (s, key, f) => $(s).addEventListener('click', (e) => { const b = e.target.closest(`[data-${key}]`); if (b) { sound.playClick(); f(b.dataset[key], b); } });
  pick('#parkList', 'park', (id) => { if (innerWidth <= 900) setTab('scene'); enterPark(getParkById(id)); });
  pick('#categoryTabs', 'cat', (id) => { state.category = id; renderDirectory(); stage.currentWorld?.filterByCategory?.(id); });
  pick('#chapterPills', 'chap', (i) => jump(+i));
  pick('#tourProgress', 'chap', (i) => jump(+i));
  pick('#npcRoster', 'npc', (i) => openNpc(+i));
  pick('#mobileTabbar', 'mtab', setTab);
  pick('#viewbar', 'view', (v) => { if (v !== state.view) { const run = state.tour.on && !state.tour.paused; showView(v, { speak: run }); } });
  pick('#viewbar', 'layer', (v) => { stage.currentWorld?.setLayer?.(v); document.querySelectorAll('[data-layer]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.layer === v)); });
  pick('#hourPresets', 'hour', (v) => { const d = new Date(Date.now() + 8 * 36e5); setHour(v === 'now' ? d.getUTCHours() + d.getUTCMinutes() / 60 : +v); });
  const jump = (i) => goChapter(i, state.tour.on && !state.tour.paused);
  const step = (d) => jump(state.chapter + d);

  click('#btnHomeBrand', () => showIsland());
  click('#btnBackIsland', () => showIsland());
  click('#btnResetView', ui(() => { closeNpc(); stage.flyTo(...overview()); stage.highlightLabel(null); }));
  click('#btnAutoOrbit', ui((e) => { stage.autoOrbit = !stage.autoOrbit; e.currentTarget?.setAttribute('aria-pressed', stage.autoOrbit); }));
  click('#btnToggleTags', ui(() => { stage.setLabelsVisible(!stage.showLabels); $('#btnToggleTags').setAttribute('aria-pressed', stage.showLabels); }));
  click('#btnToggleAudio', () => { const on = sound.toggle(); $('#btnToggleAudio').setAttribute('aria-pressed', on); setIcon($('#btnToggleAudio'), on ? 'sound' : 'mute'); toast(on ? '環境音景已開啟' : '環境音景已關閉'); });
  click('#btnPanels', ui(() => { if (innerWidth <= 1100) return setTab('telemetry'); state.panels = !state.panels; document.body.classList.toggle('no-panels', !state.panels); $('#btnPanels').setAttribute('aria-pressed', state.panels); insets(); }));
  click('#btnMore', () => { const o = $('#moreMenu').classList.toggle('open'); $('#btnMore').setAttribute('aria-expanded', o); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#btnMore')) { $('#moreMenu').classList.remove('open'); $('#btnMore').setAttribute('aria-expanded', 'false'); } });
  click('#btnAutoTour', toggleTour);
  click('#btnDockPlay', toggleTour);
  click('#btnDockStop', () => { endTour(); stage.flyTo(...overview()); });
  click('#btnAllParksTour', () => startTour(true));
  for (const [a, b, d] of [['#btnPrevChap', '#btnDockPrev', -1], ['#btnNextChap', '#btnDockNext', 1]]) { click(a, ui(() => step(d))); click(b, ui(() => step(d))); }
  click('#btnReadChapter', () => { sound.ensureStarted(); if (state.tour.on) { state.tour.paused = false; state.tour.cut = false; } goChapter(state.chapter, true); });
  click('#btnChapterMap', ui(() => openMap(state.park.chapters[state.chapter].focusId)));
  click('#btnOpenMap', ui(() => openMap()));
  const hop = (d) => enterPark(PARKS[(PARKS.indexOf(state.park) + d + 10) % 10], { speak: state.tour.on && !state.tour.paused });
  click('#btnPrevPark', () => hop(-1));
  click('#btnNextPark', () => hop(1));
  click('#btnCloseNpc', () => closeNpc());
  click('#btnSpawnProbe', () => { const w = stage.currentWorld; if (!w?.spawnPhysicsProbe) return; const p = w.spawnPhysicsProbe(); sound.playDrop(); stage.flyTo([p[0] + 5, p[1] + 5, p[2] + 9], [p[0], p[1] + 1, p[2]], 0.9); });
  click('#btnResetProps', ui(() => stage.currentWorld?.physics?.reset()));
  click('#btnHelp', ui(() => { state.hold?.(true); $('#helpModal').showModal(); }));
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  $('#hourSlider').addEventListener('input', (e) => setHour(+e.target.value));
  $('#exag').addEventListener('input', (e) => { $('#exagOut').textContent = `${e.target.value}×`; });
  $('#exag').addEventListener('change', (e) => stage.currentWorld?.setExag?.(+e.target.value));
  $('#chkVoiceSpeak').addEventListener('change', (e) => voice.setVoiceEnabled(e.target.checked));
  $('#selVoiceRate').addEventListener('change', (e) => voice.setRate(e.target.value));
  $('#selVoice').addEventListener('change', (e) => voice.setVoice(e.target.value));
  $('#chkCut').checked = stage.directCut = store.get('np3d-cut') === '1';
  $('#chkCut').addEventListener('change', (e) => { stage.directCut = e.target.checked; store.set('np3d-cut', e.target.checked ? '1' : '0'); });
  // 瀏覽器規定須有使用者手勢才能發聲
  const wake = () => sound.ensureStarted();
  addEventListener('pointerup', wake);
  addEventListener('keydown', wake);
  addEventListener('resize', insets);
  addEventListener('hashchange', () => route());
  // 切到別的分頁、開啟地圖或說明時暫停導覽，回來後接續
  const hold = (on) => {
    if (on && state.tour.on && !state.tour.paused) { toggleTour(); state.resume = true; }
    else if (!on && state.resume && !document.hidden && !document.querySelector('dialog[open]')) { state.resume = false; if (state.tour.on && state.tour.paused) toggleTour(); }
  };
  document.addEventListener('visibilitychange', () => hold(document.hidden));
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => hold(false));
  state.hold = hold;
  addEventListener('online', () => loadWeather().then(syncWeather));

  addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), M = { h: '#btnBackIsland', 0: '#btnResetView', b: '#btnAutoOrbit', l: '#btnToggleTags', m: '#btnOpenMap', p: '#btnPanels' };
    if (M[k]) $(M[k]).click();
    else if (k === ' ' && !e.target.closest('button,a,summary')) { e.preventDefault(); toggleTour(); }
    else if (k === '[') step(-1);
    else if (k === ']') step(1);
    else if (k === 't' && state.park) document.querySelector(`[data-view="${state.view === 'mini' ? 'real' : 'mini'}"]`).click();
    else if (k === '+' || k === '=') stage.zoom(0.88);
    else if (k === '-') stage.zoom(1.14);
    else if (k.startsWith('arrow') && !e.target.closest('.panel,.npc')) { stage.stopFlight(); stage.spin({ arrowleft: -0.09, arrowright: 0.09 }[k] || 0, { arrowup: -0.05, arrowdown: 0.05 }[k] || 0); }
    else if (k === 'escape') closeNpc();
  });
}

function pwa() {
  let ask = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ask = e; $('#btnInstallPWA').hidden = false; });
  $('#btnInstallPWA').addEventListener('click', async () => { if (!ask) return; ask.prompt(); await ask.userChoice; ask = null; $('#btnInstallPWA').hidden = true; });
  addEventListener('appinstalled', () => toast('已安裝，可從桌面或主畫面開啟'));
  if (!('serviceWorker' in navigator) || !isSecureContext) return;
  navigator.serviceWorker.register('./sw.js').then((r) => {
    r.onupdatefound = () => { const w = r.installing; w.onstatechange = () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('網站已更新，重新整理後使用新版本', 6000); }; };
  }).catch((e) => console.info('離線功能未啟用：', e?.message || e));
}

/** 網址：#yushan、#yushan/3、#yushan/3/real */
function route() {
  const [id, ch, v] = location.hash.slice(1).split('/'), p = getParkById(id);
  if (!p) return state.park || !stage.currentWorld ? showIsland() : null;
  const chapter = Math.min(p.chapters.length, Math.max(1, parseInt(ch, 10) || 1)) - 1;
  if (state.park === p && state.chapter === chapter && state.view === (v === 'real' ? 'real' : 'mini')) return null;
  return enterPark(p, { chapter, view: v === 'real' ? 'real' : 'mini' });
}

async function start() {
  const bar = (n, t) => { $('#loaderFill').style.width = `${n}%`; if (t) $('#loaderText').textContent = t; };
  bar(35);
  taiwan = await loadDem('taiwan').catch((e) => (console.error('臺灣高程讀取失敗', e), null));
  renderDirectory();
  bind();
  setTab('scene');
  setHour(14.5);
  bar(75);
  await nextPaint();
  await route();
  bar(100);
  $('#loader').classList.add('done');
  setTimeout(() => $('#loader').remove(), 600);

  let last = performance.now(), acc = 1;
  const frame = (now) => {
    requestAnimationFrame(frame);
    const raw = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, raw);
    last = now;
    stage.tick(dt, now / 1000, raw);
    acc += dt;
    if (acc > 0.07) { acc = 0; gauges.draw(now / 1000, stage.camera.position, stage.controls.target); }
  };
  requestAnimationFrame(frame);
  window.__NP3D = { state, stage, gauges, maps, voice, sound, PARKS, enterPark, showIsland, showView, goChapter, startTour, toggleTour, openNpc, setHour, setTab };

  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 800));
  idle(() => { initPhysicsEngine(); sound.preload(); pwa(); });
  loadWeather().then(() => { syncWeather(); });
  setInterval(() => loadWeather().then(syncWeather), 16 * 60e3);
}
start().catch((e) => { console.error(e); $('#loaderText').textContent = `啟動失敗：${e.message}。請確認瀏覽器支援 WebGL 2。`; });
