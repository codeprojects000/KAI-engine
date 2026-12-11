// Świat i rozgrywka 1.12: ruch uliczny, wydarzenia, umiejętności (K), mapa (M), zniszczenia, latarka (H), kamera filmowa (Y),
// dostrajanie trudności, zapisy (F6), kompan Kai z komentarzami.
import * as THREE from 'three';
import { buildObject } from './builders.js';
import { createObject } from '../shared/project.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const DESTRUCT = new Set(['fence', 'bench', 'billboard', 'hay', 'marketstall', 'kiosk', 'newsstand', 'hotdogstand', 'phonebooth', 'busstop', 'vending', 'crate', 'barrier', 'haycart', 'sign', 'signpost', 'mailbox', 'trafficlight', 'lamp', 'lamppost2']);
const TRAFFIC = ['car', 'taxi', 'suv', 'van', 'pickup', 'sportcar'];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function createWorldplay(api) {
  const { hud, scene, player, entries, settings, gs } = api;
  const roads = [...entries.values()].filter(e => e.data.type === 'road');
  const city = !!api.vehicleState && roads.length > 1;
  const slotKey = (n) => `kai-engine.save.${(api.projectName || 'gra').replace(/\W+/g, '_')}.${n}`;

  const build = (type, x, z) => { const o = buildObject(createObject(type), api.ctx); o.position.set(x, api.groundAt(x, z), z); scene.add(o); return o; };

  // ---------- Kompan Kai ----------
  const bubble = document.createElement('div'); bubble.className = 'kai-bubble'; bubble.hidden = true; hud.appendChild(bubble);
  let bubbleT = 0; const cool = {};
  const speak = (text) => {
    try { if (localStorage.getItem('kai-engine.kai-voice') !== '1' || !('speechSynthesis' in window)) return; window.speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'pl-PL'; window.speechSynthesis.speak(u); } catch (_) {}
  };
  const say = (key, text, gap = 25) => {
    const now = api.elapsed();
    if (cool[key] !== undefined && now - cool[key] < gap) return;
    cool[key] = now; bubble.textContent = '🤖 Kai: ' + text; bubble.hidden = false; bubbleT = 4.2; speak(text);
  };
  const LINES = {
    crash: ['Au! Tak się nie parkuje.', 'Spokojnie, auto jeszcze żyje. Prawie.', 'Warsztat naprawi wszystko za parę punktów.'],
    lowhp: ['Auto dymi. Szukaj garażu albo stacji!', 'Jeszcze jedno uderzenie i silnik padnie.'],
    wanted: ['Policja za tobą! Zgub ich w bocznych uliczkach.', 'Radiowozy na ogonie. Dodaj gazu!'],
    night: ['Zrobiło się ciemno. Włącz latarkę klawiszem H.', 'Noc. Uważaj na pobocze.'],
    coin: ['Ładna seria!', 'Tak trzymaj, punkty lecą.'],
    swim: ['Woda! Pływanie jest wolniejsze niż jazda.'],
    event: ['Coś się dzieje w mieście. Zajrzyj na mapę (M).']
  };
  const pick = (k) => LINES[k][Math.floor(Math.random() * LINES[k].length)];

  // ---------- Ruch uliczny ----------
  const cars = [];
  let phase = 0;
  const spawnCar = () => {
    const r = roads[Math.floor(Math.random() * roads.length)];
    const len = (r.data.scale?.[2] || 20), a = (r.data.rotation?.[1] || 0) * Math.PI / 180, w = (r.data.scale?.[0] || 6) / 4;
    const t = rnd(-len / 2 + 4, len / 2 - 4), dir = Math.random() < 0.5 ? 1 : -1;
    const dx = Math.sin(a), dz = Math.cos(a), nx = Math.cos(a), nz = -Math.sin(a);
    const x = r.data.position[0] + dx * t + nx * w * dir, z = r.data.position[2] + dz * t + nz * w * dir;
    let obj; try { obj = build(TRAFFIC[Math.floor(Math.random() * TRAFFIC.length)], x, z); } catch (_) { return; }
    obj.rotation.y = dir > 0 ? a : a + Math.PI;
    cars.push({ obj, r, t, dir, a, w, len, v: 0, top: rnd(7, 12), axis: Math.abs(Math.round(a / (Math.PI / 2))) % 2 });
  };
  const trafficUpdate = (dt, driving) => {
    if (!city) return;
    while (cars.length < 7) spawnCar();
    phase = (phase + dt) % 16;
    const green = phase < 8 ? 0 : 1; // oś 0 jedzie przez 8 s, potem oś 1
    for (const c of cars) {
      const p = c.obj.position;
      const sx = Math.sin(c.obj.rotation.y), sz = Math.cos(c.obj.rotation.y);
      let blocked = c.axis !== green && Math.abs(c.t) > c.len / 2 - 14 && Math.abs(c.t) < c.len / 2 - 6 && (c.t * c.dir > 0);
      const px = api.player.x - p.x, pz = api.player.z - p.z, pd = Math.hypot(px, pz);
      if (pd < 9 && (px * sx + pz * sz) / (pd || 1) > 0.5) blocked = true;
      for (const o of cars) if (o !== c) { const ox = o.obj.position.x - p.x, oz = o.obj.position.z - p.z, od = Math.hypot(ox, oz); if (od < 7 && (ox * sx + oz * sz) / (od || 1) > 0.7) { blocked = true; break; } }
      c.v += ((blocked ? 0 : c.top) - c.v) * Math.min(1, dt * (blocked ? 3 : 1));
      c.t += c.dir * c.v * dt;
      if (Math.abs(c.t) > c.len / 2 - 2) { c.dir *= -1; c.obj.rotation.y += Math.PI; c.t = Math.sign(c.t) * (c.len / 2 - 2); }
      const dx = Math.sin(c.a), dz = Math.cos(c.a), nx = Math.cos(c.a), nz = -Math.sin(c.a);
      p.x = c.r.data.position[0] + dx * c.t + nx * c.w * c.dir; p.z = c.r.data.position[2] + dz * c.t + nz * c.w * c.dir; p.y = api.groundAt(p.x, p.z);
      if (driving && pd < 3.3 && Math.abs(api.speed()) > 4 && !c.hit) { c.hit = 1.5; api.crash(Math.abs(api.speed()), 'Zderzenie z autem!'); }
      if (c.hit) c.hit -= dt;
      if (pd > 160) { scene.remove(c.obj); cars.splice(cars.indexOf(c), 1); }
    }
  };

  // ---------- Wydarzenia ----------
  let evT = 100, ev = null;
  const mkRing = (x, z, color) => { const m = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.25, 8, 28), new THREE.MeshBasicMaterial({ color })); m.rotation.x = Math.PI / 2; m.position.set(x, api.groundAt(x, z) + 1.2, z); scene.add(m); return m; };
  const startEvent = () => {
    const kind = Math.random() < 0.5 ? 'gold' : 'race';
    if (kind === 'gold') {
      const pts = []; for (let i = 0; i < 10; i++) { const a = Math.random() * 6.283, d = rnd(8, 38); const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), new THREE.MeshBasicMaterial({ color: 0xffd23f })); m.position.set(api.player.x + Math.cos(a) * d, api.groundAt(api.player.x + Math.cos(a) * d, api.player.z + Math.sin(a) * d) + 1.1, api.player.z + Math.sin(a) * d); scene.add(m); pts.push(m); }
      ev = { kind, pts, t: 50 }; api.showMessage('Festyn złota! Zbierz błyskotki w 50 sekund.', 3.5);
    } else {
      const a = Math.random() * 6.283, x = api.player.x + Math.cos(a) * 110, z = api.player.z + Math.sin(a) * 110;
      ev = { kind, ring: mkRing(x, z, 0x7af0ff), x, z, t: 45 }; api.showMessage('Wyścig z czasem! Dojedź do niebieskiego pierścienia w 45 s.', 3.5);
    }
    say('event', pick('event'), 5);
  };
  const eventUpdate = (dt) => {
    evT -= dt; if (!ev && evT <= 0) { startEvent(); evT = rnd(150, 240); }
    if (!ev) return;
    ev.t -= dt;
    if (ev.kind === 'gold') {
      for (const m of ev.pts) { m.rotation.y += dt * 2; if (m.visible && Math.hypot(m.position.x - api.player.x, m.position.z - api.player.z) < 2) { m.visible = false; api.addScore(10); api.sfx()?.hit(); } }
      if (ev.pts.every(m => !m.visible)) { api.addScore(40); api.showMessage('Wszystko zebrane! Bonus +40', 2.5); ev.t = 0; }
      if (ev.t <= 0) { ev.pts.forEach(m => scene.remove(m)); ev = null; }
    } else {
      ev.ring.rotation.z += dt;
      if (Math.hypot(ev.x - api.player.x, ev.z - api.player.z) < 4) { api.addScore(80); api.showMessage('Wyścig wygrany! +80', 2.6); scene.remove(ev.ring); ev = null; }
      else if (ev.t <= 0) { api.showMessage('Czas minął. Może następnym razem.', 2); scene.remove(ev.ring); ev = null; }
    }
  };

  // ---------- Umiejętności ----------
  const sk = { xp: 0, lvl: 0, pts: 0, speed: 0, jump: 0, tough: 0, nitro: 0 };
  const skillNeed = () => 120 + sk.lvl * 80;
  const skillPanel = document.createElement('div'); skillPanel.className = 'kai-sys'; skillPanel.hidden = true; hud.appendChild(skillPanel);
  const renderSkills = () => {
    const rows = [['speed', '🏃 Szybkość', '+6% biegu i jazdy'], ['jump', '🦘 Skok', '+6% wysokości'], ['tough', '🛡 Wytrzymałość', 'auto +15 HP po naprawie'], ['nitro', '⚡ Nitro', 'szybsze ładowanie']];
    skillPanel.innerHTML = `<div class="sys-box"><button type="button" class="sys-x" data-k="x">×</button><h3>🌟 Umiejętności</h3><p class="sys-dim">Poziom ${sk.lvl} · XP ${Math.floor(sk.xp)}/${skillNeed()} · Punkty: <b>${sk.pts}</b></p>${rows.map(([id, n, h]) => `<div class="sys-row"><span>${n} ${sk[id]} <small class="sys-dim">${h}</small></span><button type="button" data-sk="${id}" ${sk.pts ? '' : 'disabled'}>+1</button></div>`).join('')}</div>`;
  };
  skillPanel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.k === 'x') { skillPanel.hidden = true; return; }
    const id = b.dataset.sk; if (!id || !sk.pts) return;
    sk.pts--; sk[id]++;
    if (id === 'speed') { gs.speedMul = (Number(gs.speedMul) || 1) * 1.06; if (api.vehicle) api.vehicle.comps.vehicle.maxSpeed *= 1.06; }
    if (id === 'jump') gs.jumpMul = (Number(gs.jumpMul) || 1) * 1.06;
    renderSkills();
  });
  let lastScore = api.getScore();

  // ---------- Mapa (M) ----------
  const mapEl = document.createElement('div'); mapEl.className = 'kai-sys kai-map'; mapEl.hidden = true;
  mapEl.innerHTML = '<div class="sys-box map-box"><button type="button" class="sys-x" data-m="x">×</button><h3>🗺 Mapa świata</h3><p class="sys-dim">Kliknij, by postawić znacznik. Podwójne kliknięcie: szybka podróż za 20 pkt.</p><canvas width="560" height="560"></canvas></div>';
  hud.appendChild(mapEl);
  const mcv = mapEl.querySelector('canvas'), mg = mcv.getContext('2d');
  let wp = null, mapOpen = false, mapB = null;
  const bounds = () => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const e of entries.values()) { const p = e.data.position; if (Math.abs(p[0]) > 2500) continue; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]); } const pad = 12, s = Math.max(x1 - x0, z1 - z0, 40) / 2 + pad, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; return { cx, cz, s }; };
  const drawMap = () => {
    mapB = bounds(); const { cx, cz, s } = mapB, S = 560;
    const tx = (x) => (x - cx) / s * S / 2 + S / 2, tz = (z) => (z - cz) / s * S / 2 + S / 2;
    mg.fillStyle = '#0b1226'; mg.fillRect(0, 0, S, S);
    for (const e of entries.values()) {
      const p = e.data.position, t = e.data.type; if (Math.abs(p[0]) > 2500) continue;
      if (t === 'road') { mg.fillStyle = '#4a4f5c'; mg.save(); mg.translate(tx(p[0]), tz(p[2])); mg.rotate(-(e.data.rotation?.[1] || 0) * Math.PI / 180); mg.fillRect(-(e.data.scale?.[0] || 6) / s * S / 4, -(e.data.scale?.[2] || 20) / s * S / 4, (e.data.scale?.[0] || 6) / s * S / 2, (e.data.scale?.[2] || 20) / s * S / 2); mg.restore(); }
      else if (['house', 'shop', 'apartment', 'cafe', 'school', 'warehouse', 'church'].includes(t)) { mg.fillStyle = '#8a6a55'; mg.fillRect(tx(p[0]) - 2, tz(p[2]) - 2, 4, 4); }
      else if (['water', 'pond', 'lake'].includes(t)) { mg.fillStyle = '#2f86c0'; mg.fillRect(tx(p[0]) - 4, tz(p[2]) - 4, 8, 8); }
      else if (['tree', 'pine', 'oak'].includes(t)) { mg.fillStyle = '#2f7a3a'; mg.fillRect(tx(p[0]) - 1, tz(p[2]) - 1, 2, 2); }
      else if (t === 'goal' || t === 'checkpoint') { mg.fillStyle = '#ffd23f'; mg.beginPath(); mg.arc(tx(p[0]), tz(p[2]), 5, 0, 6.283); mg.fill(); }
      else if (['garage', 'gasstation'].includes(t)) { mg.fillStyle = '#5fe0a0'; mg.fillRect(tx(p[0]) - 3, tz(p[2]) - 3, 6, 6); }
    }
    if (ev) { const ex = ev.kind === 'race' ? ev.x : ev.pts.find(m => m.visible)?.position.x, ez = ev.kind === 'race' ? ev.z : ev.pts.find(m => m.visible)?.position.z; if (ex !== undefined) { mg.strokeStyle = '#7af0ff'; mg.lineWidth = 2; mg.beginPath(); mg.arc(tx(ex), tz(ez), 8, 0, 6.283); mg.stroke(); } }
    if (wp) { mg.strokeStyle = '#f0abfc'; mg.lineWidth = 2; mg.beginPath(); mg.moveTo(tx(wp.x) - 6, tz(wp.z) - 6); mg.lineTo(tx(wp.x) + 6, tz(wp.z) + 6); mg.moveTo(tx(wp.x) + 6, tz(wp.z) - 6); mg.lineTo(tx(wp.x) - 6, tz(wp.z) + 6); mg.stroke(); }
    mg.fillStyle = '#fff'; mg.beginPath(); mg.arc(tx(player.x), tz(player.z), 5, 0, 6.283); mg.fill();
  };
  const mapPos = (ev2) => { const r = mcv.getBoundingClientRect(); const px = (ev2.clientX - r.left) / r.width, pz = (ev2.clientY - r.top) / r.height; return { x: mapB.cx + (px - 0.5) * 2 * mapB.s, z: mapB.cz + (pz - 0.5) * 2 * mapB.s }; };
  mcv.addEventListener('click', (e) => { if (!mapB) return; wp = mapPos(e); drawMap(); });
  mcv.addEventListener('dblclick', (e) => { if (!mapB || api.getScore() < 20 || api.inside()) return; const q = mapPos(e); api.addScore(-20); api.teleport(q.x, q.z); wp = null; mapEl.hidden = true; mapOpen = false; api.showMessage('Szybka podróż: -20 pkt', 1.8); });
  mapEl.addEventListener('click', (e) => { if (e.target.closest('[data-m="x"]')) { mapEl.hidden = true; mapOpen = false; } });
  const wpBar = document.createElement('div'); wpBar.className = 'kai-wp'; wpBar.hidden = true; hud.appendChild(wpBar);

  // ---------- Latarka (H) ----------
  const torch = new THREE.SpotLight(0xfff2cc, 0, 40, 0.5, 0.5, 1.2); torch.target.position.set(0, 0, 5); scene.add(torch, torch.target);
  let torchOn = false, battery = 100;
  const batBar = document.createElement('div'); batBar.className = 'kai-hunger kai-bat'; batBar.innerHTML = '<span>🔦 BATERIA</span><i></i>'; batBar.hidden = true; hud.appendChild(batBar);

  // ---------- Kamera filmowa (Y) ----------
  let cine = 0;

  // ---------- Dostrajanie trudności ----------
  let hurts = [], tuneT = 60;
  const tune = (dt) => {
    tuneT -= dt; if (tuneT > 0) return; tuneT = 60;
    const now = api.elapsed(); hurts = hurts.filter(t => now - t < 120);
    const base = Number(gs.enemySpeedMul) || 1;
    if (hurts.length >= 3 && base > 0.65) { gs.enemySpeedMul = base * 0.9; say('tune', 'Dostroiłem trudność: wrogowie zwolnili.', 60); }
    else if (hurts.length === 0 && now > 120 && base < 1.5) { gs.enemySpeedMul = base * 1.06; say('tune', 'Idzie ci świetnie, więc podkręciłem trudność.', 60); }
  };

  // ---------- Zapisy (F6) ----------
  const savePanel = document.createElement('div'); savePanel.className = 'kai-sys'; savePanel.hidden = true; hud.appendChild(savePanel);
  const snap = () => ({ t: Date.now(), score: api.getScore(), x: player.x, z: player.z, inv: api.inventory.items, gold: api.inventory.gold, sk: { ...sk }, hp: api.carHp(), elapsed: Math.round(api.elapsed()) });
  const renderSaves = () => {
    const rows = [1, 2, 3].map(n => { let d = null; try { d = JSON.parse(localStorage.getItem(slotKey(n)) || 'null'); } catch (_) {} return `<div class="sys-row"><span>Miejsce ${n}${n === 1 ? ' (autozapis)' : ''}: ${d ? `${d.score} pkt · ${d.elapsed} s · ${new Date(d.t).toLocaleTimeString('pl-PL')}` : 'puste'}</span><span><button type="button" data-save="${n}">Zapisz</button> <button type="button" data-load="${n}" ${d ? '' : 'disabled'}>Kontynuuj</button></span></div>`; }).join('');
    savePanel.innerHTML = `<div class="sys-box"><button type="button" class="sys-x" data-sv="x">×</button><h3>💾 Zapis gry</h3>${rows}</div>`;
  };
  savePanel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sv === 'x') { savePanel.hidden = true; return; }
    if (b.dataset.save) { try { localStorage.setItem(slotKey(b.dataset.save), JSON.stringify(snap())); api.showMessage('Gra zapisana', 1.6); } catch (_) {} renderSaves(); }
    if (b.dataset.load) {
      try {
        const d = JSON.parse(localStorage.getItem(slotKey(b.dataset.load)));
        api.addScore(d.score - api.getScore()); api.teleport(d.x, d.z);
        Object.assign(api.inventory.items, d.inv || {}); api.inventory.gold = d.gold || 0; Object.assign(sk, d.sk || {}); renderSkills();
        api.showMessage('Wczytano zapis', 1.8); savePanel.hidden = true;
      } catch (_) {}
    }
  });
  let autoT = 40;

  return {
    say: (k, text) => say(k, text ?? pick(k)),
    commentOn(kind) { if (LINES[kind]) say(kind, pick(kind), kind === 'crash' ? 18 : 40); },
    noteHurt() { hurts.push(api.elapsed()); },
    smash(body, spd, heading) {
      const fx = Math.sin(heading), fz = Math.cos(heading); let n = 0;
      for (const e of entries.values()) {
        if (!DESTRUCT.has(e.data.type) || !e.logical || !e.obj.visible || e.smashed) continue;
        e.obj.getWorldPosition(api.tmp);
        const dx = api.tmp.x - body.x, dz = api.tmp.z - body.z, d = Math.hypot(dx, dz);
        if (d < 5 && (dx * fx + dz * fz) / (d || 1) > 0.2 && spd > 6) {
          e.smashed = true; e.logical = false; e.obj.visible = false;
          if (e.collider) { api.removeCollider(e.collider); e.collider = null; }
          api.burst(api.tmp.x, api.tmp.y + 0.8, api.tmp.z, e.data.color || '#a77b4b', 14, 6, 0.9, 12, 0.35);
          api.addScore(10); n++;
        }
      }
      if (n) api.showMessage(`Zniszczono ${n} obiekt(y)! +${n * 10}`, 1.6);
    },
    update(dt, st) {
      if (bubbleT > 0) { bubbleT -= dt; if (bubbleT <= 0) bubble.hidden = true; }
      trafficUpdate(dt, st.driving);
      eventUpdate(dt);
      tune(dt);
      // XP z punktów
      const sc = api.getScore(); if (sc > lastScore) { sk.xp += (sc - lastScore) * 0.9; while (sk.xp >= skillNeed()) { sk.xp -= skillNeed(); sk.lvl++; sk.pts++; api.showMessage(`Poziom ${sk.lvl}! Punkt umiejętności (K)`, 2.6); } } lastScore = sc;
      if (api.consume('k')) { renderSkills(); skillPanel.hidden = !skillPanel.hidden; }
      if (api.consume('m')) { mapOpen = !mapOpen; mapEl.hidden = !mapOpen; if (mapOpen) drawMap(); }
      if (mapOpen) drawMap();
      if (api.consume('f6')) { renderSaves(); savePanel.hidden = !savePanel.hidden; }
      if (api.consume('y')) { cine = (cine + 1) % 4; api.showMessage(['Kamera zwykła', 'Kamera filmowa: z boku', 'Kamera filmowa: nisko z przodu', 'Kamera filmowa: z lotu ptaka'][cine], 1.5); }
      // znacznik celu
      if (wp) { const d = Math.hypot(wp.x - player.x, wp.z - player.z); wpBar.hidden = false; const ang = Math.atan2(wp.x - player.x, wp.z - player.z); wpBar.textContent = `📍 ${Math.round(d)} m`; wpBar.dataset.a = ang; if (d < 6) { wp = null; wpBar.hidden = true; api.showMessage('Dotarłeś do znacznika', 1.6); } }
      // latarka
      if (api.consume('h')) torchOn = !torchOn;
      if (torchOn && battery > 0) battery = Math.max(0, battery - dt * 2.5); else battery = Math.min(100, battery + dt * (torchOn ? 0 : 4));
      const lit = torchOn && battery > 0;
      torch.intensity = lit ? 120 : 0; batBar.hidden = !torchOn && battery >= 100; batBar.querySelector('i').style.width = battery + '%';
      if (lit) { const [fx, fz] = api.facing(); torch.position.set(player.x, player.y + 1.5, player.z); torch.target.position.set(player.x + fx * 8, player.y + 0.5, player.z + fz * 8); }
      if (battery <= 0 && torchOn) { torchOn = false; api.showMessage('Bateria latarki rozładowana', 1.8); }
      // komentarze kompana
      if (st.day < 0.3) say('night', pick('night'), 120);
      if (api.carHp() < 40 && st.driving) say('lowhp', pick('lowhp'), 40);
      if (api.wanted() > 0) say('wanted', pick('wanted'), 45);
      if (api.swimming()) say('swim', pick('swim'), 120);
      autoT -= dt; if (autoT <= 0) { autoT = 40; try { localStorage.setItem(slotKey(1), JSON.stringify(snap())); } catch (_) {} }
    },
    camera(camera, dt) {
      if (!cine) return;
      const t = api.elapsed(), h = api.heading();
      const p = player;
      if (cine === 1) { camera.position.set(p.x + Math.cos(h) * 9, p.y + 2.2, p.z - Math.sin(h) * 9); camera.lookAt(p.x + Math.sin(h) * 4, p.y + 1, p.z + Math.cos(h) * 4); }
      else if (cine === 2) { camera.position.set(p.x + Math.sin(h) * 7, p.y + 0.9, p.z + Math.cos(h) * 7); camera.lookAt(p.x, p.y + 1, p.z); }
      else { camera.position.set(p.x + Math.cos(t * 0.3) * 12, p.y + 22, p.z + Math.sin(t * 0.3) * 12); camera.lookAt(p.x, p.y, p.z); }
    },
    dispose() { for (const c of cars) scene.remove(c.obj); bubble.remove(); skillPanel.remove(); mapEl.remove(); savePanel.remove(); wpBar.remove(); batBar.remove(); scene.remove(torch, torch.target); }
  };
}
