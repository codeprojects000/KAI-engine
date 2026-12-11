// Życie i niebo 1.15: ptaki, motyle, ryby, cienie chmur, spadające gwiazdy, księżyc z fazami,
// świecące okna domów nocą i dym z kominów. Wszystko lekkie (sprite'y/instancje), skaluje się jakością.
import * as THREE from 'three';

const HOUSES = new Set(['house', 'hut', 'farm', 'shop', 'school', 'cafe', 'apartment', 'church', 'warehouse']);
const WATER = new Set(['water', 'pond', 'lake', 'river']);
const rnd = (a, b) => a + Math.random() * (b - a);
const mk = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return new THREE.CanvasTexture(c); };

export function moonPhase(day) { return (Math.floor(day || 0) % 8) / 8; } // 0 nów … 0.5 pełnia
export function createAmbient(api) {
  const { scene, player, entries, settings } = api;
  const q = api.quality || 1, theme = settings.look?.style || '';
  const cold = /snow|ice|arctic|winter|śnieg|lod/i.test(String(theme)) || settings.weather?.type === 'snow';
  const group = new THREE.Group(); scene.add(group);
  const houses = [], waters = [];
  for (const e of entries.values()) {
    const t = e.data.type;
    if (HOUSES.has(t)) houses.push(e); else if (WATER.has(t)) waters.push(e);
  }
  // --- Okna nocą + dym z kominów ---
  const winTex = mk(32, 32, (g) => { g.fillStyle = '#ffd98a'; g.fillRect(2, 2, 28, 28); g.fillStyle = 'rgba(80,50,10,0.55)'; g.fillRect(15, 2, 2, 28); g.fillRect(2, 15, 28, 2); });
  const winMat = new THREE.MeshBasicMaterial({ map: winTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const winGeo = new THREE.PlaneGeometry(0.8, 0.8);
  const smokeTex = mk(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(210,210,215,0.8)'); r.addColorStop(1, 'rgba(210,210,215,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const smokers = [];
  houses.slice(0, Math.ceil(40 * q)).forEach((e, i) => {
    const box = new THREE.Box3().setFromObject(e.obj); const s = new THREE.Vector3(); box.getSize(s);
    if (s.x < 2.5 || s.y < 2) return;
    const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, y = box.min.y + Math.min(s.y * 0.55, 2.2);
    const n = Math.min(4, Math.max(1, Math.floor(s.x / 3)));
    for (let k = 0; k < n; k++) {
      const off = (k - (n - 1) / 2) * 2.2;
      for (const side of [1, -1]) {
        if (side < 0 && k % 2) continue;
        const m = new THREE.Mesh(winGeo, winMat); m.position.set(cx + off, y, side > 0 ? box.max.z + 0.03 : box.min.z - 0.03); if (side < 0) m.rotation.y = Math.PI; group.add(m);
      }
    }
    if (i % 2 === 0) smokers.push({ x: cx + s.x * 0.25, y: box.max.y + 0.2, z: cz, puffs: [], t: Math.random() });
  });
  const puffMat = new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: 0.5 });
  // --- Ptaki, motyle, ryby ---
  const birds = [], flies = [], fish = [];
  const birdTex = mk(32, 16, (g) => { g.strokeStyle = '#222'; g.lineWidth = 3; g.beginPath(); g.moveTo(2, 10); g.quadraticCurveTo(9, 0, 16, 9); g.quadraticCurveTo(23, 0, 30, 10); g.stroke(); });
  const flyTex = mk(16, 16, (g) => { g.fillStyle = '#ff9ad8'; g.beginPath(); g.ellipse(5, 8, 5, 6, 0, 0, 7); g.ellipse(11, 8, 5, 6, 0, 0, 7); g.fill(); });
  for (let i = 0; i < Math.ceil(8 * q); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: birdTex, transparent: true, depthWrite: false })); s.scale.set(1.1, 0.55, 1); group.add(s); birds.push({ s, a: rnd(0, 6.28), r: rnd(30, 90), h: rnd(22, 40), sp: rnd(0.12, 0.25), cx: 0, cz: 0, ph: rnd(0, 6) }); }
  if (!cold) for (let i = 0; i < Math.ceil(12 * q); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flyTex, transparent: true, depthWrite: false, color: new THREE.Color().setHSL(Math.random(), 0.8, 0.65) })); s.scale.setScalar(0.35); group.add(s); flies.push({ s, ox: rnd(-25, 25), oz: rnd(-25, 25), ph: rnd(0, 6), sp: rnd(0.6, 1.4) }); }
  const fishGeo = new THREE.ConeGeometry(0.14, 0.6, 6).rotateX(Math.PI / 2), fishMat = new THREE.MeshBasicMaterial({ color: 0xff8f3a });
  waters.slice(0, 6).forEach(e => {
    const box = new THREE.Box3().setFromObject(e.obj); const s = new THREE.Vector3(); box.getSize(s);
    if (s.x < 5 || s.z < 5) return;
    for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(fishGeo, fishMat); group.add(m); fish.push({ m, box, a: rnd(0, 6.28), sp: rnd(0.4, 1), ph: rnd(0, 6), y: box.max.y - rnd(0.3, 0.8) }); }
  });
  // --- Piana przy brzegu wody ---
  const foamTex = mk(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, w * 0.36, w / 2, h / 2, w * 0.5); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const foams = [];
  waters.slice(0, 6).forEach(e => {
    const box = new THREE.Box3().setFromObject(e.obj), s = new THREE.Vector3(); box.getSize(s);
    if (s.x < 4 || s.z < 4 || s.y > 6) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s.x + 2.5, s.z + 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.04, (box.min.z + box.max.z) / 2); group.add(m); foams.push(m);
  });
  // --- Niebo: księżyc, spadające gwiazdy, cień chmur ---
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: null, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  moon.scale.setScalar(26); group.add(moon);
  let moonDay = -1;
  const drawMoon = (ph) => {
    moon.material.map = mk(128, 128, (g) => {
      g.fillStyle = '#f4f1de'; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.fill();
      g.fillStyle = 'rgba(200,195,170,0.5)'; for (const [x, y, r] of [[48, 52, 8], [74, 76, 11], [80, 46, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      if (ph !== 0.5) { // cień fazy
        g.globalCompositeOperation = 'destination-out'; const off = (ph < 0.5 ? -1 : 1) * Math.abs(0.5 - ph) * 2 * 92;
        g.beginPath(); g.arc(64 + off, 64, 48, 0, 7); g.fill();
      }
    }); moon.material.needsUpdate = true;
  };
  const stars = [];
  const trailTex = mk(8, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  let starT = rnd(6, 14);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: mk(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.5)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(rnd(20, 236), rnd(20, 236), rnd(20, 44), rnd(12, 26), 0, 0, 7); g.fill(); } }), transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true }));
  shadow.material.map.wrapS = shadow.material.map.wrapT = THREE.RepeatWrapping; shadow.material.map.repeat.set(2, 2);
  shadow.position.y = 0.06; shadow.renderOrder = 2;
  if (q >= 0.8 && settings.weather?.type !== 'rain') group.add(shadow); // cienie chmur: tylko w pogodną porę
  let tt = 0, avg = 1 / 60, lowT = 0, wasLite = false;
  const camDir = new THREE.Vector3();
  return {
    stats: () => ({ windows: group.children.filter(c => c.material === winMat).length, chimneys: smokers.length, birds: birds.length, flies: flies.length, fish: fish.length }),
    update(dt, day, cam) {
      // Adaptacyjne LOD: przy niskim FPS wyłączamy ozdobniki (ptaki, motyle, ryby, piana, cienie chmur).
      avg += (dt - avg) * 0.05; lowT = avg > 1 / 28 ? lowT + dt : Math.max(0, lowT - dt);
      const lite = lowT > 3; if (lite !== wasLite) { wasLite = lite; for (const o of [...birds.map(b => b.s), ...flies.map(f => f.s), ...fish.map(f => f.m), ...foams, shadow]) o.visible = !lite; }
      tt += dt; const night = Math.max(0, Math.min(1, (0.45 - day) * 3));
      for (let i = 0; i < foams.length; i++) { foams[i].material.opacity = 0.3 + Math.sin(tt * 1.6 + i) * 0.15; const k = 1 + Math.sin(tt * 1.1 + i) * 0.015; foams[i].scale.set(k, 1, k); }
      winMat.opacity = night; // okna świecą po zmroku
      for (const b of birds) {
        b.a += b.sp * dt; b.s.position.set(player.x + Math.cos(b.a) * b.r, b.h + Math.sin(tt + b.ph) * 1.5, player.z + Math.sin(b.a) * b.r);
        b.s.scale.y = 0.35 + Math.abs(Math.sin(tt * 6 + b.ph)) * 0.4; if (!wasLite) b.s.visible = day > 0.25;
      }
      for (const f of flies) { f.s.position.set(player.x + f.ox + Math.sin(tt * f.sp + f.ph) * 3, (api.groundAt ? api.groundAt(player.x + f.ox, player.z + f.oz) : 0) + 1.2 + Math.sin(tt * 2.3 * f.sp + f.ph) * 0.7, player.z + f.oz + Math.cos(tt * f.sp * 0.8 + f.ph) * 3); f.s.scale.x = 0.2 + Math.abs(Math.sin(tt * 14 + f.ph)) * 0.25; if (!wasLite) f.s.visible = day > 0.4; }
      for (const f of fish) {
        f.a += (Math.sin(tt * 0.3 + f.ph) * 0.8) * dt; const x = f.m.position.x + Math.sin(f.a) * f.sp * dt, z = f.m.position.z + Math.cos(f.a) * f.sp * dt;
        if (!f.init) { f.m.position.set((f.box.min.x + f.box.max.x) / 2 + rnd(-2, 2), f.y, (f.box.min.z + f.box.max.z) / 2 + rnd(-2, 2)); f.init = 1; continue; }
        f.m.position.x = Math.min(f.box.max.x - 0.6, Math.max(f.box.min.x + 0.6, x)); f.m.position.z = Math.min(f.box.max.z - 0.6, Math.max(f.box.min.z + 0.6, z)); f.m.rotation.y = f.a;
        if (!wasLite) f.m.visible = Math.hypot(f.m.position.x - player.x, f.m.position.z - player.z) < 60;
      }
      for (const sm of smokers) {
        if (Math.hypot(sm.x - player.x, sm.z - player.z) > 70) continue;
        sm.t -= dt; if (sm.t <= 0) { sm.t = 0.7; const s = new THREE.Sprite(puffMat.clone()); s.position.set(sm.x, sm.y, sm.z); s.scale.setScalar(0.5); group.add(s); sm.puffs.push({ s, age: 0 }); }
        for (let k = sm.puffs.length - 1; k >= 0; k--) { const p = sm.puffs[k]; p.age += dt; p.s.position.y += dt * 0.9; p.s.position.x += dt * 0.35; p.s.scale.setScalar(0.5 + p.age * 0.9); p.s.material.opacity = Math.max(0, 0.5 - p.age * 0.12); if (p.age > 4) { group.remove(p.s); p.s.material.dispose(); sm.puffs.splice(k, 1); } }
      }
      // Księżyc: faza zmienia się co dobę gry.
      const ph = moonPhase(api.dayCount ? api.dayCount() : 0);
      if (ph !== moonDay) { moonDay = ph; drawMoon(ph); }
      moon.position.set(player.x - 160, 120 + Math.sin(tt * 0.02) * 6, player.z - 160); moon.material.opacity = night * 0.95;
      // Spadające gwiazdy.
      starT -= dt;
      if (night > 0.6 && starT <= 0) { starT = rnd(8, 20); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: trailTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.scale.set(1.2, 26, 1); const a = rnd(0, 6.28); s.position.set(player.x + Math.cos(a) * 150, rnd(80, 130), player.z + Math.sin(a) * 150); group.add(s); stars.push({ s, t: 0, vx: -Math.cos(a) * 80 + rnd(-30, 30), vy: -35 }); }
      for (let k = stars.length - 1; k >= 0; k--) { const s = stars[k]; s.t += dt; s.s.position.x += s.vx * dt; s.s.position.y += s.vy * dt; s.s.material.rotation = Math.atan2(s.vx, -s.vy); s.s.material.opacity = Math.max(0, 1 - s.t * 1.2); if (s.t > 0.9) { group.remove(s.s); s.s.material.dispose(); stars.splice(k, 1); } }
      // Cienie chmur przesuwają się po ziemi.
      shadow.position.x = player.x; shadow.position.z = player.z; shadow.material.map.offset.x = (tt * 0.004 + player.x / 800) % 1; shadow.material.map.offset.y = (player.z / 800) % 1; shadow.material.opacity = 0.2 * Math.max(0, Math.min(1, day * 1.5));
    },
    dispose() { scene.remove(group); }
  };
}
