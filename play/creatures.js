// Little animals that wander each chapter: low-poly models plus a tiny wander/flee brain.
import * as THREE from './vendor/three.module.min.js';

const mats = new Map();
const mat = (c) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true }));
  return mats.get(c);
};
function part(parent, geo, color, x = 0, y = 0, z = 0, s = null, r = null) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  if (s) m.scale.set(...s);
  if (r) m.rotation.set(...r);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function leg(parent, x, y, z, len, r, color) {
  const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p);
  part(p, new THREE.CylinderGeometry(r, r * 0.8, len, 5), color, 0, -len / 2, 0);
  return p;
}

// Each builder returns { root, body, legs, tail, head, wings } sized in metres, facing +z.
const MODELS = {
  rabbit() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const c = '#b89a7a';
    part(body, new THREE.SphereGeometry(0.2, 8, 6), c, 0, 0.2, 0, [1, 0.9, 1.3]);
    const head = new THREE.Group(); head.position.set(0, 0.34, 0.2); body.add(head);
    part(head, new THREE.SphereGeometry(0.12, 8, 6), c);
    part(head, new THREE.BoxGeometry(0.05, 0.22, 0.03), c, 0.05, 0.17, -0.02, null, [0.15, 0, 0.12]);
    part(head, new THREE.BoxGeometry(0.05, 0.22, 0.03), c, -0.05, 0.17, -0.02, null, [0.15, 0, -0.12]);
    part(head, new THREE.SphereGeometry(0.02, 4, 3), '#1a1a1a', 0.07, 0.03, 0.09);
    part(head, new THREE.SphereGeometry(0.02, 4, 3), '#1a1a1a', -0.07, 0.03, 0.09);
    const tail = part(body, new THREE.SphereGeometry(0.07, 6, 4), '#f4efe6', 0, 0.24, -0.26);
    return { root, body, head, tail, legs: [] };
  },
  squirrel() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const c = '#8a5a3a';
    part(body, new THREE.SphereGeometry(0.12, 8, 6), c, 0, 0.14, 0, [0.9, 0.9, 1.4]);
    const head = new THREE.Group(); head.position.set(0, 0.22, 0.16); body.add(head);
    part(head, new THREE.SphereGeometry(0.08, 8, 6), c);
    part(head, new THREE.ConeGeometry(0.025, 0.06, 4), c, 0.04, 0.08, 0);
    part(head, new THREE.ConeGeometry(0.025, 0.06, 4), c, -0.04, 0.08, 0);
    part(head, new THREE.SphereGeometry(0.015, 4, 3), '#111', 0.045, 0.02, 0.06);
    part(head, new THREE.SphereGeometry(0.015, 4, 3), '#111', -0.045, 0.02, 0.06);
    const tail = new THREE.Group(); tail.position.set(0, 0.16, -0.16); body.add(tail);
    [[0, 0.05, -0.05, 0.08], [0, 0.17, -0.1, 0.1], [0, 0.3, -0.06, 0.1], [0, 0.4, 0.03, 0.08]].forEach(([x, y, z, r]) => part(tail, new THREE.SphereGeometry(r, 6, 5), '#9a6844', x, y, z));
    return { root, body, head, tail, legs: [] };
  },
  pheasant() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    part(body, new THREE.SphereGeometry(0.2, 8, 6), '#b5652c', 0, 0.38, 0, [0.8, 0.8, 1.3]);
    const head = new THREE.Group(); head.position.set(0, 0.6, 0.2); body.add(head);
    part(head, new THREE.CylinderGeometry(0.04, 0.06, 0.2, 6), '#1f4f5a', 0, -0.08, -0.02, null, [0.4, 0, 0]);
    part(head, new THREE.SphereGeometry(0.07, 8, 6), '#1f5a4a', 0, 0.04, 0);
    part(head, new THREE.SphereGeometry(0.04, 6, 4), '#d4342c', 0.04, 0.04, 0.03);
    part(head, new THREE.SphereGeometry(0.04, 6, 4), '#d4342c', -0.04, 0.04, 0.03);
    part(head, new THREE.ConeGeometry(0.02, 0.06, 4), '#e6d29a', 0, 0.03, 0.09, null, [Math.PI / 2, 0, 0]);
    part(body, new THREE.TorusGeometry(0.055, 0.012, 4, 10), '#f2f2f2', 0, 0.5, 0.17, null, [Math.PI / 2.4, 0, 0]);
    const tail = part(body, new THREE.BoxGeometry(0.05, 0.03, 0.6), '#8a5a2a', 0, 0.45, -0.45, null, [-0.35, 0, 0]);
    const legs = [leg(body, 0.06, 0.22, 0, 0.22, 0.015, '#8a6a4a'), leg(body, -0.06, 0.22, 0, 0.22, 0.015, '#8a6a4a')];
    return { root, body, head, tail, legs };
  },
  duck() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    part(body, new THREE.SphereGeometry(0.18, 8, 6), '#8a6f55', 0, 0.12, 0, [0.85, 0.7, 1.25]);
    const head = new THREE.Group(); head.position.set(0, 0.3, 0.16); body.add(head);
    part(head, new THREE.SphereGeometry(0.09, 8, 6), '#1e6b3e');
    part(head, new THREE.BoxGeometry(0.07, 0.025, 0.1), '#f2a531', 0, -0.02, 0.1);
    part(body, new THREE.TorusGeometry(0.06, 0.012, 4, 10), '#fff', 0, 0.22, 0.14, null, [Math.PI / 2.2, 0, 0]);
    const tail = part(body, new THREE.ConeGeometry(0.06, 0.14, 4), '#5a4635', 0, 0.18, -0.22, null, [-1.9, 0, 0]);
    return { root, body, head, tail, legs: [] };
  },
  monkey() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const c = '#6b4a2e', f = '#d9b48a';
    part(body, new THREE.SphereGeometry(0.2, 8, 6), c, 0, 0.45, 0, [0.9, 1.1, 0.9]);
    const head = new THREE.Group(); head.position.set(0, 0.78, 0.04); body.add(head);
    part(head, new THREE.SphereGeometry(0.15, 8, 6), c);
    part(head, new THREE.SphereGeometry(0.1, 8, 6), f, 0, -0.02, 0.08, [1, 0.85, 0.7]);
    part(head, new THREE.SphereGeometry(0.05, 6, 4), f, 0.15, 0.02, 0);
    part(head, new THREE.SphereGeometry(0.05, 6, 4), f, -0.15, 0.02, 0);
    part(head, new THREE.SphereGeometry(0.018, 4, 3), '#111', 0.04, 0.03, 0.16);
    part(head, new THREE.SphereGeometry(0.018, 4, 3), '#111', -0.04, 0.03, 0.16);
    const tail = new THREE.Group(); tail.position.set(0, 0.35, -0.16); body.add(tail);
    for (let i = 0; i < 5; i++) part(tail, new THREE.SphereGeometry(0.04, 5, 4), c, 0, Math.sin(i * 0.7) * 0.2 + i * 0.03, -i * 0.1);
    const legs = [leg(body, 0.18, 0.62, 0, 0.42, 0.045, c), leg(body, -0.18, 0.62, 0, 0.42, 0.045, c), leg(body, 0.1, 0.3, 0, 0.3, 0.05, c), leg(body, -0.1, 0.3, 0, 0.3, 0.05, c)];
    return { root, body, head, tail, legs };
  },
  parrot() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    part(body, new THREE.SphereGeometry(0.12, 8, 6), '#d6322e', 0, 0, 0, [0.8, 0.8, 1.6]);
    const head = new THREE.Group(); head.position.set(0, 0.06, 0.18); body.add(head);
    part(head, new THREE.SphereGeometry(0.08, 8, 6), '#d6322e');
    part(head, new THREE.ConeGeometry(0.03, 0.08, 4), '#f2e6c8', 0, -0.02, 0.08, null, [Math.PI / 2, 0, 0]);
    const wings = [];
    for (const s of [1, -1]) {
      const w = new THREE.Group(); w.position.set(s * 0.08, 0.02, 0); body.add(w);
      part(w, new THREE.BoxGeometry(0.34, 0.02, 0.16), '#2f6fd6', s * 0.17, 0, 0);
      part(w, new THREE.BoxGeometry(0.14, 0.021, 0.12), '#f2c230', s * 0.08, 0.001, 0.02);
      wings.push(w);
    }
    const tail = part(body, new THREE.BoxGeometry(0.07, 0.02, 0.32), '#2f6fd6', 0, -0.01, -0.3);
    return { root, body, head, tail, legs: [], wings };
  },
  pigeon() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    part(body, new THREE.SphereGeometry(0.11, 8, 6), '#8d93a3', 0, 0.16, 0, [0.85, 0.85, 1.3]);
    const head = new THREE.Group(); head.position.set(0, 0.27, 0.11); body.add(head);
    part(head, new THREE.SphereGeometry(0.06, 8, 6), '#5d6b7d');
    part(head, new THREE.ConeGeometry(0.015, 0.04, 4), '#2b2b2b', 0, -0.01, 0.06, null, [Math.PI / 2, 0, 0]);
    const wings = [];
    for (const s of [1, -1]) { const w = new THREE.Group(); w.position.set(s * 0.07, 0.19, 0); body.add(w); part(w, new THREE.BoxGeometry(0.22, 0.015, 0.12), '#a9aebb', s * 0.11, 0, -0.02); wings.push(w); }
    const tail = part(body, new THREE.BoxGeometry(0.08, 0.015, 0.12), '#5d6b7d', 0, 0.16, -0.16);
    const legs = [leg(body, 0.03, 0.08, 0, 0.08, 0.008, '#c46a6a'), leg(body, -0.03, 0.08, 0, 0.08, 0.008, '#c46a6a')];
    return { root, body, head, tail, legs, wings };
  },
  lion() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const c = '#c99a55';
    part(body, new THREE.BoxGeometry(0.62, 0.55, 1.35), c, 0, 0.82, 0);
    const head = new THREE.Group(); head.position.set(0, 1.08, 0.78); body.add(head);
    part(head, new THREE.IcosahedronGeometry(0.42, 0), '#7a4a22', 0, 0, -0.06);
    part(head, new THREE.BoxGeometry(0.4, 0.38, 0.36), c, 0, -0.02, 0.14);
    part(head, new THREE.BoxGeometry(0.22, 0.16, 0.14), '#e6c995', 0, -0.12, 0.34);
    part(head, new THREE.BoxGeometry(0.08, 0.06, 0.04), '#3a2a20', 0, -0.06, 0.41);
    part(head, new THREE.SphereGeometry(0.03, 4, 3), '#111', 0.1, 0.06, 0.32);
    part(head, new THREE.SphereGeometry(0.03, 4, 3), '#111', -0.1, 0.06, 0.32);
    const tail = new THREE.Group(); tail.position.set(0, 0.95, -0.68); body.add(tail);
    part(tail, new THREE.CylinderGeometry(0.03, 0.03, 0.8, 4), c, 0, -0.3, -0.18, null, [0.5, 0, 0]);
    part(tail, new THREE.SphereGeometry(0.07, 5, 4), '#5a3418', 0, -0.62, -0.38);
    const legs = [[0.2, 0.5], [-0.2, 0.5], [0.2, -0.5], [-0.2, -0.5]].map(([x, z]) => leg(body, x, 0.6, z, 0.6, 0.09, c));
    return { root, body, head, tail, legs };
  },
  zebra() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    part(body, new THREE.BoxGeometry(0.55, 0.6, 1.4), '#f2f0ea', 0, 1.15, 0);
    for (let i = 0; i < 7; i++) part(body, new THREE.BoxGeometry(0.57, 0.62, 0.07), '#1d1d1d', 0, 1.15, -0.6 + i * 0.2, null, [0.25, 0, 0]);
    const head = new THREE.Group(); head.position.set(0, 1.5, 0.75); body.add(head);
    part(head, new THREE.BoxGeometry(0.22, 0.55, 0.25), '#f2f0ea', 0, 0.1, 0, null, [0.5, 0, 0]);
    part(head, new THREE.BoxGeometry(0.2, 0.2, 0.45), '#f2f0ea', 0, 0.35, 0.28);
    part(head, new THREE.BoxGeometry(0.21, 0.21, 0.12), '#1d1d1d', 0, 0.34, 0.5);
    part(head, new THREE.BoxGeometry(0.06, 0.4, 0.22), '#1d1d1d', 0, 0.3, -0.05, null, [0.5, 0, 0]);
    const tail = part(body, new THREE.CylinderGeometry(0.025, 0.02, 0.6, 4), '#1d1d1d', 0, 1.05, -0.78, null, [0.3, 0, 0]);
    const legs = [[0.18, 0.55], [-0.18, 0.55], [0.18, -0.55], [-0.18, -0.55]].map(([x, z]) => leg(body, x, 0.88, z, 0.88, 0.06, '#e8e6df'));
    return { root, body, head, tail, legs };
  },
  elephant() {
    const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
    const c = '#8d8a88';
    part(body, new THREE.SphereGeometry(1, 10, 8), c, 0, 1.75, 0, [0.95, 0.85, 1.35]);
    const head = new THREE.Group(); head.position.set(0, 2.1, 1.3); body.add(head);
    part(head, new THREE.SphereGeometry(0.6, 10, 8), c);
    part(head, new THREE.CircleGeometry(0.6, 10), '#7d7a78', 0.55, 0, -0.2, null, [0, Math.PI / 2.4, 0]);
    part(head, new THREE.CircleGeometry(0.6, 10), '#7d7a78', -0.55, 0, -0.2, null, [0, -Math.PI / 2.4, 0]);
    part(head, new THREE.ConeGeometry(0.06, 0.6, 5), '#f4efe2', 0.25, -0.4, 0.4, null, [2.2, 0, 0]);
    part(head, new THREE.ConeGeometry(0.06, 0.6, 5), '#f4efe2', -0.25, -0.4, 0.4, null, [2.2, 0, 0]);
    const trunk = new THREE.Group(); trunk.position.set(0, -0.15, 0.5); head.add(trunk);
    for (let i = 0; i < 5; i++) part(trunk, new THREE.CylinderGeometry(0.16 - i * 0.02, 0.18 - i * 0.02, 0.32, 6), c, 0, -i * 0.26, i * 0.05);
    head.userData.trunk = trunk;
    const tail = part(body, new THREE.CylinderGeometry(0.04, 0.03, 0.8, 4), c, 0, 1.6, -1.35, null, [0.2, 0, 0]);
    const legs = [[0.5, 0.7], [-0.5, 0.7], [0.5, -0.7], [-0.5, -0.7]].map(([x, z]) => leg(body, x, 1.2, z, 1.2, 0.24, c));
    return { root, body, head, tail, legs };
  },
};

const SPECIES = {
  rabbit: { gait: 'hop', speed: 1.8, run: 5, flee: 6, scale: 1.4 },
  squirrel: { gait: 'scurry', speed: 2, run: 5, flee: 5, scale: 1.5 },
  pheasant: { gait: 'walk', speed: 1.1, run: 4, flee: 4.5, scale: 1.3, step: 7 },
  duck: { gait: 'swim', speed: 0.6, run: 1.6, flee: 3, scale: 1.4 },
  monkey: { gait: 'hop', speed: 1.6, run: 4.5, flee: 3.5, scale: 1.3, curious: true },
  parrot: { gait: 'fly', speed: 6, scale: 1.6 },
  pigeon: { gait: 'peck', speed: 0.8, run: 7, flee: 4, scale: 1.4, step: 9, takeoff: true },
  lion: { gait: 'walk', speed: 0.9, run: 0, flee: 0, scale: 1.25, step: 3, rest: true },
  zebra: { gait: 'walk', speed: 1.1, run: 6.5, flee: 7, scale: 1.1, step: 3.5 },
  elephant: { gait: 'walk', speed: 0.7, run: 0, flee: 0, scale: 1.1, step: 2 },
};

export const THEME_CREATURES = {
  prairie: { rabbit: 7, pheasant: 6 },
  campus: { squirrel: 9, rabbit: 2 },
  rainforest: { monkey: 7, parrot: 6 },
  savanna: { lion: 3, zebra: 6, elephant: 2 },
  city: { pigeon: 12, squirrel: 4 },
};

/**
 * Spawns the chapter's creatures. `area` gives { R, playR, clearSpot(r) => [x,z]|null, pond }.
 * Returns { group, update(dt, t, player), count, names }.
 */
export function spawnCreatures(theme, area) {
  const group = new THREE.Group();
  const list = [];
  const table = { ...(THEME_CREATURES[theme] || {}) };
  if (area.pond) table.duck = 3;
  for (const [kind, n] of Object.entries(table)) {
    for (let i = 0; i < n; i++) {
      const sp = SPECIES[kind];
      const m = MODELS[kind]();
      m.root.scale.setScalar(sp.scale * (0.9 + area.R() * 0.2));
      let home;
      if (kind === 'duck') { const a = area.R() * 6.28, r = area.R() * area.pond.r * 0.6; home = [area.pond.x + Math.cos(a) * r, area.pond.z + Math.sin(a) * r]; }
      else home = area.clearSpot(kind === 'elephant' || kind === 'lion' ? 3 : 1) || [0, 0];
      const c = { kind, sp, m, x: home[0], z: home[1], y: 0, hx: home[0], hz: home[1], yaw: area.R() * 6.28, tx: home[0], tz: home[1], state: 'idle', timer: area.R() * 3, phase: area.R() * 10, vy: 0, flyR: 0, alt: 0 };
      if (sp.gait === 'fly') { c.flyR = 8 + area.R() * 14; c.alt = 7 + area.R() * 6; c.hx = (area.R() - 0.5) * area.playR; c.hz = (area.R() - 0.5) * area.playR; c.dir = area.R() < 0.5 ? 1 : -1; }
      if (sp.rest && area.R() < 0.5) c.state = 'rest';
      m.root.position.set(c.x, 0, c.z);
      group.add(m.root);
      list.push(c);
    }
  }

  function update(dt, t, player, colliders) {
    for (const c of list) {
      const { sp, m } = c;
      const dxp = c.x - player.x, dzp = c.z - player.z, dp = Math.hypot(dxp, dzp);
      let speed = 0;
      if (sp.gait === 'fly') {
        c.phase += dt * c.dir * sp.speed / c.flyR;
        c.x = c.hx + Math.cos(c.phase) * c.flyR; c.z = c.hz + Math.sin(c.phase) * c.flyR;
        c.y = c.alt + Math.sin(t * 0.7 + c.flyR) * 1.2;
        c.yaw = c.phase * c.dir + (c.dir > 0 ? 0 : Math.PI);
        c.yaw = Math.atan2(-Math.sin(c.phase) * c.dir, Math.cos(c.phase) * c.dir);
        for (const w of m.wings) w.rotation.z = Math.sin(t * 14 + c.flyR) * 0.7 * Math.sign(w.position.x);
        m.root.position.set(c.x, c.y, c.z); m.root.rotation.y = c.yaw;
        continue;
      }
      // state machine
      if (c.state === 'flyaway') {
        c.timer -= dt; c.vy = Math.max(c.vy - dt * 2, -3);
        c.x += Math.sin(c.yaw) * sp.run * dt; c.z += Math.cos(c.yaw) * sp.run * dt; c.y = Math.max(0, c.y + c.vy * dt + (c.timer > 0.8 ? dt * 4 : 0));
        for (const w of m.wings || []) w.rotation.z = Math.sin(t * 22) * 0.9 * Math.sign(w.position.x);
        if (c.timer <= 0 && c.y <= 0.01) { c.state = 'idle'; c.timer = 1 + Math.random() * 2; for (const w of m.wings || []) w.rotation.z = 0; }
      } else if (sp.flee && dp < sp.flee && c.state !== 'flee') {
        if (sp.takeoff) { c.state = 'flyaway'; c.timer = 1.6; c.vy = 3; c.yaw = Math.atan2(dxp, dzp) + (Math.random() - 0.5); }
        else if (sp.curious && Math.random() < 0.3) { c.state = 'look'; c.timer = 1.5; }
        else { c.state = 'flee'; c.timer = 1.2 + Math.random() * 0.8; c.yaw = Math.atan2(dxp, dzp) + (Math.random() - 0.5) * 0.8; }
      } else if (c.state === 'flee') {
        c.timer -= dt; speed = sp.run;
        if (c.timer <= 0) { c.state = 'idle'; c.timer = 0.6 + Math.random() * 1.5; }
      } else if (c.state === 'look') {
        c.timer -= dt; const want = Math.atan2(-dxp, -dzp); c.yaw += angleTo(c.yaw, want) * Math.min(1, dt * 5);
        if (c.timer <= 0) { c.state = 'idle'; c.timer = 0.5; }
      } else if (c.state === 'rest') {
        // lions lounge; if the player comes close they lift their heads
        if (dp < 6) { const want = Math.atan2(-dxp, -dzp) - c.yaw; m.head.rotation.y += (THREE.MathUtils.clamp(angleTo(0, want), -0.8, 0.8) - m.head.rotation.y) * dt * 3; }
        if (Math.random() < dt * 0.02) { c.state = 'idle'; c.timer = 0.5; }
      } else if (c.state === 'walk') {
        const dx = c.tx - c.x, dz = c.tz - c.z, d = Math.hypot(dx, dz);
        c.yaw += angleTo(c.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 4);
        speed = sp.speed;
        if (d < 0.4) { c.state = sp.rest && Math.random() < 0.35 ? 'rest' : 'idle'; c.timer = 1 + Math.random() * 4; }
      } else {
        c.timer -= dt;
        if (c.timer <= 0) {
          const wr = c.kind === 'duck' ? area.pond.r * 0.7 : c.kind === 'elephant' || c.kind === 'lion' || c.kind === 'zebra' ? 14 : 8;
          const a = Math.random() * 6.28, r = Math.random() * wr;
          const cx = c.kind === 'duck' ? area.pond.x : c.hx, cz = c.kind === 'duck' ? area.pond.z : c.hz;
          c.tx = cx + Math.cos(a) * r; c.tz = cz + Math.sin(a) * r; c.state = 'walk';
        }
      }
      if (speed) { c.x += Math.sin(c.yaw) * speed * dt; c.z += Math.cos(c.yaw) * speed * dt; }
      // keep out of obstacles and inside the world (ducks stay in their pond)
      if (c.kind === 'duck') {
        const dx = c.x - area.pond.x, dz = c.z - area.pond.z, d = Math.hypot(dx, dz), max = area.pond.r * 0.8;
        if (d > max) { c.x = area.pond.x + dx / d * max; c.z = area.pond.z + dz / d * max; }
      } else {
        for (const o of colliders) {
          const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), min = o.r + 0.3;
          if (d < min && d > 1e-4) { c.x = o.x + dx / d * min; c.z = o.z + dz / d * min; }
        }
        if (area.pond) { const dx = c.x - area.pond.x, dz = c.z - area.pond.z, d = Math.hypot(dx, dz), min = area.pond.r + 0.5; if (d < min && d > 1e-4) { c.x = area.pond.x + dx / d * min; c.z = area.pond.z + dz / d * min; } }
        const r = Math.hypot(c.x, c.z); if (r > area.playR) { c.x *= area.playR / r; c.z *= area.playR / r; c.yaw += Math.PI; }
      }
      animate(c, dt, t, speed);
      m.root.position.set(c.x, c.y, c.z);
      m.root.rotation.y = c.yaw;
    }
  }
  return { group, update, count: list.length };
}

function angleTo(a, b) { let d = b - a; return Math.atan2(Math.sin(d), Math.cos(d)); }

function animate(c, dt, t, speed) {
  const { m, sp } = c;
  c.phase += dt * (speed ? 6 + speed * 3 : 1);
  const moving = speed > 0.05;
  switch (sp.gait) {
    case 'hop': {
      const h = moving ? Math.abs(Math.sin(c.phase)) * (c.kind === 'monkey' ? 0.18 : 0.16) : 0;
      if (c.state !== 'flyaway') c.y = h;
      m.body.rotation.x = moving ? Math.cos(c.phase) * 0.18 : 0;
      if (!moving && m.head) m.head.rotation.x = Math.sin(t * 3 + c.hx) * 0.08;
      m.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(c.phase + (i % 2) * Math.PI) * 0.6 : (c.kind === 'monkey' && i < 2 ? -0.3 + Math.sin(t * 2 + c.hx) * 0.2 : 0)));
      if (m.tail) m.tail.rotation.x = Math.sin(t * 2 + c.hz) * 0.15;
      break;
    }
    case 'scurry': {
      c.y = moving ? Math.abs(Math.sin(c.phase * 1.4)) * 0.06 : 0;
      if (m.tail) m.tail.rotation.x = Math.sin(t * (moving ? 12 : 3) + c.hx) * (moving ? 0.25 : 0.1);
      if (!moving && m.head) m.head.rotation.y = Math.sin(t * 1.3 + c.hz) * 0.5;
      break;
    }
    case 'swim':
      c.y = Math.sin(t * 2 + c.hx) * 0.02 + 0.05;
      m.body.rotation.z = Math.sin(t * 1.5 + c.hz) * 0.05;
      if (m.tail) m.tail.rotation.y = Math.sin(t * 4) * 0.3;
      break;
    case 'peck':
    case 'walk': {
      if (c.state !== 'flyaway') c.y = 0;
      const k = sp.step || 4;
      m.legs.forEach((l, i) => (l.rotation.x = moving ? Math.sin(c.phase * (k / 6) + (i === 1 || i === 2 ? Math.PI : 0)) * 0.5 : 0));
      if (m.head) {
        if (sp.gait === 'peck' && !moving) m.head.rotation.x = Math.max(0, Math.sin(t * 4 + c.hx)) * 0.9;
        else m.head.rotation.x = moving ? Math.sin(c.phase * (k / 6) * 2) * 0.08 : Math.sin(t + c.hx) * 0.05;
        if (m.head.userData.trunk) m.head.userData.trunk.rotation.x = Math.sin(t * 1.2 + c.hx) * 0.25;
      }
      if (m.tail) m.tail.rotation.z = Math.sin(t * 2.5 + c.hz) * 0.3;
      if (c.state === 'rest') { m.body.position.y = -0.45 * (c.kind === 'lion' ? 1 : 0); m.legs.forEach((l) => (l.rotation.x = 1.3)); } else m.body.position.y = 0;
      break;
    }
  }
}
