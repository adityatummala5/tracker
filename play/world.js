// Builds one chapter's world: terrain, sky, path, scenery for its theme, stations, honors and the gate.
// All shapes are made in code as flat-shaded low-poly geometry with vertex colors.
import * as THREE from './vendor/three.module.min.js';

import { rng, noise, hash2, mat4, Builder, shared, swayMaterial } from './geo.js';
import { buildFeature, FOOTPRINT, takeFeatureLabels } from './features.js';
import { buildLandmarks } from './landmarks.js';
import { spawnCreatures } from './creatures.js';
export { shared };
const _c = new THREE.Color();

// ---------- themes ----------
export const THEME = {
  prairie: {
    skyTop: '#5d8fd6', skyHorizon: '#f7c98c', skyBottom: '#e8b77a', fog: '#efc493', fogNear: 45, fogFar: 230,
    sun: '#ffd9a0', sunI: 2.6, sunPos: [-60, 34, -40], hemiSky: '#ffe2b8', hemiGround: '#8a6a30', hemiI: 1.1,
    groundA: '#c9a347', groundB: '#9f8a3c', path: '#b38b5d', pathEdge: '#8f6d45', stone: '#d8c9a8', hills: '#b28b4f', tone: 'aces', exposure: 1.0, hillH: 0.12,
    particles: 'motes', accent: '#ffb547',
  },
  campus: {
    skyTop: '#6c93cf', skyHorizon: '#f4d8ae', skyBottom: '#d9c09a', fog: '#e9d3b1', fogNear: 40, fogFar: 210,
    sun: '#ffe1b5', sunI: 2.4, sunPos: [50, 40, -55], hemiSky: '#fbe7c8', hemiGround: '#5b6a2c', hemiI: 1.1,
    groundA: '#6f8a35', groundB: '#57702b', path: '#a2513d', pathEdge: '#7a3a2b', stone: '#e6dfd2', hills: '#7c6f3a', tone: 'aces', exposure: 1.0, hillH: 0.7,
    particles: 'leaves', accent: '#e8833a',
  },
  rainforest: {
    skyTop: '#6aa2a8', skyHorizon: '#d4e6c9', skyBottom: '#9fbf98', fog: '#a9c6a4', fogNear: 18, fogFar: 120,
    sun: '#fff1c7', sunI: 2.0, sunPos: [30, 60, 30], hemiSky: '#d8f0d0', hemiGround: '#2b4d24', hemiI: 1.25,
    groundA: '#3d6e2f', groundB: '#2f5626', path: '#77583a', pathEdge: '#5a4129', stone: '#9aa58a', hills: '#2f5a2e', tone: 'aces', exposure: 1.05,
    particles: 'fireflies', accent: '#9be36b',
  },
  savanna: {
    skyTop: '#4f6fb0', skyHorizon: '#ffb16a', skyBottom: '#f09a5c', fog: '#f3a46b', fogNear: 75, fogFar: 240,
    sun: '#ffc27a', sunI: 2.8, sunPos: [70, 18, -50], hemiSky: '#ffcf9a', hemiGround: '#7a4f25', hemiI: 1.0,
    groundA: '#c69a4c', groundB: '#a7783a', path: '#b9784a', pathEdge: '#8e5733', stone: '#c9a27c', hills: '#7d5a3c', tone: 'aces', exposure: 1.0, hillH: 0.4,
    particles: 'dust', accent: '#ff9a3d',
  },
  city: {
    skyTop: '#1f2d5a', skyHorizon: '#e99a7a', skyBottom: '#9b7f93', fog: '#8c86a6', fogNear: 45, fogFar: 260,
    sun: '#ffc9a8', sunI: 1.3, sunPos: [-70, 14, 60], hemiSky: '#9fb2e6', hemiGround: '#cfd7e6', hemiI: 1.2,
    groundA: '#e9eef5', groundB: '#d3dbe7', path: '#5d6574', pathEdge: '#474e5b', stone: '#b8c0cc', hills: '#59607a', tone: 'neutral', exposure: 1.05, hillH: 0,
    particles: 'snow', accent: '#ffd36b',
  },
};

// Category icon colors.
export const KIND = {
  education: { color: '#f2c14e', name: 'Education' },
  research: { color: '#5ec8e5', name: 'Research' },
  clinical: { color: '#ff6b6b', name: 'Clinical' },
  work: { color: '#a98bff', name: 'Work & Teaching' },
  leadership: { color: '#ff8c42', name: 'Leadership' },
  innovation: { color: '#ffe066', name: 'Entrepreneurship' },
  service: { color: '#ff7aa8', name: 'Service' },
  extracurricular: { color: '#6be3a4', name: 'Extracurricular' },
  events: { color: '#7fb2ff', name: 'Events' },
  library: { color: '#ffd28a', name: 'Library' },
  podium: { color: '#7fb2ff', name: 'Talks' },
  project: { color: '#ffd56b', name: 'Project' },
};

// ---------- the chapter ----------
export function buildWorld(chapter, { visited, collected }) {
  const T = THEME[chapter.theme] || THEME.campus;
  const R = rng(chapter.index * 7919 + chapter.stations.length * 31 + 17);
  const group = new THREE.Group();
  const colliders = []; // {x, z, r}
  const update = []; // per-frame callbacks (dt, t, playerPos)
  const N = chapter.stations.length;

  // Path: a wobbly closed loop sized to the number of stations.
  // Projects get more room along the path than other stops.
  const gapOf = (st) => (st.kind === 'project' ? 12 : 8.5);
  const pathLen = chapter.stations.reduce((n, st) => n + gapOf(st), 0) + 8;
  const R0 = Math.max(N < 3 ? 12 : 16, pathLen / (Math.PI * 2));
  const phase = R() * Math.PI * 2;
  const pts = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = R0 * (1 + 0.14 * Math.sin(3 * a + phase) + 0.06 * Math.sin(5 * a + phase * 2));
    pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  const samples = curve.getSpacedPoints(400);
  // Room for the chapter's playable places (pond, fields, courts) in a band outside the loop.
  const feats = (chapter.features || []).filter((f) => FOOTPRINT[f.type]);
  const bandIn = R0 * 1.2 + 9;
  const bandOut = feats.length ? bandIn + 2 * Math.max(...feats.map((f) => FOOTPRINT[f.type])) + 3 : 0;
  const playR = Math.max(R0 * 1.2 + 24, bandOut + 3); // walkable radius
  const worldR = playR + 140;

  const distToPath = (x, z) => {
    let best = 1e9;
    for (let i = 0; i < samples.length; i += 2) { const p = samples[i]; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < best) best = d; }
    return Math.sqrt(best);
  };

  // Sky dome.
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(600, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(T.skyTop) }, hor: { value: new THREE.Color(T.skyHorizon) }, bot: { value: new THREE.Color(T.skyBottom) }, sunDir: { value: new THREE.Vector3(...T.sunPos).normalize() }, sunCol: { value: new THREE.Color(T.sun) } },
      vertexShader: 'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vW;
        void main(){ float h = vW.y; vec3 c = h > 0.0 ? mix(hor, top, pow(clamp(h,0.0,1.0), 0.55)) : mix(hor, bot, clamp(-h*4.0,0.0,1.0));
          float s = max(dot(normalize(vW), sunDir), 0.0); c += sunCol * (pow(s, 600.0) * 1.6 + pow(s, 8.0) * 0.28);
          gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  sky.renderOrder = -1;
  group.add(sky);

  // Ground: flat where you walk, rising into hills beyond.
  const riverCut = (chapter.landmarks || []).some((l) => l.type === 'river');
  {
    const size = worldR * 2, seg = 110;
    const g = new THREE.PlaneGeometry(size, size, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position, col = new Float32Array(p.count * 3);
    const a = new THREE.Color(T.groundA), b = new THREE.Color(T.groundB), h = new THREE.Color(T.hills), tmp = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z);
      const edge = THREE.MathUtils.smoothstep(d, playR - 4, playR + 40);
      const y = edge * (6 + 28 * noise(x * 0.025, z * 0.025)) * (T.hillH ?? 1) + (noise(x * 0.2, z * 0.2) - 0.5) * (0.06 + edge * 0.5);
      // a river landmark cuts a channel through the hills beyond the edge
      if (riverCut && d > playR - 1 && Math.abs(Math.atan2(z, x)) < 0.66) p.setY(i, Math.min(y, -0.4)); else p.setY(i, y);
      tmp.copy(a).lerp(b, noise(x * 0.07 + 3, z * 0.07)).lerp(h, edge * 0.85);
      col.set([tmp.r, tmp.g, tmp.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    const ground = new THREE.Mesh(g, shared.flat);
    ground.receiveShadow = true;
    group.add(ground);
  }

  // Path ribbon with darker edges.
  {
    const w = 1.9, verts = [], cols = [];
    const ca = new THREE.Color(T.path), cb = new THREE.Color(T.pathEdge);
    const pushRibbon = (half, y, c) => {
      for (let i = 0; i < samples.length - 1; i++) {
        const p0 = samples[i], p1 = samples[i + 1];
        const t0 = curve.getTangentAt(i / (samples.length - 1)), t1 = curve.getTangentAt((i + 1) / (samples.length - 1));
        const n0 = new THREE.Vector3(-t0.z, 0, t0.x).multiplyScalar(half), n1 = new THREE.Vector3(-t1.z, 0, t1.x).multiplyScalar(half);
        const A = [p0.x + n0.x, y, p0.z + n0.z], B = [p0.x - n0.x, y, p0.z - n0.z], C = [p1.x + n1.x, y, p1.z + n1.z], D = [p1.x - n1.x, y, p1.z - n1.z];
        verts.push(...A, ...C, ...B, ...B, ...C, ...D);
        for (let k = 0; k < 6; k++) cols.push(c.r, c.g, c.b);
      }
    };
    pushRibbon(w + 0.35, 0.1, cb);
    pushRibbon(w, 0.13, ca);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.receiveShadow = true;
    group.add(m);
  }

  // Stations along the path, alternating sides.
  const stations = [];
  const spawnU = 0.015;
  let acc = 4;
  chapter.stations.forEach((st, i) => {
    acc += gapOf(st) / 2;
    const u = acc / pathLen;
    acc += gapOf(st) / 2;
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const side = i % 2 ? 1 : -1;
    const nrm = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(side);
    const pos = p.clone().addScaledVector(nrm, st.kind === 'project' ? 5.2 : 4.2);
    const obj = buildStation(st, T, visited.has(st.id));
    obj.group.position.copy(pos);
    obj.group.rotation.y = Math.atan2(-nrm.x, -nrm.z); // face the path
    group.add(obj.group);
    colliders.push({ x: pos.x, z: pos.z, r: st.kind === 'project' ? 2.1 : 1.35 });
    stations.push({ ...obj, data: st, pos, u });
  });

  // Gate to the next chapter, just off the start of the path.
  const gate = buildGate(T, chapter);
  {
    const p = curve.getPointAt(0.96), t = curve.getTangentAt(0.96);
    const out = new THREE.Vector3(-t.z, 0, t.x);
    if (out.dot(p) < 0) out.negate();
    gate.group.position.copy(p).addScaledVector(out, 6.5);
    gate.group.rotation.y = Math.atan2(-out.x, -out.z);
    group.add(gate.group);
    colliders.push({ x: gate.group.position.x + Math.cos(gate.group.rotation.y) * 1.9, z: gate.group.position.z - Math.sin(gate.group.rotation.y) * 1.9, r: 0.5 });
    colliders.push({ x: gate.group.position.x - Math.cos(gate.group.rotation.y) * 1.9, z: gate.group.position.z + Math.sin(gate.group.rotation.y) * 1.9, r: 0.5 });
  }

  // Keep-out test for scenery.
  const reserved = [...stations.map((s) => ({ x: s.pos.x, z: s.pos.z, r: s.data.kind === 'project' ? 5 : 4 })), { x: gate.group.position.x, z: gate.group.position.z, r: 5 }];
  const flat = []; // areas kept clear of grass (fields, courts)
  const clear = (x, z, r, pathGap = 3.2) => distToPath(x, z) > pathGap + r && reserved.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r);
  const reserve = (x, z, r, collide = true) => { reserved.push({ x, z, r }); if (collide) colliders.push({ x, z, r: r * 0.8 }); };
  const ring = (rMin, rMax) => { const a = R() * Math.PI * 2, r = rMin + R() * (rMax - rMin); return [Math.cos(a) * r, Math.sin(a) * r, a]; };
  const tryPlace = (rMin, rMax, rad, tries = 30, gap) => {
    for (let i = 0; i < tries; i++) { const [x, z, a] = ring(rMin, rMax); if (clear(x, z, rad, gap)) return [x, z, a]; }
    return null;
  };

  // Playable places, spread around the band outside the loop.
  const features = [], constraints = [];
  {
    const placed = [];
    const fctx = { group, colliders, constraints, T };
    const start = R() * Math.PI * 2;
    feats.forEach((f, i) => {
      const fr = FOOTPRINT[f.type];
      for (let k = 0; k < 48; k++) {
        const a = start + (i / feats.length) * Math.PI * 2 + k * 0.13 * (k % 2 ? 1 : -1);
        const r = bandIn + fr + (k % 3) * 0.5;
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (placed.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + fr + 2)) continue;
        if (reserved.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + fr)) continue;
        const ft = buildFeature(f, fctx, x, z, a);
        if (ft) { features.push(ft); placed.push({ x, z, r: fr }); reserved.push({ x, z, r: fr + 1 }); flat.push({ x, z, r: fr + 0.5 }); }
        break;
      }
    });
  }

  // Honors: medals hidden among the scenery, off the path.
  const honors = [];
  chapter.honors.forEach((h, i) => {
    let spot = null;
    for (let k = 0; k < 60 && !spot; k++) {
      const [x, z] = ring(R0 * 0.25, playR - 6);
      const d = distToPath(x, z);
      if (d > 4 && d < 16 && clear(x, z, 1.5, 3)) spot = [x, z];
    }
    if (!spot) spot = ring(R0 * 0.3, R0 * 0.6);
    const medal = buildMedal(T);
    medal.position.set(spot[0], 0, spot[1]);
    medal.visible = !collected.has(h.id);
    group.add(medal);
    reserve(spot[0], spot[1], 2.2, false);
    honors.push({ data: h, obj: medal, pos: new THREE.Vector3(spot[0], 0, spot[1]), taken: collected.has(h.id), phase: i * 1.7 });
  });

  // Theme scenery.
  // Real-place landmarks from the chapter's config.
  const lm = buildLandmarks(chapter.landmarks, { group, colliders, reserve, R, playR });
  for (const f of lm.update) update.push(f);
  const ctx = { group, T, R, R0, playR, worldR, clear, reserve, tryPlace, ring, update, colliders, curve, distToPath, flat, has: (t) => lm.types.has(t), lmAngles: lm.angles };
  SCENERY[chapter.theme]?.(ctx);

  // Animals.
  const pondF = features.find((f) => f.pond);
  const creatures = spawnCreatures(chapter.theme, {
    R, playR: playR - 2, pond: pondF?.pond,
    clearSpot: (r) => { for (let k = 0; k < 40; k++) { const [x, z] = ring(6, playR - 4); if (clear(x, z, r, 2.5)) return [x, z]; } return null; },
  });
  group.add(creatures.group);

  // Lights.
  const hemi = new THREE.HemisphereLight(T.hemiSky, T.hemiGround, T.hemiI);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(T.sun, T.sunI);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 220 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  group.add(sun, sun.target);
  const sunOffset = new THREE.Vector3(...T.sunPos).normalize().multiplyScalar(110);

  // Ambient particles.
  const particles = buildParticles(T, playR);
  group.add(particles.points);
  update.push(particles.update);

  const spawn = curve.getPointAt(spawnU);
  const fwd = stations[0] ? stations[0].pos.clone().sub(spawn) : curve.getTangentAt(spawnU);
  return {
    group, T, stations, honors, gate, colliders, update, playR, features, constraints, creatures, labels: takeFeatureLabels(),
    spawn: new THREE.Vector3(spawn.x, 0, spawn.z), spawnYaw: Math.atan2(fwd.x, fwd.z),
    followSun(p) { sun.position.copy(p).add(sunOffset); sun.target.position.copy(p); },
    fog: new THREE.Fog(T.fog, T.fogNear, T.fogFar),
    dispose() {
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) { if (m === shared.flat) continue; for (const k of ['map', 'emissiveMap', 'alphaMap']) m[k]?.dispose(); m.dispose(); }
      });
    },
  };
}

// ---------- stations ----------
function labelTexture(title, sub, accent) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 170;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(18,16,24,0.82)';
  roundRect(g, 6, 6, 628, 118, 22); g.fill();
  g.fillStyle = accent; roundRect(g, 6, 6, 12, 118, 6); g.fill();
  g.beginPath(); g.moveTo(300, 124); g.lineTo(320, 150); g.lineTo(340, 124); g.closePath(); g.fillStyle = 'rgba(18,16,24,0.82)'; g.fill();
  g.fillStyle = accent; g.font = '700 22px "Space Mono", monospace';
  g.fillText(sub.toUpperCase(), 40, 46);
  g.fillStyle = '#fff8ea';
  let size = 44;
  g.font = `400 ${size}px "DM Serif Display", Georgia, serif`;
  while (g.measureText(title).width > 560 && size > 24) { size -= 2; g.font = `400 ${size}px "DM Serif Display", Georgia, serif`; }
  g.fillText(title, 40, 100);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

export function makeLabel(title, sub, accent, scale = 1) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(title, sub, accent), transparent: true, depthWrite: false, fog: false }));
  sp.scale.set(4.2 * scale, 1.115 * scale, 1);
  sp.center.set(0.5, 0);
  return sp;
}

function iconGeometry(kind) {
  const b = new Builder(), K = KIND[kind] || KIND.leadership, c = K.color;
  switch (kind) {
    case 'education':
      b.add(new THREE.BoxGeometry(1.3, 0.08, 1.3), '#2a2a3a', 0, 0.28, 0, { ry: Math.PI / 4 });
      b.add(new THREE.CylinderGeometry(0.42, 0.46, 0.32, 8), '#2a2a3a', 0, 0.1, 0);
      b.add(new THREE.CylinderGeometry(0.035, 0.035, 0.55, 4), c, 0.46, 0.05, 0.0);
      b.add(new THREE.SphereGeometry(0.09, 6, 4), c, 0.46, -0.22, 0);
      b.add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 6), c, 0, 0.34, 0);
      break;
    case 'research':
      b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.5, 8), '#e9f6fb', 0, 0.45, 0);
      b.add(new THREE.CylinderGeometry(0.18, 0.55, 0.7, 8), '#e9f6fb', 0, -0.15, 0);
      b.add(new THREE.CylinderGeometry(0.2, 0.5, 0.42, 8), c, 0, -0.3, 0);
      b.add(new THREE.SphereGeometry(0.09, 5, 4), c, 0.15, 0.85, 0.05);
      b.add(new THREE.SphereGeometry(0.06, 5, 4), c, -0.12, 1.05, 0);
      break;
    case 'clinical':
      b.add(new THREE.BoxGeometry(0.42, 1.25, 0.3), c, 0, 0, 0);
      b.add(new THREE.BoxGeometry(1.25, 0.42, 0.3), c, 0, 0, 0);
      b.add(new THREE.BoxGeometry(0.2, 0.9, 0.34), '#fff', 0, 0, 0);
      b.add(new THREE.BoxGeometry(0.9, 0.2, 0.34), '#fff', 0, 0, 0);
      break;
    case 'work':
      ['#a98bff', '#f2c14e', '#5ec8e5'].forEach((cc, i) => b.add(new THREE.BoxGeometry(1.0 - i * 0.08, 0.22, 0.7), cc, (i - 1) * 0.05, -0.3 + i * 0.24, 0, { ry: (i - 1) * 0.2 }));
      b.add(new THREE.BoxGeometry(0.9, 0.18, 0.04), '#fff', 0, 0.2, 0.33);
      break;
    case 'leadership':
      b.add(new THREE.CylinderGeometry(0.04, 0.04, 1.7, 5), '#ddd', -0.4, 0, 0);
      b.add(new THREE.SphereGeometry(0.08, 6, 4), '#f2c14e', -0.4, 0.88, 0);
      b.add(new THREE.BoxGeometry(0.95, 0.6, 0.04), c, 0.08, 0.45, 0, { ry: 0.12 });
      b.add(new THREE.BoxGeometry(0.3, 0.3, 0.06), '#fff', 0.1, 0.45, 0, { rz: Math.PI / 4, ry: 0.12 });
      break;
    case 'innovation': {
      b.add(new THREE.IcosahedronGeometry(0.5, 1), c, 0, 0.2, 0);
      b.add(new THREE.CylinderGeometry(0.22, 0.24, 0.35, 8), '#9aa3ad', 0, -0.42, 0);
      b.add(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 8), '#5f6670', 0, -0.64, 0);
      break;
    }
    case 'service': {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.55); sh.bezierCurveTo(-0.15, -0.35, -0.65, -0.1, -0.6, 0.25); sh.bezierCurveTo(-0.55, 0.6, -0.1, 0.65, 0, 0.3);
      sh.bezierCurveTo(0.1, 0.65, 0.55, 0.6, 0.6, 0.25); sh.bezierCurveTo(0.65, -0.1, 0.15, -0.35, 0, -0.55);
      b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 6 }), c, 0, 0, -0.14);
      break;
    }
    case 'extracurricular':
      b.add(new THREE.IcosahedronGeometry(0.42, 1), '#d94141', 0.15, -0.35, 0);
      b.add(new THREE.TorusGeometry(0.42, 0.025, 4, 16), '#fff', 0.15, -0.35, 0, { ry: Math.PI / 2 });
      b.add(new THREE.BoxGeometry(0.22, 1.2, 0.08), '#e8c88a', -0.35, 0.3, 0, { rz: -0.35 });
      b.add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 5), '#333', -0.13, 0.95, 0, { rz: -0.35 });
      break;
    case 'events': {
      const sh = new THREE.Shape();
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.26 : 0.62; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 }), c, 0, 0, -0.11);
      break;
    }
    case 'podium':
      b.add(new THREE.CapsuleGeometry(0.2, 0.3, 4, 10), '#3a3f4a', 0, 0.4, 0);
      b.add(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), '#9aa3ad', 0, -0.1, 0);
      b.add(new THREE.TorusGeometry(0.26, 0.03, 4, 12, Math.PI), '#9aa3ad', 0, 0.3, 0, { rz: Math.PI });
      b.add(new THREE.CylinderGeometry(0.3, 0.34, 0.08, 10), '#3a3f4a', 0, -0.42, 0);
      break;
    case 'library':
      b.add(new THREE.BoxGeometry(0.75, 0.06, 1.0), '#fff7e6', -0.38, 0.05, 0, { rz: 0.22 });
      b.add(new THREE.BoxGeometry(0.75, 0.06, 1.0), '#fff7e6', 0.38, 0.05, 0, { rz: -0.22 });
      b.add(new THREE.BoxGeometry(0.8, 0.05, 1.06), '#8b3a2f', -0.38, -0.01, 0, { rz: 0.22 });
      b.add(new THREE.BoxGeometry(0.8, 0.05, 1.06), '#8b3a2f', 0.38, -0.01, 0, { rz: -0.22 });
      ['#5ec8e5', '#ff8c42', '#6be3a4'].forEach((cc, i) => b.add(new THREE.BoxGeometry(0.16, 0.7, 0.55), cc, -0.3 + i * 0.2, -0.55, 0));
      break;
    default:
      b.add(new THREE.OctahedronGeometry(0.6), c);
  }
  return b.geometry();
}

// ---------- project exhibits ----------
export const STAGE = {
  published: { label: 'Published', color: '#4fbf73' }, accepted: { label: 'Accepted', color: '#3fb8a8' },
  revision: { label: 'Revise & resubmit', color: '#f29b4b' }, submitted: { label: 'Under review', color: '#f2c14e' },
  in_progress: { label: 'In progress', color: '#5ea8e5' }, isef: { label: 'ISEF finalist', color: '#c58bff' },
};
const PROJECT_COLOR = '#ffd56b';

function wrap(g, text, maxW, maxLines) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + '…'; }
  return lines;
}

function posterTexture(st) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 680;
  const g = c.getContext('2d');
  const stage = STAGE[st.stage] || STAGE.in_progress;
  g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, 1024, 680);
  g.fillStyle = stage.color; g.fillRect(0, 0, 1024, 22);
  g.fillStyle = '#8a6a3a'; g.font = '700 30px "Space Mono", monospace';
  g.fillText(['RESEARCH PROJECT', st.year].filter(Boolean).join('  ·  '), 56, 86);
  // stage chip
  g.font = '700 26px "Space Mono", monospace';
  const chip = stage.label.toUpperCase(), cw = g.measureText(chip).width + 36;
  g.fillStyle = stage.color; roundRect(g, 1024 - 56 - cw, 52, cw, 48, 24); g.fill();
  g.fillStyle = '#1b1610'; g.fillText(chip, 1024 - 56 - cw + 18, 86);
  // title
  g.fillStyle = '#1f1a14';
  let size = 64, lines;
  for (;;) { g.font = `400 ${size}px "DM Serif Display", Georgia, serif`; lines = wrap(g, st.title, 912, 5); if (lines.length <= 4 || size <= 44) break; size -= 4; }
  lines.forEach((l, i) => g.fillText(l, 56, 180 + i * size * 1.12));
  // venue
  g.fillStyle = '#6f6352'; g.font = '400 28px "Space Mono", monospace';
  wrap(g, st.venue || '', 912, 2).forEach((l, i) => g.fillText(l, 56, 600 + i * 36 - (st.venue && g.measureText(st.venue).width > 912 ? 36 : 0)));
  if (st.awards?.length) { g.fillStyle = '#b8862a'; g.font = '700 26px "Space Mono", monospace'; g.fillText(`★ ${st.awards.length} award${st.awards.length > 1 ? 's' : ''}`, 56, 540); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function topicIcon(topic) {
  const b = new Builder();
  switch (topic) {
    case 'brain':
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.add(new THREE.IcosahedronGeometry(0.34, 0), i % 2 ? '#f29bb0' : '#e8829c', Math.cos(a) * 0.32, 0.1 + Math.sin(i * 1.7) * 0.15, Math.sin(a) * 0.22, { jitter: 0.15 }); }
      b.add(new THREE.CylinderGeometry(0.1, 0.14, 0.5, 6), '#e8829c', 0, -0.45, -0.05);
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 4), '#9aa3ad', 0.5, -0.3, 0, { rz: 0.5 });
      break;
    case 'virus':
      b.add(new THREE.IcosahedronGeometry(0.45, 1), '#7fd36b', 0, 0, 0);
      for (let i = 0; i < 14; i++) { const v = new THREE.Vector3().randomDirection(); const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), v, new THREE.Vector3(0, 1, 0)); const p = v.clone().multiplyScalar(0.58); b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 4), '#5aa34a', 0, 0, 0, { m: new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(m).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)) }); b.add(new THREE.SphereGeometry(0.07, 5, 4), '#e8f27a', v.x * 0.72, v.y * 0.72, v.z * 0.72); }
      break;
    case 'heart': {
      const sh = new THREE.Shape();
      sh.moveTo(0, -0.55); sh.bezierCurveTo(-0.15, -0.35, -0.65, -0.1, -0.6, 0.25); sh.bezierCurveTo(-0.55, 0.6, -0.1, 0.65, 0, 0.3);
      sh.bezierCurveTo(0.1, 0.65, 0.55, 0.6, 0.6, 0.25); sh.bezierCurveTo(0.65, -0.1, 0.15, -0.35, 0, -0.55);
      b.add(new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 6 }), '#e04858', 0, 0, -0.15);
      b.add(new THREE.BoxGeometry(0.9, 0.06, 0.06), '#ffffff', 0, 0.05, 0.25); b.add(new THREE.BoxGeometry(0.06, 0.4, 0.06), '#ffffff', -0.05, 0.12, 0.25, { rz: 0.4 }); b.add(new THREE.BoxGeometry(0.06, 0.4, 0.06), '#ffffff', 0.1, 0.0, 0.25, { rz: -0.4 });
      break;
    }
    case 'ai':
      b.add(new THREE.BoxGeometry(0.8, 0.8, 0.16), '#2b3446', 0, 0, 0); b.add(new THREE.BoxGeometry(0.46, 0.46, 0.18), '#5ec8e5', 0, 0, 0);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(0.06, 0.2, 0.06), '#d9dde6', -0.27 + i * 0.18, s * 0.5, 0); b.add(new THREE.BoxGeometry(0.2, 0.06, 0.06), '#d9dde6', s * 0.5, -0.27 + i * 0.18, 0); }
      break;
    case 'pill':
      b.add(new THREE.CapsuleGeometry(0.22, 0.45, 4, 10), '#ff7a6b', 0, 0.22, 0, { rz: 0.6, m: new THREE.Matrix4().makeRotationZ(0.6).multiply(new THREE.Matrix4().makeTranslation(0, 0.22, 0)) });
      b.add(new THREE.CapsuleGeometry(0.221, 0.45, 4, 10), '#fff4e6', 0, -0.22, 0, { m: new THREE.Matrix4().makeRotationZ(0.6).multiply(new THREE.Matrix4().makeTranslation(0, -0.22, 0)) });
      break;
    case 'chart':
      b.add(new THREE.BoxGeometry(1.0, 0.06, 0.3), '#d9dde6', 0, -0.45, 0);
      [0.35, 0.6, 0.45, 0.85].forEach((h, i) => b.add(new THREE.BoxGeometry(0.18, h, 0.22), ['#5ec8e5', '#6be3a4', '#f2c14e', '#ff8c42'][i], -0.33 + i * 0.22, -0.42 + h / 2, 0));
      break;
    case 'speech':
      b.add(new THREE.BoxGeometry(1.0, 0.65, 0.18), '#a98bff', 0, 0.1, 0); b.add(new THREE.ConeGeometry(0.14, 0.3, 3), '#a98bff', -0.25, -0.32, 0, { rz: Math.PI });
      for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.07, 6, 4), '#ffffff', -0.25 + i * 0.25, 0.1, 0.1);
      break;
    case 'dna':
      for (let i = 0; i < 10; i++) { const a = i * 0.7, y = -0.6 + i * 0.13; b.add(new THREE.SphereGeometry(0.07, 6, 4), '#ff7aa8', Math.cos(a) * 0.3, y, Math.sin(a) * 0.3); b.add(new THREE.SphereGeometry(0.07, 6, 4), '#5ec8e5', -Math.cos(a) * 0.3, y, -Math.sin(a) * 0.3); b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 4), '#eeeeee', 0, y, 0, { rz: Math.PI / 2, ry: -a }); }
      break;
    case 'wafer':
      ['#9aa3ad', '#f2c14e', '#5ec8e5', '#c58bff'].forEach((c, i) => b.add(new THREE.CylinderGeometry(0.5 - i * 0.04, 0.5 - i * 0.04, 0.08, 20), c, 0, -0.2 + i * 0.12, 0));
      b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), '#d9dde6', 0, 0.3, 0);
      break;
    case 'globe':
      b.add(new THREE.IcosahedronGeometry(0.5, 1), '#4f8fd6', 0, 0, 0);
      for (let i = 0; i < 6; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(0.42); b.add(new THREE.IcosahedronGeometry(0.17, 0), '#6be3a4', v.x, v.y, v.z); }
      break;
    default:
      return iconGeometry('research');
  }
  return b.geometry();
}

function buildExhibit(st, T, isVisited) {
  const stage = STAGE[st.stage] || STAGE.in_progress;
  const group = new THREE.Group();
  const base = new Builder();
  base.add(new THREE.CylinderGeometry(2.0, 2.25, 0.4, 8), T.stone, 0, 0.2, 0, { jitter: 0.1 });
  base.add(new THREE.CylinderGeometry(1.75, 1.85, 0.2, 8), '#3a3440', 0, 0.5, 0);
  base.add(new THREE.CylinderGeometry(1.8, 1.8, 0.05, 8), PROJECT_COLOR, 0, 0.62, 0);
  for (const x of [-1.25, 1.25]) base.add(new THREE.BoxGeometry(0.12, 2.9, 0.12), '#2b2730', x, 2.05, -0.35);
  base.add(new THREE.BoxGeometry(2.86, 1.92, 0.1), '#2b2730', 0, 2.42, -0.4);
  group.add(base.mesh(shared.flat));
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.79), new THREE.MeshStandardMaterial({ map: posterTexture(st), roughness: 0.75, emissive: '#ffffff', emissiveIntensity: 0.12, emissiveMap: null }));
  poster.material.emissiveMap = poster.material.map;
  poster.position.set(0, 2.42, -0.34);
  group.add(poster);
  const iconMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45, metalness: 0, emissive: new THREE.Color(PROJECT_COLOR), emissiveIntensity: 0.15 });
  const icon = new THREE.Mesh(topicIcon(st.topic), iconMat);
  icon.scale.setScalar(1.25);
  icon.position.y = 4.15;
  icon.castShadow = true;
  group.add(icon);
  const ringMat = new THREE.MeshBasicMaterial({ color: isVisited ? '#ffd56b' : stage.color, transparent: true, opacity: 0.6, depthWrite: false });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(2.55, 2.85, 48), ringMat);
  ringMesh.rotation.x = -Math.PI / 2; ringMesh.position.y = 0.09;
  group.add(ringMesh);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 6, 16, 1, true), new THREE.MeshBasicMaterial({ color: PROJECT_COLOR, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 3.6; group.add(beam);
  const sub = () => (visitedNow ? '✓ ' : '') + 'Project · ' + stage.label;
  let visitedNow = isVisited;
  const label = makeLabel(st.label, sub(), isVisited ? '#ffd56b' : PROJECT_COLOR, 1.15);
  label.position.y = 5.1;
  group.add(label);
  return {
    group, icon, ring: ringMesh, label, big: true, iconY: 4.15,
    setVisited(v) {
      visitedNow = v; ringMat.color.set(v ? '#ffd56b' : stage.color);
      label.material.map.dispose(); label.material.map = labelTexture(st.label, sub(), '#ffd56b'); label.material.needsUpdate = true;
    },
  };
}

function buildStation(st, T, isVisited) {
  if (st.kind === 'project') return buildExhibit(st, T, isVisited);
  const K = KIND[st.kind] || KIND.leadership;
  const group = new THREE.Group();
  const base = new Builder();
  base.add(new THREE.CylinderGeometry(1.35, 1.55, 0.4, 6), T.stone, 0, 0.2, 0, { jitter: 0.12 });
  base.add(new THREE.CylinderGeometry(1.0, 1.1, 0.25, 6), T.stone, 0, 0.5, 0, { jitter: 0.12 });
  base.add(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 6), K.color, 0, 0.64, 0);
  group.add(base.mesh(shared.flat));

  const iconMat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5, metalness: 0, emissive: new THREE.Color(K.color), emissiveIntensity: 0.18 });
  const icon = new THREE.Mesh(iconGeometry(st.kind), iconMat);
  icon.position.y = 2.5;
  icon.castShadow = true;
  group.add(icon);

  const ringMat = new THREE.MeshBasicMaterial({ color: isVisited ? '#ffd56b' : K.color, transparent: true, opacity: 0.55, depthWrite: false, fog: true });
  const ringMesh = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.15, 40), ringMat);
  ringMesh.rotation.x = -Math.PI / 2;
  ringMesh.position.y = 0.09;
  group.add(ringMesh);

  const label = makeLabel(st.label, (isVisited ? '✓ ' : '') + (st.kind === 'library' ? 'Library' : (KIND[st.kind]?.name || '')), K.color, 1);
  label.position.y = 3.6;
  group.add(label);

  return {
    group, icon, ring: ringMesh, label,
    setVisited(v) {
      ringMat.color.set(v ? '#ffd56b' : K.color);
      label.material.map.dispose();
      label.material.map = labelTexture(st.label, (v ? '✓ ' : '') + (st.kind === 'library' ? 'Library' : (KIND[st.kind]?.name || '')), v ? '#ffd56b' : K.color);
      label.material.needsUpdate = true;
    },
  };
}

function buildMedal() {
  const g = new THREE.Group();
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 14), '#f5c542', 0, 0, 0, { rx: Math.PI / 2 });
  b.add(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 14), '#ffdd73', 0, 0, 0, { rx: Math.PI / 2 });
  b.add(new THREE.BoxGeometry(0.16, 0.6, 0.04), '#d6455d', -0.12, 0.62, 0, { rz: 0.3 });
  b.add(new THREE.BoxGeometry(0.16, 0.6, 0.04), '#3d6fd6', 0.12, 0.62, 0, { rz: -0.3 });
  const medal = new THREE.Mesh(b.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.3, metalness: 0.6, emissive: '#ffb000', emissiveIntensity: 0.25 }));
  medal.castShadow = true;
  medal.position.y = 1.3;
  g.add(medal);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 9, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  beam.position.y = 4.5;
  g.add(beam);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.9, 20), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0.35, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.06;
  g.add(glow);
  g.userData.medal = medal;
  return g;
}

function buildGate(T, chapter) {
  const group = new THREE.Group();
  const b = new Builder();
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(0.7, 0.4, 0.7), T.stone, s * 1.9, 0.2, 0);
    b.add(new THREE.CylinderGeometry(0.28, 0.32, 4.2, 6), T.stone, s * 1.9, 2.4, 0, { jitter: 0.1 });
    b.add(new THREE.BoxGeometry(0.75, 0.3, 0.75), T.stone, s * 1.9, 4.6, 0);
  }
  b.add(new THREE.BoxGeometry(4.7, 0.45, 0.8), T.stone, 0, 4.95, 0);
  b.add(new THREE.BoxGeometry(1.2, 0.5, 0.85), T.accent, 0, 5.4, 0);
  group.add(b.mesh(shared.flat));
  const portalMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: shared.time, uCol: { value: new THREE.Color(T.accent) }, uOn: { value: 0.4 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uCol; uniform float uOn; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p * vec2(1.0, 0.8));
        float w = sin(r * 22.0 - uTime * 3.0) * 0.5 + 0.5; float a = smoothstep(0.62, 0.1, r) * (0.25 + 0.5 * w) * uOn;
        gl_FragColor = vec4(mix(uCol, vec3(1.0), w * 0.5), a); }`,
  });
  const portal = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 4.3), portalMat);
  portal.position.y = 2.45;
  group.add(portal);
  const label = makeLabel('Next chapter', 'Gate', T.accent, 1.05);
  label.position.y = 5.9;
  group.add(label);
  return {
    group, label, portalMat,
    setText(title, sub) { label.material.map.dispose(); label.material.map = labelTexture(title, sub, T.accent); label.material.needsUpdate = true; },
  };
}

// ---------- particles ----------
function buildParticles(T, playR) {
  const kind = T.particles;
  const n = { snow: 900, leaves: 160, fireflies: 140, motes: 220, dust: 200 }[kind] || 150;
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  const R = rng(99);
  const area = 48;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (R() - 0.5) * area * 2; pos[i * 3 + 1] = R() * (kind === 'snow' ? 26 : kind === 'leaves' ? 14 : 6) + 0.3; pos[i * 3 + 2] = (R() - 0.5) * area * 2; seed[i] = R() * 100;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const color = { snow: '#ffffff', leaves: '#e8762f', fireflies: '#d9ff7a', motes: '#fff0c2', dust: '#ffd7a3' }[kind];
  const size = { snow: 0.18, leaves: 0.34, fireflies: 0.22, motes: 0.12, dust: 0.1 }[kind];
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const cg = c.getContext('2d');
  if (kind === 'leaves') { cg.fillStyle = '#fff'; cg.beginPath(); cg.ellipse(16, 16, 14, 7, 0.6, 0, Math.PI * 2); cg.fill(); }
  else { const gr = cg.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cg.fillStyle = gr; cg.fillRect(0, 0, 32, 32); }
  const tex = new THREE.CanvasTexture(c);
  const glow = kind === 'fireflies';
  const mat = new THREE.PointsMaterial({ color, size, map: tex, transparent: true, depthWrite: false, opacity: glow ? 1 : 0.85, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return {
    points,
    update(dt, t, player) {
      const p = g.attributes.position.array;
      for (let i = 0; i < n; i++) {
        const s = seed[i];
        let x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
        if (kind === 'snow') { y -= dt * (1.2 + (s % 1)); x += Math.sin(t * 0.7 + s) * dt * 0.5; if (y < 0) y += 26; }
        else if (kind === 'leaves') { y -= dt * (0.9 + (s % 1) * 0.6); x += Math.sin(t * 1.3 + s) * dt * 1.4 + dt * 0.6; z += Math.cos(t + s) * dt * 0.6; if (y < 0) y += 14; }
        else { x += Math.sin(t * 0.5 + s) * dt * 0.3; y += Math.sin(t * 0.8 + s * 2) * dt * 0.15; z += Math.cos(t * 0.4 + s) * dt * 0.3; }
        // keep the cloud centred on the player
        if (x - player.x > area) x -= area * 2; else if (player.x - x > area) x += area * 2;
        if (z - player.z > area) z -= area * 2; else if (player.z - z > area) z += area * 2;
        p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
      }
      g.attributes.position.needsUpdate = true;
      if (glow) mat.opacity = 0.7 + Math.sin(t * 3) * 0.3;
    },
  };
}

// ---------- scenery ----------
function instanced(geo, mat, transforms, { cast = true, tint } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, transforms.length);
  transforms.forEach((t, i) => {
    m.setMatrixAt(i, mat4(t[0], t[1] || 0, t[2], 0, t[3] || 0, 0, t[4] || 1, t[5] || t[4] || 1, t[4] || 1));
    if (tint) m.setColorAt(i, _c.setHSL(0, 0, 1).multiplyScalar(0.82 + Math.random() * 0.3));
  });
  m.castShadow = cast; m.receiveShadow = true;
  m.instanceMatrix.needsUpdate = true;
  return m;
}

function scatter(ctx, count, rMin, rMax, rad, gap = 3.2, collide = false) {
  const out = [];
  for (let i = 0; i < count * 3 && out.length < count; i++) {
    const [x, z] = ctx.ring(rMin, rMax);
    if (ctx.clear(x, z, rad, gap)) { out.push([x, 0, z, ctx.R() * Math.PI * 2, 0.75 + ctx.R() * 0.6]); if (collide) ctx.reserve(x, z, rad); }
  }
  return out;
}

function grassField(ctx, count, colors, h = 0.9, w = 0.07, rMax) {
  const b = new Builder();
  for (let i = 0; i < 3; i++) b.add(new THREE.ConeGeometry(w, h * (0.8 + i * 0.15), 3), colors[i % colors.length], (i - 1) * 0.12, h * 0.45, (i % 2) * 0.1, { rz: (i - 1) * 0.15 });
  const t = [];
  for (let i = 0; i < count * 2 && t.length < count; i++) {
    const [x, z] = ctx.ring(2, rMax || ctx.playR + 10);
    if (ctx.distToPath(x, z) > 2.6 && !ctx.flat.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) t.push([x, 0, z, ctx.R() * 6, 0.7 + ctx.R() * 0.7]);
  }
  ctx.group.add(instanced(b.geometry(), swayMaterial(0.14), t, { cast: false, tint: true }));
}

function roundTree(colors, trunk = '#6b4a32', height = 2.2, blobs = 3) {
  const b = new Builder();
  b.add(new THREE.CylinderGeometry(0.18, 0.3, height, 6), trunk, 0, height / 2, 0);
  for (let i = 0; i < blobs; i++) {
    const a = (i / blobs) * Math.PI * 2;
    b.add(new THREE.IcosahedronGeometry(1.25 - i * 0.12, 0), colors[i % colors.length], Math.cos(a) * 0.55, height + 0.5 + i * 0.35, Math.sin(a) * 0.55, { jitter: 0.15 });
  }
  b.add(new THREE.IcosahedronGeometry(1.0, 0), colors[0], 0, height + 1.5, 0, { jitter: 0.15 });
  return b.geometry();
}

function farRing(ctx, count, builder, rMin, rMax) {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + ctx.R() * 0.2, r = rMin + ctx.R() * (rMax - rMin);
    builder(Math.cos(a) * r, Math.sin(a) * r, a);
  }
}

const SCENERY = {
  prairie(ctx) {
    const { group, R, playR } = ctx;
    grassField(ctx, 5200, ['#e3b94f', '#cfa23e', '#f0cc6a'], 1.0, 0.06);
    // Barn
    const barn = ctx.tryPlace(ctx.R0 + 9, playR - 6, 6, 60, 4);
    if (barn) {
      const [x, z, a] = barn, b = new Builder();
      b.add(new THREE.BoxGeometry(7, 4.2, 9), '#b23a2e', 0, 2.1, 0, { jitter: 0.06 });
      b.add(new THREE.CylinderGeometry(4.6, 4.6, 9.2, 3, 1), '#5a3a2e', 0, 4.2 + 1.15, 0, { rx: Math.PI / 2, rz: Math.PI / 2, s: [1, 1, 0.5] });
      b.add(new THREE.BoxGeometry(2.6, 3, 0.15), '#f3ead8', 0, 1.5, 4.55);
      b.add(new THREE.BoxGeometry(2.3, 2.7, 0.18), '#8e2b22', 0, 1.45, 4.58);
      b.add(new THREE.BoxGeometry(0.15, 3.6, 0.2), '#f3ead8', 0, 1.5, 4.62, { rz: 0.72 });
      b.add(new THREE.BoxGeometry(0.15, 3.6, 0.2), '#f3ead8', 0, 1.5, 4.62, { rz: -0.72 });
      b.add(new THREE.BoxGeometry(1.2, 1.2, 0.15), '#f3ead8', 0, 5.0, 4.55);
      const m = b.mesh(shared.flat); m.position.set(x, 0, z); m.rotation.y = -a - Math.PI / 2; group.add(m); ctx.reserve(x, z, 6);
    }
    // Grain elevator
    const el = ctx.tryPlace(ctx.R0 + 12, playR + 6, 6, 60, 5);
    if (el) {
      const [x, z, a] = el, b = new Builder();
      for (let i = 0; i < 3; i++) b.add(new THREE.CylinderGeometry(1.7, 1.7, 15, 12), '#dcd6c8', (i - 1) * 3.3, 7.5, 0, { jitter: 0.05 });
      b.add(new THREE.BoxGeometry(3, 5, 3.4), '#c9c2b2', 0, 17, 0);
      b.add(new THREE.CylinderGeometry(0.4, 1.9, 1.2, 4), '#8a8577', 0, 20.1, 0, { ry: Math.PI / 4 });
      b.add(new THREE.BoxGeometry(11, 0.5, 0.4), '#8a8577', 0, 15.2, 1.8);
      const m = b.mesh(shared.flat); m.position.set(x, 0, z); m.rotation.y = -a; group.add(m); ctx.reserve(x, z, 6);
    }
    // Windmill in the middle of the loop (or off to the side when a landmark stands there)
    const wm = ctx.has('campanile') ? (ctx.tryPlace(ctx.R0 * 0.35, ctx.R0 * 0.75, 1.5, 60, 4) || [ctx.R0 * 0.5, 0]) : [0, 0];
    {
      const wg = new THREE.Group(); wg.position.set(wm[0], 0, wm[1]); group.add(wg);
      const b = new Builder();
      b.add(new THREE.CylinderGeometry(0.25, 0.9, 9, 4), '#b9b4a8', 0, 4.5, 0, { ry: Math.PI / 4 });
      b.add(new THREE.BoxGeometry(0.8, 0.8, 1.4), '#7a756b', 0, 9.2, 0.2);
      wg.add(b.mesh(shared.flat));
      const rotor = new Builder();
      for (let i = 0; i < 12; i++) rotor.add(new THREE.BoxGeometry(0.28, 2.2, 0.05), '#e9e4d6', 0, 1.3, 0, { m: new THREE.Matrix4().makeRotationZ((i / 12) * Math.PI * 2).multiply(mat4(0, 1.3, 0, 0, 0.3, 0)) });
      rotor.add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8), '#555', 0, 0, 0, { rx: Math.PI / 2 });
      const rm = rotor.mesh(shared.flat); rm.position.set(0, 9.2, 1.0); wg.add(rm);
      const tail = new Builder(); tail.add(new THREE.BoxGeometry(0.05, 1.2, 2.2), '#c94a3a', 0, 0, -1.6); const tm = tail.mesh(shared.flat); tm.position.set(0, 9.3, 0); wg.add(tm);
      ctx.update.push((dt) => { rm.rotation.z -= dt * 1.4; });
      ctx.reserve(wm[0], wm[1], 1.2);
    }
    // Hay bales and cottonwoods
    const bale = new Builder();
    bale.add(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 10), '#d9b45b', 0, 0.75, 0, { rz: Math.PI / 2, jitter: 0.1 });
    group.add(instanced(bale.geometry(), shared.flat, scatter(ctx, 18, ctx.R0 * 0.4, playR, 1.2, 3.2, true)));
    group.add(instanced(roundTree(['#6c8a3a', '#7d9c45', '#5d7a31'], '#6b4a32', 2.6), shared.flat, scatter(ctx, 26, ctx.R0 + 5, playR + 30, 1.6, 3.5, true), { tint: true }));
    // Fence along part of the loop
    const posts = [];
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 1.2 + 0.3, r = playR - 2;
      posts.push([Math.cos(a) * r, 0, Math.sin(a) * r, -a, 1]);
    }
    const post = new Builder(); post.add(new THREE.BoxGeometry(0.15, 1.2, 0.15), '#7a5a3c', 0, 0.6, 0); post.add(new THREE.BoxGeometry(0.06, 0.1, 2.0), '#8c6a48', 0, 0.9, 0); post.add(new THREE.BoxGeometry(0.06, 0.1, 2.0), '#8c6a48', 0, 0.5, 0);
    group.add(instanced(post.geometry(), shared.flat, posts));
    farHills(ctx, '#a07d45', '#c49a58', 0.22, true);
  },

  campus(ctx) {
    const { group, R, playR } = ctx;
    grassField(ctx, 2200, ['#6d8c34', '#7f9a3e', '#5a7a2a'], 0.4, 0.05);
    // Brick halls ringing the quad, facing the centre.
    const halls = 8;
    for (let i = 0; i < halls; i++) {
      const a = (i / halls) * Math.PI * 2 + 0.2;
      if (ctx.lmAngles.some((la) => Math.abs(Math.atan2(Math.sin(a - la), Math.cos(a - la))) < 0.45)) continue;
      const r = playR + 6 + R() * 8;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const m = hall(R, i).mesh(shared.flat);
      m.position.set(x, 0, z); m.rotation.y = -a - Math.PI / 2;
      group.add(m);
    }
    // Fountain at the centre, unless a landmark stands there
    if (!ctx.has('statue')) {
      const b = new Builder();
      b.add(new THREE.CylinderGeometry(3, 3.2, 0.6, 12), '#d9d2c4', 0, 0.3, 0, { jitter: 0.08 });
      b.add(new THREE.CylinderGeometry(2.6, 2.6, 0.1, 12), '#4f8fb8', 0, 0.58, 0);
      b.add(new THREE.CylinderGeometry(0.3, 0.45, 1.8, 8), '#d9d2c4', 0, 1.2, 0);
      b.add(new THREE.CylinderGeometry(1.1, 0.5, 0.35, 10), '#d9d2c4', 0, 2.1, 0);
      group.add(b.mesh(shared.flat));
      ctx.reserve(0, 0, 3.3);
    }
    const autumn = [['#d9622b', '#e8833a', '#c44a24'], ['#e8b13a', '#f2c85a', '#d89a2a'], ['#b8402c', '#cf5a33', '#9e3424'], ['#7d9c45', '#e0a03a', '#6c8a3a']];
    autumn.forEach((cols) => group.add(instanced(roundTree(cols, '#5b4030', 2.4), shared.flat, scatter(ctx, 12, 5, playR + 4, 1.6, 3.4, true), { tint: true })));
    // Lamp posts and benches along the path
    const lamps = [], benches = [];
    for (let i = 0; i < 18; i++) {
      const u = i / 18, p = ctx.curve.getPointAt(u), t = ctx.curve.getTangentAt(u), n = new THREE.Vector3(-t.z, 0, t.x);
      const s = i % 2 ? 2.7 : -2.7, x = p.x + n.x * s, z = p.z + n.z * s;
      if (ctx.clear(x, z, 0.3, 2.2)) (i % 3 ? lamps : benches).push([x, 0, z, Math.atan2(n.x, n.z) + (s < 0 ? Math.PI : 0), 1]);
    }
    const lamp = new Builder(); lamp.add(new THREE.CylinderGeometry(0.06, 0.09, 3.2, 6), '#2b2b2b', 0, 1.6, 0); lamp.add(new THREE.SphereGeometry(0.22, 8, 6), '#fff2c4', 0, 3.3, 0);
    group.add(instanced(lamp.geometry(), shared.flat, lamps));
    group.add(instanced(benchGeo(), shared.flat, benches));
  },

  rainforest(ctx) {
    const { group, R, playR } = ctx;
    grassField(ctx, 1600, ['#2f6a2a', '#3f8433', '#4b9a3b'], 0.8, 0.12);
    // Giant trees
    const giant = new Builder();
    giant.add(new THREE.CylinderGeometry(0.5, 0.9, 14, 7), '#5d4632', 0, 7, 0, { jitter: 0.1 });
    for (let i = 0; i < 4; i++) giant.add(new THREE.BoxGeometry(0.25, 2.2, 1.6), '#5d4632', 0, 1.0, 0, { ry: (i * Math.PI) / 2, m: new THREE.Matrix4().makeRotationY((i * Math.PI) / 2).multiply(mat4(0, 0.9, 0.9)) });
    [[0, 14.5, 0, 3.2], [2.2, 13.4, 0.8, 2.4], [-2, 13.8, -1, 2.6], [0.6, 15.6, -1.6, 2.2]].forEach(([x, y, z, r], i) => giant.add(new THREE.IcosahedronGeometry(r, 0), ['#2e6b2f', '#3a7d33', '#245a27'][i % 3], x, y, z, { s: [1, 0.55, 1], jitter: 0.2 }));
    group.add(instanced(giant.geometry(), shared.flat, scatter(ctx, 26, 6, playR + 20, 2.2, 3.6, true), { tint: true }));
    // Palms
    const palm = new Builder();
    palm.add(new THREE.CylinderGeometry(0.14, 0.22, 5, 6), '#7a6243', 0, 2.5, 0);
    for (let i = 0; i < 7; i++) palm.add(new THREE.ConeGeometry(0.35, 3.2, 3), '#3f8f3a', 0, 0, 0, { m: new THREE.Matrix4().makeRotationY((i / 7) * Math.PI * 2).multiply(mat4(0, 5.0, 1.3, 1.25, 0, 0, 1, 1, 0.25)) });
    group.add(instanced(palm.geometry(), swayMaterial(0.03), scatter(ctx, 34, 4, playR + 10, 1.2, 3, true), { tint: true }));
    // Ferns
    const fern = new Builder();
    for (let i = 0; i < 6; i++) fern.add(new THREE.ConeGeometry(0.22, 1.5, 3), '#4fa043', 0, 0, 0, { m: new THREE.Matrix4().makeRotationY((i / 6) * Math.PI * 2).multiply(mat4(0, 0.45, 0.45, 1.0, 0, 0, 1, 1, 0.3)) });
    group.add(instanced(fern.geometry(), swayMaterial(0.12), scatter(ctx, 140, 3, playR + 6, 0.6, 2.6), { cast: false, tint: true }));
    // River crossing one side, outside the loop
    {
      const verts = [];
      const a0 = R() * Math.PI * 2;
      for (let i = 0; i < 60; i++) {
        const t0 = i / 60, t1 = (i + 1) / 60;
        const p = (t) => { const a = a0 + (t - 0.5) * 2.2; const r = playR - 3 + Math.sin(t * 12) * 2; return [Math.cos(a) * r, Math.sin(a) * r, a]; };
        const [x0, z0, a_] = p(t0), [x1, z1, b_] = p(t1), w = 3.2;
        verts.push(x0 - Math.cos(a_) * w, 0.12, z0 - Math.sin(a_) * w, x1 - Math.cos(b_) * w, 0.12, z1 - Math.sin(b_) * w, x0 + Math.cos(a_) * w, 0.12, z0 + Math.sin(a_) * w,
          x0 + Math.cos(a_) * w, 0.12, z0 + Math.sin(a_) * w, x1 - Math.cos(b_) * w, 0.12, z1 - Math.sin(b_) * w, x1 + Math.cos(b_) * w, 0.12, z1 + Math.sin(b_) * w);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); g.computeVertexNormals();
      const water = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#3f8f8a', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -3 }));
      group.add(water);
    }
    // Field station on stilts
    const hut = ctx.tryPlace(ctx.R0 * 0.2, ctx.R0 * 0.55, 3.5, 60, 4) || [0, 0, 0];
    {
      const [x, z, a] = hut, b = new Builder();
      for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) b.add(new THREE.CylinderGeometry(0.12, 0.15, 2.2, 5), '#6b5236', sx, 1.1, sz);
      b.add(new THREE.BoxGeometry(4.2, 0.25, 4.2), '#8a6a45', 0, 2.25, 0);
      b.add(new THREE.BoxGeometry(3.2, 2.0, 3.2), '#b08a5a', 0, 3.35, 0, { jitter: 0.08 });
      b.add(new THREE.ConeGeometry(3.4, 2.0, 4), '#c9a560', 0, 5.3, 0, { ry: Math.PI / 4, jitter: 0.12 });
      b.add(new THREE.BoxGeometry(0.9, 1.4, 0.05), '#4a3622', 0, 3.1, 1.62);
      for (let i = 0; i < 5; i++) b.add(new THREE.BoxGeometry(1.0, 0.08, 0.35), '#7a5a3a', 0, 0.3 + i * 0.42, 2.4 + i * 0.35, { rx: 0 });
      const m = b.mesh(shared.flat); m.position.set(x, 0, z); m.rotation.y = -a + Math.PI / 2; group.add(m); ctx.reserve(x, z, 3.2);
    }
    farHills(ctx, '#2c5a2b', '#3c7334', 1.4);
  },

  savanna(ctx) {
    const { group, R, playR } = ctx;
    grassField(ctx, 3600, ['#d6a85a', '#c19047', '#e2b96a'], 1.1, 0.06);
    const acacia = new Builder();
    acacia.add(new THREE.CylinderGeometry(0.16, 0.26, 3.2, 5), '#4d3a2a', 0, 1.6, 0);
    acacia.add(new THREE.CylinderGeometry(0.1, 0.14, 2.0, 5), '#4d3a2a', 0.6, 3.6, 0, { rz: -0.6 });
    acacia.add(new THREE.CylinderGeometry(0.1, 0.14, 2.0, 5), '#4d3a2a', -0.6, 3.6, 0.2, { rz: 0.6 });
    acacia.add(new THREE.CylinderGeometry(3.4, 2.6, 0.7, 9), '#5d6b2c', 0, 4.6, 0, { jitter: 0.18 });
    acacia.add(new THREE.CylinderGeometry(2.0, 1.6, 0.5, 8), '#6e7c33', 1.2, 5.0, 0.6, { jitter: 0.18 });
    group.add(instanced(acacia.geometry(), shared.flat, scatter(ctx, 22, 6, playR + 40, 3, 4, true), { tint: true }));
    // Kopje rocks
    const rock = new Builder();
    [[0, 1.2, 0, 2.2], [1.8, 0.8, 0.6, 1.5], [-1.4, 0.6, 1.0, 1.2], [0.4, 2.6, -0.3, 1.1]].forEach(([x, y, z, r]) => rock.add(new THREE.DodecahedronGeometry(r, 0), '#9a7a5e', x, y, z, { jitter: 0.25, s: [1, 0.75, 1] }));
    group.add(instanced(rock.geometry(), shared.flat, scatter(ctx, 7, ctx.R0 + 6, playR + 10, 3.4, 4, true)));
    // Termite mounds
    const mound = new Builder();
    mound.add(new THREE.ConeGeometry(0.8, 2.6, 6), '#a0562e', 0, 1.3, 0, { jitter: 0.2 });
    mound.add(new THREE.ConeGeometry(0.4, 1.6, 5), '#a0562e', 0.5, 0.8, 0.2, { jitter: 0.2 });
    group.add(instanced(mound.geometry(), shared.flat, scatter(ctx, 10, 6, playR, 1, 3, true)));
    // Camp: tent and fire in the loop's middle
    {
      const b = new Builder();
      b.add(new THREE.ConeGeometry(2.4, 2.6, 4), '#d8c39a', 3.2, 1.3, 0, { ry: Math.PI / 4, jitter: 0.08 });
      b.add(new THREE.BoxGeometry(0.9, 1.4, 0.05), '#5a4a32', 3.2, 0.7, 1.72);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.add(new THREE.DodecahedronGeometry(0.28, 0), '#6d665e', Math.cos(a) * 0.9, 0.15, Math.sin(a) * 0.9); }
      b.add(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 4), '#4a3424', 0, 0.25, 0, { rz: 1.2, ry: 0.4 });
      b.add(new THREE.CylinderGeometry(0.08, 0.08, 1.3, 4), '#4a3424', 0, 0.25, 0, { rz: 1.2, ry: 2.4 });
      for (const [lx, lz, ry] of [[-2.2, 0.4, 0.3], [0.2, -2.3, 1.7]]) b.add(new THREE.CylinderGeometry(0.28, 0.28, 1.8, 7), '#6a4a30', lx, 0.28, lz, { rz: Math.PI / 2, ry });
      group.add(b.mesh(shared.flat));
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 6), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: 0.9 }));
      flame.position.y = 0.7; group.add(flame);
      const inner = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.8, 6), new THREE.MeshBasicMaterial({ color: '#fff1a8' }));
      inner.position.y = 0.55; group.add(inner);
      const light = new THREE.PointLight('#ff9a4a', 25, 14, 1.6); light.position.y = 1.3; group.add(light);
      ctx.update.push((dt, t) => { const f = 1 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.06; flame.scale.set(f, 1 + Math.sin(t * 9) * 0.15, f); light.intensity = 22 + Math.sin(t * 17) * 4; });
      ctx.reserve(0, 0, 2.2); ctx.reserve(3.2, 0, 2.4);
    }
    // Giraffes far off
    const giraffe = new Builder();
    giraffe.add(new THREE.BoxGeometry(1.6, 0.9, 0.7), '#d49a4a', 0, 2.2, 0);
    for (const [lx, lz] of [[-0.6, -0.25], [0.6, -0.25], [-0.6, 0.25], [0.6, 0.25]]) giraffe.add(new THREE.CylinderGeometry(0.07, 0.07, 1.8, 4), '#c08840', lx, 0.9, lz);
    giraffe.add(new THREE.CylinderGeometry(0.14, 0.2, 2.2, 5), '#d49a4a', 0.9, 3.4, 0, { rz: -0.45 });
    giraffe.add(new THREE.BoxGeometry(0.6, 0.3, 0.3), '#d49a4a', 1.5, 4.4, 0);
    const gs = [];
    for (let i = 0; i < 4; i++) { const a = 1 + i * 0.25 + R() * 0.1, r = playR + 22 + R() * 15; gs.push([Math.cos(a) * r, 0, Math.sin(a) * r, R() * 6, 1.1]); }
    group.add(instanced(giraffe.geometry(), shared.flat, gs));
    farHills(ctx, '#7a5638', '#8d6644', 0.7, true);
  },

  city(ctx) {
    const { group, R, playR } = ctx;
    // Skyline: towers with lit windows.
    const winCanvas = (lit) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
      g.fillStyle = lit ? '#000' : '#3a4256'; g.fillRect(0, 0, 64, 128);
      for (let y = 4; y < 128; y += 8) for (let x = 3; x < 64; x += 8) {
        const on = Math.random() < 0.42;
        g.fillStyle = lit ? (on ? (Math.random() < 0.7 ? '#ffd58a' : '#cfe2ff') : '#000') : (on ? '#e9d3a3' : '#1d2333');
        g.fillRect(x, y, 5, 5);
      }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
    };
    const baseTex = winCanvas(false), litTex = winCanvas(true);
    const towers = ctx.has('skyline') || ctx.has('gothicHall') ? 0 : 34;
    for (let i = 0; i < towers; i++) {
      const a = (i / towers) * Math.PI * 2 + R() * 0.1;
      if (Math.abs(Math.sin(a - 0.6)) < 0.32 && Math.cos(a - 0.6) > 0) continue; // the lake side stays open
      const r = playR + 14 + R() * 26, w = 7 + R() * 7, d = 7 + R() * 7, h = 18 + R() * R() * 70;
      const map = baseTex.clone(), em = litTex.clone();
      for (const t of [map, em]) { t.repeat.set(Math.max(0.25, w / 20), Math.max(0.25, h / 64)); t.needsUpdate = true; }
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.9, roughness: 0.8 }));
      m.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); m.rotation.y = -a;
      m.castShadow = true;
      group.add(m);
      if (h > 55) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, 8, 5), new THREE.MeshStandardMaterial({ color: '#555' })); cap.position.set(m.position.x, h + 4, m.position.z); group.add(cap); }
    }
    // Lake on one side
    {
      // A wedge of water beyond the walkable area, where the skyline leaves a gap (around angle 0.6).
      const lake = new THREE.Mesh(new THREE.RingGeometry(playR + 3, playR + 220, 40, 1, -0.6 - 0.42, 0.84), new THREE.MeshStandardMaterial({ color: '#6178a8', roughness: 0.3, metalness: 0.1, emissive: '#2a3560', emissiveIntensity: 0.5 }));
      lake.rotation.x = -Math.PI / 2; lake.position.y = 0.2;
      group.add(lake);
    }
    // Hospital near the loop
    const hs = ctx.has('hospital') ? null : ctx.tryPlace(ctx.R0 + 8, playR - 2, 7, 80, 4);
    if (hs) {
      const [x, z, a] = hs, b = new Builder();
      b.add(new THREE.BoxGeometry(14, 9, 8), '#d9dde6', 0, 4.5, 0, { jitter: 0.04 });
      b.add(new THREE.BoxGeometry(8, 14, 7), '#cfd5e0', -2, 7, -0.5, { jitter: 0.04 });
      for (let fy = 0; fy < 3; fy++) for (let fx = -3; fx <= 3; fx++) b.add(new THREE.BoxGeometry(1.2, 1.4, 0.1), '#7fa9d6', fx * 1.8, 2 + fy * 2.6, 4.02);
      b.add(new THREE.BoxGeometry(6, 0.3, 3), '#b8bfcc', 3, 3.2, 5.4);
      b.add(new THREE.BoxGeometry(0.25, 3.2, 0.25), '#9aa1ae', 0.4, 1.6, 6.6); b.add(new THREE.BoxGeometry(0.25, 3.2, 0.25), '#9aa1ae', 5.6, 1.6, 6.6);
      b.add(new THREE.BoxGeometry(2.2, 0.7, 0.2), '#e04848', -2, 12.2, 3.1);
      b.add(new THREE.BoxGeometry(0.7, 2.2, 0.2), '#e04848', -2, 12.2, 3.1);
      const m = b.mesh(shared.flat); m.position.set(x, 0, z); m.rotation.y = -a - Math.PI / 2; group.add(m); ctx.reserve(x, z, 7.5);
    }
    // Bare trees with snow, lamps, benches
    const bare = new Builder();
    bare.add(new THREE.CylinderGeometry(0.14, 0.24, 3.4, 5), '#4a3e38', 0, 1.7, 0);
    for (let i = 0; i < 5; i++) bare.add(new THREE.CylinderGeometry(0.04, 0.09, 1.8, 4), '#4a3e38', 0, 0, 0, { m: new THREE.Matrix4().makeRotationY(i * 1.3).multiply(mat4(0.45, 3.0 + (i % 2) * 0.5, 0, 0, 0, -0.7)) });
    bare.add(new THREE.IcosahedronGeometry(0.9, 0), '#f4f7fb', 0, 4.0, 0, { s: [1.3, 0.35, 1.3] });
    group.add(instanced(bare.geometry(), shared.flat, scatter(ctx, 30, 5, playR + 6, 1, 3, true), { tint: true }));
    const lamps = [];
    for (let i = 0; i < 16; i++) {
      const u = (i + 0.5) / 16, p = ctx.curve.getPointAt(u), t = ctx.curve.getTangentAt(u), n = new THREE.Vector3(-t.z, 0, t.x), s = i % 2 ? 2.6 : -2.6;
      const x = p.x + n.x * s, z = p.z + n.z * s;
      if (ctx.clear(x, z, 0.3, 2.2)) lamps.push([x, 0, z, 0, 1]);
    }
    const lamp = new Builder(); lamp.add(new THREE.CylinderGeometry(0.06, 0.1, 3.6, 6), '#23262e', 0, 1.8, 0); lamp.add(new THREE.BoxGeometry(0.5, 0.12, 0.5), '#23262e', 0, 3.65, 0);
    group.add(instanced(lamp.geometry(), shared.flat, lamps));
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe3a1' }), lamps.length);
    lamps.forEach((l, i) => bulbs.setMatrixAt(i, mat4(l[0], 3.45, l[2])));
    group.add(bulbs);
    lamps.slice(0, 4).forEach((l, i) => { const pl = new THREE.PointLight('#ffcf85', 14, 11, 1.8); pl.position.set(l[0], 3.3, l[2]); group.add(pl); });
    // Snow drifts
    const drift = new Builder(); drift.add(new THREE.IcosahedronGeometry(1, 0), '#ffffff', 0, 0, 0, { s: [1.6, 0.35, 1.0], jitter: 0.06 });
    group.add(instanced(drift.geometry(), shared.flat, scatter(ctx, 18, 3, playR + 4, 1.2, 2.8).map((t) => { t[1] = -0.15; return t; }), { cast: false }));
  },
};

function hall(R, i) {
  const b = new Builder();
  const w = 16 + R() * 8, h = 7 + R() * 4, d = 9;
  const brick = ['#9c4733', '#a8513a', '#8f3f2e'][i % 3];
  b.add(new THREE.BoxGeometry(w, h, d), brick, 0, h / 2, 0, { jitter: 0.06 });
  b.add(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), '#efe9dc', 0, h, 0);
  b.add(new THREE.CylinderGeometry(d * 0.62, d * 0.62, w, 3), '#4e5562', 0, h + d * 0.31, 0, { rz: Math.PI / 2, rx: Math.PI / 2, s: [1, 1, 0.55], m: mat4(0, h + 1.4, 0, Math.PI / 2, 0, Math.PI / 2, 1, 1, 0.42) });
  const floors = Math.floor(h / 3);
  for (let f = 0; f < floors; f++) for (let x = -w / 2 + 1.5; x < w / 2 - 1; x += 2.2) {
    b.add(new THREE.BoxGeometry(1.0, 1.5, 0.1), '#f4efe2', x, 1.6 + f * 3, d / 2 + 0.02);
    b.add(new THREE.BoxGeometry(0.75, 1.2, 0.12), '#2b3446', x, 1.6 + f * 3, d / 2 + 0.03);
  }
  if (i % 2 === 0) {
    for (let c = -2; c <= 2; c++) b.add(new THREE.CylinderGeometry(0.28, 0.3, h - 1.2, 8), '#f4efe2', c * 1.5, (h - 1.2) / 2 + 0.3, d / 2 + 1.6);
    b.add(new THREE.BoxGeometry(8.2, 0.6, 3.4), '#f4efe2', 0, h - 0.6, d / 2 + 1.5);
    b.add(new THREE.CylinderGeometry(4.2, 4.2, 3.4, 3), '#f4efe2', 0, h + 0.2, d / 2 + 1.5, { m: mat4(0, h + 0.55, d / 2 + 1.5, Math.PI / 2, 0, Math.PI / 2, 1, 1, 0.3) });
    b.add(new THREE.BoxGeometry(8.6, 0.3, 4.2), '#d8d2c4', 0, 0.15, d / 2 + 1.6);
  } else {
    b.add(new THREE.BoxGeometry(2.4, 2.6, 2.4), '#f4efe2', 0, h + 2.6, 0);
    b.add(new THREE.CylinderGeometry(0, 1.9, 3.5, 4), '#3f6e5a', 0, h + 5.6, 0, { ry: Math.PI / 4 });
    b.add(new THREE.BoxGeometry(2.0, 3.2, 0.2), '#3a2a20', 0, 1.6, d / 2 + 0.05);
  }
  return b;
}

function benchGeo() {
  const b = new Builder();
  b.add(new THREE.BoxGeometry(1.8, 0.08, 0.5), '#7a5235', 0, 0.48, 0);
  b.add(new THREE.BoxGeometry(1.8, 0.4, 0.06), '#7a5235', 0, 0.78, -0.24);
  for (const s of [-0.75, 0.75]) b.add(new THREE.BoxGeometry(0.08, 0.48, 0.5), '#2b2b2b', s, 0.24, 0);
  return b.geometry();
}

function farHills(ctx, a, b2, scale = 1, flatTop = false) {
  const b = new Builder();
  for (let i = 0; i < 26; i++) {
    const ang = (i / 26) * Math.PI * 2 + ctx.R() * 0.2, r = ctx.playR + 85 + ctx.R() * 40, h = (12 + ctx.R() * 26) * scale;
    b.add(flatTop ? new THREE.CylinderGeometry(10 + ctx.R() * 8, 26 + ctx.R() * 10, h, 7) : new THREE.ConeGeometry(28 + ctx.R() * 16, h * 1.6, 6), i % 2 ? a : b2, Math.cos(ang) * r, flatTop ? h / 2 : h * 0.8, Math.sin(ang) * r, { jitter: 0.1, ry: ctx.R() * 3 });
  }
  ctx.group.add(b.mesh(shared.flat, { cast: false }));
}
