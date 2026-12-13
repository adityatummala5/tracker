// The playable CV: walk through each chapter, open every station, collect the honors.
import * as THREE from './vendor/three.module.min.js';
import { store } from '../js/store.js';
import { esc } from '../js/util.js';
import { buildChapters } from './data.js';
import { buildWorld, shared, KIND } from './world.js';

const $ = (s) => document.querySelector(s);
const ui = {
  root: $('#game'), canvas: $('#scene'), title: $('#title'), hud: $('#hud'), prompt: $('#prompt'), card: $('#card'),
  intro: $('#intro'), toast: $('#toast'), panel: $('#panel'), guide: $('#guide'), progress: $('#progress'), help: $('#help'),
  joy: $('#joy'), act: $('#act-btn'), fade: $('#fade'),
};

// ---------- data ----------
const PKEY = 'rt:play';
let progress = { visited: [], honors: [], chapter: 0 };
try { progress = { ...progress, ...JSON.parse(localStorage.getItem(PKEY) || '{}') }; } catch {}
const saveProgress = () => localStorage.setItem(PKEY, JSON.stringify(progress));
const visited = new Set(progress.visited), collected = new Set(progress.honors);

let book = null; // { chapters, skills, honorsTotal, cfg }

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 1400);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 68 : 55;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---------- avatar ----------
function buildAvatar() {
  const g = new THREE.Group();
  const m = (c, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r, flatShading: true });
  const skin = m('#b9825a'), shirt = m('#7a1f2b'), pants = m('#2c3446'), hair = m('#1c1714'), shoe = m('#f1ece2'), pack = m('#c9a15a');
  const part = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const hips = new THREE.Group(); hips.position.y = 0.95; g.add(hips);
  const torso = part(new THREE.CapsuleGeometry(0.3, 0.5, 3, 8), shirt, 0, 0.42, 0, hips);
  torso.scale.set(1, 1, 0.78);
  part(new THREE.BoxGeometry(0.46, 0.55, 0.22), pack, 0, 0.45, -0.3, hips);
  part(new THREE.BoxGeometry(0.06, 0.5, 0.05), m('#7a5a30'), 0.17, 0.5, -0.12, hips);
  part(new THREE.BoxGeometry(0.06, 0.5, 0.05), m('#7a5a30'), -0.17, 0.5, -0.12, hips);
  const head = new THREE.Group(); head.position.y = 1.05; hips.add(head);
  part(new THREE.IcosahedronGeometry(0.27, 1), skin, 0, 0.05, 0, head);
  const hairCap = part(new THREE.SphereGeometry(0.29, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.09, -0.02, head);
  hairCap.rotation.x = -0.25;
  part(new THREE.BoxGeometry(0.05, 0.06, 0.02), hair, 0.1, 0.08, 0.255, head);
  part(new THREE.BoxGeometry(0.05, 0.06, 0.02), hair, -0.1, 0.08, 0.255, head);
  const limb = (x, y, len, mat, parent, r = 0.1) => {
    const pivot = new THREE.Group(); pivot.position.set(x, y, 0); parent.add(pivot);
    part(new THREE.CapsuleGeometry(r, len, 2, 6), mat, 0, -len / 2 - r * 0.5, 0, pivot);
    return pivot;
  };
  const armL = limb(0.4, 0.72, 0.5, shirt, hips, 0.09), armR = limb(-0.4, 0.72, 0.5, shirt, hips, 0.09);
  part(new THREE.SphereGeometry(0.09, 6, 5), skin, 0, -0.72, 0, armL); part(new THREE.SphereGeometry(0.09, 6, 5), skin, 0, -0.72, 0, armR);
  const legL = limb(0.15, 0.02, 0.6, pants, hips, 0.12), legR = limb(-0.15, 0.02, 0.6, pants, hips, 0.12);
  part(new THREE.BoxGeometry(0.2, 0.12, 0.34), shoe, 0, -0.84, 0.05, legL); part(new THREE.BoxGeometry(0.2, 0.12, 0.34), shoe, 0, -0.84, 0.05, legR);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.1; g.add(shadow);
  return { g, hips, head, armL, armR, legL, legR };
}
const avatar = buildAvatar();
scene.add(avatar.g);

// ---------- state ----------
const player = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, walk: 0, speed: 0 };
const cam = { yaw: 0, pitch: 0.32, dist: 7.5, pos: new THREE.Vector3(), look: new THREE.Vector3() };
let world = null, chapterIdx = 0;
let mode = 'title'; // title | play | card | panel | transition
let nearest = null; // { type: 'station'|'gate', obj }
let started = false;
let lastStepAt = 0;

// ---------- input ----------
const keys = new Set();
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (mode === 'title' && (k === 'enter' || k === ' ')) { e.preventDefault(); start(); return; }
  if (k === 'escape') { if (mode === 'card' || mode === 'panel') closeOverlay(); return; }
  if (k === 'e' || k === 'enter') { e.preventDefault(); if (mode === 'card' || mode === 'panel') closeOverlay(); else interact(); return; }
  if (mode !== 'play' && mode !== 'panel') return;
  if (k === 'i') { e.preventDefault(); togglePanel('inventory'); return; }
  if (k === 'm') { e.preventDefault(); togglePanel('map'); return; }
  if (k === 'p') { e.preventDefault(); togglePanel('profile'); return; }
  if (k === 'f') { e.preventDefault(); toggleFullscreen(); return; }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

// Drag to look (mouse and touch outside the joystick).
let drag = null;
ui.canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'play') return;
  if (e.pointerType === 'touch' && joy.id === null && e.clientX < innerWidth * 0.45) return startJoy(e);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  ui.canvas.setPointerCapture(e.pointerId);
});
ui.canvas.addEventListener('pointermove', (e) => {
  if (joy.id === e.pointerId) return moveJoy(e);
  if (!drag || drag.id !== e.pointerId) return;
  cam.yaw -= (e.clientX - drag.x) * 0.006;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - drag.y) * 0.004, 0.05, 1.05);
  drag.x = e.clientX; drag.y = e.clientY;
  lookTouched = true;
});
const endPointer = (e) => { if (joy.id === e.pointerId) endJoy(); if (drag?.id === e.pointerId) drag = null; };
ui.canvas.addEventListener('pointerup', endPointer);
ui.canvas.addEventListener('pointercancel', endPointer);
ui.canvas.addEventListener('wheel', (e) => { cam.dist = THREE.MathUtils.clamp(cam.dist + e.deltaY * 0.01, 4, 14); }, { passive: true });
let lookTouched = false;

// Virtual joystick for phones.
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
function startJoy(e) {
  joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
  ui.canvas.setPointerCapture(e.pointerId);
  ui.joy.style.left = `${e.clientX}px`; ui.joy.style.top = `${e.clientY}px`; ui.joy.classList.add('on');
}
function moveJoy(e) {
  const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, len = Math.hypot(dx, dy), max = 46;
  const k = len > max ? max / len : 1;
  joy.x = (dx * k) / max; joy.y = (dy * k) / max;
  ui.joy.firstElementChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}
function endJoy() { joy.id = null; joy.x = joy.y = 0; ui.joy.classList.remove('on'); ui.joy.firstElementChild.style.transform = ''; }
ui.act.addEventListener('click', (e) => { e.preventDefault(); interact(); });

// HUD buttons
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (!b) return;
  const d = b.dataset.do;
  if (d === 'start') start();
  else if (d === 'close') closeOverlay();
  else if (d === 'inventory' || d === 'map' || d === 'profile') togglePanel(d);
  else if (d === 'mute') toggleMute();
  else if (d === 'fullscreen') toggleFullscreen();
  else if (d === 'goto') { closeOverlay(); goToChapter(+b.dataset.i); }
  else if (d === 'reset') { if (confirm('Start the whole journey over? Your visited stations and medals will be cleared.')) { visited.clear(); collected.clear(); progress = { visited: [], honors: [], chapter: 0 }; saveProgress(); closeOverlay(); goToChapter(0); } }
});

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else ui.root.requestFullscreen?.().catch(() => {});
}

// ---------- audio ----------
const audio = {
  ctx: null, buffers: {}, music: null, musicGain: null, master: null, muted: localStorage.getItem('rt:play:mute') === '1',
  async init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 1; this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.0; this.musicGain.connect(this.master);
    const load = async (name) => {
      try { const r = await fetch(`play/audio/${name}.mp3`); this.buffers[name] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch {}
    };
    await Promise.all(['pickup', 'open', 'chapter'].map(load));
    load('theme').then(() => {
      if (!this.buffers.theme) return;
      const src = this.ctx.createBufferSource(); src.buffer = this.buffers.theme; src.loop = true; src.connect(this.musicGain); src.start();
      this.musicGain.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 3);
      this.music = src;
    });
  },
  sfx(name, vol = 0.7, rate = 1) {
    if (!this.ctx || !this.buffers[name]) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = this.buffers[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(this.master); s.start();
  },
  step() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, len = 0.09;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * len, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = 500 + Math.random() * 400; g.gain.value = 0.16;
    s.connect(f).connect(g).connect(this.master); s.start(t);
  },
  duck(on) { if (this.musicGain) this.musicGain.gain.setTargetAtTime(on ? 0.12 : 0.32, this.ctx.currentTime, 0.3); },
};
function toggleMute() {
  audio.muted = !audio.muted;
  localStorage.setItem('rt:play:mute', audio.muted ? '1' : '0');
  if (audio.master) audio.master.gain.setTargetAtTime(audio.muted ? 0 : 1, audio.ctx.currentTime, 0.05);
  renderHud();
}

// ---------- chapters ----------
function loadChapter(i, { intro = true } = {}) {
  if (world) { scene.remove(world.group); world.dispose(); }
  chapterIdx = THREE.MathUtils.clamp(i, 0, book.chapters.length - 1);
  progress.chapter = chapterIdx; saveProgress();
  const ch = book.chapters[chapterIdx];
  world = buildWorld(ch, { visited, collected });
  scene.add(world.group);
  scene.fog = world.fog;
  renderer.toneMapping = world.T.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = world.T.exposure;
  const next = book.chapters[chapterIdx + 1];
  world.gate.setText(next ? next.title : 'Journey complete', next ? `Chapter ${pad(chapterIdx + 2)} ›` : 'The end');
  player.pos.copy(world.spawn); player.vel.set(0, 0, 0); player.yaw = world.spawnYaw;
  cam.yaw = world.spawnYaw + Math.PI; cam.pitch = 0.32;
  snapCamera();
  if (intro) showIntro(ch);
  renderHud();
}

function goToChapter(i) {
  if (mode === 'transition') return;
  mode = 'transition';
  ui.fade.classList.add('on');
  audio.sfx('chapter', 0.6);
  setTimeout(() => {
    loadChapter(i);
    ui.fade.classList.remove('on');
    mode = 'play';
  }, 650);
}

const pad = (n) => String(n).padStart(2, '0');
function showIntro(ch) {
  ui.intro.innerHTML = `<div class="kicker"><span></span>Chapter ${pad(ch.index + 1)} / ${esc(ch.place)}</div><h2>${esc(ch.title)}</h2><div class="sub">${esc(ch.years)} · ${ch.stations.length} stops${ch.honors.length ? ` · ${ch.honors.length} medal${ch.honors.length > 1 ? 's' : ''} hidden` : ''}</div>`;
  ui.intro.classList.remove('show'); void ui.intro.offsetWidth; ui.intro.classList.add('show');
}

// ---------- interaction ----------
function interact() {
  if (mode !== 'play' || !nearest) return;
  if (nearest.type === 'gate') {
    const next = chapterIdx + 1;
    if (next < book.chapters.length) goToChapter(next);
    else openFinale();
    return;
  }
  openCard(nearest.obj);
}

function openCard(st) {
  const d = st.data;
  mode = 'card';
  audio.sfx('open', 0.6); audio.duck(true);
  const K = KIND[d.kind] || KIND.leadership;
  let body;
  if (d.kind === 'library') {
    body = `<div class="card-head"><div class="eyebrow" style="--k:${K.color}">Library</div><h3>${esc(d.organization)}</h3></div>
      <div class="card-body">
        ${d.pubs.length ? `<h4>Publications <span>${d.pubs.length}</span></h4><ol class="pubs">${d.pubs.map((p) => `<li><b>${esc(p.title)}</b>${p.venue ? `<i>${esc(p.venue)}</i>` : ''}</li>`).join('')}</ol>` : ''}
        ${d.talks.length ? `<h4>Presentations <span>${d.talks.length}</span></h4><ol class="pubs">${d.talks.map((p) => `<li><b>${esc(p.title)}</b><i>${esc(p.venue)}${p.date ? ` · ${esc(p.date.slice(0, 4))}` : ''}${p.types.length ? ` · ${esc(p.types.join(', '))}` : ''}</i></li>`).join('')}</ol>` : ''}
      </div>`;
  } else {
    body = `<div class="card-head"><div class="eyebrow" style="--k:${K.color}">${esc(d.section)}</div>
        <h3>${esc(d.organization)}</h3>
        <div class="meta">${d.title ? `<b>${esc(d.title)}</b>` : ''}<span>${esc([d.location, d.dates].filter(Boolean).join(' · '))}${d.hours ? ` · ${esc(d.hours)} hrs` : ''}</span></div></div>
      ${d.bullets.length ? `<ul class="card-body bullets">${d.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : '<div class="card-body"></div>'}`;
  }
  const ch = book.chapters[chapterIdx];
  const i = ch.stations.indexOf(d);
  ui.card.innerHTML = `<div class="card-inner" style="--k:${K.color}">${body}
    <div class="card-foot"><span>${i + 1} of ${ch.stations.length} in this chapter</span><button class="btn" data-do="close">Close <kbd>E</kbd></button></div></div>`;
  ui.card.classList.add('open');
  if (!visited.has(d.id)) {
    visited.add(d.id); progress.visited = [...visited]; saveProgress();
    st.setVisited(true);
    burst(st.pos.clone().setY(2), KIND[d.kind]?.color || '#fff', 26);
  }
  renderHud();
}

function closeOverlay() {
  ui.card.classList.remove('open');
  ui.panel.classList.remove('open');
  audio.duck(false);
  if (mode === 'card' || mode === 'panel') mode = 'play';
  renderHud();
}

function togglePanel(which) {
  if (mode === 'panel' && ui.panel.dataset.which === which) return closeOverlay();
  if (mode !== 'play' && mode !== 'panel') return;
  ui.card.classList.remove('open');
  mode = 'panel';
  ui.panel.dataset.which = which;
  ui.panel.innerHTML = `<div class="panel-inner">${panelHTML(which)}<button class="x" data-do="close" aria-label="Close">×</button></div>`;
  ui.panel.classList.add('open');
  audio.sfx('open', 0.4, 1.15);
}

function panelHTML(which) {
  const cfg = book.cfg;
  if (which === 'inventory') {
    const all = book.chapters.flatMap((c) => c.honors.map((h) => ({ ...h, ch: c })));
    const got = all.filter((h) => collected.has(h.id)).length;
    return `<div class="eyebrow">Inventory</div><h3>Medals <span class="count">${got} / ${all.length}</span></h3>
      <p class="hint">Honors and awards are hidden as medals around each chapter. Look for the golden beams of light.</p>
      <div class="medals">${all.map((h) => collected.has(h.id)
        ? `<div class="medal got"><div class="disc">★</div><div><b>${esc(h.title)}</b><span>${esc([h.organization, h.date].filter(Boolean).join(' · '))}</span>${h.detail ? `<span>${esc(h.detail)}</span>` : ''}</div></div>`
        : `<div class="medal"><div class="disc">?</div><div><b>Undiscovered</b><span>Hidden in Chapter ${pad(h.ch.index + 1)}: ${esc(h.ch.title)}</span></div></div>`).join('')}</div>`;
  }
  if (which === 'map') {
    return `<div class="eyebrow">Journey</div><h3>Chapters</h3>
      <div class="chapters">${book.chapters.map((c) => {
        const v = c.stations.filter((s) => visited.has(s.id)).length, h = c.honors.filter((x) => collected.has(x.id)).length;
        const pct = Math.round((v / Math.max(1, c.stations.length)) * 100);
        return `<button class="chap ${c.index === chapterIdx ? 'here' : ''}" data-do="goto" data-i="${c.index}">
          <span class="num">${pad(c.index + 1)}</span><span class="txt"><b>${esc(c.title)}</b><span>${esc(c.place)} · ${esc(c.years)}</span>
          <span class="bar"><i style="width:${pct}%"></i></span><span class="small">${v}/${c.stations.length} stops · ${h}/${c.honors.length} medals${c.index === chapterIdx ? ' · You are here' : ''}</span></span></button>`;
      }).join('')}</div>
      <div class="panel-foot"><a class="btn ghost" href="./#/activities">Read the plain CV</a><button class="btn ghost" data-do="reset">Start over</button></div>`;
  }
  // profile
  return `<div class="eyebrow">Profile</div><h3>${esc(cfg.name || 'About me')}</h3>
    ${cfg.tagline ? `<p class="tagline">${esc(cfg.tagline)}</p>` : ''}
    ${book.skills.map((s) => `<div class="skill"><b>${esc(s.title)}</b><div class="chips">${s.items.map((x) => `<span>${esc(x)}</span>`).join('')}</div></div>`).join('')}
    <div class="panel-foot"><span class="small">Visited ${visited.size} of ${book.chapters.reduce((n, c) => n + c.stations.length, 0)} stops across ${book.chapters.length} chapters.</span></div>`;
}

function openFinale() {
  togglePanel('map');
  const total = book.chapters.reduce((n, c) => n + c.stations.length, 0);
  ui.panel.querySelector('h3').insertAdjacentHTML('afterend', `<p class="hint">That's the whole story so far: ${visited.size} of ${total} stops visited and ${collected.size} of ${book.honorsTotal} medals found. Jump back into any chapter.</p>`);
}

// ---------- particles burst ----------
const bursts = [];
function burst(at, color, n = 20) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) { pos.set([at.x, at.y, at.z], i * 3); vel.push(new THREE.Vector3((Math.random() - 0.5) * 6, Math.random() * 5 + 2, (Math.random() - 0.5) * 6)); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.22, transparent: true, depthWrite: false }));
  scene.add(pts);
  bursts.push({ pts, vel, life: 1 });
}
function updateBursts(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i], p = b.pts.geometry.attributes.position.array;
    b.life -= dt * 1.1;
    b.vel.forEach((v, k) => { v.y -= 9 * dt; p[k * 3] += v.x * dt; p[k * 3 + 1] += v.y * dt; p[k * 3 + 2] += v.z * dt; });
    b.pts.geometry.attributes.position.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, b.life);
    if (b.life <= 0) { scene.remove(b.pts); b.pts.geometry.dispose(); b.pts.material.dispose(); bursts.splice(i, 1); }
  }
}

let toastTimer = 0;
function toast(html) {
  ui.toast.innerHTML = html;
  ui.toast.classList.remove('show'); void ui.toast.offsetWidth; ui.toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 3200);
}

// ---------- HUD ----------
function renderHud() {
  if (!book || !world) return;
  const ch = book.chapters[chapterIdx];
  const v = ch.stations.filter((s) => visited.has(s.id)).length, h = ch.honors.filter((x) => collected.has(x.id)).length;
  const allMedals = book.honorsTotal;
  ui.progress.innerHTML = `<div class="who">${esc(book.cfg.name || 'Playable CV')}</div><div class="where"><span>${pad(chapterIdx + 1)}/${pad(book.chapters.length)}</span>${esc(ch.title)}</div>
    <div class="dots">${ch.stations.map((s) => `<i class="${visited.has(s.id) ? 'on' : ''}" style="--k:${KIND[s.kind]?.color}"></i>`).join('')}</div>
    <div class="small">${v}/${ch.stations.length} stops · ${h}/${ch.honors.length} medals here</div>`;
  ui.hud.querySelector('[data-do="inventory"] .n').textContent = `${collected.size}/${allMedals}`;
  ui.hud.querySelector('[data-do="mute"]').classList.toggle('muted', audio.muted);
}

function nextTarget() {
  const ch = book.chapters[chapterIdx];
  const left = world.stations.filter((s) => !visited.has(s.data.id));
  if (!left.length) return { type: 'gate', pos: world.gate.group.position, name: book.chapters[chapterIdx + 1]?.title || 'The end' };
  // nearest unvisited, by distance
  let best = left[0], bd = Infinity;
  for (const s of left) { const d = s.pos.distanceToSquared(player.pos); if (d < bd) { bd = d; best = s; } }
  return { type: 'station', pos: best.pos, name: best.data.label, st: best, ch };
}

// Guide diamond hovering over the next stop.
const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: '#ffd56b', fog: false }));
diamond.scale.y = 1.5;
scene.add(diamond);

// ---------- loop ----------
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), wish = new THREE.Vector3();
let t = 0, hintHidden = false;

function update(dt) {
  t += dt;
  shared.time.value = t;
  if (!world) return;
  const canMove = mode === 'play';

  // movement
  let ix = 0, iz = 0;
  if (canMove) {
    if (keys.has('w') || keys.has('arrowup')) iz += 1;
    if (keys.has('s') || keys.has('arrowdown')) iz -= 1;
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1;
    if (keys.has('d') || keys.has('arrowright')) ix += 1;
    if (joy.id !== null) { ix += joy.x; iz -= joy.y; }
  }
  const run = keys.has('shift');
  fwd.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
  right.set(-fwd.z, 0, fwd.x);
  wish.set(0, 0, 0).addScaledVector(fwd, iz).addScaledVector(right, ix);
  const mag = Math.min(1, wish.length());
  if (mag > 0.05) wish.normalize().multiplyScalar(mag * (run ? 8.5 : 5.2));
  player.vel.lerp(wish, 1 - Math.exp(-dt * 10));
  player.pos.addScaledVector(player.vel, dt);
  // collisions
  for (const c of world.colliders) {
    const dx = player.pos.x - c.x, dz = player.pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.4;
    if (d < min && d > 1e-4) { player.pos.x = c.x + (dx / d) * min; player.pos.z = c.z + (dz / d) * min; }
  }
  const r = Math.hypot(player.pos.x, player.pos.z);
  if (r > world.playR) player.pos.multiplyScalar(world.playR / r);
  player.speed = Math.hypot(player.vel.x, player.vel.z);
  if (player.speed > 0.3) {
    const target = Math.atan2(player.vel.x, player.vel.z);
    let dy = target - player.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    player.yaw += dy * (1 - Math.exp(-dt * 12));
    if (!hintHidden && t > 1) { hintHidden = true; setTimeout(() => ui.help.classList.add('hide'), 6000); }
    // gentle auto-follow of the camera behind the player when not dragging
    if (!drag && !lookTouched) {
      let cy = player.yaw + Math.PI - cam.yaw; cy = Math.atan2(Math.sin(cy), Math.cos(cy));
      cam.yaw += cy * (1 - Math.exp(-dt * 0.8)) * Math.min(1, player.speed / 5);
    }
  }
  if (drag) lookTouched = true; else if (player.speed < 0.2) lookTouched = false;

  // avatar animation
  player.walk += dt * player.speed * 2.1;
  const sw = Math.sin(player.walk) * Math.min(1, player.speed / 4);
  avatar.g.position.copy(player.pos);
  avatar.g.rotation.y = player.yaw;
  avatar.legL.rotation.x = sw * 0.75; avatar.legR.rotation.x = -sw * 0.75;
  avatar.armL.rotation.x = -sw * 0.6; avatar.armR.rotation.x = sw * 0.6;
  avatar.hips.position.y = 0.95 + Math.abs(Math.cos(player.walk)) * 0.07 * Math.min(1, player.speed / 4) + (player.speed < 0.3 ? Math.sin(t * 2) * 0.012 : 0);
  avatar.hips.rotation.x = Math.min(1, player.speed / 8) * 0.12;
  if (player.speed > 1 && Math.sin(player.walk) * Math.sin(player.walk - dt * player.speed * 2.1) < 0 && t - lastStepAt > 0.2) { audio.step(); lastStepAt = t; }

  // stations: spin icons, find the nearest in reach
  nearest = null;
  let nd = 3.4;
  for (const s of world.stations) {
    s.icon.rotation.y += dt * 0.9;
    s.icon.position.y = 2.5 + Math.sin(t * 1.6 + s.u * 20) * 0.12;
    const d = Math.hypot(s.pos.x - player.pos.x, s.pos.z - player.pos.z);
    s.ring.material.opacity = 0.35 + Math.sin(t * 2.4 + s.u * 10) * 0.15 + (d < 3.4 ? 0.35 : 0);
    s.label.material.opacity = THREE.MathUtils.clamp((30 - d) / 10, 0, 1);
    if (d < nd) { nd = d; nearest = { type: 'station', obj: s }; }
  }
  const gd = Math.hypot(world.gate.group.position.x - player.pos.x, world.gate.group.position.z - player.pos.z);
  if (gd < 3.6 && (!nearest || gd < nd)) nearest = { type: 'gate', obj: world.gate };
  const done = world.stations.every((s) => visited.has(s.data.id));
  world.gate.portalMat.uniforms.uOn.value = THREE.MathUtils.lerp(world.gate.portalMat.uniforms.uOn.value, done ? 1 : 0.45, dt * 2);

  // honors
  for (const h of world.honors) {
    if (h.taken) continue;
    const m = h.obj.userData.medal;
    m.rotation.y += dt * 2.2;
    m.position.y = 1.3 + Math.sin(t * 2 + h.phase) * 0.18;
    if (canMove && Math.hypot(h.pos.x - player.pos.x, h.pos.z - player.pos.z) < 1.6) {
      h.taken = true; h.obj.visible = false;
      collected.add(h.data.id); progress.honors = [...collected]; saveProgress();
      audio.sfx('pickup', 0.8);
      burst(h.pos.clone().setY(1.3), '#ffd56b', 34);
      toast(`<span class="tk">Medal found</span><b>${esc(h.data.title)}</b>${h.data.organization || h.data.date ? `<span>${esc([h.data.organization, h.data.date].filter(Boolean).join(' · '))}</span>` : ''}`);
      renderHud();
    }
  }

  // guide
  const target = nextTarget();
  diamond.position.set(target.pos.x, (target.type === 'gate' ? 7.4 : 5.5) + Math.sin(t * 2.5) * 0.2, target.pos.z);
  diamond.rotation.y += dt * 2;
  const tdist = Math.round(Math.hypot(target.pos.x - player.pos.x, target.pos.z - player.pos.z));
  ui.guide.innerHTML = `<i>◆</i> ${target.type === 'gate' ? 'Chapter complete. Head to the gate' : 'Next'}: <b>${esc(target.name)}</b> <span>${tdist} m</span>`;

  // prompt
  if (mode === 'play' && nearest) {
    const label = nearest.type === 'gate'
      ? (book.chapters[chapterIdx + 1] ? `Travel to <b>${esc(book.chapters[chapterIdx + 1].title)}</b>` : '<b>Finish the journey</b>')
      : `Open <b>${esc(nearest.obj.data.label)}</b>`;
    ui.prompt.innerHTML = `<kbd>E</kbd> ${label}`;
    ui.prompt.classList.add('show'); ui.act.classList.add('show');
  } else { ui.prompt.classList.remove('show'); ui.act.classList.remove('show'); }

  for (const f of world.update) f(dt, t, player.pos);
  updateBursts(dt);
  world.followSun(player.pos);
  updateCamera(dt);
}

function cameraGoal(out) {
  const cp = Math.cos(cam.pitch);
  out.set(player.pos.x + Math.sin(cam.yaw) * cp * cam.dist, player.pos.y + 1.6 + Math.sin(cam.pitch) * cam.dist, player.pos.z + Math.cos(cam.yaw) * cp * cam.dist);
  return out;
}
const _goal = new THREE.Vector3();
function updateCamera(dt) {
  cameraGoal(_goal);
  // Pull the camera in when something stands between it and the player.
  const px = player.pos.x, pz = player.pos.z, gx = _goal.x - px, gz = _goal.z - pz, len2 = gx * gx + gz * gz;
  let k = 1;
  for (const c of world.colliders) {
    if (c.r < 0.4) continue;
    const t0 = THREE.MathUtils.clamp(((c.x - px) * gx + (c.z - pz) * gz) / len2, 0, 1);
    const d = Math.hypot(px + gx * t0 - c.x, pz + gz * t0 - c.z);
    if (d < c.r + 0.45 && t0 > 0.05) k = Math.min(k, Math.max(0.3, t0 - (c.r + 0.45 - d) / Math.sqrt(len2)));
  }
  if (k < 1) _goal.set(px + gx * k, player.pos.y + 1.6 + (_goal.y - player.pos.y - 1.6) * k, pz + gz * k);
  cam.pos.lerp(_goal, 1 - Math.exp(-dt * 8));
  cam.look.lerp(_goal.set(player.pos.x, player.pos.y + 1.5, player.pos.z), 1 - Math.exp(-dt * 12));
  camera.position.copy(cam.pos);
  camera.lookAt(cam.look);
}
function snapCamera() {
  cameraGoal(cam.pos);
  cam.look.set(player.pos.x, player.pos.y + 1.5, player.pos.z);
  camera.position.copy(cam.pos); camera.lookAt(cam.look);
}

// Title screen: slow orbit around the first chapter.
function titleOrbit(dt) {
  t += dt; shared.time.value = t;
  if (!world) return;
  const a = t * 0.06, r = 34;
  camera.position.set(Math.cos(a) * r, 13, Math.sin(a) * r);
  camera.lookAt(0, 2, 0);
  for (const f of world.update) f(dt, t, camera.position);
  for (const s of world.stations) s.icon.rotation.y += dt * 0.9;
  world.followSun(new THREE.Vector3());
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (mode === 'title') titleOrbit(dt); else update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function start() {
  if (started) return;
  started = true;
  audio.init();
  ui.title.classList.add('gone');
  ui.root.classList.add('playing');
  mode = 'play';
  loadChapter(progress.chapter || 0);
}

// For automated checks: what's on screen, in words.
window.render_game_to_text = () => JSON.stringify({
  mode, chapter: chapterIdx, chapterTitle: book?.chapters[chapterIdx]?.title,
  player: { x: +player.pos.x.toFixed(1), z: +player.pos.z.toFixed(1), yaw: +player.yaw.toFixed(2) },
  nearest: nearest ? (nearest.type === 'gate' ? 'gate' : nearest.obj.data.label) : null,
  stations: world?.stations.map((s) => ({ label: s.data.label, x: +s.pos.x.toFixed(1), z: +s.pos.z.toFixed(1), visited: visited.has(s.data.id) })),
  honors: world?.honors.map((h) => ({ title: h.data.title, x: +h.pos.x.toFixed(1), z: +h.pos.z.toFixed(1), taken: h.taken })),
  gate: world && { x: +world.gate.group.position.x.toFixed(1), z: +world.gate.group.position.z.toFixed(1) },
  axes: 'x/z ground plane, y up; camera yaw 0 looks toward -z',
});
window.__play = { player, cam, goToChapter, interact, get world() { return world; } };

// ---------- boot ----------
async function boot() {
  await Promise.race([Promise.all([document.fonts.load('400 40px "DM Serif Display"'), document.fonts.load('700 20px "Space Mono"')]), new Promise((r) => setTimeout(r, 1500))]);
  if (!store.state || !store.state.activities?.length) {
    ui.title.innerHTML = `<div class="title-inner"><div class="kicker">Playable CV</div><h1>Nothing to play yet</h1><p class="lead">Open the tracker on this device and connect it to GitHub first. This page reads the same data.</p><a class="btn big" href="./">Open the tracker</a></div>`;
    return;
  }
  book = buildChapters(store.state);
  if (!book.chapters.length) {
    ui.title.innerHTML = `<div class="title-inner"><h1>No activities with a location yet</h1><a class="btn big" href="./#/activities">Go to Activities</a></div>`;
    return;
  }
  const cfg = book.cfg;
  ui.title.querySelector('h1').textContent = cfg.name || 'Playable CV';
  ui.title.querySelector('.lead').textContent = `${cfg.tagline ? `${cfg.tagline} ` : ''}Walk through each chapter, open every stop, and find the medals.`;
  ui.title.querySelector('.chips').innerHTML = book.chapters.map((c) => `<span><b>${pad(c.index + 1)}</b> ${esc(c.title)}</span>`).join('');
  ui.title.querySelector('[data-do="start"]').textContent = progress.visited.length ? 'Continue' : 'Start';
  // Build the first chapter behind the title.
  chapterIdx = progress.chapter || 0;
  const ch = book.chapters[Math.min(chapterIdx, book.chapters.length - 1)];
  world = buildWorld(ch, { visited, collected });
  scene.add(world.group); scene.fog = world.fog;
  renderer.toneMapping = world.T.tone === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = world.T.exposure;
  avatar.g.position.copy(world.spawn);
  ui.root.classList.add('ready');
  // Refresh from GitHub quietly; rebuild only on the title screen so play isn't interrupted.
  if (store.isGitHub) store.pull({ silent: true }).catch(() => {});
  store.subscribe((kind) => {
    if (kind !== 'data' || mode !== 'title') return;
    book = buildChapters(store.state);
  });
}

frame();
boot();
