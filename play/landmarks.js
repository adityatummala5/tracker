// Landmarks that make a chapter look like its real place. The types are generic building shapes;
// which ones a chapter gets, and their names, come from the "landmarks" list in the chapter's config.
//   placement: "center" (inside the loop), "ring" (just past the walkable edge), "far" (on the horizon)
import * as THREE from './vendor/three.module.min.js';
import { Builder, mat4, shared } from './geo.js';
import { makeLabel } from './world.js';

const prism = (w, h, d) => { // a gable roof: triangle cross-section along z
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g;
};
const lbl = (g, text, y, scale = 1.4, sub = 'Landmark', color = '#ffd56b') => { if (!text) return; const l = makeLabel(text, sub, color, scale); l.position.y = y; g.add(l); };

function windowTexture(lit) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = lit ? '#000' : '#2c3242'; g.fillRect(0, 0, 64, 128);
  for (let y = 4; y < 128; y += 8) for (let x = 3; x < 64; x += 8) { const on = Math.random() < 0.45; g.fillStyle = lit ? (on ? (Math.random() < 0.7 ? '#ffd58a' : '#cfe2ff') : '#000') : (on ? '#e9d3a3' : '#1a1f2c'); g.fillRect(x, y, 5, 5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; return t;
}

const B = {
  // A tall buff-brick bell tower with a white open belfry and a copper roof.
  campanile(cfg) {
    const g = new THREE.Group(), b = new Builder();
    const H = 30;
    b.add(new THREE.BoxGeometry(6, 1, 6), '#a9a296', 0, 0.5, 0);
    b.add(new THREE.BoxGeometry(3.6, H, 3.6), '#c9a77a', 0, 1 + H / 2, 0, { jitter: 0.04 });
    for (const [x, z] of [[1.75, 1.75], [-1.75, 1.75], [1.75, -1.75], [-1.75, -1.75]]) b.add(new THREE.BoxGeometry(0.35, H, 0.35), '#b8956a', x, 1 + H / 2, z);
    for (let i = 1; i < 6; i++) b.add(new THREE.BoxGeometry(3.75, 0.2, 3.75), '#d9c9a8', 0, 1 + i * (H / 6), 0);
    const top = 1 + H;
    b.add(new THREE.BoxGeometry(4.2, 0.5, 4.2), '#efe9dc', 0, top + 0.25, 0);
    b.add(new THREE.BoxGeometry(4.0, 4.2, 4.0), '#efe9dc', 0, top + 2.6, 0);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; b.add(new THREE.BoxGeometry(2.0, 3.0, 0.3), '#2b2f3a', Math.sin(a) * 1.95, top + 2.6, Math.cos(a) * 1.95, { ry: a }); b.add(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 20), '#ffffff', Math.sin(a) * 1.86, top - 2.2, Math.cos(a) * 1.86, { rx: Math.PI / 2, ry: a, m: new THREE.Matrix4().makeRotationY(a).multiply(mat4(0, top - 2.2, 1.86, Math.PI / 2, 0, 0)) }); b.add(new THREE.BoxGeometry(0.06, 0.55, 0.05), '#222', 0, 0, 0, { m: new THREE.Matrix4().makeRotationY(a).multiply(mat4(0, top - 2.0, 1.94)) }); }
    b.add(new THREE.BoxGeometry(4.4, 0.4, 4.4), '#efe9dc', 0, top + 4.9, 0);
    b.add(new THREE.ConeGeometry(3.2, 4.5, 4), '#5f8f7a', 0, top + 7.3, 0, { ry: Math.PI / 4 });
    b.add(new THREE.CylinderGeometry(0.05, 0.12, 2.2, 5), '#d9c38a', 0, top + 10.6, 0);
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, top + 12.5, 1.6);
    return { g, r: 3.4 };
  },

  // A row of two-story brick storefronts on a small-town main street, one painted bright blue.
  mainStreet(cfg) {
    const g = new THREE.Group(), b = new Builder();
    const cols = ['#9c4b37', '#7d4a3a', '#b0703f', '#2f8fd6', '#8a5a4a', '#a3563e'];
    const awn = ['#2f6b4a', '#c94a3a', '#e8b13a', '#ffffff', '#3a5a9a', '#7a1f2b'];
    const n = cols.length, w = 5.2;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * w, h = 6 + (i % 3) * 0.8, c = cols[i];
      b.add(new THREE.BoxGeometry(w - 0.1, h, 6), c, x, h / 2, 0, { jitter: 0.04 });
      b.add(new THREE.BoxGeometry(w + 0.1, 0.5, 6.3), i === 3 ? '#e9f4ff' : '#d9cbb0', x, h + 0.2, 0);
      b.add(new THREE.BoxGeometry(w - 1.2, 2.0, 0.1), '#bcd8e8', x - 0.4, 1.5, 3.02);
      b.add(new THREE.BoxGeometry(1.0, 2.2, 0.12), '#3a2a20', x + w / 2 - 1.0, 1.1, 3.03);
      for (let k = -1; k <= 1; k++) b.add(new THREE.BoxGeometry(0.9, 1.3, 0.1), '#2b3446', x + k * 1.5, h - 1.9, 3.02);
      b.add(new THREE.BoxGeometry(w - 0.6, 0.12, 1.2), awn[i], x, 2.8, 3.55, { rx: 0.35 });
      if (i === 3) for (let k = 0; k < 4; k++) b.add(new THREE.SphereGeometry(0.22, 6, 4), ['#ff8c42', '#ffe066', '#6be3a4', '#ff7aa8'][k], x - 1.6 + k * 0.7, 1.2, 3.1); // fish in the window
    }
    b.add(new THREE.BoxGeometry(n * w + 2, 0.15, 3), '#b8b2a6', 0, 0.08, 4.3);
    for (let i = 0; i < n; i++) b.add(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 5), '#2b2b2b', (i - (n - 1) / 2) * w + 2.6, 1.8, 5.4);
    g.add(b.mesh(shared.flat));
    if (cfg.highlight) { const l = makeLabel(cfg.highlight, 'Downtown', '#2f8fd6', 1.1); l.position.set(0.5 * w, 9.2, 3); g.add(l); }
    lbl(g, cfg.label, 11.5, 1.3, 'Downtown');
    return { g, r: 16 };
  },

  // A red-brick church with a white columned portico and a tall white tiered steeple.
  steeple(cfg) {
    const g = new THREE.Group(), b = new Builder();
    b.add(new THREE.BoxGeometry(10, 8, 20), '#a24e3a', 0, 4, -2, { jitter: 0.05 });
    b.add(prism(10.6, 4, 20.4), '#4e5562', 0, 8, -2);
    for (let z = -10; z <= 5; z += 3.2) for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(0.1, 4, 1.4), '#f4efe2', s * 5.02, 4.2, z); b.add(new THREE.BoxGeometry(0.12, 3.5, 1.0), '#2b3446', s * 5.03, 4.2, z); }
    for (let c = -2.5; c <= 2.5; c += 1.66) b.add(new THREE.CylinderGeometry(0.38, 0.42, 7, 10), '#f6f2e8', c, 3.9, 9.6);
    b.add(new THREE.BoxGeometry(9, 0.8, 3.2), '#f6f2e8', 0, 7.8, 9.4);
    b.add(prism(9.2, 2.6, 3.2), '#f6f2e8', 0, 8.2, 9.4);
    b.add(new THREE.BoxGeometry(9.4, 0.4, 4), '#d9d2c4', 0, 0.2, 9.6);
    // steeple
    b.add(new THREE.BoxGeometry(4, 5, 4), '#f6f2e8', 0, 10.5, 6);
    b.add(new THREE.BoxGeometry(4.4, 0.4, 4.4), '#e9e3d6', 0, 13.2, 6);
    b.add(new THREE.CylinderGeometry(1.7, 1.9, 3.6, 8), '#f6f2e8', 0, 15.2, 6);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.12, 0.12, 3.2, 5), '#ffffff', Math.cos(a) * 1.85, 15.2, 6 + Math.sin(a) * 1.85); }
    b.add(new THREE.CylinderGeometry(1.2, 1.4, 2.6, 8), '#f6f2e8', 0, 18.3, 6);
    b.add(new THREE.ConeGeometry(1.1, 7.5, 8), '#f6f2e8', 0, 23.3, 6);
    b.add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 4), '#d9c38a', 0, 27.6, 6);
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, 30, 1.5);
    return { g, r: 11 };
  },

  // A grand library: a wide brick block behind a row of tall white columns and broad steps.
  columnLibrary(cfg) {
    const g = new THREE.Group(), b = new Builder();
    const W = 28;
    b.add(new THREE.BoxGeometry(W, 12, 16), '#b0644a', 0, 6, -2, { jitter: 0.04 });
    b.add(new THREE.BoxGeometry(W + 0.6, 1.2, 16.6), '#efe9dc', 0, 12.4, -2);
    b.add(new THREE.BoxGeometry(W - 2, 1.4, 14), '#e3dccd', 0, 13.6, -2);
    for (let i = 0; i < 12; i++) b.add(new THREE.CylinderGeometry(0.5, 0.56, 9, 12), '#f6f2e8', -W / 2 + 3 + i * ((W - 6) / 11), 6.5, 6.8);
    b.add(new THREE.BoxGeometry(W - 3, 1.6, 2.6), '#f6f2e8', 0, 11.6, 6.6);
    for (let s = 0; s < 6; s++) b.add(new THREE.BoxGeometry(W - 2 + s * 0.4, 0.33, 1.0), '#d9d2c4', 0, 2 - s * 0.33, 7.6 + s * 0.9);
    b.add(new THREE.BoxGeometry(W - 3, 2, 3), '#d9d2c4', 0, 1, 6.6);
    for (let f = 0; f < 2; f++) for (let i = 0; i < 11; i++) { b.add(new THREE.BoxGeometry(1.2, 2.4, 0.1), '#2b3446', -W / 2 + 3.9 + i * ((W - 6) / 11), 4.5 + f * 4, 6.01); }
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, 17, 1.5);
    return { g, r: 15 };
  },

  // A bronze seated figure on a granite block (with one shiny, much-rubbed shoe).
  statue(cfg) {
    const g = new THREE.Group(), b = new Builder();
    b.add(new THREE.BoxGeometry(2.4, 0.4, 2.4), '#8f8a80', 0, 0.2, 0);
    b.add(new THREE.BoxGeometry(1.8, 2.0, 2.0), '#9a958c', 0, 1.4, 0, { jitter: 0.05 });
    const br = '#4b4136';
    b.add(new THREE.BoxGeometry(1.2, 0.9, 1.2), '#3e352c', 0, 2.85, -0.2);
    b.add(new THREE.BoxGeometry(0.9, 1.3, 0.6), br, 0, 3.65, -0.25);
    b.add(new THREE.BoxGeometry(0.85, 0.35, 0.9), br, 0, 3.3, 0.35);
    b.add(new THREE.SphereGeometry(0.32, 10, 8), br, 0, 4.6, -0.2);
    b.add(new THREE.BoxGeometry(0.22, 0.9, 0.24), br, 0.28, 2.85, 0.75); b.add(new THREE.BoxGeometry(0.22, 0.9, 0.24), br, -0.28, 2.85, 0.75);
    b.add(new THREE.BoxGeometry(0.26, 0.16, 0.42), br, 0.28, 2.42, 0.92); b.add(new THREE.BoxGeometry(0.26, 0.16, 0.42), '#e6c066', -0.28, 2.42, 0.92);
    b.add(new THREE.BoxGeometry(0.2, 0.75, 0.2), br, 0.55, 3.6, 0.05, { rx: -0.6 }); b.add(new THREE.BoxGeometry(0.28, 0.06, 0.38), '#5a4c3e', 0.55, 3.3, 0.45);
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, 5.6, 1.0);
    return { g, r: 1.8 };
  },

  // A gray limestone Gothic hall: steep slate roof, battlements, pointed windows, corner turrets.
  gothicHall(cfg, i = 0) {
    const g = new THREE.Group(), b = new Builder();
    const W = 18 + (i % 3) * 3, H = 9 + (i % 2) * 2, D = 9, stone = ['#bdb6a8', '#b3ad9f', '#c4bdaf'][i % 3];
    b.add(new THREE.BoxGeometry(W, H, D), stone, 0, H / 2, 0, { jitter: 0.06 });
    b.add(prism(D + 0.4, 5, W + 0.2), '#5d6470', 0, H, 0, { m: new THREE.Matrix4().makeTranslation(0, H, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)) });
    for (let x = -W / 2 + 0.5; x <= W / 2 - 0.5; x += 1.0) b.add(new THREE.BoxGeometry(0.5, 0.6, 0.5), stone, x, H + 0.3, D / 2 - 0.25);
    for (let f = 0; f < 2; f++) for (let x = -W / 2 + 2; x <= W / 2 - 2; x += 2.4) {
      b.add(new THREE.BoxGeometry(0.9, 2.2, 0.1), '#2b3446', x, 2 + f * 3.6, D / 2 + 0.02);
      b.add(new THREE.BoxGeometry(0.64, 0.64, 0.1), '#2b3446', x, 3.1 + f * 3.6, D / 2 + 0.02, { rz: Math.PI / 4 });
    }
    for (const s of [-1, 1]) { b.add(new THREE.CylinderGeometry(1.0, 1.1, H + 3, 8), stone, s * W / 2, (H + 3) / 2, D / 2); b.add(new THREE.ConeGeometry(1.2, 3, 8), '#5d6470', s * W / 2, H + 4.5, D / 2); }
    b.add(new THREE.BoxGeometry(2.6, 3.8, 0.4), '#a39c8e', 0, 1.9, D / 2 + 0.1); b.add(new THREE.BoxGeometry(1.6, 2.8, 0.42), '#3a2a20', 0, 1.4, D / 2 + 0.12); b.add(new THREE.BoxGeometry(1.14, 1.14, 0.42), '#3a2a20', 0, 2.8, D / 2 + 0.12, { rz: Math.PI / 4 });
    if (i % 2 === 0) { b.add(new THREE.BoxGeometry(4.2, H + 8, 4.2), stone, -W / 4, (H + 8) / 2, 0, { jitter: 0.05 }); for (let x = -1.8; x <= 1.8; x += 0.9) for (const z of [-1.9, 1.9]) b.add(new THREE.BoxGeometry(0.45, 0.7, 0.45), stone, -W / 4 + x, H + 8.35, z); b.add(new THREE.BoxGeometry(1.0, 2.6, 0.1), '#2b3446', -W / 4, H + 4.5, 2.12); }
    g.add(b.mesh(shared.flat));
    if (cfg?.label && i === 0) lbl(g, cfg.label, H + 12, 1.3);
    return { g, r: W / 2 + 1 };
  },

  // A massive Gothic chapel with a tall square pinnacled tower.
  chapelTower(cfg) {
    const g = new THREE.Group(), b = new Builder();
    const stone = '#b9b2a4';
    b.add(new THREE.BoxGeometry(12, 16, 30), stone, 0, 8, -8, { jitter: 0.05 });
    b.add(prism(12.4, 6, 30.4), '#5d6470', 0, 16, -8);
    for (let z = -20; z <= 4; z += 4) for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(0.1, 9, 1.6), '#2b3446', s * 6.02, 8, z); b.add(new THREE.BoxGeometry(0.12, 1.13, 1.13), '#2b3446', s * 6.02, 12.6, z, { rx: Math.PI / 4 }); }
    const T = 46;
    b.add(new THREE.BoxGeometry(10, T, 10), stone, 0, T / 2, 9, { jitter: 0.04 });
    for (const [x, z] of [[4.6, 4.6], [-4.6, 4.6], [4.6, -4.6], [-4.6, -4.6]]) { b.add(new THREE.BoxGeometry(1.4, T + 2, 1.4), '#c4bdaf', x, (T + 2) / 2, 9 + z); b.add(new THREE.ConeGeometry(1.0, 5, 4), '#c4bdaf', x, T + 4.5, 9 + z, { ry: Math.PI / 4 }); }
    for (let x = -4; x <= 4; x += 1.2) for (const z of [-4.9, 4.9]) b.add(new THREE.BoxGeometry(0.6, 1.0, 0.6), stone, x, T + 0.5, 9 + z);
    for (const s of [-1, 1]) { b.add(new THREE.BoxGeometry(2.2, 12, 0.1), '#2b3446', s * 2.2, T - 10, 14.02); b.add(new THREE.BoxGeometry(1.56, 1.56, 0.1), '#2b3446', s * 2.2, T - 4, 14.02, { rz: Math.PI / 4 }); }
    b.add(new THREE.BoxGeometry(4, 8, 0.5), '#a39c8e', 0, 4, 14.1); b.add(new THREE.BoxGeometry(2.6, 6, 0.52), '#3a2a20', 0, 3, 14.15);
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, T + 9, 1.8);
    return { g, r: 16 };
  },

  // A downtown skyline on the horizon, with two very recognizable black towers.
  skyline(cfg) {
    const g = new THREE.Group();
    const base = windowTexture(false), lit = windowTexture(true);
    const tower = (x, z, w, d, h, color = null) => {
      const map = base.clone(), em = lit.clone(); for (const t of [map, em]) { t.repeat.set(Math.max(0.3, w / 18), Math.max(0.3, h / 60)); t.needsUpdate = true; }
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.85, roughness: 0.7, color: color || '#ffffff', fog: true }));
      m.position.set(x, h / 2, z); g.add(m); return m;
    };
    for (let i = 0; i < 26; i++) { const x = (i - 13) * 11 + (Math.random() - 0.5) * 6, z = (Math.random() - 0.5) * 30; tower(x, z, 9 + Math.random() * 8, 9 + Math.random() * 8, 30 + Math.random() * Math.random() * 90); }
    // stacked-tube tower
    const dark = new THREE.MeshStandardMaterial({ color: '#1d2028', roughness: 0.4, metalness: 0.3, emissive: '#0a0c12' });
    const tubes = [[0, 0, 170], [1, 0, 150], [-1, 0, 150], [0, 1, 130], [0, -1, 130], [1, 1, 100], [-1, -1, 100], [1, -1, 90], [-1, 1, 90]];
    for (const [i, j, h] of tubes) { const m = new THREE.Mesh(new THREE.BoxGeometry(7, h, 7), dark); m.position.set(20 + i * 7, h / 2, -8 + j * 7); g.add(m); }
    for (const s of [-1.5, 1.5]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.6, 28, 5), dark); a.position.set(20 + s, 184, -8); g.add(a); }
    // tapered tower with antennas
    const hg = new THREE.CylinderGeometry(9 * 0.7, 14 * 0.7, 145, 4, 1); hg.rotateY(Math.PI / 4);
    const h = new THREE.Mesh(hg, dark); h.position.set(-38, 72.5, 10); g.add(h);
    for (const s of [-2, 2]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 30, 5), dark); a.position.set(-38 + s, 160, 10); g.add(a); }
    const blink = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 4), new THREE.MeshBasicMaterial({ color: '#ff3030', fog: false }));
    blink.position.set(20, 199, -8); g.add(blink);
    g.userData.update = (dt, t) => { blink.visible = Math.sin(t * 3) > 0; };
    return { g, r: 0 };
  },

  // A hospital block with a red cross.
  hospital(cfg) {
    const g = new THREE.Group(), b = new Builder();
    b.add(new THREE.BoxGeometry(24, 14, 12), '#d9dde6', 0, 7, 0, { jitter: 0.03 });
    b.add(new THREE.BoxGeometry(12, 24, 10), '#c9d0dc', -5, 12, -1, { jitter: 0.03 });
    for (let f = 0; f < 4; f++) for (let x = -10; x <= 10; x += 2.2) b.add(new THREE.BoxGeometry(1.4, 1.6, 0.1), '#7fa9d6', x, 2.2 + f * 3, 6.02);
    for (let f = 4; f < 7; f++) for (let x = -9.5; x <= -0.5; x += 2.2) b.add(new THREE.BoxGeometry(1.4, 1.6, 0.1), '#7fa9d6', x, 2.2 + f * 3, 4.02);
    b.add(new THREE.BoxGeometry(8, 0.4, 4), '#b8bfcc', 6, 3.6, 8); for (const x of [2.4, 9.6]) b.add(new THREE.BoxGeometry(0.3, 3.6, 0.3), '#9aa1ae', x, 1.8, 9.8);
    b.add(new THREE.BoxGeometry(3, 1, 0.3), '#e04848', -5, 21, 4.1); b.add(new THREE.BoxGeometry(1, 3, 0.3), '#e04848', -5, 21, 4.1);
    g.add(b.mesh(shared.flat));
    lbl(g, cfg.label, 27, 1.5, 'Hospital', '#ff6b6b');
    return { g, r: 13 };
  },

  // Platforms high in the trees joined by swaying rope bridges.
  canopyWalkway(cfg) {
    const g = new THREE.Group(), b = new Builder();
    const pts = [[0, 0], [9, 4], [17, -1], [25, 5]], H = 11;
    for (const [x, z] of pts) {
      b.add(new THREE.CylinderGeometry(0.7, 1.1, H + 8, 7), '#5d4632', x, (H + 8) / 2, z, { jitter: 0.1 });
      b.add(new THREE.CylinderGeometry(2.0, 2.0, 0.25, 8), '#8a6a45', x, H, z);
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; b.add(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 4), '#6b5236', x + Math.cos(a) * 1.9, H + 0.5, z + Math.sin(a) * 1.9); }
      b.add(new THREE.IcosahedronGeometry(3.4, 0), '#2e6b2f', x, H + 9, z, { s: [1, 0.55, 1], jitter: 0.2 });
    }
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0);
      for (let k = 1; k < 12; k++) { const u = k / 12, sag = Math.sin(u * Math.PI) * 1.2; b.add(new THREE.BoxGeometry(0.9, 0.06, 0.25), '#9c7a52', x0 + (x1 - x0) * u, H - sag, z0 + (z1 - z0) * u, { ry: a }); }
      for (const s of [-0.5, 0.5]) for (let k = 0; k < 12; k++) { const u0 = k / 12, u1 = (k + 1) / 12; const p0 = new THREE.Vector3(x0 + (x1 - x0) * u0 + Math.cos(a) * s, H + 0.9 - Math.sin(u0 * Math.PI) * 1.2, z0 + (z1 - z0) * u0 - Math.sin(a) * s); const p1 = new THREE.Vector3(x0 + (x1 - x0) * u1 + Math.cos(a) * s, H + 0.9 - Math.sin(u1 * Math.PI) * 1.2, z0 + (z1 - z0) * u1 - Math.sin(a) * s); const mid = p0.clone().add(p1).multiplyScalar(0.5), d = p1.clone().sub(p0); const m = new THREE.Matrix4().lookAt(p0, p1, new THREE.Vector3(0, 1, 0)); b.add(new THREE.CylinderGeometry(0.03, 0.03, d.length(), 4), '#c9b48a', 0, 0, 0, { m: new THREE.Matrix4().makeTranslation(mid.x, mid.y, mid.z).multiply(m).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)) }); }
    }
    // stairs up the first tree
    for (let k = 0; k < 14; k++) { const a = k * 0.55; b.add(new THREE.BoxGeometry(1.0, 0.08, 0.4), '#8a6a45', Math.cos(a) * 1.5, 0.6 + k * 0.75, Math.sin(a) * 1.5, { ry: -a }); }
    g.add(b.mesh(shared.flat));
    g.position.x -= 12;
    lbl(g, cfg.label, H + 14, 1.4, 'Landmark', '#9be36b');
    return { g, r: 15, trunks: pts.map(([x, z]) => [x - 12, z]) };
  },

  // A wide river beyond the edge, with hippos surfacing and grazing antelope on the bank.
  river(cfg, i, ctx) {
    const g = new THREE.Group();
    const geo = new THREE.RingGeometry(ctx.playR + 2, ctx.playR + 26, 48, 1, -0.55, 1.1);
    const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: cfg.color || '#6fa0ae', roughness: 0.15, metalness: 0.1, emissive: '#3a6a78', emissiveIntensity: 0.55, fog: false }));
    water.rotation.x = -Math.PI / 2; water.position.y = 0.25; g.add(water);
    const hippos = [];
    for (let k = 0; k < (cfg.hippos ?? 4); k++) {
      const b = new Builder();
      b.add(new THREE.SphereGeometry(0.9, 10, 8), '#6e5d63', 0, 0, 0, { s: [1, 0.6, 1.3] });
      b.add(new THREE.SphereGeometry(0.15, 6, 4), '#6e5d63', 0.35, 0.45, 0.6); b.add(new THREE.SphereGeometry(0.15, 6, 4), '#6e5d63', -0.35, 0.45, 0.6);
      b.add(new THREE.SphereGeometry(0.08, 5, 4), '#111', 0.35, 0.5, 0.72); b.add(new THREE.SphereGeometry(0.08, 5, 4), '#111', -0.35, 0.5, 0.72);
      b.add(new THREE.SphereGeometry(0.12, 5, 4), '#6e5d63', 0.32, 0.55, 0.25); b.add(new THREE.SphereGeometry(0.12, 5, 4), '#6e5d63', -0.32, 0.55, 0.25);
      const m = b.mesh(shared.flat); const a = -0.4 + Math.random() * 0.8, r = ctx.playR + 8 + Math.random() * 12;
      m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.y = Math.random() * 6; g.add(m); hippos.push({ m, ph: Math.random() * 10 });
    }
    g.userData.update = (dt, t) => { for (const h of hippos) { h.m.position.y = -0.2 + Math.max(0, Math.sin(t * 0.4 + h.ph)) * 0.45; } };
    lbl(g, cfg.label, 6, 1.3, 'River', '#7fd3e8');
    g.children[g.children.length - 1].position.set(Math.cos(0) * (ctx.playR + 10), 5, 0);
    return { g, r: 0, absolute: true };
  },
};

export function buildLandmarks(list, ctx) {
  const out = { types: new Set(), update: [], angles: [] };
  (list || []).forEach((cfg, idx) => {
    const fn = B[cfg.type];
    if (!fn) return;
    out.types.add(cfg.type);
    const count = cfg.count || 1;
    for (let i = 0; i < count; i++) {
      const L = fn(cfg, i, ctx);
      if (!L) continue;
      const place = cfg.place || (cfg.type === 'statue' || cfg.type === 'campanile' ? 'center' : cfg.type === 'skyline' ? 'far' : 'ring');
      if (!L.absolute) {
        if (place === 'center') {
          L.g.position.set(0, 0, 0);
          ctx.colliders.push({ x: 0, z: 0, r: L.r });
          ctx.reserve(0, 0, L.r + 1.5, false);
        } else {
          const a = cfg.angle != null ? cfg.angle + i * (cfg.spread || 0.7) : ctx.R() * Math.PI * 2;
          const r = place === 'far' ? (cfg.distance || 280) : place === 'inside' ? Math.max(ctx.playR - L.r - 4, ctx.playR * 0.55) : ctx.playR + (cfg.gap ?? 6) + L.r;
          L.g.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
          L.g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); // face the middle
          if (place === 'inside') { ctx.colliders.push({ x: L.g.position.x, z: L.g.position.z, r: L.r * 0.7 }); ctx.reserve(L.g.position.x, L.g.position.z, L.r, false); }
        }
      }
      if (L.trunks) for (const [x, z] of L.trunks) { const p = new THREE.Vector3(x, 0, z).applyEuler(L.g.rotation).add(L.g.position); ctx.colliders.push({ x: p.x, z: p.z, r: 1.1 }); }
      ctx.group.add(L.g);
      if (!L.absolute && place !== 'center' && place !== 'far') out.angles.push(Math.atan2(L.g.position.z, L.g.position.x));
      if (L.g.userData.update) out.update.push(L.g.userData.update);
    }
  });
  return out;
}
