// Efekty 1.09: pogoda (deszcz, śnieg), gwiazdy i księżyc, poświata świateł/monet, wariacje wyglądu obiektów.
import * as THREE from 'three';

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// Deszcz i śnieg wokół kamery. type: 'rain' | 'snow' | 'storm'.
export function createWeather(scene, type, quality = 1) {
  if (!type || type === 'none' || type === 'clear') return null;
  const snow = type === 'snow';
  const n = Math.round((snow ? 900 : 1100) * quality);
  const W = 46, H = 28;
  const pos = new Float32Array(n * (snow ? 3 : 6)), seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i * 3] = Math.random() * W - W / 2; seed[i * 3 + 1] = Math.random() * H; seed[i * 3 + 2] = Math.random() * W - W / 2; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  let obj;
  if (snow) obj = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTexture(), color: 0xffffff, size: 0.28, transparent: true, opacity: 0.9, depthWrite: false }));
  else obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xb8c8e8, transparent: true, opacity: type === 'storm' ? 0.6 : 0.4, depthWrite: false }));
  obj.frustumCulled = false;
  scene.add(obj);
  const speed = snow ? 2.2 : type === 'storm' ? 34 : 26;
  let t = 0;
  return {
    update(dt, cam) {
      t += dt;
      const cx = cam.x, cy = cam.y, cz = cam.z;
      for (let i = 0; i < n; i++) {
        let y = seed[i * 3 + 1] - speed * t;
        y = ((y % H) + H) % H;
        const sway = snow ? Math.sin(t * 0.8 + i) * 0.6 : 0;
        const x = cx + ((((seed[i * 3] + sway + (snow ? 0 : t * 2)) % W) + W * 1.5) % W) - W / 2;
        const z = cz + (((seed[i * 3 + 2] % W) + W * 1.5) % W) - W / 2;
        const yy = cy - H / 2 + y;
        if (snow) { pos[i * 3] = x; pos[i * 3 + 1] = yy; pos[i * 3 + 2] = z; }
        else { const o = i * 6; pos[o] = x; pos[o + 1] = yy; pos[o + 2] = z; pos[o + 3] = x - 0.12; pos[o + 4] = yy + 0.9; pos[o + 5] = z; }
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() { scene.remove(obj); geo.dispose(); }
  };
}

// Gwiazdy i księżyc widoczne w nocy.
export function createNightSky(scene) {
  const n = 700;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random() * 0.95 + 0.05;
    const th = u * Math.PI * 2, ph = Math.acos(v);
    pos[i * 3] = 540 * Math.sin(ph) * Math.cos(th); pos[i * 3 + 1] = 540 * Math.cos(ph); pos[i * 3 + 2] = 540 * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  stars.frustumCulled = false; stars.renderOrder = -9;
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xe8eeff, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  moon.scale.setScalar(70); moon.renderOrder = -9;
  scene.add(stars, moon);
  return {
    update(day, center) {
      const night = 1 - day;
      stars.material.opacity = Math.max(0, night - 0.15) * 1.1;
      moon.material.opacity = Math.max(0, night - 0.1);
      stars.position.copy(center);
      moon.position.set(center.x - 260, center.y + 300, center.z - 360);
    }
  };
}

// Poświata (sprite addytywny) przy latarniach, monetach, klejnotach, neonach i ognisku.
const GLOW = {
  lamp: { y: 3.6, c: 0xffd98a, s: 5, night: true }, lamppost2: { y: 3.4, c: 0xffd98a, s: 5, night: true }, torch: { y: 1.6, c: 0xff9a3a, s: 4, night: true },
  lantern: { y: 0.6, c: 0xffcf7a, s: 3.2, night: true }, campfire: { y: 0.6, c: 0xff7a2a, s: 5, night: false }, neonsign: { y: 1.4, c: 0xff4dcb, s: 6, night: true },
  coin: { y: 0.9, c: 0xffe27a, s: 1.8, night: false }, gem: { y: 0.8, c: 0x7ae8ff, s: 2, night: false }, star: { y: 0.9, c: 0xfff08a, s: 2.2, night: false },
  heart: { y: 0.8, c: 0xff7a9a, s: 2, night: false }, crystal: { y: 1.2, c: 0xb28aff, s: 3.4, night: false }, portal: { y: 1.8, c: 0x7a9aff, s: 5, night: false }
};
export function addGlows(entries) {
  const list = [];
  for (const e of entries.values()) {
    const d = GLOW[e.data.type];
    if (!d) continue;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: d.c, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.set(0, d.y, 0); sp.scale.setScalar(d.s); sp.userData.base = d;
    e.obj.add(sp);
    list.push({ sp, d, ph: Math.random() * 6 });
  }
  return {
    update(t, day) {
      for (const g of list) {
        const pulse = 0.85 + Math.sin(t * 2.4 + g.ph) * 0.15;
        const k = g.d.night ? (0.15 + (1 - day) * 0.85) : (0.45 + (1 - day) * 0.3);
        g.sp.material.opacity = k * pulse * 0.85;
      }
    }
  };
}

// Różnorodność: drobna zmiana rozmiaru, obrotu i odcienia obiektów powtarzalnych (deterministyczna z identyfikatora).
const VARY = new Set(['tree', 'oak', 'birch', 'pine', 'bush', 'willow', 'cypress', 'fern', 'rock', 'boulder', 'stump', 'log', 'house', 'hut', 'flower', 'sunflower', 'mushroom', 'hay', 'palm', 'cactus', 'hedge', 'barrel', 'crate', 'bench', 'fence']);
export function varyObject(obj, data, hash) {
  if (!VARY.has(data.type)) return;
  const r1 = ((hash >>> 3) % 1000) / 1000, r2 = ((hash >>> 11) % 1000) / 1000, r3 = ((hash >>> 17) % 1000) / 1000;
  const s = 0.9 + r1 * 0.22, sy = s * (0.94 + r2 * 0.14);
  obj.scale.set(obj.scale.x * s, obj.scale.y * sy, obj.scale.z * s);
  if (data.rotation && !data.rotation[1]) obj.rotation.y += r3 * Math.PI * 2;
  const dl = (r2 - 0.5) * 0.12, dh = (r3 - 0.5) * 0.05;
  obj.traverse(m => {
    if (!m.isMesh || !m.material || !m.material.color) return;
    m.material = m.material.clone();
    m.material.color.offsetHSL(dh, 0, dl);
  });
}

// Mokre drogi w deszczu: ciemniejszy, błyszczący asfalt. Można włączać i wyłączać (zmienna pogoda).
export function wetRoads(entries, on = true) {
  for (const e of entries.values()) {
    if (!['road', 'route', 'bridge'].includes(e.data.type)) continue;
    e.obj.traverse(m => {
      if (!m.isMesh || !m.material) return;
      if (!m.userData.dry) {
        m.material = m.material.clone();
        m.userData.dry = { r: m.material.roughness, m: m.material.metalness, c: m.material.color ? m.material.color.clone() : null };
      }
      const d = m.userData.dry;
      if ('roughness' in m.material) { m.material.roughness = on ? 0.22 : d.r; m.material.metalness = on ? Math.max(d.m || 0, 0.35) : d.m; }
      if (m.material.color && d.c) { m.material.color.copy(d.c); if (on) m.material.color.multiplyScalar(0.8); }
    });
  }
}
