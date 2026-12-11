// Świat 1.16: zniszczalne otoczenie (odłamki), ogień rozprzestrzeniający się po palnych obiektach,
// magia żywiołów (klawisze 1–4), nachylenie postaci do terenu, odbite światło, góry na horyzoncie,
// neony nocą w mieście, kryształy i stalaktyty w jaskiniach.
import * as THREE from 'three';

const BREAK = /^(crate|cratestack2?|barrelwood|barrel|vase|pot|plantpot|glassdoor|window|bottle|pallet|fence\w*|woodfence|picketfence|sign\w*|mailbox\w*|haybale|haystack|stand|marketstall|lantern2?|lamp)$/;
const FLAMMABLE = /^(tree|oak|birch\d?|pine|willow\d?|palm\d?|bush|fern\d?|flower|rosebush|sunflower2?|hay\w*|haybale|haystack|cornfield|wheat\w*|hut|fence\w*|woodfence|crate\w*|barrelwood|marketstall|campingtent|logpile|bench\w*|pallet|stump|log|grass\w*|cypress\d?)$/;
const CAVE = /^(cave|tunnel|crypt|mine|dungeon|tomb)$/;
const NEONY = /^(house|shop|cafe|apartment|school|warehouse|skyscraper|office|hotel|bar|club)$/;
const rnd = (a, b) => a + Math.random() * (b - a);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

export function createWorld16(api) {
  const { scene, player, entries, settings } = api;
  const q = api.quality || 1, group = new THREE.Group(); scene.add(group);
  const T = String(settings.look?.style || '') + ' ' + String(settings.terrain?.type || '') + ' ' + String(api.projectName || '');
  const cityish = /city|cyber|neon|urban|miast|synth|phonk/i.test(T) || (settings.music?.style && /synthwave|phonk|techno/.test(settings.music.style));
  // ---------- Odłamki ----------
  const shards = [], shardGeo = new THREE.BoxGeometry(1, 1, 1);
  const colorOf = (obj) => { let c = null; obj.traverse(m => { if (!c && m.isMesh && m.material && m.material.color && !Array.isArray(m.material)) c = m.material.color; }); return c ? c.clone() : new THREE.Color(0x8a6a44); };
  function breakEntry(e, dirX = 0, dirZ = 0, power = 1) {
    if (!e.logical || e.broken) return false;
    e.broken = true; e.logical = false; e.obj.visible = false; api.removeCollider && api.removeCollider(e);
    if (e.blob) e.blob.visible = false;
    const box = new THREE.Box3().setFromObject(e.obj), size = new THREE.Vector3(); box.getSize(size);
    const col = colorOf(e.obj), n = Math.min(14, Math.max(5, Math.round(size.length() * 3 * q)));
    const glass = /glass|window|bottle/.test(e.data.type);
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(shardGeo, new THREE.MeshStandardMaterial({ color: glass ? 0xbfe6ff : col, roughness: 0.8, transparent: glass, opacity: glass ? 0.6 : 1 }));
      const s = rnd(0.08, 0.28) * Math.max(0.6, Math.min(2, size.y));
      m.scale.set(s * rnd(0.6, 1.6), s * rnd(0.3, 1), s * rnd(0.6, 1.6));
      m.position.set(box.min.x + Math.random() * size.x, box.min.y + Math.random() * size.y + 0.1, box.min.z + Math.random() * size.z);
      group.add(m);
      shards.push({ m, vx: dirX * power * rnd(1, 4) + rnd(-2.5, 2.5), vy: rnd(2, 6.5) * power, vz: dirZ * power * rnd(1, 4) + rnd(-2.5, 2.5), rx: rnd(-8, 8), rz: rnd(-8, 8), t: 0, life: rnd(12, 22), rest: false });
    }
    api.sfx()?.crash?.(0.5);
    if (glass) api.sfx()?.pickup?.();
    return true;
  }
  const shardsUpdate = (dt) => {
    for (let k = shards.length - 1; k >= 0; k--) {
      const s = shards[k]; s.t += dt;
      if (!s.rest) {
        s.vy -= 16 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.rotation.x += s.rx * dt; s.m.rotation.z += s.rz * dt;
        const g = api.groundAt(s.m.position.x, s.m.position.z) + s.m.scale.y * 0.5;
        if (s.m.position.y <= g) { s.m.position.y = g; if (Math.abs(s.vy) > 2.5) { s.vy *= -0.3; s.vx *= 0.6; s.vz *= 0.6; } else s.rest = true; }
      }
      if (s.t > s.life) { s.m.scale.multiplyScalar(0.92); if (s.m.scale.x < 0.01) { group.remove(s.m); s.m.material.dispose(); shards.splice(k, 1); } }
    }
  };
  const breakables = () => { const out = []; for (const e of entries.values()) if (e.logical && !e.broken && BREAK.test(e.data.type)) out.push(e); return out; };
  let brk = null; const getBrk = () => brk || (brk = breakables());
  const at = new THREE.Vector3();
  function hitArea(x, z, r, dx = 0, dz = 0, power = 1) {
    let n = 0;
    for (const e of getBrk()) { if (e.broken) continue; e.obj.getWorldPosition(at); if (Math.hypot(at.x - x, at.z - z) < r) { if (breakEntry(e, dx, dz, power)) n++; if (FLAMMABLE.test(e.data.type) && power > 1.5) ignite(e); } }
    return n;
  }
  // ---------- Ogień ----------
  const fires = []; const flames = [];
  const flameMat = (c) => new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const flammables = []; for (const e of entries.values()) if (FLAMMABLE.test(e.data.type)) flammables.push(e);
  function ignite(e) {
    if (!e || e.burning || e.burnt || !e.logical) return false;
    const wt = api.weather(); if (wt === 'rain' || wt === 'storm') return false;
    e.burning = true; e.burnT = 0; e.burnMax = rnd(7, 13);
    const box = new THREE.Box3().setFromObject(e.obj), size = new THREE.Vector3(); box.getSize(size);
    const f = { e, box, size, spr: [], t: 0, spread: rnd(1.5, 3.5), light: null };
    const nSpr = Math.min(7, Math.max(2, Math.round(size.x * size.y * 0.5 + 1)));
    for (let i = 0; i < nSpr; i++) { const s = new THREE.Sprite(flameMat(i % 2 ? 0xff7a1a : 0xffc23a)); s.position.set(box.min.x + Math.random() * size.x, box.min.y + Math.random() * size.y * 0.8, box.min.z + Math.random() * size.z); s.userData = { ph: rnd(0, 6), base: rnd(0.9, 1.6) * Math.max(0.8, Math.min(2.2, size.y * 0.4)), y0: s.position.y }; group.add(s); f.spr.push(s); }
    if (fires.length < 4) { f.light = new THREE.PointLight(0xff8a30, 14, 12, 1.7); f.light.position.set((box.min.x + box.max.x) / 2, box.min.y + size.y * 0.5, (box.min.z + box.max.z) / 2); group.add(f.light); }
    fires.push(f); api.showMessage('🔥 Pożar!', 1.4); return true;
  }
  const smokeS = [];
  const fireUpdate = (dt) => {
    for (let k = fires.length - 1; k >= 0; k--) {
      const f = fires[k], e = f.e; f.t += dt; e.burnT += dt;
      const wt = api.weather(), out = wt === 'rain' || wt === 'storm';
      for (const s of f.spr) { const u = s.userData; s.position.y = u.y0 + Math.abs(Math.sin(f.t * 5 + u.ph)) * 0.5; const sc = u.base * (0.8 + Math.sin(f.t * 11 + u.ph) * 0.25) * (out ? 0.5 : 1); s.scale.setScalar(sc); }
      if (f.light) f.light.intensity = 12 + Math.sin(f.t * 17) * 3;
      if (Math.random() < dt * 4) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x333333, transparent: true, opacity: 0.45, depthWrite: false })); s.position.set(f.spr[0].position.x, f.box.max.y, f.spr[0].position.z); s.scale.setScalar(0.6); s.userData = { age: 0 }; group.add(s); smokeS.push(s); }
      // przenoszenie na sąsiadów
      f.spread -= dt;
      if (f.spread <= 0 && !out) { f.spread = rnd(2, 4); const cx = (f.box.min.x + f.box.max.x) / 2, cz = (f.box.min.z + f.box.max.z) / 2; for (const o of flammables) { if (o.burning || o.burnt || !o.logical) continue; o.obj.getWorldPosition(at); if (Math.hypot(at.x - cx, at.z - cz) < 5 && Math.random() < 0.45) { ignite(o); break; } } }
      // ogień parzy gracza
      const cx2 = (f.box.min.x + f.box.max.x) / 2, cz2 = (f.box.min.z + f.box.max.z) / 2;
      if (Math.hypot(player.x - cx2, player.z - cz2) < Math.max(1.6, f.size.x * 0.6) && player.y < f.box.max.y + 0.5) { f.hurtT = (f.hurtT || 0) - dt; if (f.hurtT <= 0) { f.hurtT = 1.4; api.hurt('Poparzenie!'); } }
      if (e.burnT > e.burnMax || out && e.burnT > 2) { // dogasa: zwęglony obiekt
        e.burning = false; e.burnt = true; e.obj.traverse(m => { if (m.isMesh && m.material && m.material.color && !Array.isArray(m.material)) { m.material = m.material.clone(); m.material.color.setHex(0x1b1612); } });
        e.obj.scale.y *= 0.7; for (const s of f.spr) { group.remove(s); s.material.dispose(); } if (f.light) group.remove(f.light); fires.splice(k, 1);
      }
    }
    for (let k = smokeS.length - 1; k >= 0; k--) { const s = smokeS[k]; s.userData.age += dt; s.position.y += dt * 1.4; s.position.x += dt * 0.4; s.scale.setScalar(0.6 + s.userData.age * 1.1); s.material.opacity = Math.max(0, 0.45 - s.userData.age * 0.14); if (s.userData.age > 3.2) { group.remove(s); s.material.dispose(); smokeS.splice(k, 1); } }
  };
  // ---------- Magia żywiołów (1 ogień, 2 lód, 3 piorun, 4 trucizna) ----------
  const ELEM = { 1: { name: 'Kula ognia', color: 0xff6a1a, cd: 2.2 }, 2: { name: 'Lodowy pocisk', color: 0x8fe3ff, cd: 2 }, 3: { name: 'Piorun', color: 0xfff27a, cd: 3 }, 4: { name: 'Chmura trucizny', color: 0x7ddc4a, cd: 4 } };
  const bolts = [], cds = { 1: 0, 2: 0, 3: 0, 4: 0 }, clouds = [];
  function cast(n) {
    const el = ELEM[n]; if (cds[n] > 0) return; cds[n] = el.cd;
    const [fx, fz] = api.facing(); api.sfx()?.swing();
    if (n === 3) { // piorun: uderza w najbliższych wrogów przed graczem
      const targets = []; for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(at); const d = Math.hypot(at.x - player.x, at.z - player.z); if (d < 18 && ((at.x - player.x) * fx + (at.z - player.z) * fz) / (d || 1) > 0.2) targets.push({ e, d, x: at.x, z: at.z, y: at.y }); }
      targets.sort((a, b) => a.d - b.d); const hit = targets.slice(0, 3);
      for (const t of hit) { api.hurtEnemy(t.e, 2, '⚡'); strike(t.x, t.y, t.z, el.color); }
      if (!hit.length) strike(player.x + fx * 8, api.groundAt(player.x + fx * 8, player.z + fz * 8), player.z + fz * 8, el.color);
      api.sfx()?.thunder(0.9); return;
    }
    if (n === 4) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: el.color, transparent: true, opacity: 0.5, depthWrite: false })); c.position.set(player.x + fx * 6, api.groundAt(player.x + fx * 6, player.z + fz * 6) + 1.2, player.z + fz * 6); c.scale.setScalar(2); group.add(c); clouds.push({ c, t: 0, tick: 0 }); return; }
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: el.color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(n === 1 ? 1.6 : 1.2);
    m.position.set(player.x + fx * 1.2, player.y + 1.2, player.z + fz * 1.2); group.add(m);
    bolts.push({ m, vx: fx * 26, vy: 0.5, vz: fz * 26, t: 0, n, color: el.color });
  }
  function strike(x, y, z, color) {
    const g = new THREE.Group(); const pts = [new THREE.Vector3(x, y + 30, z)]; for (let i = 1; i < 8; i++) pts.push(new THREE.Vector3(x + rnd(-1.2, 1.2), y + 30 - i * 3.6, z + rnd(-1.2, 1.2))); pts.push(new THREE.Vector3(x, y, z));
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffffff }))); group.add(g); flashes.push({ g, t: 0.25 });
    api.fx()?.burst(x, y + 0.5, z, color, 14, 6, 0.5, 8, 0.2); api.fx()?.ring?.(x, y + 0.1, z, color, 3.5);
    hitArea(x, z, 2.5, 0, 0, 1.4); for (const o of flammables) { o.obj.getWorldPosition(at); if (Math.hypot(at.x - x, at.z - z) < 2.5) ignite(o); }
  }
  const flashes = [];
  const magicUpdate = (dt) => {
    for (const k in cds) cds[k] = Math.max(0, cds[k] - dt);
    for (let k = bolts.length - 1; k >= 0; k--) {
      const b = bolts[k]; b.t += dt; b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt; b.vy -= 2 * dt;
      api.fx()?.burst(b.m.position.x, b.m.position.y, b.m.position.z, b.color, 1, 0.6, 0.35, 0, 0.35);
      let end = b.t > 1.4 || b.m.position.y < api.groundAt(b.m.position.x, b.m.position.z);
      if (!end) for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(at); if (Math.hypot(at.x - b.m.position.x, at.z - b.m.position.z) < 1.4 && Math.abs(at.y + 1 - b.m.position.y) < 2.2) { api.hurtEnemy(e, b.n === 1 ? 2 : 1, b.n === 1 ? '🔥' : '❄'); if (b.n === 2) { e.frozenT = 3; } end = true; break; } }
      if (end) { const p = b.m.position; api.fx()?.burst(p.x, p.y, p.z, b.color, 12, 5, 0.5, 6, 0.22); api.fx()?.ring?.(p.x, p.y, p.z, b.color, 2.5); if (b.n === 1) { hitArea(p.x, p.z, 3, 0, 0, 2); for (const o of flammables) { o.obj.getWorldPosition(at); if (Math.hypot(at.x - p.x, at.z - p.z) < 3) ignite(o); } } group.remove(b.m); b.m.material.dispose(); bolts.splice(k, 1); }
    }
    for (let k = clouds.length - 1; k >= 0; k--) {
      const c = clouds[k]; c.t += dt; c.tick -= dt; c.c.scale.setScalar(2 + Math.sin(c.t * 3) * 0.2 + c.t * 0.6); c.c.material.opacity = Math.max(0, 0.5 - c.t * 0.07);
      if (c.tick <= 0) { c.tick = 0.7; for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(at); if (Math.hypot(at.x - c.c.position.x, at.z - c.c.position.z) < 3.4) api.hurtEnemy(e, 1, '☠'); } }
      if (c.t > 6) { group.remove(c.c); c.c.material.dispose(); clouds.splice(k, 1); }
    }
    for (let k = flashes.length - 1; k >= 0; k--) { flashes[k].t -= dt; if (flashes[k].t <= 0) { group.remove(flashes[k].g); flashes.splice(k, 1); } }
    // zamrożeni wrogowie stoją
    for (const e of api.chasers) if (e.frozenT > 0) { e.frozenT -= dt; e.stompCd = Math.max(e.stompCd || 0, 0.1); }
  };
  // ---------- Odbite światło i nachylenie postaci ----------
  const hemi = api.hemi; let tilt = 0;
  const tiltBody = (dt) => {
    const pe = api.playerEntry && api.playerEntry(); if (!pe || !pe.obj) return;
    const x = player.x, z = player.z, d = 0.8, gx = (api.groundAt(x + d, z) - api.groundAt(x - d, z)) / (2 * d), gz = (api.groundAt(x, z + d) - api.groundAt(x, z - d)) / (2 * d);
    const tx = Math.max(-0.35, Math.min(0.35, -gz)), tz = Math.max(-0.35, Math.min(0.35, gx));
    pe.userData = pe.userData || {}; const o = pe.obj; o.rotation.order = 'YXZ';
    pe.tiltX = (pe.tiltX || 0) + (tx - (pe.tiltX || 0)) * Math.min(1, dt * 6); pe.tiltZ = (pe.tiltZ || 0) + (tz - (pe.tiltZ || 0)) * Math.min(1, dt * 6);
    o.rotation.x = pe.tiltX * 0.6; o.rotation.z = pe.tiltZ * 0.6;
  };
  const giUpdate = (day) => { if (!hemi) return; const warm = new THREE.Color(0xffc48a), cool = new THREE.Color(0x8fb4ff); hemi.groundColor.copy(api.groundTint || new THREE.Color(0x3a3328)).lerp(day > 0.2 && day < 0.4 ? warm : cool, 0.18); };
  // ---------- Góry na horyzoncie ----------
  const mts = new THREE.Group(); group.add(mts);
  { const col = new THREE.Color(settings.fog?.color || 0x9db4cf); const m = new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.72), fog: false });
    const seed = (String(api.projectName || 'x').length * 17) % 7;
    for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2 + seed, h = rnd(60, 150), r = rnd(30, 70); const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 5 + (i % 3)), i % 2 ? m : new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(0.6), fog: false })); cone.position.set(Math.cos(a) * rnd(520, 640), h / 2 - 6, Math.sin(a) * rnd(520, 640)); cone.rotation.y = rnd(0, 6); mts.add(cone); }
    mts.userData.col = col; }
  // ---------- Neony w mieście ----------
  const neons = [];
  if (cityish) {
    const cols = [0xff2bd6, 0x22e1ff, 0xffe14a, 0x6bff6b, 0xff5a3a];
    let n = 0; for (const e of entries.values()) { if (!NEONY.test(e.data.type) || n >= 18 * q) continue; const box = new THREE.Box3().setFromObject(e.obj), s = new THREE.Vector3(); box.getSize(s); if (s.x < 3 || s.y < 3) continue; n++;
      const c = cols[n % cols.length], m = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(3.2, s.x * 0.6), 0.7), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.position.set((box.min.x + box.max.x) / 2, box.min.y + Math.min(s.y * 0.7, 4.2), box.max.z + 0.05); group.add(m);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); gl.scale.set(4.5, 2.2, 1); gl.position.copy(m.position); gl.position.z += 0.2; group.add(gl); neons.push({ m, gl, ph: rnd(0, 6) }); }
  }
  // ---------- Jaskinie: kryształy i stalaktyty ----------
  const crystals = [];
  { let n = 0; for (const e of entries.values()) { if (!CAVE.test(e.data.type) || n > 6) continue; n++; const box = new THREE.Box3().setFromObject(e.obj), s = new THREE.Vector3(); box.getSize(s); const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      for (let i = 0; i < Math.round(8 * q); i++) { const col = [0x6fe7ff, 0xc77dff, 0x7dffb0][i % 3], h = rnd(0.4, 1.3); const c = new THREE.Mesh(new THREE.ConeGeometry(0.16, h, 5), new THREE.MeshBasicMaterial({ color: col })); const a = rnd(0, 6.28), r = rnd(0.2, 0.5) * Math.max(s.x, s.z); c.position.set(cx + Math.cos(a) * r, box.min.y + h / 2, cz + Math.sin(a) * r); c.rotation.z = rnd(-0.4, 0.4); group.add(c); crystals.push(c);
        if (i % 4 === 0 && n < 4) { const l = new THREE.PointLight(col, 6, 9, 1.8); l.position.copy(c.position); l.position.y += 0.6; group.add(l); crystals.push(l); } }
      for (let i = 0; i < Math.round(6 * q); i++) { const h = rnd(0.5, 1.6); const st = new THREE.Mesh(new THREE.ConeGeometry(0.18, h, 5).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: 0x5c5a62, roughness: 0.9 })); const a = rnd(0, 6.28), r = rnd(0.1, 0.45) * Math.max(s.x, s.z); st.position.set(cx + Math.cos(a) * r, box.min.y + Math.min(s.y, 3.2) - h / 2, cz + Math.sin(a) * r); group.add(st); crystals.push(st); } } }
  let tt = 0, brkT = 0;
  return {
    breakEntry, hitArea, ignite, igniteNear: (x, z, r) => { for (const o of flammables) { o.obj.getWorldPosition(at); if (Math.hypot(at.x - x, at.z - z) < r) ignite(o); } }, cast, strike, stats: () => ({ shards: shards.length, fires: fires.length, neons: neons.length, crystals: crystals.length, mountains: mts.children.length, breakables: getBrk().length, flammables: flammables.length }),
    update(dt, day, s = {}) {
      tt += dt; shardsUpdate(dt); fireUpdate(dt); magicUpdate(dt); tiltBody(dt); giUpdate(day);
      mts.position.set(player.x, 0, player.z);
      const night = Math.max(0, Math.min(1, (0.5 - day) * 3));
      for (const n of neons) { const fl = Math.sin(tt * 3 + n.ph) > -0.97 ? 1 : 0.2; n.m.material.opacity = night * 0.9 * fl; n.gl.material.opacity = night * 0.55 * fl; }
      // pojazd taranuje zniszczalne rzeczy; atak i rzut kamieniem przez onSwing/onShot
      if (s.driving && Math.abs(s.speed || 0) > 7) { brkT -= dt; if (brkT <= 0) { brkT = 0.12; const h = s.heading || 0; hitArea(player.x + Math.sin(h) * 2, player.z + Math.cos(h) * 2, 2.6, Math.sin(h), Math.cos(h), Math.min(2, Math.abs(s.speed) / 12)); } }
      for (const n of [1, 2, 3, 4]) if (api.consume(String(n)) && !s.driving && !s.frozen) cast(n);
      // błyskawica w burzy może podpalić drzewo
      if (api.weather() === 'storm' && Math.random() < dt * 0.02) { const o = flammables[Math.floor(Math.random() * flammables.length)]; if (o && o.logical) { o.obj.getWorldPosition(at); strike(at.x, at.y, at.z, 0xfff27a); } }
      // żagiel wizualny stalaktytów/kryształów: delikatne pulsowanie
      for (const c of crystals) if (c.isPointLight) c.intensity = 5 + Math.sin(tt * 2 + c.position.x) * 1.5;
    },
    dispose() { scene.remove(group); }
  };
}
