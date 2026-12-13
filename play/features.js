// Places to play in a chapter: a fishing pond, a soccer field, a tennis court, cricket nets, a food stand, a school.
// Each builder makes its scenery in a local frame (long axis = local z) and returns a feature:
//   { kind, pos, range, prompt(api) -> html|null, interact(api), update(dt, t, api), mini? { start, update, key, stop } }
import * as THREE from './vendor/three.module.min.js';
import { Builder, mat4, shared } from './geo.js';
import { makeLabel } from './world.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PKEY = 'rt:play:games';
const store = (() => { try { return JSON.parse(localStorage.getItem(PKEY) || '{}'); } catch { return {}; } })();
const save = () => localStorage.setItem(PKEY, JSON.stringify(store));
export const gameStats = () => store;

// Footprint radius of each feature, used to place them around the loop.
export const FOOTPRINT = { pond: 8, soccer: 10.5, tennis: 9, cricket: 9.5, foodstand: 3.2, school: 7.5 };

export function buildFeature(cfg, ctx, x, z, angle) {
  const fn = BUILD[cfg.type];
  if (!fn) return null;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = -angle; // local z runs along the loop; local +x points outward
  ctx.group.add(group);
  group.updateMatrix();
  const M = group.matrix.clone(), Mi = M.clone().invert();
  const toWorld = (lx, lz, y = 0) => new THREE.Vector3(lx, y, lz).applyMatrix4(M);
  const toLocal = (v) => v.clone().applyMatrix4(Mi);
  return fn(cfg, { ...ctx, group, toWorld, toLocal, angle, origin: new THREE.Vector3(x, 0, z) });
}

const featureLabels = [];
export const takeFeatureLabels = () => featureLabels.splice(0);
const label = (g, text, sub, accent, y, x = 0, z = 0, scale = 1.1) => { const l = makeLabel(text, sub, accent, scale); l.position.set(x, y, z); g.add(l); featureLabels.push(l); return l; };
const flatMesh = (b) => b.mesh(shared.flat);

// ======================================================================
// Fishing pond
// ======================================================================
const FISH = [
  { name: 'Bluegill', colors: ['#6f8f6a', '#f2a541'], lb: [0.2, 0.9], diff: 0.25, w: 30, blurb: 'A pond classic. Everyone’s first fish.' },
  { name: 'Yellow Perch', colors: ['#c9b24a', '#3d4a2a'], lb: [0.3, 1.2], diff: 0.3, w: 22, blurb: 'Striped and feisty. Great in a fish fry.' },
  { name: 'Black Crappie', colors: ['#9aa39a', '#2b2f2b'], lb: [0.4, 1.8], diff: 0.38, w: 16, blurb: 'Speckled and silvery. Bites best at dusk.' },
  { name: 'Largemouth Bass', colors: ['#5d7a3a', '#2a3a1c'], lb: [1.2, 5.5], diff: 0.55, w: 12, blurb: 'Jumps and shakes its head. Keep the line tight.' },
  { name: 'Channel Catfish', colors: ['#7d8794', '#3a3f48'], lb: [2, 9], diff: 0.6, w: 9, blurb: 'Whiskered bottom-dweller that pulls hard.' },
  { name: 'Common Carp', colors: ['#b08a3e', '#5a4420'], lb: [3, 14], diff: 0.62, w: 7, blurb: 'Big, golden and stubborn.' },
  { name: 'Northern Pike', colors: ['#6b8a4a', '#d9d9a0'], lb: [3, 12], diff: 0.78, w: 4, blurb: 'All teeth. A real fight.' },
  { name: 'Walleye', colors: ['#b5a24a', '#e8e3c8'], lb: [1.5, 8], diff: 0.72, w: 4, blurb: 'Glassy eyes, prized catch. A prairie favorite.' },
];

function pond(cfg, ctx) {
  const { group } = ctx;
  const R = 6.5;
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(R + 1.1, R + 1.4, 0.12, 28), '#b9a27a', 0, 0.06, 0, { jitter: 0.08 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2; b.add(new THREE.DodecahedronGeometry(0.35 + Math.random() * 0.3, 0), '#8f8a80', Math.cos(a) * (R + 0.9), 0.15, Math.sin(a) * (R + 0.9), { jitter: 0.2 }); }
  // Dock along local +x (outward from the loop, the player walks out on it)
  const dockLen = 4.2;
  for (let i = 0; i < 9; i++) b.add(new THREE.BoxGeometry(0.42, 0.08, 1.6), i % 2 ? '#9c7a52' : '#8c6c46', R + 0.6 - i * 0.47, 0.42, 0);
  for (const [px, pz] of [[R + 0.4, 0.75], [R + 0.4, -0.75], [R - 3.4, 0.75], [R - 3.4, -0.75]]) b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.9, 5), '#6b5236', px, 0.1, pz);
  // a bench on the shore
  b.add(new THREE.BoxGeometry(0.5, 0.08, 1.8), '#d9cbb0', R + 2.4, 0.48, -2.3); b.add(new THREE.BoxGeometry(0.08, 0.45, 1.8), '#d9cbb0', R + 2.65, 0.75, -2.3);
  for (const s of [-0.7, 0.7]) b.add(new THREE.BoxGeometry(0.5, 0.48, 0.08), '#5a5a5a', R + 2.4, 0.24, -2.3 + s);
  group.add(flatMesh(b));
  const water = new THREE.Mesh(new THREE.CircleGeometry(R, 40), new THREE.MeshStandardMaterial({ color: '#4f7f8f', roughness: 0.15, metalness: 0.15, emissive: '#1d3a44', emissiveIntensity: 0.35 }));
  water.rotation.x = -Math.PI / 2; water.position.y = 0.16; group.add(water);
  // reeds and lily pads
  const reeds = new Builder();
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.35) continue; const r = R - 0.2 + Math.random() * 0.6; reeds.add(new THREE.ConeGeometry(0.04, 1.1 + Math.random() * 0.6, 3), '#5f7f3a', Math.cos(a) * r, 0.6, Math.sin(a) * r); if (i % 4 === 0) reeds.add(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 5), '#5a3a22', Math.cos(a) * r, 1.3, Math.sin(a) * r); }
  for (let i = 0; i < 9; i++) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * (R - 2.5); if (Math.cos(a) > 0.6) continue; reeds.add(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 8), '#4f8a3a', Math.cos(a) * r, 0.18, Math.sin(a) * r); if (i % 3 === 0) reeds.add(new THREE.SphereGeometry(0.1, 6, 4), '#f4c6d6', Math.cos(a) * r, 0.24, Math.sin(a) * r); }
  group.add(reeds.mesh(shared.flat, { cast: false }));
  label(group, cfg.label || 'Fishing pond', 'Fishing', '#7fd3e8', 3.4, -R - 1.2, 0, 1.1);

  const center = ctx.origin.clone();
  const spotLocal = new THREE.Vector3(R - 3.1, 0, 0);
  const spot = ctx.toWorld(spotLocal.x, spotLocal.z);
  const castLocal = new THREE.Vector3(0.8, 0.16, 0);
  // Water blocks walking, except on the dock.
  ctx.constraints.push((p) => {
    const l = ctx.toLocal(p);
    const d = Math.hypot(l.x, l.z);
    if (d >= R + 0.2) return;
    if (l.x > R - 3.4 && Math.abs(l.z) < 0.7) { p.y = Math.max(p.y, 0); return 0.38; } // on the dock: stand on the planks
    const k = (R + 0.2) / Math.max(d, 1e-3);
    const w = ctx.toWorld(l.x * k, l.z * k); p.x = w.x; p.z = w.z;
  });

  // ---------- the minigame ----------
  const bobber = new THREE.Group();
  const bb = new Builder(); bb.add(new THREE.SphereGeometry(0.12, 8, 6), '#e33b3b', 0, 0.04, 0); bb.add(new THREE.SphereGeometry(0.121, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2.2), '#ffffff', 0, 0.05, 0); bb.add(new THREE.CylinderGeometry(0.015, 0.015, 0.18, 4), '#222', 0, 0.2, 0);
  bobber.add(bb.mesh(shared.flat)); bobber.visible = false; group.add(bobber);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#f4f4f4', transparent: true, opacity: 0.8 }));
  line.visible = false; line.frustumCulled = false; ctx.group.add(line);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 1.9, 5), new THREE.MeshStandardMaterial({ color: '#3a2a1c' }));
  rod.geometry.translate(0, 0.95, 0);
  const tip = new THREE.Object3D(); tip.position.y = 1.9; rod.add(tip);
  const ripples = [];
  const ui = document.createElement('div'); ui.className = 'mini fishing'; ui.innerHTML = `<div class="mini-title">Fishing</div><div class="mini-msg"></div><div class="meter"><div class="zone"></div><div class="fish">🐟</div></div><div class="catchbar"><i></i></div><div class="mini-keys"></div>`;
  document.getElementById('game').appendChild(ui);
  const $card = document.createElement('div'); $card.className = 'mini catch-card'; document.getElementById('game').appendChild($card);
  // Leaderboard beside the pond: biggest catches, the species collection, and recent catches.
  const $board = document.createElement('div'); $board.className = 'mini fish-board'; document.getElementById('game').appendChild($board);
  const allSpecies = () => [...FISH, ...(cfg.legendary ? [{ name: cfg.legendary.name, colors: cfg.legendary.colors || ['#5a4a3a', '#c9b48a'], legendary: true }] : [])];
  const ago = (ms) => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : `${Math.round(m / 1440)}d ago`; };
  function renderBoard() {
    const log = store.fishLog || [], fish = store.fish || {};
    const top = [...log].sort((a, b) => b.lb - a.lb).slice(0, 5);
    const sp = allSpecies();
    $board.innerHTML = `<div class="mini-title">Fish log</div>
      <div class="fb-sub">${log.length} caught · ${Object.keys(fish).length}/${sp.length} species</div>
      <h5>Biggest catches</h5>
      ${top.length ? `<ol class="fb-top">${top.map((f, i) => `<li><span class="rk">${i + 1}</span><b>${esc(f.name)}</b><span>${f.lb} lb</span></li>`).join('')}</ol>` : '<p class="fb-empty">Nothing yet. Walk out on the dock and cast!</p>'}
      <h5>Collection</h5>
      <div class="fb-grid">${sp.map((f) => { const r = fish[f.name]; return `<div class="fb-sp ${r ? 'got' : ''} ${f.legendary ? 'leg' : ''}" title="${esc(r ? `${f.name}: ${r.n} caught, best ${r.best} lb` : '???')}"><svg viewBox="0 0 120 60" width="48" height="24">${fishSVG(r ? f.colors : ['#3a3f48', '#2b2f36'])}</svg><span>${r ? esc(f.name) : '???'}</span><i>${r ? `×${r.n} · ${r.best} lb` : ''}</i></div>`; }).join('')}</div>
      ${log.length ? `<h5>Recent</h5><ul class="fb-recent">${log.slice(0, 6).map((f) => `<li><b>${esc(f.name)}</b> ${f.lb} lb <span>${ago(f.at)}</span></li>`).join('')}</ul>` : ''}`;
  }
  let boardOn = false;
  let api__ = null;
  $card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fish]'); if (!b) return;
    $card.classList.remove('on');
    if (b.dataset.fish === 'leave') { api__?.leaveMini?.(); return; }
    show('ready'); $msg.textContent = 'Press Space to cast.'; setKeys('<kbd>Space</kbd> cast · <kbd>Esc</kbd> leave');
  });
  const $msg = ui.querySelector('.mini-msg'), $meter = ui.querySelector('.meter'), $zone = ui.querySelector('.zone'), $fish = ui.querySelector('.fish'), $bar = ui.querySelector('.catchbar i'), $keys = ui.querySelector('.mini-keys');
  const st = { phase: 'idle', t: 0, hold: false, zone: 0.2, zoneV: 0, fish: 0.5, fishT: 0.5, prog: 0.3, sp: null, lb: 0, castT: 0, bob: new THREE.Vector3() };
  store.fish ??= {};

  const pickFish = () => {
    const pool = [...FISH];
    if (cfg.legendary) pool.push({ name: cfg.legendary.name, colors: cfg.legendary.colors || ['#5a4a3a', '#c9b48a'], lb: cfg.legendary.lb || [6, 11], diff: 0.85, w: 1.2, blurb: cfg.legendary.blurb || 'A legend.', legendary: true });
    const total = pool.reduce((n, f) => n + f.w, 0);
    let r = Math.random() * total;
    for (const f of pool) { if ((r -= f.w) <= 0) return f; }
    return pool[0];
  };
  const setKeys = (html) => ($keys.innerHTML = html);
  const show = (phase) => { st.phase = phase; st.t = 0; ui.dataset.phase = phase; };

  const mini = {
    start(api) {
      api__ = api;
      api.lockPlayer(spot, Math.atan2(center.x - spot.x, center.z - spot.z));
      api.avatar.armR.add(rod); rod.position.set(0, -0.7, 0.05); rod.rotation.set(0.9, 0, 0); api.avatar.armR.rotation.set(-0.6, 0, -0.15);
      ui.classList.add('on');
      show('ready'); $msg.textContent = 'Press Space to cast.'; setKeys('<kbd>Space</kbd> cast · <kbd>Esc</kbd> leave');
    },
    stop(api) {
      api.avatar.armR.remove(rod); bobber.visible = false; line.visible = false; ui.classList.remove('on'); $card.classList.remove('on'); show('idle');
    },
    key(api, k, down) {
      const act = k === ' ' || k === 'e' || k === 'enter' || k === 'pointer';
      if (!act) return;
      if (st.phase === 'reel') { st.hold = down; return; }
      if (!down) return;
      if (st.phase === 'caught') return; // only the button moves on from a catch
      if (st.phase === 'ready' || st.phase === 'done') {
        show('cast'); api.audio.whoosh?.(); $msg.textContent = '';
        const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 2.6;
        st.bob.copy(ctx.toWorld(castLocal.x + Math.cos(a) * r * 0.6 - 1.2, Math.sin(a) * r, 0.16));
        st.waitFor = 1.6 + Math.random() * 3.4;
      } else if (st.phase === 'wait') {
        $msg.textContent = 'Too early! Wait for the bobber to dip.'; show('ready'); bobber.visible = false; line.visible = false; setKeys('<kbd>Space</kbd> cast · <kbd>Esc</kbd> leave');
      } else if (st.phase === 'bite') {
        st.sp = pickFish(); st.lb = +(st.sp.lb[0] + Math.random() * (st.sp.lb[1] - st.sp.lb[0])).toFixed(1);
        st.zone = 0.15; st.zoneV = 0; st.fish = 0.5; st.fishT = 0.5; st.prog = 0.3; st.hold = true;
        $zone.style.height = `${(0.36 - st.sp.diff * 0.16) * 100}%`;
        show('reel'); $msg.textContent = 'Hold Space to keep the fish in the green zone!'; setKeys('<kbd>Hold Space</kbd> reel up · <kbd>Release</kbd> let line drop');
        api.audio.sfx('open', 0.5, 1.4);
      }
    },
    update(api, dt, t) {
      st.t += dt;
      const tipW = new THREE.Vector3(); tip.getWorldPosition(tipW);
      if (st.phase === 'cast') {
        const k = Math.min(1, st.t / 0.7);
        bobber.visible = line.visible = true;
        const p = tipW.clone().lerp(st.bob, k); p.y += Math.sin(k * Math.PI) * 2.2;
        bobber.position.copy(ctx.toLocal(p));
        rod.rotation.x = 0.9 - Math.sin(k * Math.PI) * 0.9;
        if (k >= 1) { show('wait'); ripple(st.bob); setKeys('<kbd>Space</kbd> when the bobber dips'); $msg.textContent = 'Waiting for a bite…'; }
      } else if (st.phase === 'wait') {
        bobber.position.copy(ctx.toLocal(st.bob)); bobber.position.y = 0.16 + Math.sin(t * 2.4) * 0.02 + (Math.sin(t * 9) > 0.97 ? -0.04 : 0);
        if (st.t > st.waitFor) { show('bite'); ripple(st.bob); api.audio.sfx('pickup', 0.35, 0.7); $msg.innerHTML = '<b class="bang">!</b> Bite! Press Space now!'; }
      } else if (st.phase === 'bite') {
        bobber.position.copy(ctx.toLocal(st.bob)); bobber.position.y = 0.05 + Math.sin(t * 30) * 0.04;
        if (st.t > 0.95) { $msg.textContent = 'It got away. Too slow!'; show('ready'); bobber.visible = line.visible = false; setKeys('<kbd>Space</kbd> cast again · <kbd>Esc</kbd> leave'); }
      } else if (st.phase === 'reel') {
        const sp = st.sp, zh = 0.36 - sp.diff * 0.16;
        st.zoneV += (st.hold ? 2.6 : -2.2) * dt; st.zoneV *= Math.pow(0.12, dt);
        st.zone += st.zoneV * dt;
        if (st.zone < 0) { st.zone = 0; st.zoneV = Math.abs(st.zoneV) * 0.3; } if (st.zone > 1 - zh) { st.zone = 1 - zh; st.zoneV = 0; }
        if (Math.random() < dt * (0.8 + sp.diff * 2.6)) st.fishT = Math.random();
        st.fish += (st.fishT - st.fish) * Math.min(1, dt * (1.2 + sp.diff * 3.5)) + Math.sin(t * (5 + sp.diff * 8)) * dt * sp.diff * 0.5;
        st.fish = THREE.MathUtils.clamp(st.fish, 0.02, 0.98);
        const inZone = st.fish >= st.zone && st.fish <= st.zone + zh;
        st.prog += (inZone ? 0.32 : -0.22 - sp.diff * 0.08) * dt;
        $zone.style.bottom = `${st.zone * 100}%`; $zone.classList.toggle('hot', inZone);
        $fish.style.bottom = `calc(${st.fish * 100}% - 12px)`;
        $bar.style.width = `${THREE.MathUtils.clamp(st.prog, 0, 1) * 100}%`;
        bobber.position.copy(ctx.toLocal(st.bob)); bobber.position.y = 0.06 + Math.sin(t * 18) * 0.03;
        bobber.position.x += Math.sin(t * 3) * 0.3 * (st.fish - 0.5);
        rod.rotation.x = 0.6 - (st.hold ? 0.4 : 0) + Math.sin(t * 20) * 0.03;
        if (Math.random() < dt * 4) ripple(ctx.toWorld(bobber.position.x, bobber.position.z, 0.16));
        if (st.prog >= 1) caught(api); else if (st.prog <= 0) { $msg.textContent = `The ${sp.legendary ? 'legend' : 'fish'} slipped the hook!`; show('done'); bobber.visible = line.visible = false; setKeys('<kbd>Space</kbd> cast again · <kbd>Esc</kbd> leave'); }
      }
      if (line.visible) {
        const bw = new THREE.Vector3(); bobber.getWorldPosition(bw);
        const pos = lineGeo.attributes.position; pos.setXYZ(0, tipW.x, tipW.y, tipW.z); pos.setXYZ(1, bw.x, bw.y + 0.12, bw.z); pos.needsUpdate = true;
      }
      updateRipples(dt);
    },
  };

  if (location.hostname === 'localhost') window.__fishTest = { st, caught: (api) => { st.sp = pickFish(); st.lb = 2.4; caught(api); } };
  function caught(api) {
    const sp = st.sp, rec = (store.fish[sp.name] ||= { n: 0, best: 0 });
    const isNew = rec.n === 0, record = st.lb > rec.best;
    rec.n++; rec.best = Math.max(rec.best, st.lb);
    (store.fishLog ||= []).unshift({ name: sp.name, lb: st.lb, at: Date.now(), legendary: !!sp.legendary }); store.fishLog.length = Math.min(store.fishLog.length, 200);
    save(); renderBoard();
    show('caught'); bobber.visible = line.visible = false;
    api.audio.sfx('pickup', 0.9, sp.legendary ? 0.8 : 1.1);
    api.burst(spot.clone().setY(1.6), sp.legendary ? '#ffd56b' : '#7fd3e8', 30);
    $msg.textContent = '';
    const total = FISH.length + (cfg.legendary ? 1 : 0);
    $card.innerHTML = `<div class="kick">${sp.legendary ? 'Legendary catch!' : 'You caught a fish!'}</div>
      <svg viewBox="0 0 120 60" width="240" height="120">${fishSVG(sp.colors)}</svg>
      <h3>${esc(sp.name)}</h3><div class="lb">${st.lb} lb${isNew ? ' <span class="new">New species!</span>' : record ? ' <span class="new">Personal best!</span>' : ''}</div>
      <p>${esc(sp.blurb)}</p><div class="tally">${Object.keys(store.fish).length}/${total} species caught · ${rec.n} ${esc(sp.name)} so far</div>
      <div class="btns"><button class="btn" data-fish="again">Keep fishing</button><button class="btn ghost" data-fish="leave">Done</button></div>`;
    $card.classList.add('on');
    setKeys('<kbd>Esc</kbd> leave');
  }

  function ripple(at) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.16, 24), new THREE.MeshBasicMaterial({ color: '#dff4fb', transparent: true, opacity: 0.7, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.copy(at).setY(0.18); ctx.group.add(m); ripples.push({ m, life: 1 });
  }
  function updateRipples(dt) {
    for (let i = ripples.length - 1; i >= 0; i--) { const r = ripples[i]; r.life -= dt * 0.8; r.m.scale.setScalar(1 + (1 - r.life) * 6); r.m.material.opacity = r.life * 0.7; if (r.life <= 0) { ctx.group.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); ripples.splice(i, 1); } }
  }

  return {
    kind: 'pond', pos: spot, range: 2.2, pond: { x: center.x, z: center.z, r: R },
    prompt: () => `Fish at <b>${esc(cfg.label || 'the pond')}</b>`,
    interact: (api) => api.startMini(mini),
    update(dt, t, api) {
      if (st.phase === 'idle') updateRipples(dt);
      const near = st.phase !== 'idle' || Math.hypot(api.player.pos.x - center.x, api.player.pos.z - center.z) < R + 9;
      if (near !== boardOn) { boardOn = near; if (near) renderBoard(); $board.classList.toggle('on', near); }
    },
    mini,
  };
}

export function fishSVG([body, accent]) {
  return `<path d="M10 30 C30 5 75 5 95 30 C75 55 30 55 10 30Z" fill="${body}"/><path d="M93 30 L115 12 L110 30 L115 48Z" fill="${accent}"/><path d="M40 12 C50 2 65 4 70 12Z" fill="${accent}" opacity=".8"/><circle cx="26" cy="27" r="4" fill="#fff"/><circle cx="26" cy="27" r="2" fill="#111"/><path d="M45 18 L45 42 M58 16 L58 44 M71 18 L71 42" stroke="${accent}" stroke-width="3" opacity=".45"/>`;
}

// ======================================================================
// Soccer field: kick the ball into either goal
// ======================================================================
function soccer(cfg, ctx) {
  const { group } = ctx;
  const W = 11, L = 19, GW = 3.6, GH = 1.8, GD = 1.1;
  const b = new Builder();
  for (let i = 0; i < 8; i++) b.add(new THREE.BoxGeometry(W + 2, 0.06, (L + 2) / 8), i % 2 ? '#4f9a3c' : '#5aa845', 0, 0.06, -L / 2 - 1 + (i + 0.5) * (L + 2) / 8);
  const line = (w, d, x, z) => b.add(new THREE.BoxGeometry(w, 0.02, d), '#f4f4ef', x, 0.1, z);
  line(W, 0.1, 0, L / 2); line(W, 0.1, 0, -L / 2); line(0.1, L, W / 2, 0); line(0.1, L, -W / 2, 0); line(W, 0.1, 0, 0);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.add(new THREE.BoxGeometry(0.1, 0.02, 0.42), '#f4f4ef', Math.cos(a) * 1.8, 0.1, Math.sin(a) * 1.8, { ry: -a }); }
  for (const s of [1, -1]) {
    line(5.6, 0.1, 0, s * (L / 2 - 2.6)); line(0.1, 2.6, 2.8, s * (L / 2 - 1.3)); line(0.1, 2.6, -2.8, s * (L / 2 - 1.3));
    // goal frame
    const gz = s * L / 2;
    b.add(new THREE.CylinderGeometry(0.06, 0.06, GH, 6), '#ffffff', GW / 2, GH / 2, gz); b.add(new THREE.CylinderGeometry(0.06, 0.06, GH, 6), '#ffffff', -GW / 2, GH / 2, gz);
    b.add(new THREE.CylinderGeometry(0.06, 0.06, GW, 6), '#ffffff', 0, GH, gz, { rz: Math.PI / 2 });
    b.add(new THREE.CylinderGeometry(0.03, 0.03, GW, 4), '#dddddd', 0, 0.05, gz + s * GD, { rz: Math.PI / 2 });
    for (const x of [GW / 2, -GW / 2]) b.add(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(GH, GD), 4), '#dddddd', x, GH / 2, gz + s * GD / 2, { rx: s * Math.atan2(GD, GH) });
  }
  // corner flags and a small bleacher
  for (const [x, z] of [[W / 2, L / 2], [-W / 2, L / 2], [W / 2, -L / 2], [-W / 2, -L / 2]]) { b.add(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 4), '#eeeeee', x, 0.65, z); b.add(new THREE.BoxGeometry(0.02, 0.28, 0.36), '#ff8c42', x, 1.15, z + 0.18); }
  for (let r = 0; r < 3; r++) b.add(new THREE.BoxGeometry(1.0, 0.12, 8), '#b8bec9', W / 2 + 1.8 + r * 0.9, 0.4 + r * 0.45, 0);
  for (let r = 0; r < 3; r++) for (const z of [-3.6, 0, 3.6]) b.add(new THREE.BoxGeometry(0.08, 0.4 + r * 0.45, 0.08), '#6b7280', W / 2 + 1.8 + r * 0.9, (0.4 + r * 0.45) / 2, z);
  group.add(flatMesh(b));
  // goal nets as translucent planes
  const netMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false, wireframe: true });
  for (const s of [1, -1]) {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(GW, Math.hypot(GH, GD), 10, 6), netMat); back.position.set(0, GH / 2, s * (L / 2 + GD / 2)); back.rotation.x = -s * Math.atan2(GD, GH); group.add(back);
    for (const x of [GW / 2, -GW / 2]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(GD, GH, 4, 6), netMat); side.position.set(x, GH / 2, s * (L / 2 + GD / 2)); side.rotation.y = Math.PI / 2; group.add(side); }
  }
  label(group, cfg.label || 'Soccer field', 'Soccer · kick it in', '#6be3a4', 3.4, -W / 2 - 1, 0, 1.0);
  // posts collide with the player
  for (const s of [1, -1]) for (const x of [GW / 2, -GW / 2]) { const p = ctx.toWorld(x, s * L / 2); ctx.colliders.push({ x: p.x, z: p.z, r: 0.12 }); }

  // ball
  const ballGeo = new THREE.IcosahedronGeometry(0.24, 1);
  const cols = []; const pos = ballGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 3) { const dark = (Math.floor(i / 3) % 5) === 0; for (let k = 0; k < 3; k++) cols.push(...(dark ? [0.08, 0.08, 0.08] : [0.95, 0.95, 0.95])); }
  ballGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ball = new THREE.Mesh(ballGeo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 }));
  ball.castShadow = true; ctx.group.add(ball);
  const home = ctx.toWorld(0, 0, 0.24);
  const B = { p: home.clone(), v: new THREE.Vector3(), resetIn: 0 };
  ball.position.copy(B.p);
  store.goals ??= 0;
  const feature = {
    kind: 'soccer', pos: B.p, range: 1.7,
    prompt: () => 'Kick the <b>ball</b> · run into it to dribble',
    interact(api) {
      const pl = api.player;
      // kick along the line from the player through the ball (or the way he faces, if right on top of it)
      let dx = B.p.x - pl.pos.x, dz = B.p.z - pl.pos.z, d = Math.hypot(dx, dz);
      if (d < 0.25) { dx = Math.sin(pl.yaw); dz = Math.cos(pl.yaw); d = 1; }
      const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw);
      let kx = dx / d * 0.6 + fx * 0.4, kz = dz / d * 0.6 + fz * 0.4; const kl = Math.hypot(kx, kz) || 1; kx /= kl; kz /= kl;
      const power = 13 + Math.min(5, Math.hypot(pl.vel.x, pl.vel.z));
      B.v.set(kx * power, 4.5, kz * power);
      B.p.x = pl.pos.x + kx * 0.9; B.p.z = pl.pos.z + kz * 0.9; B.p.y = Math.max(B.p.y, 0.3);
      B.noTouch = 0.45;
      pl.yaw = Math.atan2(kx, kz);
      api.audio.kick?.(); api.kickAnim?.();
    },
    update(dt, t, api) {
      if (B.resetIn > 0) { B.resetIn -= dt; if (B.resetIn <= 0) { B.p.copy(home); B.v.set(0, 0, 0); } }
      // player dribble
      const pl = api.player, dx = B.p.x - pl.pos.x, dz = B.p.z - pl.pos.z, d = Math.hypot(dx, dz);
      B.noTouch = Math.max(0, (B.noTouch || 0) - dt);
      if (B.noTouch <= 0 && d < 0.65 && B.p.y < 0.9 + pl.pos.y) {
        // running into the ball nudges it ahead (a dribble); a header if he jumps into it
        const nx = dx / (d || 1), nz = dz / (d || 1);
        const into = Math.max(0, pl.vel.x * nx + pl.vel.z * nz);
        const sp = Math.max(2.2, into * 1.5);
        const vn = B.v.x * nx + B.v.z * nz;
        if (vn < sp) { B.v.x += (sp - vn) * nx; B.v.z += (sp - vn) * nz; }
        if (pl.vy > 1) { B.v.y = 6; B.v.x += nx * 4; B.v.z += nz * 4; }
        B.p.x = pl.pos.x + nx * 0.65; B.p.z = pl.pos.z + nz * 0.65;
        if (into > 3 && Math.random() < 0.15) api.audio.thock?.(0.3);
      }
      // physics
      B.v.y -= 9.8 * dt;
      B.p.addScaledVector(B.v, dt);
      if (B.p.y < 0.24) { B.p.y = 0.24; if (B.v.y < -1) { B.v.y = -B.v.y * 0.5; } else B.v.y = 0; const f = Math.pow(0.45, dt); B.v.x *= f; B.v.z *= f; }
      // goal and nets, in field coordinates
      const l = ctx.toLocal(B.p);
      for (const s of [1, -1]) {
        const inMouth = Math.abs(l.x) < GW / 2 - 0.2 && l.y < GH;
        if (inMouth && s * l.z > L / 2 + 0.2 && s * l.z < L / 2 + GD + 0.5 && B.resetIn <= 0) {
          B.resetIn = 2.4; store.goals++; save();
          api.toast(`<span class="tk">Goal!</span><b>${store.goals === 1 ? 'First goal!' : `${store.goals} goals scored`}</b>`);
          api.burst(B.p.clone().setY(1.2), '#ffffff', 40); api.burst(B.p.clone().setY(1.4), '#6be3a4', 30); api.audio.cheer?.();
        }
        if (inMouth && s * l.z > L / 2 + GD) { // stopped by the net
          l.z = s * (L / 2 + GD); const w = ctx.toWorld(l.x, l.z, l.y); B.p.copy(w); B.v.multiplyScalar(0.15);
        }
        // posts
        for (const x of [GW / 2, -GW / 2]) { const pdx = l.x - x, pdz = l.z - s * L / 2, pd = Math.hypot(pdx, pdz); if (pd < 0.3 && l.y < GH) { const w = ctx.toWorld(x + pdx / pd * 0.3, s * L / 2 + pdz / pd * 0.3, l.y); B.p.copy(w); B.v.x *= -0.6; B.v.z *= -0.6; } }
      }
      const r = Math.hypot(B.p.x, B.p.z); if (r > api.playR) { B.p.x *= api.playR / r; B.p.z *= api.playR / r; B.v.x *= -0.5; B.v.z *= -0.5; }
      for (const c of api.colliders) { if (c.r < 0.3) continue; const cx = B.p.x - c.x, cz = B.p.z - c.z, cd = Math.hypot(cx, cz), min = c.r + 0.24; if (cd < min && cd > 1e-4) { B.p.x = c.x + cx / cd * min; B.p.z = c.z + cz / cd * min; const vn = (B.v.x * cx + B.v.z * cz) / cd; if (vn < 0) { B.v.x -= 1.6 * vn * cx / cd; B.v.z -= 1.6 * vn * cz / cd; } } }
      ball.position.copy(B.p);
      const spd = Math.hypot(B.v.x, B.v.z);
      if (spd > 0.05) { const axis = new THREE.Vector3(B.v.z, 0, -B.v.x).normalize(); ball.rotateOnWorldAxis(axis, spd * dt / 0.24); }
    },
  };
  return feature;
}

// ======================================================================
// Rally games: tennis against a ball machine, cricket nets against a bowling machine
// ======================================================================
function court(kind) {
  return (cfg, ctx) => {
    const { group } = ctx;
    const tennis = kind === 'tennis';
    const W = tennis ? 7 : 3.2, L = tennis ? 16 : 17;
    const b = new Builder();
    if (tennis) {
      b.add(new THREE.BoxGeometry(W + 3, 0.08, L + 4), '#4d7a5a', 0, 0.04, 0);
      b.add(new THREE.BoxGeometry(W, 0.09, L), '#3f6fa8', 0, 0.05, 0);
      const ln = (w, d, x, z) => b.add(new THREE.BoxGeometry(w, 0.02, d), '#f4f4ef', x, 0.1, z);
      ln(W, 0.08, 0, L / 2); ln(W, 0.08, 0, -L / 2); ln(0.08, L, W / 2, 0); ln(0.08, L, -W / 2, 0); ln(0.08, L, W / 2 - 0.9, 0); ln(0.08, L, -W / 2 + 0.9, 0);
      ln(W - 1.8, 0.08, 0, 4.2); ln(W - 1.8, 0.08, 0, -4.2); ln(0.08, 8.4, 0, 0);
      b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 6), '#333', W / 2 + 0.4, 0.55, 0); b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.07, 6), '#333', -W / 2 - 0.4, 0.55, 0);
      b.add(new THREE.BoxGeometry(W + 0.8, 0.07, 0.04), '#f4f4ef', 0, 0.96, 0);
      // fence posts
      for (let i = 0; i <= 8; i++) for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 4), '#2f3a35', s * (W / 2 + 1.5), 1.3, -L / 2 - 2 + i * (L + 4) / 8);
    } else {
      b.add(new THREE.BoxGeometry(W, 0.06, L), '#d8c49a', 0, 0.04, 0, { jitter: 0.06 });
      b.add(new THREE.BoxGeometry(W + 2.4, 0.04, L + 3), '#4f8a3a', 0, 0.02, 0);
      const ln = (w, d, x, z) => b.add(new THREE.BoxGeometry(w, 0.02, d), '#f4f4ef', x, 0.08, z);
      for (const s of [1, -1]) {
        ln(2.64, 0.06, 0, s * (L / 2 - 1.22)); ln(2.64, 0.06, 0, s * (L / 2)); ln(0.06, 1.22, 1.32, s * (L / 2 - 0.61)); ln(0.06, 1.22, -1.32, s * (L / 2 - 0.61));
        for (const x of [-0.11, 0, 0.11]) b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.71, 5), '#e8d29a', x, 0.36, s * (L / 2));
        b.add(new THREE.BoxGeometry(0.24, 0.02, 0.02), '#e8d29a', 0, 0.72, s * (L / 2));
      }
      // practice net cage around the batting end
      for (let i = 0; i < 6; i++) for (const s of [1, -1]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 3, 4), '#9aa1ae', s * (W / 2 + 0.6), 1.5, -L / 2 - 1.5 + i * 2.6);
    }
    // ball machine at the far end (+z)
    const mz = L / 2 + (tennis ? 1.2 : 1.0);
    b.add(new THREE.BoxGeometry(0.8, 0.7, 0.8), tennis ? '#2b2f3a' : '#7a1f2b', 0, 0.55, mz); b.add(new THREE.CylinderGeometry(0.42, 0.3, 0.5, 10), '#c8d23a', 0, 1.1, mz);
    b.add(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 8), '#555', 0, 1.0, mz - 0.45, { rx: Math.PI / 2 - 0.25 });
    for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) b.add(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 8), '#111', x, 0.12, mz + z, { rz: Math.PI / 2 });
    group.add(flatMesh(b));
    if (tennis) {
      const net = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.8, 0.9, 24, 4), new THREE.MeshBasicMaterial({ color: '#111', wireframe: true, transparent: true, opacity: 0.55 }));
      net.position.set(0, 0.5, 0); group.add(net);
    } else {
      const cage = new THREE.Mesh(new THREE.BoxGeometry(W + 1.2, 3, 13, 8, 6, 26), new THREE.MeshBasicMaterial({ color: '#1d2a22', wireframe: true, transparent: true, opacity: 0.25 }));
      cage.position.set(0, 1.5, -L / 2 + 5); group.add(cage);
    }
    label(group, cfg.label || (tennis ? 'Tennis courts' : 'Cricket nets'), tennis ? 'Tennis · rally the machine' : 'Cricket · face the bowler', tennis ? '#c8d23a' : '#ff8c42', 3.2, tennis ? W / 2 + 2.2 : W / 2 + 1.6, -L / 2 + 1, 1.0);
    const m = ctx.toWorld(0, mz); ctx.colliders.push({ x: m.x, z: m.z, r: 0.6 });

    // ---------- the rally ----------
    const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(tennis ? 0.07 : 0.075, 10, 8), new THREE.MeshStandardMaterial({ color: tennis ? '#d8f03a' : '#b3202a', emissive: tennis ? '#5a6a00' : '#300', emissiveIntensity: 0.5, roughness: 0.5 }));
    ballMesh.castShadow = true; ballMesh.visible = false; group.add(ballMesh);
    const bat = new THREE.Group();
    if (tennis) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 5), new THREE.MeshStandardMaterial({ color: '#222' })); h.position.y = -0.18; bat.add(h); const head = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 5, 14), new THREE.MeshStandardMaterial({ color: '#d63c3c' })); head.position.y = -0.5; bat.add(head); const str = new THREE.Mesh(new THREE.CircleGeometry(0.14, 12), new THREE.MeshBasicMaterial({ color: '#eee', transparent: true, opacity: 0.4, side: THREE.DoubleSide })); str.position.y = -0.5; bat.add(str); }
    else { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 5), new THREE.MeshStandardMaterial({ color: '#222' })); h.position.y = -0.15; bat.add(h); const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.55, 0.04), new THREE.MeshStandardMaterial({ color: '#e8cf98', flatShading: true })); blade.position.y = -0.55; bat.add(blade); }
    const ui = document.createElement('div'); ui.className = 'mini rally';
    ui.innerHTML = `<div class="mini-title">${tennis ? 'Tennis' : 'Cricket nets'}</div><div class="score"></div><div class="mini-msg"></div><div class="mini-keys"><kbd>A</kbd><kbd>D</kbd> move · <kbd>Space</kbd> swing · <kbd>Esc</kbd> leave</div>`;
    document.getElementById('game').appendChild(ui);
    const $score = ui.querySelector('.score'), $msg = ui.querySelector('.mini-msg');
    const statKey = tennis ? 'tennisBest' : 'cricketBest';
    store[statKey] ??= 0;
    const S = { on: false, px: 0, ball: null, next: 0, swing: 0, streak: 0, runs: 0, balls: 0, msgT: 0 };
    const baseZ = -L / 2 - 0.7;
    const say = (html, cls = '') => { $msg.innerHTML = html; $msg.className = `mini-msg pop ${cls}`; void $msg.offsetWidth; S.msgT = 1.6; };
    const renderScore = () => {
      $score.innerHTML = tennis ? `Rally <b>${S.streak}</b> · Best <b>${store[statKey]}</b>` : `Runs <b>${S.runs}</b> · Ball <b>${Math.min(S.balls + 1, 6)}/6</b> · Best over <b>${store[statKey]}</b>`;
    };
    let api_ = null;
    const launch = () => {
      const tx = THREE.MathUtils.clamp(S.px + (Math.random() - 0.5) * (tennis ? 3.2 : 1.6), -W / 2 + 0.5, W / 2 - 0.5);
      const from = new THREE.Vector3(0, 1.05, mz - 0.5);
      const land = new THREE.Vector3(tx, 0.07, tennis ? -L / 2 + 2.6 + Math.random() * 1.6 : -L / 2 + 3.2 + Math.random() * 1.5);
      const T = tennis ? 1.05 : 0.8;
      const v = land.clone().sub(from).divideScalar(T); v.y = (land.y - from.y + 0.5 * 9.8 * T * T) / T;
      S.ball = { p: from, v, hit: false, bounced: false, life: 0, done: false };
      ballMesh.visible = true;
      api_.audio.thock?.(0.5);
    };
    const mini = {
      start(api) {
        api_ = api; S.on = true; S.px = 0; S.streak = 0; S.runs = 0; S.balls = 0; S.next = 1.2; S.ball = null;
        api.avatar.armR.add(bat); bat.position.set(0, -0.62, 0.05); bat.rotation.set(0, 0, 0);
        ui.classList.add('on'); renderScore(); say(tennis ? 'Here it comes. Swing as the ball reaches you!' : 'Bowler’s running in. Time your shot!');
        place(api);
      },
      stop(api) { S.on = false; api.avatar.armR.remove(bat); ballMesh.visible = false; ui.classList.remove('on'); },
      key(api, k, down) {
        if (!down) { if (k === 'a' || k === 'arrowleft' || k === 'd' || k === 'arrowright') S.move = 0; return; }
        if (k === 'a' || k === 'arrowleft') S.move = 1; // local +x is to the player's left when facing +z
        else if (k === 'd' || k === 'arrowright') S.move = -1;
        else if ((k === ' ' || k === 'e' || k === 'enter' || k === 'pointer') && S.swing <= 0) swing(api);
      },
      update(api, dt) {
        S.px = THREE.MathUtils.clamp(S.px + (S.move || 0) * dt * 4.5, -W / 2 - 0.5, W / 2 + 0.5);
        place(api);
        if (S.swing > 0) { S.swing -= dt; const k = 1 - S.swing / 0.35; api.avatar.armR.rotation.x = -2.2 + k * 2.6; api.avatar.armR.rotation.z = -0.6 + k * 1.2; api.avatar.hips.rotation.y = 0.6 - k * 1.2; }
        else { api.avatar.armR.rotation.x = -0.6; api.avatar.armR.rotation.z = -0.4; api.avatar.hips.rotation.y = 0.3; }
        if (S.msgT > 0) { S.msgT -= dt; if (S.msgT <= 0) $msg.classList.remove('pop'); }
        if (!S.ball) { S.next -= dt; if (S.next <= 0) launch(); return; }
        const B = S.ball; B.life += dt;
        B.v.y -= 9.8 * dt; B.p.addScaledVector(B.v, dt);
        if (B.p.y < 0.07) { B.p.y = 0.07; B.v.y = Math.abs(B.v.y) * (tennis ? 0.72 : 0.6); B.v.x *= 0.92; B.v.z *= 0.9; B.bounced = true; }
        ballMesh.position.copy(B.p);
        if (!B.hit && B.p.z < baseZ - 1.4) { // went past
          if (tennis) { if (S.streak > 0) say(`Missed! Rally ended at ${S.streak}.`, 'bad'); else say('Missed!', 'bad'); S.streak = 0; }
          else { say(Math.abs(B.p.x - S.px) < 0.4 ? 'Bowled! 🏏 Stumps everywhere.' : 'Beaten! Dot ball.', 'bad'); endBall(api, 0); }
          resolve();
        }
        if (B.hit && B.life > 2.6) resolve();
        renderScore();
      },
    };
    function place(api) {
      const w = ctx.toWorld(S.px, baseZ);
      api.lockPlayer(w, Math.atan2(...(() => { const f = ctx.toWorld(S.px, baseZ + 1).sub(w); return [f.x, f.z]; })()));
    }
    function swing(api) {
      S.swing = 0.35; api.audio.whoosh?.();
      const B = S.ball; if (!B || B.hit) return;
      const ideal = new THREE.Vector3(S.px - 0.35, 0.9, baseZ + 0.6);
      const d = B.p.distanceTo(ideal);
      if (d > 1.8 || !B.bounced) return;
      const q = 1 - d / 1.8;
      B.hit = true; B.life = 0;
      api.audio.thock?.(1);
      api.burst(ctx.toWorld(B.p.x, B.p.z, B.p.y), tennis ? '#d8f03a' : '#ffd56b', 12);
      if (tennis) {
        const tz = L / 2 - 1.5 - Math.random() * 4, tx = (Math.random() - 0.5) * (W - 1.5), T = 1.1;
        B.v.set((tx - B.p.x) / T, 0, (tz - B.p.z) / T); B.v.y = (0.07 - B.p.y + 0.5 * 9.8 * T * T) / T;
        S.streak++; if (S.streak > store[statKey]) { store[statKey] = S.streak; save(); }
        say(q > 0.7 ? `Clean winner! Rally ${S.streak}` : `Nice return! Rally ${S.streak}`, q > 0.7 ? 'good' : '');
      } else {
        const runs = q > 0.72 ? 6 : q > 0.45 ? 4 : q > 0.2 ? 2 : 1;
        const sp = runs === 6 ? 24 : runs === 4 ? 18 : 9, lift = runs === 6 ? 13 : runs === 4 ? 2.5 : 4;
        const dir = new THREE.Vector3((Math.random() - 0.5) * 1.4, 0, 1).normalize();
        B.v.set(dir.x * sp, lift, dir.z * sp);
        say(runs === 6 ? 'SIX! 🚀 Out of the ground!' : runs === 4 ? 'FOUR! Raced to the rope.' : `${runs} run${runs > 1 ? 's' : ''}.`, runs >= 4 ? 'good' : '');
        if (runs === 6) { api.burst(api.player.pos.clone().setY(2.5), '#ff8c42', 30); api.audio.cheer?.(); }
        endBall(api, runs);
      }
    }
    function endBall(api, runs) {
      S.runs += runs; S.balls++;
      if (S.balls >= 6) {
        const best = S.runs > store[statKey];
        if (best) { store[statKey] = S.runs; save(); }
        setTimeout(() => { if (S.on) { say(`Over done: ${S.runs} runs${best ? ' — new best!' : ''}. Next over!`, best ? 'good' : ''); S.runs = 0; S.balls = 0; renderScore(); } }, 1200);
      }
    }
    function resolve() { S.ball = null; ballMesh.visible = false; S.next = tennis ? 0.9 : 1.4; }
    const spot = ctx.toWorld(0, baseZ);
    return {
      kind, pos: spot, range: 2.4,
      prompt: () => (tennis ? 'Rally on the <b>tennis court</b>' : 'Bat in the <b>cricket nets</b>'),
      interact: (api) => api.startMini(mini),
      update() {},
      mini,
    };
  };
}

// ======================================================================
// Food stand and school (things to read)
// ======================================================================
function foodstand(cfg, ctx) {
  const { group } = ctx;
  const b = new Builder();
  b.add(new THREE.BoxGeometry(2.6, 1.1, 1.3), '#f2ead8', 0, 0.75, 0);
  b.add(new THREE.BoxGeometry(2.7, 0.08, 1.4), '#c94a3a', 0, 1.33, 0);
  for (let i = 0; i < 6; i++) b.add(new THREE.BoxGeometry(0.46, 0.06, 1.9), i % 2 ? '#ffffff' : '#e8833a', -1.15 + i * 0.46, 2.4, 0.3, { rx: -0.25 });
  for (const x of [-1.25, 1.25]) for (const z of [-0.6, 0.6]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 5), '#6b6b6b', x, 1.85, z);
  for (const x of [-0.9, 0.9]) b.add(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), '#2b2b2b', x, 0.22, 0.7, { rx: Math.PI / 2 });
  // sandwich on the counter
  b.add(new THREE.CylinderGeometry(0.22, 0.24, 0.08, 10), '#d9a35a', 0.3, 1.42, 0.35); b.add(new THREE.CylinderGeometry(0.25, 0.25, 0.06, 10), '#b5652c', 0.3, 1.49, 0.35); b.add(new THREE.CylinderGeometry(0.24, 0.24, 0.02, 10), '#f2c230', 0.3, 1.53, 0.35); b.add(new THREE.SphereGeometry(0.23, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#d9a35a', 0.3, 1.54, 0.35);
  b.add(new THREE.CylinderGeometry(0.06, 0.07, 0.25, 8), '#e8e1c8', -0.5, 1.5, 0.3); // ranch!
  group.add(flatMesh(b));
  label(group, cfg.label || 'Food stand', 'Kitchen', '#e8833a', 2.9, 0, 0.4, 1.0);
  ctx.colliders.push({ x: ctx.origin.x, z: ctx.origin.z, r: 1.4 });
  const spot = ctx.toWorld(0, 1.6);
  return {
    kind: 'foodstand', pos: spot, range: 2.2, card: true,
    prompt: () => `Order at <b>${esc(cfg.label || 'the stand')}</b>`,
    interact: (api) => { api.openInfo({ eyebrow: 'Kitchen', title: cfg.title || 'House special', meta: cfg.label || '', body: cfg.text || '', color: '#e8833a' }); api.burst(spot.clone().setY(1.6), '#e8833a', 16); store.meals = (store.meals || 0) + 1; save(); },
    update() {},
  };
}

function school(cfg, ctx) {
  const { group } = ctx;
  const b = new Builder();
  b.add(new THREE.BoxGeometry(7, 4.4, 12), '#a8553d', 0, 2.2, 0, { jitter: 0.05 });
  b.add(new THREE.BoxGeometry(7.3, 0.4, 12.3), '#e9e1cf', 0, 4.4, 0);
  for (let f = 0; f < 2; f++) for (let z = -5; z <= 5; z += 1.6) { b.add(new THREE.BoxGeometry(0.1, 1.2, 1.0), '#efe8d8', -3.52, 1.3 + f * 1.9, z); b.add(new THREE.BoxGeometry(0.12, 0.95, 0.75), '#2b3446', -3.53, 1.3 + f * 1.9, z); }
  b.add(new THREE.BoxGeometry(0.2, 2.2, 2.4), '#e9e1cf', -3.6, 1.1, 0); b.add(new THREE.BoxGeometry(0.22, 1.9, 1.8), '#3a6fa8', -3.62, 0.95, 0);
  b.add(new THREE.CylinderGeometry(0.05, 0.05, 6, 5), '#d0d0d0', -5.5, 3, 3.5);
  b.add(new THREE.BoxGeometry(0.03, 0.8, 1.3), '#2a4f9a', -5.5, 5.5, 4.2);
  group.add(flatMesh(b));
  label(group, cfg.label || 'High school', 'School', '#f2c14e', 6.2, -3.6, 0, 1.3);
  for (let z = -4.5; z <= 4.5; z += 3) { const p = ctx.toWorld(0, z); ctx.colliders.push({ x: p.x, z: p.z, r: 3.4 }); }
  const spot = ctx.toWorld(-4.6, 0);
  return {
    kind: 'school', pos: spot, range: 2.4,
    prompt: cfg.text ? () => `Read about <b>${esc(cfg.label || 'the school')}</b>` : null,
    interact: (api) => cfg.text && api.openInfo({ eyebrow: 'School', title: cfg.label || 'High school', meta: cfg.meta || '', body: cfg.text, color: '#f2c14e' }),
    update() {},
  };
}

const BUILD = { pond, soccer, tennis: court('tennis'), cricket: court('cricket'), foodstand, school };
