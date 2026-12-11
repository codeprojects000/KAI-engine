// Życie 1.16: dzień mieszkańców, frakcje i zakończenia, hodowla, polowanie ze śladami, skradanie, działko w pojeździe,
// osada, handel między miastami, loch generowany proceduralnie. Wszystko czysto proceduralne (bez zewnętrznych plików).
import * as THREE from 'three';

const rnd = (a, b) => a + Math.random() * (b - a);
const hashS = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); };
export const FACTIONS = [
  { id: 'town', name: 'Mieszczanie', icon: '🏘' }, { id: 'guard', name: 'Strażnicy', icon: '🛡' },
  { id: 'wild', name: 'Łowcy', icon: '🏹' }, { id: 'rogue', name: 'Bandyci', icon: '🗡' }
];
export const factionOf = (id) => FACTIONS[hashS(id) % FACTIONS.length];
export const GOODS16 = [{ id: 'grain', name: 'Zboże', base: 6, icon: '🌾' }, { id: 'tools', name: 'Narzędzia', base: 18, icon: '🔨' }, { id: 'cloth', name: 'Sukno', base: 12, icon: '🧵' }, { id: 'spice', name: 'Przyprawy', base: 30, icon: '🌶' }, { id: 'ore', name: 'Ruda', base: 22, icon: '⛏' }];
export const townPrice = (townIdx, goodId, round = 0) => { const g = GOODS16.find(x => x.id === goodId), h = hashS(`${townIdx}:${goodId}:${round}`); return Math.max(2, Math.round(g.base * (0.6 + (h % 1000) / 1000 * 1.0))); };
export function endingFor(rep, kills, stars) {
  const top = Object.entries(rep).sort((a, b) => b[1] - a[1])[0], low = Object.entries(rep).sort((a, b) => a[1] - b[1])[0];
  if (!top || (top[1] === 0 && low[1] === 0)) return { title: 'Wędrowiec', text: 'Przeszedłeś przez ten świat bez zobowiązań. Nikt Cię nie zapamięta, ale też nikt nie ma żalu.' };
  const f = FACTIONS.find(x => x.id === top[0]);
  if (top[1] >= 5) return { title: `Przyjaciel: ${f.name}`, text: `${f.icon} ${f.name} widzą w Tobie swojego. Drzwi ich domów zawsze będą dla Ciebie otwarte.` };
  if (low[1] <= -5) return { title: 'Wróg publiczny', text: `${FACTIONS.find(x => x.id === low[0]).name} nie zapomną, co zrobiłeś. Lepiej omijać ich szerokim łukiem.` };
  return { title: kills > 8 ? 'Wojownik' : stars >= 3 ? 'Mistrz drogi' : 'Podróżnik', text: 'Twoja historia jest otwarta. Zawsze możesz wrócić i wybrać inaczej.' };
}
export function reviewRun(s) {
  const l = [];
  if (s.deaths === 0) l.push('Ani razu nie oberwałeś, czysta robota.'); else if (s.deaths >= 4) l.push(`${s.deaths} trafień. Spróbuj bloku (Q) i uniku (C).`);
  if (s.par && s.time <= s.par) l.push('Zmieściłeś się w idealnym czasie.'); else if (s.par && s.time > s.par * 2) l.push('Trasę da się przejść dwa razy szybciej, spróbuj skrótów.');
  if (s.combo >= 3) l.push(`Najdłuższe combo: ${s.combo}. Ładnie.`);
  if (s.kills >= 5) l.push(`Pokonałeś ${s.kills} wrogów.`);
  if (s.built) l.push(`Zbudowałeś ${s.built} budowli.`);
  if (s.collect) l.push(`Zebrałeś ${s.collect} znajdziek.`);
  if (!l.length) l.push('Spokojne przejście. Spróbuj kolejnym razem czegoś odważniejszego.');
  return l.join(' ');
}

export function createLife16(api) {
  const { scene, player, entries, settings } = api;
  const group = new THREE.Group(); scene.add(group);
  const fac = { town: 0, guard: 0, wild: 0, rogue: 0 }; let kills = 0;
  const at = new THREE.Vector3();
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  // ---------- Dzień mieszkańców ----------
  const npcs = [], buildings = [];
  for (const e of entries.values()) {
    if ((e.comps.npc || e.data.type === 'npc') && !e.comps['npc-path'] && !e.comps.chaser && !e.comps.brain) { e.obj.getWorldPosition(at); npcs.push({ e, home: at.clone(), work: null, task: 'home', sp: rnd(1.2, 1.8) }); }
    else if (/^(shop|cafe|farm|school|church|warehouse|marketstall)$/.test(e.data.type)) { e.obj.getWorldPosition(at); buildings.push({ t: e.data.type, p: at.clone() }); }
  }
  for (const n of npcs) { let best = null, bd = 60; for (const b of buildings) { const d = n.home.distanceTo(b.p); if (d < bd && d > 4) { bd = d; best = b; } } n.work = best ? best.p.clone().add(new THREE.Vector3(2.2, 0, 2.2)) : null; n.pub = buildings.find(b => b.t === 'cafe')?.p.clone().add(new THREE.Vector3(-2, 0, 2)) || null; }
  const npcUpdate = (dt, day) => {
    for (const n of npcs) {
      const e = n.e; if (!e.logical) continue;
      const task = day < 0.28 ? 'sleep' : day < 0.5 ? 'pub' : 'work';
      let tgt = n.home;
      if (task === 'work' && n.work) tgt = n.work; else if (task === 'pub' && n.pub) tgt = n.pub;
      e.obj.getWorldPosition(at); const dx = tgt.x - at.x, dz = tgt.z - at.z, d = Math.hypot(dx, dz);
      const talking = Math.hypot(player.x - at.x, player.z - at.z) < 4;
      if (task === 'sleep' && d < 1.2) { e.obj.rotation.z = Math.min(1.5, e.obj.rotation.z + dt * 2); e.obj.position.y = api.groundAt(at.x, at.z) + 0.1; n.sleeping = true; }
      else {
        n.sleeping = false; e.obj.rotation.z *= 0.9;
        if (d > 1 && !talking) { const st = Math.min(d, n.sp * dt); e.obj.position.x += dx / d * st; e.obj.position.z += dz / d * st; e.obj.position.y = api.groundAt(e.obj.position.x, e.obj.position.z); e.obj.rotation.y = Math.atan2(dx, dz); }
      }
      n.task = task;
    }
  };
  // ---------- Frakcje ----------
  const addFac = (id, v) => { fac[id] = Math.max(-10, Math.min(10, (fac[id] || 0) + v)); };
  // ---------- Hodowla ----------
  const farm = { timer: 40, babies: [], produced: 0 };
  const PRODUCT = { chicken: ['egg', '🥚 jajko'], cow: ['milk', '🥛 mleko'], sheep: ['wool', '🧶 wełna'], pig: ['meat', '🥓 mięso'] };
  const breedUpdate = (dt) => {
    farm.timer -= dt; if (farm.timer > 0) return; farm.timer = 45;
    const tamed = [...entries.values()].filter(e => api.inventory().tame.has(e.data.id) && e.logical);
    const by = {}; for (const e of tamed) (by[e.data.type] = by[e.data.type] || []).push(e);
    for (const [t, list] of Object.entries(by)) {
      if (PRODUCT[t] && list.length) { const [item, label] = PRODUCT[t]; api.addItem(item, list.length); farm.produced += list.length; api.showMessage(`${label} ×${list.length} od Twoich zwierząt`, 2.2); }
      if (list.length >= 2 && farm.babies.length < 6 && Math.random() < 0.6) {
        const src = list[0], baby = src.obj.clone(true); baby.scale.multiplyScalar(0.45); src.obj.getWorldPosition(at); baby.position.set(at.x + rnd(-1.5, 1.5), at.y, at.z + rnd(-1.5, 1.5)); scene.add(baby);
        farm.babies.push({ m: baby, t: 0, base: src.obj.scale.clone() }); api.showMessage(`Na świat przyszło młode: ${t}!`, 2.4); api.addScore(10);
      }
    }
  };
  const babiesUpdate = (dt) => { for (const b of farm.babies) { b.t += dt; const k = Math.min(1, 0.45 + b.t / 90); b.m.scale.copy(b.base).multiplyScalar(k); const dx = player.x - b.m.position.x, dz = player.z - b.m.position.z, d = Math.hypot(dx, dz); if (d > 5) { const st = Math.min(d - 4, 2.6 * dt); b.m.position.x += dx / d * st; b.m.position.z += dz / d * st; b.m.rotation.y = Math.atan2(dx, dz); } b.m.position.y = api.groundAt(b.m.position.x, b.m.position.z); } };
  // ---------- Polowanie i tropienie ----------
  const hunt = { deer: null, timer: 25, marks: [], fled: 0 };
  const deerMesh = () => { const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 1.4), mat(0x9a6a3a)); b.position.y = 1.0; const h = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.5), mat(0xa9774a)); h.position.set(0, 1.55, 0.8); g.add(b, h); for (const [x, z] of [[-0.2, -0.5], [0.2, -0.5], [-0.2, 0.5], [0.2, 0.5]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.8, 0.1), mat(0x6b4426)); l.position.set(x, 0.4, z); g.add(l); } for (const s of [-0.12, 0.12]) { const a = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.4, 4), mat(0xd9c9a0)); a.position.set(s, 1.9, 0.8); g.add(a); } return g; };
  const markGeo = new THREE.CircleGeometry(0.18, 8).rotateX(-Math.PI / 2), markMat = new THREE.MeshBasicMaterial({ color: 0x3a2a1c, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const spawnDeer = () => {
    const a = rnd(0, 6.28), r = rnd(55, 90), x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r, m = deerMesh(); m.position.set(x, api.groundAt(x, z), z); scene.add(m);
    hunt.deer = { m, hp: 2, fleeT: 0, vx: 0, vz: 0 };
    // ślady od okolic gracza w stronę jelenia
    const n = Math.floor(r / 3.2); for (let i = 3; i < n; i++) { const k = i / n, px = player.x + (x - player.x) * k + rnd(-0.6, 0.6), pz = player.z + (z - player.z) * k + rnd(-0.6, 0.6); const mk = new THREE.Mesh(markGeo, markMat); mk.position.set(px, api.groundAt(px, pz) + 0.05, pz); mk.rotation.y = rnd(0, 6); group.add(mk); hunt.marks.push(mk); }
    api.showMessage('🦌 Na tropie: szukaj śladów na ziemi. Podkradaj się pod wiatr (Ctrl).', 3.5);
  };
  const kill = () => { const d = hunt.deer; scene.remove(d.m); hunt.deer = null; api.addItem('meat', 2); api.addItem('hide', 1); api.addScore(40); fac.wild += 1; api.showMessage('🦌 Upolowano jelenia: +2 mięso, +skóra', 3); for (const m of hunt.marks) group.remove(m); hunt.marks = []; hunt.timer = 120; };
  const huntUpdate = (dt, s) => {
    if (!hunt.deer) { hunt.timer -= dt; if (hunt.timer <= 0 && !s.driving) spawnDeer(); return; }
    const d = hunt.deer, dx = d.m.position.x - player.x, dz = d.m.position.z - player.z, dist = Math.hypot(dx, dz);
    const speed = Math.hypot(player.vx || 0, player.vz || 0), crouch = api.crouching();
    const noise = (crouch ? 0.35 : speed > 5 ? 1.5 : 1) * (s.wind ? 1 : 1), seen = dist < 22 * noise;
    if (seen && d.fleeT <= 0) { d.fleeT = 3.5; d.vx = dx / dist * 9; d.vz = dz / dist * 9; hunt.fled++; if (hunt.fled === 1) api.showMessage('Jeleń Cię zwietrzył!', 1.6); }
    if (d.fleeT > 0) { d.fleeT -= dt; d.m.position.x += d.vx * dt; d.m.position.z += d.vz * dt; d.m.rotation.y = Math.atan2(d.vx, d.vz); if (d.fleeT <= 0) { d.vx = d.vz = 0; } }
    d.m.position.y = api.groundAt(d.m.position.x, d.m.position.z);
    if (dist > 160) { scene.remove(d.m); hunt.deer = null; for (const m of hunt.marks) group.remove(m); hunt.marks = []; hunt.timer = 60; }
    hunt.marks.forEach(m => { m.material.opacity = 0.55; });
  };
  const strikeAt = (x, z, r, dmg = 1) => { const d = hunt.deer; if (!d) return false; if (Math.hypot(d.m.position.x - x, d.m.position.z - z) < r) { d.hp -= dmg; if (d.hp <= 0) kill(); else { d.fleeT = 4; d.vx = (d.m.position.x - x) * 4; d.vz = (d.m.position.z - z) * 4; api.showMessage('Trafiony! Ucieka…', 1.4); } return true; } return false; };
  // ---------- Działko pojazdu ----------
  const shells = []; let cannonCd = 0, ramCd = 0;
  const glow = new THREE.SphereGeometry(0.3, 8, 6), shellMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
  const vehicleUpdate = (dt, s) => {
    cannonCd -= dt; ramCd -= dt;
    if (s.driving && api.consume('f') && cannonCd <= 0) {
      cannonCd = 0.9; const h = s.heading, m = new THREE.Mesh(glow, shellMat); m.position.set(player.x + Math.sin(h) * 2.8, player.y + 1.1, player.z + Math.cos(h) * 2.8); scene.add(m);
      shells.push({ m, vx: Math.sin(h) * 55, vz: Math.cos(h) * 55, t: 0 }); api.sfx()?.crash?.(0.35); api.showMessage('💥 Ogień!', 0.5);
    }
    for (let k = shells.length - 1; k >= 0; k--) {
      const sh = shells[k]; sh.t += dt; sh.m.position.x += sh.vx * dt; sh.m.position.z += sh.vz * dt; sh.m.position.y = Math.max(api.groundAt(sh.m.position.x, sh.m.position.z) + 0.8, sh.m.position.y - dt * 0.5);
      api.fx()?.burst(sh.m.position.x, sh.m.position.y, sh.m.position.z, 0xff9a2a, 1, 0.8, 0.3, 0, 0.3);
      let end = sh.t > 1.5;
      if (!end) for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(at); if (Math.hypot(at.x - sh.m.position.x, at.z - sh.m.position.z) < 2.2) { api.hurtEnemy(e, 3, '💥'); end = true; break; } }
      if (!end && api.hitArea(sh.m.position.x, sh.m.position.z, 1.8, sh.vx / 55, sh.vz / 55, 2.2) > 0) end = true;
      if (end) { const p = sh.m.position; api.fx()?.burst(p.x, p.y, p.z, 0xffb347, 18, 7, 0.6, 5, 0.3); api.fx()?.ring?.(p.x, p.y, p.z, 0xffb347, 4); api.hitArea(p.x, p.z, 4, 0, 0, 2.2); api.igniteNear?.(p.x, p.z, 3.5); scene.remove(sh.m); shells.splice(k, 1); }
    }
    if (s.driving && Math.abs(s.speed) > 10 && ramCd <= 0) for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(at); if (Math.hypot(at.x - player.x, at.z - player.z) < 3) { ramCd = 0.8; api.hurtEnemy(e, 2, 'Taranowanie!'); break; } }
  };
  // ---------- Skradanie: mnożnik zasięgu wykrycia i stożek widzenia strażników ----------
  const tracked = new Map();
  const killPoll = () => { for (const e of api.chasers) { const was = tracked.get(e); if (was === undefined) tracked.set(e, e.logical); else if (was && !e.logical) { tracked.set(e, false); kills++; const f = factionOf(e.data.id); addFac(f.id, -1); if (f.id === 'rogue') addFac('town', 1); } } };
  const stealthMul = () => { const sp = Math.hypot(player.vx || 0, player.vz || 0); let m = api.crouching() ? 0.5 : sp > 5.5 ? 1.35 : sp < 0.3 ? 0.7 : 1; return m * (0.65 + 0.35 * api.day()); };
  const canSee = (e, dist) => { if (dist < 7 || e.alert > 0) return true; const fx = Math.sin(e.obj.rotation.y), fz = Math.cos(e.obj.rotation.y); e.obj.getWorldPosition(at); const dx = player.x - at.x, dz = player.z - at.z, d = Math.hypot(dx, dz) || 1; return (dx * fx + dz * fz) / d > 0.35; };
  // ---------- Loch ----------
  const dun = { on: false, g: null, ret: null, enemies: [], traps: [], chests: [], boxes: [], cleared: false };
  const DX = 4000, DZ = 4000;
  const buildDungeon = (seed) => {
    const g = new THREE.Group(), y0 = api.groundAt(DX, DZ), r = (() => { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; })();
    const N = 3, cell = 14, rooms = [], wallM = mat(0x4a4650), floorM = mat(0x2c2a30);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(N * cell + 8, 0.4, N * cell + 8), floorM); floor.position.set(DX, y0 - 0.2, DZ); g.add(floor);
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(N * cell + 8, 0.4, N * cell + 8), mat(0x1c1b20)); ceil.position.set(DX, y0 + 5, DZ); g.add(ceil);
    const wall = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 5, d), wallM); m.position.set(x, y0 + 2.5, z); g.add(m); dun.boxes.push({ minX: x - w / 2, maxX: x + w / 2, minY: y0, maxY: y0 + 5, minZ: z - d / 2, maxZ: z + d / 2 }); };
    const o = N * cell / 2 + 2; wall(DX, DZ - o, N * cell + 4, 1); wall(DX, DZ + o, N * cell + 4, 1); wall(DX - o, DZ, 1, N * cell + 4); wall(DX + o, DZ, 1, N * cell + 4);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) rooms.push({ x: DX + (i - 1) * cell, z: DZ + (j - 1) * cell, i, j });
    // wewnętrzne ściany z przejściami
    for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) { const x = DX + (i - 1.5) * cell, z = DZ + (j - 1) * cell; if (r() < 0.55) { wall(x, z - 4.5, 1, 5); wall(x, z + 4.5, 1, 5); } else wall(x, z, 1, cell - 1); }
    for (let j = 1; j < N; j++) for (let i = 0; i < N; i++) { const x = DX + (i - 1) * cell, z = DZ + (j - 1.5) * cell; if (r() < 0.55) { wall(x - 4.5, z, 5, 1); wall(x + 4.5, z, 5, 1); } else wall(x, z, cell - 1, 1); }
    // zawartość: wejście (róg), pułapki, skrzynie, strażnicy, boss w przeciwległym rogu
    const entrance = rooms[0], bossRoom = rooms[rooms.length - 1];
    for (const rm of rooms) {
      const lit = new THREE.PointLight(0xff9a4a, 18, 16, 1.6); lit.position.set(rm.x, y0 + 3.4, rm.z); g.add(lit);
      const torch = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 6), new THREE.MeshBasicMaterial({ color: 0xffa040 })); torch.position.set(rm.x + 2, y0 + 2.2, rm.z + 2); g.add(torch);
      if (rm === entrance) continue;
      if (rm !== bossRoom) {
        for (let k = 0; k < 2; k++) { const sp = new THREE.Group(); for (let q = 0; q < 5; q++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.8, 5), mat(0xbbbbbb)); c.position.set((q % 3 - 1) * 0.5, 0.4, (Math.floor(q / 3) - 0.5) * 0.5); sp.add(c); } sp.position.set(rm.x + (r() - 0.5) * 8, y0 - 0.5, rm.z + (r() - 0.5) * 8); g.add(sp); dun.traps.push({ g: sp, y0: y0 - 0.5, ph: r() * 6, hurtCd: 0 }); }
        if (r() < 0.8) { const ch = new THREE.Mesh(new THREE.BoxGeometry(1, 0.7, 0.7), mat(0xc9a227)); ch.position.set(rm.x + (r() - 0.5) * 6, y0 + 0.35, rm.z - 3); g.add(ch); dun.chests.push({ m: ch, taken: false, gold: 5 + Math.floor(r() * 10), score: 30 }); }
        const gd = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.5, 0.5), mat(0x7a2e2e)); body.position.y = 0.9; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), mat(0xddccaa)); hd.position.y = 1.9; gd.add(body, hd); gd.position.set(rm.x + (r() - 0.5) * 5, y0, rm.z + 3); g.add(gd); dun.enemies.push({ m: gd, hp: 3, hpMax: 3, cd: 0, boss: false, y0 });
      } else {
        const gd = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.8, 1), mat(0x3a2860)); body.position.y = 1.6; const hd = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), mat(0xcfc3e8)); hd.position.y = 3.4; gd.add(body, hd); gd.position.set(rm.x, y0, rm.z); g.add(gd); dun.enemies.push({ m: gd, hp: 8, hpMax: 8, cd: 0, boss: true, y0 });
        const trea = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 1), mat(0xffd34d)); trea.position.set(rm.x + 4, y0 + 0.5, rm.z + 4); trea.visible = false; g.add(trea); dun.treasure = { m: trea, taken: false };
      }
    }
    const exit = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 0.4), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.6 })); exit.position.set(entrance.x - 4, y0 + 1.5, entrance.z - 4); g.add(exit); dun.exit = exit.position.clone();
    dun.start = new THREE.Vector3(entrance.x, y0 + 1, entrance.z); dun.y0 = y0; scene.add(g); dun.g = g;
    for (const b of dun.boxes) api.addCollider({ ...b });
  };
  const caveNear = () => { let best = null, bd = 6; for (const e of entries.values()) if (/^(cave|crypt|mine|tomb|dungeon|tunnel)$/.test(e.data.type) && e.logical) { e.obj.getWorldPosition(at); const d = Math.hypot(at.x - player.x, at.z - player.z); if (d < bd) { bd = d; best = e; } } return best; };
  let prompted = 0;
  const dungeonUpdate = (dt, s) => {
    if (!dun.on) {
      const c = !s.driving && caveNear();
      if (c) { prompted -= dt; if (prompted <= 0) { prompted = 6; api.showMessage('🕳 O: wejdź do lochu', 2.2); } }
      if (c && api.consume('o')) { if (!dun.g) buildDungeon(hashS(api.projectName)); dun.ret = { x: player.x, y: player.y, z: player.z }; dun.on = true; api.teleport(dun.start.x, dun.start.z); player.y = dun.start.y; api.showMessage('Loch: pokonaj strażników i bossa. F to atak.', 3); }
      return;
    }
    // w lochu
    for (const t of dun.traps) { t.ph += dt * 1.8; const up = Math.max(0, Math.sin(t.ph)); t.g.position.y = t.y0 + up * 0.7; t.hurtCd -= dt; if (up > 0.6 && t.hurtCd <= 0 && Math.hypot(player.x - t.g.position.x, player.z - t.g.position.z) < 1.1 && player.y < dun.y0 + 1.4) { t.hurtCd = 1.5; api.hurt('Kolce!'); } }
    for (const c of dun.chests) if (!c.taken && Math.hypot(player.x - c.m.position.x, player.z - c.m.position.z) < 1.6) { c.taken = true; c.m.visible = false; api.addGold(c.gold); api.addScore(c.score); api.showMessage(`📦 Skrzynia: +${c.gold} zł`, 2); }
    for (const e of dun.enemies) {
      if (e.hp <= 0) continue; const dx = player.x - e.m.position.x, dz = player.z - e.m.position.z, d = Math.hypot(dx, dz); e.cd -= dt;
      if (d < (e.boss ? 20 : 12) && d > 1.3) { const sp = e.boss ? 2.6 : 2.2; e.m.position.x += dx / d * sp * dt; e.m.position.z += dz / d * sp * dt; e.m.rotation.y = Math.atan2(dx, dz); }
      if (d < (e.boss ? 2.2 : 1.6) && e.cd <= 0) { e.cd = 1.4; api.hurt(e.boss ? 'Boss lochu' : 'Strażnik lochu'); }
    }
    if (dun.treasure && !dun.treasure.taken && dun.enemies.every(e => e.hp <= 0 || !e.boss)) { dun.treasure.m.visible = true; if (Math.hypot(player.x - dun.treasure.m.position.x, player.z - dun.treasure.m.position.z) < 2) { dun.treasure.taken = true; dun.treasure.m.visible = false; api.addGold(60); api.addScore(150); api.showMessage('👑 Skarb lochu: +60 zł, +150 pkt!', 3.5); dun.cleared = true; } }
    if (dun.exit && Math.hypot(player.x - dun.exit.x, player.z - dun.exit.z) < 2) { dun.on = false; api.teleport(dun.ret.x, dun.ret.z); player.y = dun.ret.y; api.showMessage('Wychodzisz z lochu.', 2); }
  };
  const swing = (x, z, fx, fz, big) => { // atak wręcz w lochu i polowaniu
    strikeAt(x + fx * 1.8, z + fz * 1.8, 2.6, big ? 2 : 1);
    if (!dun.on) return;
    for (const e of dun.enemies) { if (e.hp <= 0) continue; const dx = e.m.position.x - x, dz = e.m.position.z - z, d = Math.hypot(dx, dz); if (d < (big ? 4.3 : 3.2) && (dx * fx + dz * fz) / (d || 1) > 0.1) { e.hp -= big ? 2 : 1; e.m.position.x += dx / (d || 1) * 1; e.m.position.z += dz / (d || 1) * 1; if (e.hp <= 0) { e.m.visible = false; api.addScore(e.boss ? 100 : 25); api.showMessage(e.boss ? '👑 Boss pokonany!' : 'Strażnik pokonany', 2); kills++; } else api.showMessage(`${'♥'.repeat(e.hp)}${'♡'.repeat(e.hpMax - e.hp)}`, 0.8); } }
  };
  // ---------- Osada i handel (panel P) ----------
  const town = { huts: 0, pop: 0, morale: 70, food: 0, tick: 30, income: 0 };
  const towns = []; { const cells = new Map(); for (const e of entries.values()) if (/^(house|hut|shop|cafe|apartment|school|church)$/.test(e.data.type)) { e.obj.getWorldPosition(at); const k = `${Math.floor(at.x / 45)}:${Math.floor(at.z / 45)}`; const c = cells.get(k) || { x: 0, z: 0, n: 0 }; c.x += at.x; c.z += at.z; c.n++; cells.set(k, c); } for (const c of cells.values()) if (c.n >= 3) towns.push({ x: c.x / c.n, z: c.z / c.n, n: c.n }); }
  const TNAMES = ['Stary Młyn', 'Zielona Brama', 'Kamienny Most', 'Rybnik', 'Wrzosowo', 'Górna Wieś', 'Dolina', 'Port Księżyca'];
  towns.forEach((t, i) => { t.name = TNAMES[(hashS(api.projectName) + i) % TNAMES.length]; });
  const cargo = {}; let tradeRound = 0, tradeT = 120;
  const townUpdate = (dt) => {
    tradeT -= dt; if (tradeT <= 0) { tradeT = 120; tradeRound++; }
    town.tick -= dt; if (town.tick > 0) return; town.tick = 30;
    if (town.huts > 0) { const eat = town.pop; if (api.res.crop >= eat) { api.res.crop -= eat; town.morale = Math.min(100, town.morale + 2); } else { town.morale = Math.max(0, town.morale - 8); if (town.morale <= 10 && town.pop > 0) { town.pop--; api.showMessage('Mieszkaniec opuścił osadę (głód)', 2.4); } } const inc = Math.round(town.pop * (0.5 + town.morale / 100)); if (inc) { api.addGold(inc); town.income = inc; } }
  };
  const nearTown = () => { let best = null, bd = 70; for (let i = 0; i < towns.length; i++) { const d = Math.hypot(towns[i].x - player.x, towns[i].z - player.z); if (d < bd) { bd = d; best = { t: towns[i], i }; } } return best; };
  const addHut = () => { town.huts++; town.pop += 2; api.showMessage('🏠 Nowa chata: +2 mieszkańców', 2.4); };
  const trade = (act, good) => {
    const nt = nearTown(); if (!nt) return api.showMessage('Jesteś poza miastem', 1.6);
    const p = townPrice(nt.i, good, tradeRound);
    if (act === 'buy') { if (api.getGold() < p) return api.showMessage('Brakuje złota', 1.4); api.addGold(-p); cargo[good] = (cargo[good] || 0) + 1; }
    else { if (!(cargo[good] > 0)) return api.showMessage('Nie masz tego towaru', 1.4); cargo[good]--; api.addGold(p); api.addScore(2); if (Math.random() < 0.1) addFac('town', 1); }
  };
  return {
    fac, addFac, addHut, trade, cargo, towns, town, nearTown, strikeAt, swing, stealthMul, canSee, stats: () => ({ npcs: npcs.length, towns: towns.length, fac: { ...fac }, babies: farm.babies.length, dungeon: dun.on }),
    tradeRound: () => tradeRound, kills: () => kills, countKill: () => { kills++; }, inDungeon: () => dun.on,
    update(dt, day, s = {}) { killPoll(); npcUpdate(dt, day); breedUpdate(dt); babiesUpdate(dt); huntUpdate(dt, s); vehicleUpdate(dt, s); dungeonUpdate(dt, s); townUpdate(dt); },
    dispose() { scene.remove(group); if (dun.g) scene.remove(dun.g); for (const b of farm.babies) scene.remove(b.m); for (const s of shells) scene.remove(s.m); if (hunt.deer) scene.remove(hunt.deer.m); }
  };
}
