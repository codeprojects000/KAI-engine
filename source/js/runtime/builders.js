// Budowanie scen three.js z danych projektu. Używane przez edytor (podgląd) i przez runtime (gra/eksport).
import { varyObject } from './effects.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PALETTE, AUTO_COLOR, QUALITY } from '../shared/config.js';
import { sampleHeight, mulberry32, terrainAutoColor } from '../shared/terrain.js';
import { CHARACTER_TYPES, ANIMAL_TYPES, buildCharacter, buildAnimal } from './characters.js';
import { VEHICLE_BUILDERS } from './vehicles.js';
import { PROPS, makePainter } from './props.js';

const geoCache = new Map();
const matCache = new Map();
const texCache = new Map();

// Wspólne geometrie: origin każdej bryły leży w dolnym środku (y=0 to podłoga).
function G(key, make) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
const boxG = () => G('box', () => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; });
const sphereG = () => G('sphere', () => { const g = new THREE.SphereGeometry(0.5, 24, 16); g.translate(0, 0.5, 0); return g; });
const cylG = () => G('cyl', () => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 20); g.translate(0, 0.5, 0); return g; });
const coneG = () => G('cone', () => { const g = new THREE.ConeGeometry(0.5, 1, 20); g.translate(0, 0.5, 0); return g; });
const capsG = () => G('caps', () => { const g = new THREE.CapsuleGeometry(0.5, 1, 4, 12); g.translate(0, 1, 0); return g; });
const icoG = () => G('ico', () => { const g = new THREE.IcosahedronGeometry(0.5, 1); g.translate(0, 0.5, 0); return g; });
const planeG = () => G('plane', () => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); return g; });

export function material(color, opts = {}) {
  const key = [color, opts.rough ?? 0.75, opts.metal ?? 0, opts.emissive ?? '', opts.ei ?? 0, opts.opacity ?? 1, opts.flat ? 1 : 0].join('|');
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: opts.rough ?? 0.75,
      metalness: opts.metal ?? 0,
      emissive: opts.emissive ? new THREE.Color(opts.emissive) : new THREE.Color(0x000000),
      emissiveIntensity: opts.ei ?? 0,
      flatShading: !!opts.flat,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1
    });
    matCache.set(key, m);
  }
  return m;
}

function mesh(geo, color, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, material(color, opts));
  m.position.set(x, y, z);
  if (opts.scale) m.scale.set(...opts.scale);
  if (opts.rot) m.rotation.set(...opts.rot);
  m.castShadow = opts.cast !== false;
  m.receiveShadow = true;
  return m;
}

// Zestaw narzędzi dla modułów characters/vehicles/props (uniknięcie importu cyklicznego).
const KIT = {
  material, shade: (hex, amount) => shade(hex, amount), boxG, sphereG, cylG, coneG, icoG, capsG,
  planeGeo: () => G('winPlane', () => new THREE.PlaneGeometry(1, 1)), boxGeo: boxG
};

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function shade(hex, amount) {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, amount);
  return '#' + c.getHexString();
}

// Budowa pojedynczego obiektu projektu jako THREE.Group.
export function buildObject(data, ctx) {
  const g = new THREE.Group();
  g.userData.id = data.id;
  g.userData.type = data.type;
  g.name = data.name;
  const c = data.color;
  const rng = mulberry32(hashStr(data.id));
  const editor = ctx.editor;

  switch (data.type) {
    case 'box': g.add(mesh(boxG(), c)); break;
    case 'sphere': g.add(mesh(sphereG(), c)); break;
    case 'cylinder': g.add(mesh(cylG(), c)); break;
    case 'cone': g.add(mesh(coneG(), c)); break;
    case 'plane': g.add(mesh(planeG(), c, 0, 0, 0, { cast: false })); break;
    case 'group': break;

    case 'house': {
      const W = 6, H = 3.5, D = 5.6;
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [W, H, D] }));
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2 - 0.3, 0); shape.lineTo(W / 2 + 0.3, 0); shape.lineTo(0, 2.6); shape.closePath();
      const roof = new THREE.Mesh(
        new THREE.ExtrudeGeometry(shape, { depth: D + 0.6, bevelEnabled: false }),
        material(shade('#8b3a2b', rng() * 0.08 - 0.04), { rough: 0.9 })
      );
      roof.position.set(0, H, -(D + 0.6) / 2);
      roof.castShadow = true;
      g.add(roof);
      for (let f = 0; f < (data.params.floors || 1) - 1; f++) {
        g.add(mesh(boxG(), shade(c, -0.05), 0, H + f * 0.1, 0, { scale: [W - 0.2, 0.1, D - 0.2], cast: false }));
      }
      const win = material('#ffe39a', { emissive: '#ffd27a', ei: 0.6 });
      const winGeo = G('winPlane', () => new THREE.PlaneGeometry(1, 1));
      for (const sx of [-1.6, 1.6]) {
        const w = new THREE.Mesh(winGeo, win);
        w.position.set(sx, 1.9, D / 2 + 0.01);
        w.scale.set(1.1, 1.1, 1);
        w.castShadow = false;
        g.add(w);
      }
      g.add(mesh(boxG(), '#5a3a22', 0, 0, D / 2 + 0.01, { scale: [0.9, 2.1, 0.05], cast: false }));
      g.add(mesh(boxG(), '#3a2616', 0, 0, D / 2 + 0.005, { scale: [1.1, 2.25, 0.04], cast: false }));
      g.add(mesh(boxG(), '#b9b3a6', 0, -0.02, D / 2 + 0.3, { scale: [1.8, 0.14, 0.7] }));
      g.add(mesh(sphereG(), '#d9b34a', 0.3, 1.0, D / 2 + 0.07, { scale: [0.1, 0.1, 0.1], cast: false }));
      g.add(mesh(boxG(), shade(c, -0.18), 0, 0, 0, { scale: [W + 0.12, 0.35, D + 0.12], cast: false }));
      for (const sx of [-1.6, 1.6]) {
        g.add(mesh(boxG(), '#f4f0e6', sx, 1.3, D / 2 + 0.005, { scale: [1.35, 1.35, 0.04], cast: false }));
        g.add(mesh(boxG(), '#f4f0e6', sx, 1.22, D / 2 + 0.1, { scale: [1.4, 0.08, 0.2], cast: false }));
      }
      g.add(mesh(boxG(), '#7a6e66', 1.9, H + 0.9, -0.9, { scale: [0.6, 1.5, 0.6] }));
      for (const sz of [-1.2, 1.2]) {
        const sw = new THREE.Mesh(winGeo, win);
        sw.position.set(W / 2 + 0.01, 1.9, sz); sw.rotation.y = Math.PI / 2; sw.scale.set(1, 1, 1); sw.castShadow = false;
        g.add(sw);
      }
      break;
    }

    case 'tower': {
      const floors = data.params.floors || 10;
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [4, floors * 1.6, 4] }));
      const strip = material('#9fd8ff', { emissive: '#7fc8ff', ei: 0.5 });
      for (let f = 1; f < floors; f += 2) {
        const s = new THREE.Mesh(boxG(), strip);
        s.scale.set(4.02, 0.5, 4.02);
        s.position.set(0, f * 1.6, 0);
        s.castShadow = false;
        g.add(s);
      }
      break;
    }

    case 'road': {
      g.add(mesh(planeG(), '#3a3c40', 0, 0.03, 0, { cast: false }));
      const dash = material('#f2f2f2');
      for (let k = 0; k < 8; k++) {
        const d = new THREE.Mesh(planeG(), dash);
        d.scale.set(0.04, 1, 0.07);
        d.position.set(0, 0.04, -0.44 + k * 0.125);
        d.castShadow = false;
        g.add(d);
      }
      break;
    }

    case 'route': {
      const pts = (data.params.points || []).map(p => new THREE.Vector3(p[0], p[1], p[2]));
      if (pts.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(pts, !!data.params.loop, 'centripetal');
        const total = curve.getLength();
        const N = Math.max(12, Math.min(900, Math.ceil(total / 1.4)));       // co ~1,4 m: gładko na wzgórzach
        const C = 7;                                                           // kolumn w poprzek (każda z własną wysokością terenu)
        const w = (data.params.width || 7) / 2;
        const wx = data.position[0], wz = data.position[2];
        const X = [], Z = [], raw = [];
        for (let i = 0; i <= N; i++) {
          const p = curve.getPointAt(i / N), t = curve.getTangentAt(i / N);
          const rl = Math.hypot(t.z, t.x) || 1, rx = -t.z / rl, rz = t.x / rl;
          const row = [], rowY = [];
          for (let c = 0; c < C; c++) {
            const u = (c / (C - 1) * 2 - 1) * w, x = p.x + rx * u, z = p.z + rz * u;
            row.push([x, z]);
            rowY.push(ctx.terrain ? (sampleHeight(ctx.terrain, wx + x, wz + z) ?? 0) - data.position[1] + 0.07 : p.y);
          }
          X.push(row); raw.push(rowY);
        }
        // Wygładzanie wzdłuż drogi (średnia ruchoma), potem nigdy poniżej terenu.
        const smooth = (src, r) => src.map((row, i) => row.map((_, c) => { let a = 0, n = 0; for (let k = -r; k <= r; k++) { const q = src[Math.min(N, Math.max(0, i + k))]; a += q[c]; n++; } return a / n; }));
        let y = smooth(raw, 4);
        y = y.map((row, i) => row.map((v, c) => Math.max(v, raw[i][c])));
        y = smooth(y, 1).map((row, i) => row.map((v, c) => Math.max(v, raw[i][c] - 0.0)));
        const pos = new Float32Array((N + 1) * C * 3), idx = [];
        for (let i = 0; i <= N; i++) for (let c = 0; c < C; c++) pos.set([X[i][c][0], y[i][c], X[i][c][1]], (i * C + c) * 3);
        for (let i = 0; i < N; i++) for (let c = 0; c < C - 1; c++) { const a = i * C + c, b = a + 1, d = a + C, e2 = d + 1; idx.push(a, b, d, b, e2, d); }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        geo.setIndex(idx); geo.computeVertexNormals();
        const river = !!data.params.river;
        const rm = river ? material('#2f7fb8', { rough: 0.1, metal: 0.1, opacity: 0.78 }) : material('#3a3c40'); rm.polygonOffset = true; rm.polygonOffsetFactor = -2; rm.polygonOffsetUnits = -2;
        const road = new THREE.Mesh(geo, rm); road.receiveShadow = true; if (river) road.userData.water = true; g.add(road);
        if (river) break;
        // Krawędzie i przerywana linia środkowa.
        const edge = (c, color) => { const e = []; for (let i = 0; i <= N; i++) e.push(pos[(i * C + c) * 3], pos[(i * C + c) * 3 + 1] + 0.02, pos[(i * C + c) * 3 + 2]); const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(e, 3)); return new THREE.Line(eg, new THREE.LineBasicMaterial({ color })); };
        g.add(edge(0, 0xf2f2f2)); g.add(edge(C - 1, 0xf2f2f2));
        const mid = (C - 1) / 2, dl = [];
        for (let i = 0; i < N; i += 4) { for (const k of [i, Math.min(N, i + 2)]) dl.push(pos[(k * C + mid) * 3], pos[(k * C + mid) * 3 + 1] + 0.025, pos[(k * C + mid) * 3 + 2]); }
        const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(dl, 3));
        g.add(new THREE.LineSegments(dg, new THREE.LineBasicMaterial({ color: 0xe8d36a })));
      }
      break;
    }

    case 'bridge': {
      g.add(mesh(G('bridgeDeck', () => { const x = new THREE.BoxGeometry(1, 0.4, 1); x.translate(0, 1.2, 0); return x; }), '#8a7458'));
      for (const sz of [-0.46, 0.46]) g.add(mesh(boxG(), '#5b5f66', 0, 1.4, sz, { scale: [1, 0.6, 0.06] }));
      for (const sx of [-0.42, 0.42]) {
        g.add(mesh(cylG(), '#6b6f76', sx, 0, 0, { scale: [0.08, 1.2, 0.5] }));
      }
      break;
    }

    case 'chest': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [1.2, 0.6, 0.8] }));
      g.add(mesh(boxG(), c, 0, 0.6, 0, { scale: [1.2, 0.35, 0.8] }));
      g.add(mesh(boxG(), '#f5c542', 0, 0.42, 0.41, { scale: [0.25, 0.25, 0.05], emissive: '#f5c542', ei: 0.6, cast: false }));
      break;
    }

    case 'spikes': {
      g.add(mesh(boxG(), '#4b4f56', 0, 0, 0, { scale: [1, 0.12, 1] }));
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        g.add(mesh(coneG(), c, -0.375 + i * 0.25, 0.12, -0.375 + j * 0.25, { scale: [0.17, 0.55, 0.17] }));
      }
      break;
    }
    case 'lava': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [1, 0.25, 1], emissive: '#ff4a10', ei: 0.9, cast: false }));
      g.add(mesh(boxG(), '#ffb347', 0, 0.2, 0, { scale: [0.92, 0.06, 0.92], emissive: '#ffb347', ei: 0.7, cast: false }));
      break;
    }

    case 'tent': {
      g.add(mesh(coneG(), c, 0, 0, 0, { scale: [2.2, 1.6, 2.2] }));
      g.add(mesh(boxG(), '#3b2a1a', 0, 0, 1.05, { scale: [0.5, 0.9, 0.05] }));
      break;
    }

    case 'campfire': {
      g.userData.smoke = true;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        g.add(mesh(sphereG(), '#6b6b6b', Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6, { scale: [0.25, 0.25, 0.25] }));
      }
      g.add(mesh(cylG(), '#6b4a2b', 0, 0.05, 0, { rot: [0, 0, Math.PI / 2 - 0.2], scale: [0.12, 0.9, 0.12], cast: false }));
      g.add(mesh(cylG(), '#6b4a2b', 0, 0.05, 0, { rot: [0, 0.9, Math.PI / 2 - 0.2], scale: [0.12, 0.9, 0.12], cast: false }));
      g.add(mesh(coneG(), '#ff7a1a', 0, 0.2, 0, { scale: [0.4, 0.9, 0.4], emissive: '#ff7a1a', ei: 1.5, cast: false }));
      if (ctx.quality.lamps && ctx.lightBudget > 0) {
        ctx.lightBudget--;
        const l = new THREE.PointLight(0xff9a40, 0.8, 9, 2);
        l.position.set(0, 1.0, 0);
        g.add(l);
      }
      break;
    }

    case 'mushroom': {
      g.add(mesh(cylG(), '#f1ead8', 0, 0, 0, { scale: [0.25, 0.6, 0.25] }));
      g.add(mesh(sphereG(), c, 0, 0.55, 0, { scale: [0.7, 0.4, 0.7] }));
      break;
    }

    case 'flower': {
      g.add(mesh(cylG(), '#3d8b3d', 0, 0, 0, { scale: [0.04, 0.8, 0.04] }));
      g.add(mesh(sphereG(), '#ffd23f', 0, 0.8, 0, { scale: [0.2, 0.2, 0.2] }));
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        g.add(mesh(sphereG(), c, Math.cos(a) * 0.2, 0.7, Math.sin(a) * 0.2, { scale: [0.14, 0.14, 0.14] }));
      }
      break;
    }

    case 'fountain': {
      g.add(mesh(cylG(), '#9aa4ad', 0, 0, 0, { scale: [2.4, 0.5, 2.4] }));
      g.add(mesh(cylG(), '#5ab0e6', 0, 0.5, 0, { scale: [2.0, 0.05, 2.0], emissive: '#5ab0e6', ei: 0.4, cast: false }));
      g.add(mesh(cylG(), '#9aa4ad', 0, 0.5, 0, { scale: [0.3, 1.4, 0.3] }));
      g.add(mesh(cylG(), '#9aa4ad', 0, 1.9, 0, { scale: [1.2, 0.2, 1.2] }));
      g.add(mesh(sphereG(), '#8fd3ff', 0, 2.1, 0, { scale: [0.4, 0.4, 0.4], emissive: '#8fd3ff', ei: 0.5, cast: false }));
      break;
    }

    case 'statue': {
      g.add(mesh(boxG(), '#b8b2a7', 0, 0, 0, { scale: [1, 0.8, 1] }));
      g.add(mesh(cylG(), c, 0, 0.8, 0, { scale: [0.5, 1.6, 0.5] }));
      g.add(mesh(sphereG(), c, 0, 2.4, 0, { scale: [0.4, 0.4, 0.4] }));
      break;
    }

    case 'stairs': {
      for (let k = 0; k < 4; k++) g.add(mesh(boxG(), c, 0, 0, k * 0.6, { scale: [2, (k + 1) * 0.4, 0.6] }));
      break;
    }

    case 'ramp': {
      g.add(mesh(boxG(), c, 0, 0.3, 0, { rot: [-0.2, 0, 0], scale: [2, 0.2, 4] }));
      break;
    }

    case 'wall': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [4, 2.2, 0.5] }));
      for (let k = -1.5; k <= 1.5; k += 1) g.add(mesh(boxG(), c, k, 2.2, 0, { scale: [0.6, 0.4, 0.5] }));
      break;
    }

    case 'well': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [1.2, 0.8, 1.2] }));
      g.add(mesh(cylG(), '#1b2a3a', 0, 0.78, 0, { scale: [0.9, 0.05, 0.9] }));
      g.add(mesh(boxG(), '#6b4a2b', -0.6, 0.8, 0, { scale: [0.12, 1.4, 0.12] }));
      g.add(mesh(boxG(), '#6b4a2b', 0.6, 0.8, 0, { scale: [0.12, 1.4, 0.12] }));
      g.add(mesh(boxG(), '#8a5a2b', 0, 2.2, 0, { scale: [1.5, 0.12, 1.2] }));
      break;
    }

    case 'palm': {
      g.add(mesh(cylG(), '#8b5a2b', 0, 0, 0, { rot: [0, 0, 0.12], scale: [0.2, 3, 0.2] }));
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        g.add(mesh(coneG(), c, Math.cos(a) * 0.3, 3, Math.sin(a) * 0.3, { rot: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9], scale: [0.25, 1.8, 0.25] }));
      }
      break;
    }

    case 'cactus': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.4, 2, 0.4] }));
      g.add(mesh(cylG(), c, 0.3, 1.0, 0, { rot: [0, 0, 1.2], scale: [0.2, 0.8, 0.2] }));
      g.add(mesh(cylG(), c, -0.3, 1.3, 0, { rot: [0, 0, -1.2], scale: [0.2, 0.8, 0.2] }));
      break;
    }

    case 'snowman': {
      g.add(mesh(sphereG(), c, 0, 0, 0, { scale: [0.9, 0.9, 0.9] }));
      g.add(mesh(sphereG(), c, 0, 0.8, 0, { scale: [0.7, 0.7, 0.7] }));
      g.add(mesh(sphereG(), c, 0, 1.4, 0, { scale: [0.5, 0.5, 0.5] }));
      g.add(mesh(coneG(), '#ff8c1a', 0, 1.45, 0.22, { rot: [Math.PI / 2, 0, 0], scale: [0.1, 0.25, 0.1] }));
      g.add(mesh(cylG(), '#222222', 0, 1.9, 0, { scale: [0.6, 0.05, 0.6] }));
      g.add(mesh(cylG(), '#222222', 0, 1.9, 0, { scale: [0.4, 0.35, 0.4] }));
      break;
    }

    case 'lighthouse': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [1.2, 6, 1.2] }));
      g.add(mesh(cylG(), '#c0392b', 0, 2, 0, { scale: [1.25, 0.8, 1.25] }));
      g.add(mesh(cylG(), '#c0392b', 0, 4, 0, { scale: [1.25, 0.8, 1.25] }));
      g.add(mesh(sphereG(), '#ffe9a6', 0, 6, 0, { scale: [0.6, 0.6, 0.6], emissive: '#ffe2a0', ei: 1.6, cast: false }));
      g.add(mesh(coneG(), '#3b3b3b', 0, 6.4, 0, { scale: [1.0, 0.8, 1.0] }));
      if (ctx.quality.lamps && ctx.lightBudget > 0) {
        ctx.lightBudget--;
        const l = new THREE.PointLight(0xffe2a0, 1.2, 40, 2);
        l.position.set(0, 6, 0);
        g.add(l);
      }
      break;
    }

    case 'castle': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [6, 3, 6] }));
      for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) {
        g.add(mesh(cylG(), c, x, 0, z, { scale: [1.2, 4.5, 1.2] }));
        g.add(mesh(coneG(), '#7a2a2a', x, 4.5, z, { scale: [1.4, 1.2, 1.4] }));
      }
      break;
    }

    case 'gate': {
      g.add(mesh(boxG(), c, -2, 0, 0, { scale: [0.8, 3, 0.8] }));
      g.add(mesh(boxG(), c, 2, 0, 0, { scale: [0.8, 3, 0.8] }));
      g.add(mesh(boxG(), c, 0, 2.7, 0, { scale: [4.8, 0.6, 0.8] }));
      break;
    }

    case 'crystal': {
      g.add(mesh(coneG(), c, 0, 0, 0, { scale: [0.6, 2, 0.6], emissive: c, ei: 0.8, cast: false }));
      g.add(mesh(coneG(), c, 0.4, 0, 0.2, { rot: [0.3, 0, -0.4], scale: [0.4, 1.4, 0.4], emissive: c, ei: 0.8, cast: false }));
      break;
    }

    case 'boat': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [2.4, 0.6, 1] }));
      g.add(mesh(boxG(), '#c9a66b', 0, 0.6, 0, { scale: [2.2, 0.05, 0.9] }));
      g.add(mesh(cylG(), '#eeeeee', 0, 0.6, 0, { scale: [0.06, 2, 0.06] }));
      g.add(mesh(boxG(), '#f5f5f5', 0, 1.2, 0.05, { scale: [0.05, 1.2, 0.9] }));
      break;
    }

    case 'hay': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [1.2, 1.3, 1.2] }));
      g.add(mesh(coneG(), '#c8a13a', 0, 1.3, 0, { scale: [1.3, 0.7, 1.3] }));
      break;
    }

    case 'windmill': {
      g.add(mesh(cylG(), '#e8e0cf', 0, 0, 0, { scale: [1.2, 4, 1.2] }));
      g.add(mesh(coneG(), '#8b5a2b', 0, 4, 0, { scale: [1.4, 1.2, 1.4] }));
      for (let k = 0; k < 4; k++) g.add(mesh(boxG(), '#f5f0e6', 0, 3.4, 0.7, { rot: [0, 0, (k * Math.PI) / 2], scale: [0.3, 2.4, 0.1] }));
      break;
    }
    case 'hut': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [2.4, 1.6, 2] }));
      g.add(mesh(coneG(), '#7a4f2c', 0, 1.6, 0, { scale: [2.8, 1.2, 2.8] }));
      g.add(mesh(boxG(), '#3b2a1a', 0, 0, 1.01, { scale: [0.5, 0.9, 0.05] }));
      break;
    }
    case 'shop': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [3, 2.2, 2.4] }));
      g.add(mesh(boxG(), '#d94f4f', 0, 2.0, 1.5, { scale: [3.2, 0.2, 0.6] }));
      g.add(mesh(boxG(), '#2b2f36', 0, 2.5, 1.25, { scale: [2.2, 0.4, 0.1] }));
      g.add(mesh(boxG(), '#9fd3ff', 0, 0.9, 1.22, { scale: [2, 0.9, 0.05] }));
      break;
    }
    case 'school': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [6, 3.2, 3] }));
      g.add(mesh(boxG(), '#8a5a2b', 0, 3.2, 0, { scale: [6.2, 0.2, 3.2] }));
      g.add(mesh(boxG(), '#c0392b', -2.5, 0, 0, { scale: [1.4, 4.5, 1.4] }));
      g.add(mesh(cylG(), '#eeeeee', -2.5, 4.5, 0, { scale: [0.06, 2, 0.06] }));
      g.add(mesh(boxG(), '#d94f4f', -2.2, 5.6, 0, { scale: [0.6, 0.4, 0.05] }));
      break;
    }
    case 'farm': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [3.2, 2.4, 2.6] }));
      g.add(mesh(coneG(), '#6b2a20', 0, 2.4, 0, { scale: [3.4, 1.2, 3.0] }));
      g.add(mesh(cylG(), '#dcdcdc', 2.6, 0, 0, { scale: [1.1, 3.6, 1.1] }));
      g.add(mesh(coneG(), '#9a9a9a', 2.6, 3.6, 0, { scale: [1.2, 0.5, 1.2] }));
      break;
    }
    case 'signpost': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.12, 2.4, 0.12] }));
      g.add(mesh(boxG(), '#f5f0e6', 0.4, 2.1, 0, { scale: [1.4, 0.35, 0.08] }));
      g.add(mesh(boxG(), '#f5f0e6', -0.4, 1.5, 0, { scale: [1.2, 0.35, 0.08] }));
      break;
    }
    case 'gazebo': {
      g.add(mesh(boxG(), c, 0, 0.1, 0, { scale: [3, 0.2, 3] }));
      for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) g.add(mesh(cylG(), '#f0f0f0', x, 0, z, { scale: [0.14, 2.2, 0.14] }));
      g.add(mesh(coneG(), '#7a2a2a', 0, 2.2, 0, { scale: [3.4, 1.1, 3.4] }));
      break;
    }
    case 'pillar': {
      g.add(mesh(boxG(), '#8a857c', 0, 0, 0, { scale: [1.2, 0.3, 1.2] }));
      g.add(mesh(cylG(), c, 0, 0.3, 0, { scale: [0.8, 3.3, 0.8] }));
      g.add(mesh(sphereG(), c, 0, 3.6, 0, { scale: [0.6, 0.3, 0.6] }));
      break;
    }
    case 'bins': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.6, 1.0, 0.6] }));
      g.add(mesh(cylG(), '#2b4a36', 0, 1.0, 0, { scale: [0.66, 0.1, 0.66] }));
      break;
    }
    case 'mailbox': {
      g.add(mesh(cylG(), '#8b5a2b', 0, 0, 0, { scale: [0.1, 1.2, 0.1] }));
      g.add(mesh(boxG(), c, 0, 1.2, 0, { scale: [0.5, 0.4, 0.7] }));
      break;
    }
    case 'balloon': {
      g.add(mesh(cylG(), '#eeeeee', 0, 0, 0, { scale: [0.02, 4.5, 0.02] }));
      g.add(mesh(sphereG(), c, 0, 4.5, 0, { scale: [0.9, 1.1, 0.9], cast: false }));
      break;
    }
    case 'hedge': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [4, 1, 0.9] }));
      for (const x of [-1.5, 0, 1.5]) g.add(mesh(sphereG(), '#2a6e32', x, 1, 0, { scale: [0.5, 0.4, 0.5] }));
      break;
    }
    case 'flowerbed': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [2.4, 0.25, 1.2] }));
      ['#ff6b9d', '#ffd23f', '#ffffff', '#9b5de5', '#ff6b9d', '#ffd23f'].forEach((col, k) => {
        g.add(mesh(sphereG(), col, -1.0 + k * 0.4, 0.3, 0, { scale: [0.14, 0.14, 0.14] }));
      });
      break;
    }
    case 'oak': {
      g.add(mesh(cylG(), '#6b4a2b', 0, 0, 0, { scale: [0.4, 2.4, 0.4] }));
      g.add(mesh(sphereG(), c, 0, 2.6, 0, { scale: [2.2, 2.0, 2.2] }));
      g.add(mesh(sphereG(), c, 0.9, 2.2, 0.3, { scale: [1.4, 1.3, 1.4] }));
      g.add(mesh(sphereG(), c, -0.8, 2.4, -0.4, { scale: [1.3, 1.2, 1.3] }));
      break;
    }
    case 'birch': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.25, 3.6, 0.25] }));
      for (const y of [1.0, 2.2]) g.add(mesh(boxG(), '#444444', 0.12, y, 0, { scale: [0.06, 0.12, 0.12] }));
      g.add(mesh(sphereG(), '#8fc46a', 0, 3.6, 0, { scale: [1.8, 1.4, 1.8] }));
      break;
    }
    case 'sunflower': {
      g.add(mesh(cylG(), '#3d8b3d', 0, 0, 0, { scale: [0.08, 1.6, 0.08] }));
      g.add(mesh(sphereG(), c, 0, 1.6, 0, { scale: [0.45, 0.12, 0.45] }));
      g.add(mesh(sphereG(), '#5a3a1a', 0, 1.65, 0, { scale: [0.2, 0.12, 0.2] }));
      break;
    }
    case 'pumpkin': {
      g.add(mesh(sphereG(), c, 0, 0, 0, { scale: [0.8, 0.6, 0.8] }));
      g.add(mesh(cylG(), '#3d6b2a', 0, 0.55, 0, { scale: [0.08, 0.18, 0.08] }));
      break;
    }
    case 'cloud': {
      g.add(mesh(sphereG(), c, 0, 8, 0, { scale: [2.2, 1.2, 1.6], cast: false }));
      g.add(mesh(sphereG(), c, 1.4, 8.3, 0.3, { scale: [1.6, 1.1, 1.3], cast: false }));
      g.add(mesh(sphereG(), c, -1.3, 8.2, -0.2, { scale: [1.7, 1.0, 1.4], cast: false }));
      break;
    }
    case 'pond': {
      g.add(mesh(cylG(), '#8fa3a8', 0, -0.05, 0, { scale: [3.3, 0.1, 3.3] }));
      g.add(mesh(cylG(), c, 0, 0.02, 0, { scale: [3, 0.05, 3], cast: false }));
      break;
    }
    case 'lamp': {
      g.add(mesh(cylG(), '#5b5f66', 0, 0, 0, { scale: [0.12, 4, 0.12] }));
      g.add(mesh(sphereG(), '#ffe9a6', 0, 4, 0, { scale: [0.5, 0.5, 0.5], emissive: '#ffe2a0', ei: 1.6, cast: false }));
      if (ctx.quality.lamps && ctx.lightBudget > 0) {
        ctx.lightBudget--;
        const l = new THREE.PointLight(0xffe2a0, 0.9, 12, 2);
        l.position.set(0, 3.8, 0);
        g.add(l);
      }
      break;
    }

    case 'tree': {
      const crown = shade(c, rng() * 0.1 - 0.05);
      g.add(mesh(cylG(), '#6b4a2b', 0, 0, 0, { scale: [0.55, 2.4, 0.55] }));
      g.add(mesh(cylG(), '#5a3d23', 0, 0, 0, { scale: [0.8, 0.35, 0.8], cast: false }));
      g.add(mesh(icoG(), crown, 0, 1.5, 0, { scale: [3.4, 3, 3.4], flat: true }));
      g.add(mesh(icoG(), shade(crown, 0.05), 0.45, 3.2, 0.25, { scale: [2.5, 2.3, 2.5], flat: true }));
      g.add(mesh(icoG(), shade(crown, 0.1), -0.1, 4.5, 0, { scale: [1.5, 1.4, 1.5], flat: true }));
      break;
    }

    case 'bush': {
      const col = shade(c, rng() * 0.1 - 0.05);
      for (let k = 0; k < 3; k++) {
        g.add(mesh(icoG(), col, (rng() - 0.5) * 1.2, 0, (rng() - 0.5) * 1.2, { scale: [1.2, 1.0, 1.2], flat: true }));
      }
      break;
    }

    case 'rock': {
      const geo = new THREE.IcosahedronGeometry(0.7, 0);
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const s = 0.8 + rng() * 0.4;
        p.setXYZ(k, p.getX(k) * s, p.getY(k) * s * 0.7, p.getZ(k) * s);
      }
      geo.computeBoundingBox();
      geo.translate(0, -geo.boundingBox.min.y, 0);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, material(c, { rough: 0.95 })));
      break;
    }

    case 'forest': {
      const count = data.params.count || 100;
      const radius = data.params.radius || 25;
      const frng = mulberry32(data.params.seed || 7);
      const trunkGeo = G('trunk', () => { const x = new THREE.CylinderGeometry(0.25, 0.25, 2, 6); x.translate(0, 1, 0); return x; });
      const leafGeo = G('leaf', () => { const x = new THREE.ConeGeometry(1.6, 3.6, 8); x.translate(0, 3.8, 0); return x; });
      const placed = [];
      let guard = 0;
      while (placed.length < count && guard++ < count * 20) {
        const a = frng() * Math.PI * 2, r = Math.sqrt(frng()) * radius;
        placed.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      const trunks = new THREE.InstancedMesh(trunkGeo, material('#6b4a2b'), placed.length);
      const leaves = new THREE.InstancedMesh(leafGeo, material(shade(c, 0), { rough: 0.9 }), placed.length);
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p3 = new THREE.Vector3();
      placed.forEach(([x, z], i) => {
        let h = 0;
        if (ctx.terrain) {
          h = sampleHeight(ctx.terrain, data.position[0] + x, data.position[2] + z);
          if (h === null) h = 0;
          h -= data.position[1];
        }
        const sc = 0.8 + frng() * 0.5;
        p3.set(x, h, z);
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), frng() * Math.PI * 2);
        s.set(sc, sc, sc);
        m4.compose(p3, q, s);
        trunks.setMatrixAt(i, m4);
        leaves.setMatrixAt(i, m4);
      });
      trunks.instanceMatrix.needsUpdate = true;
      leaves.instanceMatrix.needsUpdate = true;
      trunks.castShadow = leaves.castShadow = true;
      trunks.receiveShadow = leaves.receiveShadow = true;
      trunks.computeBoundingSphere();
      leaves.computeBoundingSphere();
      g.add(trunks, leaves);
      break;
    }

    case 'water': {
      const geo = new THREE.PlaneGeometry(1, 1, 24, 24);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, material(c, { rough: 0.12, metal: 0.1, opacity: 0.82 }));
      m.receiveShadow = true;
      m.material.bumpMap = waterBump();
      m.material.bumpScale = 0.25;
      m.material.needsUpdate = true;
      m.userData.water = true;
      m.userData.base = geo.attributes.position.array.slice();
      g.add(m);
      break;
    }

    case 'coin': {
      const coinGeo = G('coin', () => { const x = new THREE.CylinderGeometry(0.4, 0.4, 0.08, 24); x.rotateX(Math.PI / 2); return x; });
      const m = new THREE.Mesh(coinGeo, material(c, { metal: 0.9, rough: 0.3, emissive: '#c79a10', ei: 0.25 }));
      m.position.y = 0.6;
      m.castShadow = false;
      g.add(m);
      g.userData.spin = true;
      break;
    }

    case 'spawn': {
      if (editor) {
        const arrow = new THREE.Mesh(coneG(), material(c, { emissive: c, ei: 0.4 }));
        arrow.scale.set(0.6, 1.2, 0.6);
        arrow.rotation.x = Math.PI;
        arrow.position.y = 2.2;
        arrow.castShadow = false;
        g.add(arrow);
        g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.7, 0.05, 0.7], cast: false, opacity: 0.8 }));
      }
      break;
    }

    case 'goal': {
      g.add(mesh(cylG(), '#d8d8d8', 0, 0, 0, { scale: [0.1, 5, 0.1] }));
      const flag = new THREE.Mesh(planeG(), material(c, { emissive: c, ei: 0.3 }));
      flag.rotation.set(Math.PI / 2, 0, 0);
      flag.geometry = G('flagPlane', () => new THREE.PlaneGeometry(1.6, 1));
      flag.position.set(0.8, 4.4, 0);
      flag.castShadow = false;
      g.add(flag);
      g.add(mesh(G('ring', () => { const x = new THREE.TorusGeometry(1.2, 0.08, 8, 32); x.rotateX(Math.PI / 2); return x; }), c, 0, 0.1, 0, { emissive: c, ei: 0.8, cast: false }));
      break;
    }

    case 'checkpoint': {
      const ring = new THREE.Mesh(G('ringV', () => new THREE.TorusGeometry(1.1, 0.08, 8, 24)), material(c, { emissive: c, ei: 0.7 }));
      ring.position.y = 1.6;
      ring.castShadow = false;
      g.add(ring);
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [1.2, 0.06, 1.2], cast: false, emissive: c, ei: 0.3, opacity: 0.6 }));
      break;
    }

    case 'door': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [1.2, 2.6, 0.18] }));
      g.add(mesh(boxG(), '#3b2a1c', -0.66, 0, 0, { scale: [0.1, 2.7, 0.24] }));
      g.add(mesh(boxG(), '#3b2a1c', 0.66, 0, 0, { scale: [0.1, 2.7, 0.24] }));
      g.add(mesh(boxG(), '#3b2a1c', 0, 2.6, 0, { scale: [1.42, 0.1, 0.24] }));
      break;
    }

    case 'teleport': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [1.4, 0.05, 1.4], emissive: c, ei: 0.5, opacity: 0.6, cast: false }));
      const ring = new THREE.Mesh(G('ringFlat', () => { const x = new THREE.TorusGeometry(1, 0.08, 8, 32); x.rotateX(Math.PI / 2); return x; }), material(c, { emissive: c, ei: 1 }));
      ring.position.y = 0.1;
      ring.castShadow = false;
      g.add(ring);
      break;
    }

    case 'glb': {
      const asset = ctx.assets.find(a => a.id === data.assetId);
      if (asset?.dataUrl) {
        fetch(asset.dataUrl)
          .then(r => r.arrayBuffer())
          .then(buf => new GLTFLoader().parse(buf, '', gltf => {
            gltf.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
            g.add(gltf.scene);
          }, err => ctx.onError(`Model GLB "${data.name}": ${err.message || err}`)))
          .catch(err => ctx.onError(`Model GLB "${data.name}": ${err.message || err}`));
      } else {
        ctx.onError(`Obiekt "${data.name}" nie ma przypisanego modelu.`);
      }
      break;
    }

    case 'crate': {
      g.add(mesh(boxG(), c, 0, 0, 0, { scale: [1.2, 1.2, 1.2] }));
      g.add(mesh(boxG(), shade(c, -0.25), 0, 0.2, 0, { scale: [1.24, 0.12, 1.24], cast: false }));
      g.add(mesh(boxG(), shade(c, -0.25), 0, 0.85, 0, { scale: [1.24, 0.12, 1.24], cast: false }));
      break;
    }

    case 'barrel': {
      g.add(mesh(cylG(), c, 0, 0, 0, { scale: [0.9, 1.2, 0.9] }));
      g.add(mesh(cylG(), '#3a3f47', 0, 0.2, 0, { scale: [0.96, 0.08, 0.96], metal: 0.6 }));
      g.add(mesh(cylG(), '#3a3f47', 0, 0.9, 0, { scale: [0.96, 0.08, 0.96], metal: 0.6 }));
      break;
    }

    case 'bench': {
      g.add(mesh(boxG(), c, 0, 0.45, 0, { scale: [2, 0.1, 0.6] }));
      g.add(mesh(boxG(), c, 0, 0.7, -0.26, { scale: [2, 0.5, 0.08] }));
      g.add(mesh(boxG(), '#2b2f36', -0.85, 0, 0, { scale: [0.1, 0.45, 0.6], metal: 0.5 }));
      g.add(mesh(boxG(), '#2b2f36', 0.85, 0, 0, { scale: [0.1, 0.45, 0.6], metal: 0.5 }));
      break;
    }

    case 'fence': {
      for (let k = -2; k <= 2; k++) g.add(mesh(boxG(), c, k * 0.6, 0, 0, { scale: [0.12, 1.2, 0.12] }));
      g.add(mesh(boxG(), c, 0, 0.4, 0, { scale: [3, 0.12, 0.06] }));
      g.add(mesh(boxG(), c, 0, 0.85, 0, { scale: [3, 0.12, 0.06] }));
      break;
    }

    case 'sign': {
      g.add(mesh(cylG(), '#6b7280', 0, 0, 0, { scale: [0.08, 2.2, 0.08], metal: 0.6 }));
      g.add(mesh(boxG(), c, 0, 1.75, 0, { scale: [0.9, 0.6, 0.05] }));
      g.add(mesh(boxG(), '#ffffff', 0, 1.75, 0.03, { scale: [0.6, 0.12, 0.01], cast: false }));
      break;
    }

    case 'pine': {
      const dark = shade(c, -0.1);
      g.add(mesh(cylG(), '#5a3d25', 0, 0, 0, { scale: [0.35, 1.2, 0.35] }));
      g.add(mesh(coneG(), c, 0, 0.9, 0, { scale: [2.4, 1.8, 2.4] }));
      g.add(mesh(coneG(), dark, 0, 1.9, 0, { scale: [1.9, 1.5, 1.9] }));
      g.add(mesh(coneG(), c, 0, 2.7, 0, { scale: [1.3, 1.2, 1.3] }));
      break;
    }

    default: {
      if (CHARACTER_TYPES.has(data.type)) buildCharacter(KIT, g, data.type, c, rng, data.params);
      else if (ANIMAL_TYPES.has(data.type)) buildAnimal(KIT, g, data.type, c, rng);
      else if (VEHICLE_BUILDERS[data.type]) VEHICLE_BUILDERS[data.type](KIT, g, c, rng);
      else if (PROPS[data.type]) PROPS[data.type](makePainter(KIT, g, c), c, rng);
      else ctx.onError(`Nieobsługiwany typ: ${data.type}`);
    }
  }

  // Wzór proceduralny (cegła, deski, krata, paski) – tekstura generowana na canvasie.
  if (data.params?.pattern) applyPattern(g, data.params.pattern);
  // Tekstura z zasobów (jeśli przypisana).
  if (data.textureAssetId) applyTexture(g, data.textureAssetId, ctx);
  return g;
}

// Generuje wzory na canvasie (jasne, bo kolor obiektu je barwi).
const patternTex = new Map();
function makePattern(kind) {
  let tex = patternTex.get(kind);
  if (tex) return tex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 128);
  if (kind === 'brick') {
    g.strokeStyle = '#b9b2a8'; g.lineWidth = 6;
    for (let row = 0; row < 4; row++) {
      const y = row * 32;
      g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke();
      const off = row % 2 ? 32 : 0;
      for (let x = off; x <= 128 + off; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
    }
  } else if (kind === 'wood') {
    for (let x = 0; x < 128; x += 16) { g.fillStyle = ['#f2f2f2', '#dcdcdc', '#e8e8e8', '#d0d0d0'][(x / 16) % 4]; g.fillRect(x, 0, 16, 128); }
    g.strokeStyle = '#9a9a9a'; g.lineWidth = 2;
    for (let x = 0; x <= 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
  } else if (kind === 'check') {
    g.fillStyle = '#c8c8c8';
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((x + y) % 2) g.fillRect(x * 32, y * 32, 32, 32);
  } else if (kind === 'stripes') {
    g.strokeStyle = '#bcbcbc'; g.lineWidth = 16;
    for (let k = -128; k < 256; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 128, 128); g.stroke(); }
  }
  tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  patternTex.set(kind, tex);
  return tex;
}

function applyPattern(group, kind) {
  const tex = makePattern(kind);
  group.traverse(o => {
    if (o.isMesh && o.material && !o.isInstancedMesh) {
      o.material = o.material.clone();
      o.material.map = tex;
      o.material.needsUpdate = true;
    }
  });
}

function applyTexture(group, assetId, ctx) {
  const asset = ctx.assets.find(a => a.id === assetId);
  if (!asset?.dataUrl) return;
  let tex = texCache.get(assetId);
  if (!tex) {
    tex = new THREE.TextureLoader().load(asset.dataUrl);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    texCache.set(assetId, tex);
  }
  group.traverse(o => {
    if (o.isMesh && o.material && !o.userData.textured) {
      o.material = o.material.clone();
      o.material.map = tex;
      o.material.needsUpdate = true;
      o.userData.textured = true;
    }
  });
}

// Teren jako siatka z kolorami wierzchołków.
// Mapa wypukłości dla wody: fale, które przesuwa się w czasie (efekt ruchu światła na wodzie).
let waterBumpTex = null;
function waterBump() {
  if (waterBumpTex) return waterBumpTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const v = 128 + 55 * Math.sin(x * 0.35 + Math.sin(y * 0.22) * 2.2) * Math.cos(y * 0.45 + x * 0.09);
    const i = (y * 128 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  waterBumpTex = new THREE.CanvasTexture(c);
  waterBumpTex.wrapS = waterBumpTex.wrapT = THREE.RepeatWrapping;
  return waterBumpTex;
}
// Wywoływane co klatkę: przesuwa fale po wodzie.
export function tickWater(dt) {
  if (!waterBumpTex) return;
  waterBumpTex.offset.x = (waterBumpTex.offset.x + dt * 0.02) % 1;
  waterBumpTex.offset.y = (waterBumpTex.offset.y + dt * 0.012) % 1;
}

export function buildTerrainMesh(terrain) {
  const { res, size, heights, colors } = terrain;
  const step = size / (res - 1), half = size / 2;
  const pos = new Float32Array(res * res * 3);
  for (let i = 0; i < res; i++) for (let j = 0; j < res; j++) {
    const k = i * res + j;
    pos[k * 3] = -half + j * step;
    pos[k * 3 + 1] = heights[k];
    pos[k * 3 + 2] = -half + i * step;
  }
  const idx = [];
  for (let i = 0; i < res - 1; i++) for (let j = 0; j < res - 1; j++) {
    const a = i * res + j, b = a + 1, c = a + res, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const col = new Float32Array(res * res * 3);
  const tmp = new THREE.Color();
  for (let k = 0; k < res * res; k++) {
    const ci = colors[k];
    if (ci !== AUTO_COLOR && PALETTE[ci]) {
      tmp.set(PALETTE[ci].color);
      const i = Math.floor(k / res), j = k % res;
      const n = 1 + 0.07 * Math.sin(i * 0.31 + Math.sin(j * 0.17) * 2) * Math.cos(j * 0.23) + 0.03 * (Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1 - 0.5);
      tmp.multiplyScalar(n);
    }
    else {
      const h = heights[k];
      const ny = nrm.getY(k);
      const rgb = terrainAutoColor(h, ny, Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1);
      tmp.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    }
    col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  m.receiveShadow = true;
  m.castShadow = true;
  m.name = 'terrain';
  return m;
}

// Buduje całą scenę świata: root zawiera teren i wszystkie obiekty z hierarchią rodzic/dziecko.
export function buildScene(project, opts = {}) {
  const ctx = {
    editor: !!opts.editor,
    quality: QUALITY[opts.quality || project.settings?.quality || 'high'],
    terrain: project.terrain?.enabled ? project.terrain : null,
    assets: project.assets || [],
    lightBudget: 10,
    onError: opts.onError || (() => {})
  };
  const root = new THREE.Group();
  root.name = 'kai-world';
  let terrainMesh = null;
  if (ctx.terrain) {
    terrainMesh = buildTerrainMesh(ctx.terrain);
    root.add(terrainMesh);
  }
  const entries = new Map();
  for (const data of project.objects) {
    const obj = buildObject(data, ctx);
    obj.position.set(...data.position);
    obj.rotation.set(...data.rotation.map(d => THREE.MathUtils.degToRad(d)));
    obj.scale.set(...data.scale);
    obj.visible = opts.editor ? true : data.visible !== false;
    if (!opts.editor && !data.noVary) varyObject(obj, data, hashStr(data.id));
    entries.set(data.id, { obj, data });
  }
  for (const data of project.objects) {
    const e = entries.get(data.id);
    const parent = data.parent && entries.get(data.parent);
    (parent ? parent.obj : root).add(e.obj);
  }
  root.updateMatrixWorld(true);
  return { root, entries, terrainMesh, ctx };
}

export function disposeCaches() {
  geoCache.forEach(g => g.dispose());
  matCache.forEach(m => m.dispose());
  texCache.forEach(t => t.dispose());
  geoCache.clear(); matCache.clear(); texCache.clear();
}

export function disposeTree(root) {
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose?.();
  });
}

export { QUALITY };
