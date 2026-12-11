// Pojazdy 1.06: wspólny generator karoserii (zwężana kabina, szyby, koła z feldze, światła, zderzaki) i dodatki per model.
// Przód pojazdu to +Z (zgodnie z kierunkiem jazdy w silniku). Koła są grupami w userData.wheels i kręcą się w grze.
import * as THREE from 'three';

const geoCache = new Map();
// Kabina: prostopadłościan o górze węższej o `taper` (0 = zwykły sześcian). Origin w dolnym środku, wymiary 1×1×1.
function taperBox(tz, tx) {
  const key = `tb${tz}|${tx}`;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.BoxGeometry(1, 1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) > 0) { p.setZ(i, p.getZ(i) * (1 - tz)); p.setX(i, p.getX(i) * (1 - tx)); }
    }
    g.translate(0, 0.5, 0);
    g.computeVertexNormals();
    geoCache.set(key, g);
  }
  return g;
}
function wheelGeo() {
  let g = geoCache.get('wheel');
  if (!g) { g = new THREE.CylinderGeometry(0.5, 0.5, 1, 20); g.rotateZ(Math.PI / 2); geoCache.set('wheel', g); }
  return g;
}

export function addWheels(kit, g, o) {
  const r = o.r, wide = o.tire ?? 0.28;
  g.userData.wheels = g.userData.wheels || [];
  g.userData.wheelR = r;
  for (const z of o.zs) for (const sx of [-1, 1]) {
    const w = new THREE.Group();
    w.rotation.order = 'YXZ';
    w.userData.front = z > 0;
    w.position.set(sx * o.x, r, z);
    const tire = new THREE.Mesh(wheelGeo(), kit.material('#17171a', { rough: 0.9 }));
    tire.scale.set(wide, r * 2, r * 2);
    tire.castShadow = true;
    const rim = new THREE.Mesh(wheelGeo(), kit.material(o.rim ?? '#c9ced6', { metal: 0.8, rough: 0.3 }));
    rim.scale.set(wide + 0.02, r * 1.15, r * 1.15);
    const hub = new THREE.Mesh(wheelGeo(), kit.material('#3a3f47', { metal: 0.6 }));
    hub.scale.set(wide + 0.04, r * 0.4, r * 0.4);
    // Szprychy, żeby obrót było widać.
    const spoke = new THREE.Mesh(boxGeoOf(), kit.material('#8a919c', { metal: 0.7 }));
    spoke.scale.set(wide + 0.03, r * 1.0, r * 0.14);
    w.add(tire, rim, hub, spoke);
    g.add(w);
    g.userData.wheels.push(w);
  }
}

const glass = (kit) => kit.material('#1c2b3a', { rough: 0.12, metal: 0.5 });
const light = (kit, col, ei = 1.4) => kit.material(col, { emissive: col, ei });

// Standardowa karoseria: dół (korpus), kabina, szyby, światła, zderzaki, koła.
export function carBody(kit, g, c, o = {}) {
  const L = o.len ?? 4.2, W = o.wid ?? 1.8, H = o.h ?? 0.55, clear = o.clear ?? 0.28;
  const cabLen = o.cabLen ?? L * 0.46, cabH = o.cabH ?? 0.55, cabZ = o.cabZ ?? -L * 0.05;
  const add = (geo, mat, x, y, z, sx, sy, sz, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = cast; m.receiveShadow = true;
    g.add(m); return m;
  };
  const body = kit.material(c, { rough: 0.35, metal: 0.45 });
  const dark = kit.material(kit.shade(c, -0.22), { rough: 0.5, metal: 0.3 });
  // Korpus + lekko zwężony przód (maska) i tył (bagażnik).
  add(taperBox(0, 0.04), body, 0, clear, 0, W, H, L);
  add(taperBox(0.18, 0.0), body, 0, clear + H * 0.62, L * 0.28, W * 0.96, H * 0.26, L * 0.38, false);
  if (cabH > 0) {
    // Szkło kabiny (zwężone ku górze) i dach w kolorze karoserii.
    add(taperBox(o.taper ?? 0.3, 0.1), glass(kit), 0, clear + H, cabZ, W * 0.9, cabH, cabLen);
    add(boxGeoOf(kit), body, 0, clear + H + cabH - 0.02, cabZ, W * 0.76, 0.07, cabLen * (1 - (o.taper ?? 0.3)) + 0.04);
    for (const sx of [-1, 1]) add(boxGeoOf(kit), body, sx * W * 0.45, clear + H, cabZ, 0.07, cabH * 0.92, 0.1, false);
  }
  // Zderzaki, grill, światła, tablice.
  add(boxGeoOf(kit), dark, 0, clear * 0.55, L / 2 + 0.03, W * 1.02, 0.24, 0.12);
  add(boxGeoOf(kit), dark, 0, clear * 0.55, -L / 2 - 0.03, W * 1.02, 0.24, 0.12);
  add(boxGeoOf(kit), kit.material('#15171b'), 0, clear + 0.18, L / 2 + 0.02, W * 0.4, 0.14, 0.04, false);
  for (const sx of [-1, 1]) {
    add(boxGeoOf(kit), light(kit, '#fff3c4'), sx * W * 0.34, clear + H * 0.62, L / 2 + 0.02, 0.28, 0.14, 0.05, false);
    add(boxGeoOf(kit), light(kit, '#d62b2b', 0.9), sx * W * 0.36, clear + H * 0.62, -L / 2 - 0.02, 0.3, 0.12, 0.05, false);
    add(boxGeoOf(kit), dark, sx * (W / 2 + 0.06), clear + H + 0.1, L * 0.14, 0.12, 0.1, 0.18, false);
  }
  add(boxGeoOf(kit), kit.material('#f1f1f1'), 0, clear + 0.14, -L / 2 - 0.07, 0.38, 0.1, 0.02, false);
  const r = o.wheelR ?? 0.38;
  addWheels(kit, g, { r, x: W / 2 - 0.04, zs: o.wheelZ ?? [L * 0.31, -L * 0.31], tire: o.tire ?? 0.3 });
  return { L, W, H, clear, top: clear + H + cabH, cabZ, cabLen };
}

let _box = null;
function boxGeoOf() {
  if (!_box) { _box = new THREE.BoxGeometry(1, 1, 1); _box.translate(0, 0.5, 0); }
  return _box;
}
const box = (kit, g, col, x, y, z, w, h, d, opts = {}) => {
  const m = new THREE.Mesh(boxGeoOf(), kit.material(col, opts));
  m.position.set(x, y, z); m.scale.set(w, h, d); m.castShadow = opts.cast !== false; m.receiveShadow = true;
  if (opts.rot) m.rotation.set(...opts.rot);
  g.add(m); return m;
};

const rotorBlades = (kit, g, y, len) => {
  const rot = new THREE.Group();
  rot.position.set(0, y, 0);
  for (let k = 0; k < 2; k++) {
    const b = new THREE.Mesh(boxGeoOf(), kit.material('#2a2d33'));
    b.scale.set(len, 0.05, 0.22);
    b.rotation.y = k * Math.PI / 2;
    rot.add(b);
  }
  g.add(rot);
  g.userData.rotors = [rot];
};

export const VEHICLE_BUILDERS = {
  car(kit, g, c) {
    carBody(kit, g, c, { len: 4.2, wid: 1.8, h: 0.55, cabH: 0.55, taper: 0.3 });
  },
  sportcar(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.4, wid: 1.9, h: 0.42, clear: 0.2, cabH: 0.4, cabLen: 1.8, cabZ: -0.2, taper: 0.45, wheelR: 0.36, tire: 0.34 });
    box(kit, g, '#15171b', 0, b.clear + b.H + 0.08, -2.1, 1.7, 0.06, 0.5);
    for (const sx of [-0.7, 0.7]) box(kit, g, '#15171b', sx, b.clear + b.H, -2.05, 0.06, 0.3, 0.1);
    box(kit, g, '#f4f4f4', 0, b.clear + b.H * 0.72, 0.2, 0.3, 0.02, 3.9, { cast: false });
  },
  racecar(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.6, wid: 1.7, h: 0.34, clear: 0.2, cabH: 0.32, cabLen: 1.2, cabZ: -0.3, taper: 0.5, wheelR: 0.4, tire: 0.42, wheelZ: [1.45, -1.35] });
    box(kit, g, '#15171b', 0, 0.6, -2.2, 2, 0.08, 0.7);
    for (const sx of [-0.9, 0.9]) box(kit, g, c, sx, 0.2, -2.2, 0.06, 0.55, 0.7);
    box(kit, g, '#15171b', 0, 0.22, 2.35, 2.1, 0.08, 0.55);
    box(kit, g, '#ffffff', 0, b.clear + b.H, 1.0, 0.7, 0.01, 0.01 + 0.9, { cast: false });
    box(kit, g, '#f4f4f4', 0, b.clear + b.H * 0.7, 0.1, 0.4, 0.02, 4.4, { cast: false });
  },
  taxi(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.4, wid: 1.8, h: 0.58, cabH: 0.6, taper: 0.25 });
    box(kit, g, '#fff3c4', 0, b.top, -0.05, 0.6, 0.2, 0.3, { emissive: '#ffe08a', ei: 0.8 });
    for (let k = 0; k < 8; k++) box(kit, g, k % 2 ? '#111111' : '#f2f2f2', -0.9 + k * 0.26, b.clear + 0.2, 0, 0.26, 0.1, 1.84, { cast: false });
  },
  police(kit, g) {
    const b = carBody(kit, g, '#f4f4f4', { len: 4.4, wid: 1.8, h: 0.58, cabH: 0.58 });
    box(kit, g, '#1f4fb8', 0, b.clear + 0.1, 0, 1.84, 0.28, 3.4, { cast: false });
    box(kit, g, '#e63946', -0.25, b.top, -0.05, 0.4, 0.14, 0.26, { emissive: '#e63946', ei: 1.6, cast: false });
    box(kit, g, '#2b6cff', 0.25, b.top, -0.05, 0.4, 0.14, 0.26, { emissive: '#2b6cff', ei: 1.6, cast: false });
  },
  suv(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.5, wid: 1.95, h: 0.75, clear: 0.38, cabH: 0.7, cabLen: 2.6, cabZ: -0.35, taper: 0.12, wheelR: 0.44 });
    for (const sx of [-0.7, 0.7]) box(kit, g, '#222', sx, b.top + 0.02, -0.35, 0.06, 0.06, 2.3);
  },
  jeep(kit, g, c) {
    const b = carBody(kit, g, c, { len: 3.8, wid: 1.8, h: 0.7, clear: 0.42, cabH: 0.55, cabLen: 1.6, cabZ: 0.1, taper: 0.08, wheelR: 0.48, tire: 0.38 });
    box(kit, g, '#1b1b1f', 0, 0.62, -2.0, 0.25, 0.9, 0.9, { rot: [0, 0, 0] });
    box(kit, g, '#2a2d33', 0, b.top + 0.0, -0.4, 1.7, 0.06, 0.06);
  },
  pickup(kit, g, c) {
    const b = carBody(kit, g, c, { len: 5, wid: 1.9, h: 0.7, clear: 0.4, cabH: 0.6, cabLen: 1.5, cabZ: 0.7, taper: 0.2, wheelR: 0.44 });
    box(kit, g, shadeOf(kit, c, -0.25), 0, b.clear + 0.2, -1.2, 1.7, 0.5, 2.0);
    box(kit, g, shadeOf(kit, c, -0.1), 0, b.clear + 0.7, -1.2, 1.5, 0.05, 1.8, { cast: false });
  },
  van(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.9, wid: 2.0, h: 1.2, clear: 0.34, cabH: 0.55, cabLen: 1.6, cabZ: 1.1, taper: 0.3, wheelR: 0.4 });
    box(kit, g, shadeOf(kit, c, -0.08), 0, b.clear + b.H, -0.9, 1.96, 0.5, 2.7);
    box(kit, g, '#e63946', 0, b.clear + 0.5, -0.9, 2.02, 0.12, 2.6, { cast: false });
  },
  ambulance(kit, g) {
    const b = carBody(kit, g, '#f8f8f8', { len: 5.2, wid: 2.0, h: 1.2, clear: 0.34, cabH: 0.55, cabLen: 1.5, cabZ: 1.3, taper: 0.3, wheelR: 0.4 });
    box(kit, g, '#f8f8f8', 0, b.clear + b.H, -0.9, 1.96, 0.65, 3.0);
    box(kit, g, '#d62b2b', 1.01, 1.3, -0.9, 0.04, 0.7, 0.2); box(kit, g, '#d62b2b', 1.01, 1.55, -0.9, 0.04, 0.2, 0.7);
    box(kit, g, '#d62b2b', -1.01, 1.3, -0.9, 0.04, 0.7, 0.2); box(kit, g, '#d62b2b', -1.01, 1.55, -0.9, 0.04, 0.2, 0.7);
    box(kit, g, '#e63946', -0.35, b.clear + b.H + 0.7, 1.2, 0.5, 0.14, 0.26, { emissive: '#e63946', ei: 1.6, cast: false });
    box(kit, g, '#2b6cff', 0.35, b.clear + b.H + 0.7, 1.2, 0.5, 0.14, 0.26, { emissive: '#2b6cff', ei: 1.6, cast: false });
  },
  firetruck(kit, g, c) {
    const b = carBody(kit, g, c, { len: 7, wid: 2.2, h: 1.15, clear: 0.42, cabH: 0.6, cabLen: 1.8, cabZ: 2.4, taper: 0.2, wheelR: 0.5, wheelZ: [2.5, -1.2, -2.5] });
    box(kit, g, '#bdbdbd', 0, b.clear + b.H, -1.0, 1.4, 0.18, 3.8);
    box(kit, g, '#d0d4da', 0, b.clear + b.H + 0.18, -1.0, 0.6, 0.12, 4.0, { rot: [0.1, 0, 0] });
    for (let k = 0; k < 7; k++) box(kit, g, '#d0d4da', 0, b.clear + b.H + 0.2, -2.6 + k * 0.55, 0.9, 0.06, 0.06, { rot: [0.1, 0, 0] });
    box(kit, g, '#e63946', 0, b.top + 0.05, 2.4, 0.9, 0.12, 0.3, { emissive: '#e63946', ei: 1.6, cast: false });
    box(kit, g, '#f2c12e', 0, 0.8, 0, 2.24, 0.12, 6.8, { cast: false });
  },
  bus(kit, g, c) {
    const b = carBody(kit, g, c, { len: 9, wid: 2.5, h: 2.1, clear: 0.4, cabH: 0, wheelR: 0.5, tire: 0.36, wheelZ: [3, -2.8] });
    box(kit, g, '#1c2b3a', 0, 1.5, 0, 2.54, 0.8, 8.3, { rough: 0.12, metal: 0.5, cast: false });
    for (let k = 0; k < 6; k++) box(kit, g, c, 0, 1.5, -3.6 + k * 1.4 + 0.7, 2.56, 0.84, 0.1, { cast: false });
    box(kit, g, '#15171b', 0, 1.4, 4.52, 2.0, 0.9, 0.04, { cast: false });
    box(kit, g, '#fff3c4', 0, 2.7, 4.52, 1.2, 0.2, 0.04, { emissive: '#ffe08a', ei: 1, cast: false });
    box(kit, g, shadeOf(kit, c, -0.2), 0, b.clear + b.H, 0, 2.3, 0.1, 8.6, { cast: false });
  },
  truck(kit, g, c) {
    const b = carBody(kit, g, c, { len: 7, wid: 2.3, h: 1.0, clear: 0.5, cabH: 0.85, cabLen: 1.7, cabZ: 2.4, taper: 0.1, wheelR: 0.55, tire: 0.4, wheelZ: [2.5, -1.8, -2.8] });
    box(kit, g, '#e8e8e8', 0, b.clear + 0.2, -1.2, 2.2, 2.2, 4.4);
    box(kit, g, '#9aa0a8', 0, b.clear + 0.1, -1.2, 2.24, 0.12, 4.5, { cast: false });
  },
  tractor(kit, g, c) {
    const b = carBody(kit, g, c, { len: 3.4, wid: 1.4, h: 0.8, clear: 0.7, cabH: 0, wheelR: 0.4, wheelZ: [1.2] });
    // Duże tylne koła.
    addWheels(kit, g, { r: 0.85, x: 1.0, zs: [-0.9], tire: 0.5, rim: '#e8c15a' });
    box(kit, g, '#3a3f47', 0, 1.5, -0.7, 1.2, 0.08, 1.2);
    for (const sx of [-0.55, 0.55]) for (const sz of [-1.2, -0.2]) box(kit, g, '#3a3f47', sx, 1.5, sz, 0.07, 1.1, 0.07);
    box(kit, g, '#2a2d33', 0, 2.55, -0.7, 1.3, 0.07, 1.3);
    box(kit, g, '#2a2d33', 0, 1.7, 0.4, 0.12, 0.9, 0.12);
    box(kit, g, '#15171b', 0, 2.5, 1.3, 0.1, 0.6, 0.1);
    for (let k = 0; k < 4; k++) box(kit, g, '#2a2d33', 0, 0.8 + k * 0.09, 1.74, 0.9, 0.04, 0.04);
  },
  monstertruck(kit, g, c) {
    const b = carBody(kit, g, c, { len: 4.6, wid: 2.3, h: 0.9, clear: 1.1, cabH: 0.7, cabLen: 1.8, cabZ: 0.3, taper: 0.2, wheelR: 0.95, tire: 0.7, wheelZ: [1.5, -1.5], x: 1.35 });
    box(kit, g, '#2b2f36', 0, 0.9, 0, 1.2, 0.2, 4.2);
    box(kit, g, '#ffd23f', 0, b.clear + b.H + 0.75, 0.9, 1.6, 0.1, 0.06, { emissive: '#ffd23f', ei: 1.2, cast: false });
  },
  tram(kit, g, c) {
    const b = carBody(kit, g, c, { len: 11, wid: 2.5, h: 2.3, clear: 0.45, cabH: 0, wheelR: 0.4, tire: 0.3, wheelZ: [3.8, -3.8], x: 1.0 });
    box(kit, g, '#1c2b3a', 0, 1.65, 0, 2.54, 0.85, 10.2, { rough: 0.12, metal: 0.5, cast: false });
    box(kit, g, '#f4f4f4', 0, 0.9, 0, 2.56, 0.12, 10.8, { cast: false });
    box(kit, g, '#2b2f36', 0, b.clear + b.H, 0, 0.9, 0.12, 1.6);
    box(kit, g, '#2b2f36', 0, b.clear + b.H + 0.12, 0, 0.08, 0.7, 0.08);
    box(kit, g, '#fff3c4', 0, 2.6, 5.52, 1.2, 0.2, 0.04, { emissive: '#ffe08a', ei: 1, cast: false });
  },
  scooter(kit, g, c) {
    g.userData.wheels = []; g.userData.wheelR = 0.28;
    for (const z of [0.6, -0.6]) {
      const w = new THREE.Group(); w.position.set(0, 0.28, z);
      const tire = new THREE.Mesh(wheelGeo(), kit.material('#17171a', { rough: 0.9 })); tire.scale.set(0.16, 0.56, 0.56);
      const sp = new THREE.Mesh(boxGeoOf(), kit.material('#8a919c')); sp.scale.set(0.18, 0.3, 0.06);
      w.add(tire, sp); g.add(w); g.userData.wheels.push(w);
    }
    box(kit, g, c, 0, 0.42, -0.1, 0.3, 0.2, 1.1, { metal: 0.4 });
    box(kit, g, c, 0, 0.5, 0.45, 0.26, 0.5, 0.2, { metal: 0.4 });
    box(kit, g, '#15171b', 0, 0.62, -0.5, 0.3, 0.1, 0.5);
    box(kit, g, '#c9ced6', 0, 1.0, 0.52, 0.7, 0.05, 0.05, { metal: 0.7 });
  },
  icecreamtruck(kit, g, c) {
    const b = carBody(kit, g, c, { len: 5.0, wid: 2.0, h: 1.3, clear: 0.36, cabH: 0.55, cabLen: 1.5, cabZ: 1.2, taper: 0.3, wheelR: 0.4 });
    box(kit, g, '#ffffff', 0, b.clear + b.H, -0.9, 1.96, 0.9, 2.8);
    box(kit, g, '#f2a7b0', 0, b.clear + 0.6, -2.1, 1.9, 0.5, 0.04, { cast: false });
    box(kit, g, '#ffd6e0', 0, b.clear + b.H + 0.9, -0.9, 0.9, 0.5, 0.9);
    box(kit, g, '#f2a7b0', 0, b.clear + b.H + 1.4, -0.9, 0.6, 0.35, 0.6);
    box(kit, g, '#e63946', 0, b.clear + b.H + 1.75, -0.9, 0.18, 0.18, 0.18);
  },
  limo(kit, g, c) {
    carBody(kit, g, c, { len: 7.2, wid: 1.9, h: 0.55, clear: 0.28, cabLen: 3.4, cabH: 0.5, cabZ: -0.6, wheelZ: [2.5, -2.4] });
  },
  motorcycle(kit, g, c) {
    g.userData.wheels = []; g.userData.wheelR = 0.4;
    for (const z of [0.85, -0.85]) {
      const w = new THREE.Group(); w.position.set(0, 0.4, z);
      const tire = new THREE.Mesh(wheelGeo(), kit.material('#17171a', { rough: 0.9 })); tire.scale.set(0.2, 0.8, 0.8);
      const rim = new THREE.Mesh(wheelGeo(), kit.material('#c9ced6', { metal: 0.8, rough: 0.3 })); rim.scale.set(0.22, 0.46, 0.46);
      const sp = new THREE.Mesh(boxGeoOf(), kit.material('#8a919c')); sp.scale.set(0.24, 0.4, 0.06);
      w.add(tire, rim, sp); g.add(w); g.userData.wheels.push(w);
    }
    box(kit, g, c, 0, 0.6, 0.1, 0.34, 0.4, 1.0, { metal: 0.5, rough: 0.35 });
    box(kit, g, '#15171b', 0, 0.98, -0.45, 0.32, 0.1, 0.8);
    box(kit, g, c, 0, 0.95, 0.5, 0.3, 0.26, 0.5, { metal: 0.5, rough: 0.35 });
    box(kit, g, '#2a2d33', 0, 0.35, 0.1, 0.3, 0.3, 0.5);
    box(kit, g, '#9aa0a8', 0, 0.85, 0.85, 0.08, 0.5, 0.08, { rot: [-0.3, 0, 0] });
    box(kit, g, '#1b1b1f', 0, 1.25, 0.76, 0.8, 0.06, 0.06);
    box(kit, g, '#fff3c4', 0, 1.0, 1.0, 0.2, 0.2, 0.1, { emissive: '#ffe08a', ei: 1.2, cast: false });
    box(kit, g, '#8a919c', 0.2, 0.3, -0.75, 0.1, 0.1, 0.8, { metal: 0.8 });
  },
  helicopter(kit, g, c) {
    const bd = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), kit.material(c, { rough: 0.3, metal: 0.4 }));
    bd.scale.set(1.8, 1.6, 2.6); bd.position.y = 1.2; bd.castShadow = true; g.add(bd);
    const cock = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), kit.material('#1c2b3a', { rough: 0.1, metal: 0.5 }));
    cock.scale.set(1.5, 1.1, 1.4); cock.position.set(0, 1.35, 0.8); g.add(cock);
    box(kit, g, c, 0, 1.4, -2.2, 0.35, 0.35, 2.6);
    box(kit, g, shadeOf(kit, c, -0.2), 0, 1.0, -3.4, 0.08, 1.0, 0.5);
    for (const sx of [-0.9, 0.9]) { box(kit, g, '#2a2d33', sx, 0.1, 0, 0.1, 0.1, 3.0); box(kit, g, '#2a2d33', sx, 0.1, 0.7, 0.07, 0.8, 0.07); box(kit, g, '#2a2d33', sx, 0.1, -0.7, 0.07, 0.8, 0.07); }
    box(kit, g, '#2a2d33', 0, 2.0, 0, 0.2, 0.3, 0.2);
    rotorBlades(kit, g, 2.3, 7);
  },
  airplane(kit, g, c) {
    const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 6.5, 14), kit.material(c, { rough: 0.3, metal: 0.4 }));
    fus.rotation.x = Math.PI / 2; fus.position.y = 1.3; fus.castShadow = true; g.add(fus);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), kit.material(c, { rough: 0.3, metal: 0.4 }));
    nose.position.set(0, 1.3, 3.25); g.add(nose);
    box(kit, g, '#d62b2b', 0, 1.2, 0, 7.5, 0.12, 1.3);
    box(kit, g, '#d62b2b', 0, 1.2, -3.0, 2.6, 0.1, 0.8);
    box(kit, g, '#d62b2b', 0, 1.3, -3.0, 0.1, 1.2, 0.8);
    box(kit, g, '#1c2b3a', 0, 1.75, 1.7, 0.7, 0.25, 0.9, { metal: 0.5, rough: 0.1 });
    const prop = new THREE.Group(); prop.position.set(0, 1.3, 3.8);
    const pb = new THREE.Mesh(boxGeoOf(), kit.material('#2a2d33')); pb.scale.set(0.12, 1.8, 0.05); pb.position.y = -0.9; prop.add(pb);
    g.add(prop); g.userData.rotors = [prop]; g.userData.rotorAxis = 'z';
    for (const sx of [-0.8, 0.8]) { box(kit, g, '#2a2d33', sx, 0.1, 1.2, 0.07, 0.95, 0.07); const w = new THREE.Mesh(wheelGeo(), kit.material('#17171a')); w.scale.set(0.16, 0.5, 0.5); w.position.set(sx, 0.25, 1.2); g.add(w); }
  },
  sailboat(kit, g, c) {
    box(kit, g, '#8b5a2b', 0, 0.1, 0, 1.8, 0.5, 4.6);
    box(kit, g, '#8b5a2b', 0, 0.1, 2.5, 0.9, 0.5, 0.9, { rot: [0, 0.78, 0] });
    box(kit, g, c, 0, 0.55, 0, 1.6, 0.1, 4.3, { cast: false });
    box(kit, g, '#6b4a2b', 0, 0.6, 0.3, 0.12, 5, 0.12);
    const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 4), new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.8 }));
    sail.position.set(0, 3.1, -0.9); sail.rotation.y = Math.PI / 2; sail.castShadow = true; g.add(sail);
    const jib = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3), new THREE.MeshStandardMaterial({ color: '#e63946', side: THREE.DoubleSide, roughness: 0.8 }));
    jib.position.set(0, 2.5, 1.4); jib.rotation.y = Math.PI / 2; g.add(jib);
  },
  motorboat(kit, g, c) {
    box(kit, g, '#f2f4f7', 0, 0.2, 0, 1.7, 0.6, 4.2);
    box(kit, g, '#f2f4f7', 0, 0.2, 2.3, 1.0, 0.6, 1.0, { rot: [0, 0.78, 0] });
    box(kit, g, c, 0, 0.55, 0, 1.75, 0.12, 4.25, { cast: false });
    box(kit, g, '#2b3440', 0, 0.95, 0.4, 1.3, 0.7, 1.4);
    box(kit, g, '#7fd3ff', 0, 1.05, 0.4, 1.34, 0.35, 1.44, { cast: false });
    box(kit, g, '#2a2d33', 0, 0.35, -2.2, 0.35, 0.5, 0.35);
  },
  submarine(kit, g, c) {
    box(kit, g, c, 0, 0.5, 0, 1.9, 1.5, 5.2);
    box(kit, g, c, 0, 0.5, 2.7, 1.3, 1.1, 0.8, { rot: [0, 0, 0] });
    box(kit, g, c, 0, 1.55, 0.2, 0.8, 0.8, 1.2);
    box(kit, g, '#2a2d33', 0, 2.2, 0.2, 0.1, 0.7, 0.1);
    for (const sx of [-0.7, 0, 0.7]) box(kit, g, '#bfe9ff', sx, 0.8, 2.5, 0.28, 0.28, 0.12, { cast: false });
    box(kit, g, '#2a2d33', 0, 0.5, -2.8, 1.5, 0.12, 0.5); box(kit, g, '#2a2d33', 0, 0.5, -2.8, 0.12, 1.4, 0.5);
  },
  bike(kit, g, c) {
    g.userData.wheels = []; g.userData.wheelR = 0.38;
    for (const z of [0.55, -0.55]) {
      const w = new THREE.Group(); w.position.set(0, 0.38, z);
      const tire = new THREE.Mesh(wheelGeo(), kit.material('#17171a', { rough: 0.9 })); tire.scale.set(0.06, 0.76, 0.76);
      const sp = new THREE.Mesh(boxGeoOf(), kit.material('#c9ced6', { metal: 0.8 })); sp.scale.set(0.04, 0.6, 0.03); sp.position.y = -0.3;
      w.add(tire, sp); g.add(w); g.userData.wheels.push(w);
    }
    box(kit, g, c, 0, 0.45, 0, 0.06, 0.06, 1.1);
    box(kit, g, c, 0, 0.45, 0.2, 0.06, 0.5, 0.06, { rot: [0.4, 0, 0] });
    box(kit, g, c, 0, 0.45, -0.3, 0.06, 0.45, 0.06, { rot: [-0.3, 0, 0] });
    box(kit, g, '#1b1b1f', 0, 0.9, -0.38, 0.14, 0.05, 0.3);
    box(kit, g, '#1b1b1f', 0, 0.9, 0.58, 0.5, 0.05, 0.05);
    box(kit, g, c, 0, 0.4, 0.58, 0.05, 0.55, 0.05);
  }
};

function shadeOf(kit, c, a) { return kit.shade(c, a); }
