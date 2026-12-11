// Rozgrywka 1.15: surowce (T), panel budowy/craftingu/farmy (U), koń (E przy koniu), towarzysz (N), scenki filmowe (pasy + napisy + filtr obrazu).
import * as THREE from 'three';

const TREES = new Set(['tree', 'pine', 'oak', 'birch', 'palm', 'willow', 'cypress', 'baobab']);
const ROCKS = new Set(['rock', 'boulder', 'stone']);
const esc = (s) => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
export const RECIPES = [
  { id: 'arrows', name: 'Strzały ×5', icon: '🏹', cost: { wood: 1, stone: 1 }, give: { arrow: 5 } },
  { id: 'wall', name: 'Mur', icon: '🧱', cost: { wood: 3 }, build: 'wall' },
  { id: 'tower', name: 'Wieża strzelnicza', icon: '🗼', cost: { wood: 5, stone: 3 }, build: 'tower' },
  { id: 'trap', name: 'Pułapka', icon: '🪤', cost: { wood: 2, stone: 1 }, build: 'trap' },
  { id: 'bed', name: 'Grządka', icon: '🌱', cost: { wood: 2 }, build: 'plot' },
  { id: 'hut', name: 'Chata osadników (+2 mieszkańców)', icon: '🏠', cost: { wood: 8, stone: 4 }, build: 'hut' },
  { id: 'campfire', name: 'Ognisko (leczy)', icon: '🔥', cost: { wood: 3, stone: 2 }, build: 'fire' }
];
export function createExtra15(api) {
  const { scene, player, entries, hud, settings } = api;
  const st = settings.game15 || {};
  const res = { wood: 0, stone: 0, seed: 3, crop: 0 };
  const used = new Map(); // ile razy zebrano z obiektu
  const built = [], companion = { mesh: null, on: false, atk: 0, heal: 0 };
  let panel = null, mounted = null, mountSpeed = 0, noteT = 0, cutT = 0, bars = null, cap = null;
  const mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
  const near = (pred, r) => { let best = null, bd = r; for (const e of entries.values()) { if (!pred(e)) continue; e.obj.getWorldPosition(api.tmp); const d = Math.hypot(api.tmp.x - player.x, api.tmp.z - player.z); if (d < bd) { bd = d; best = e; } } return best; };
  const toast = (m) => api.showMessage(m, 1.6);
  // ---------- Pasek surowców ----------
  const bar = document.createElement('div'); bar.className = 'kai-res'; bar.style.cssText = 'position:absolute;left:12px;bottom:70px;font:600 13px system-ui;color:#fff;background:rgba(10,16,30,.55);padding:4px 10px;border-radius:8px;pointer-events:none;display:none';
  hud.appendChild(bar);
  const paint = () => { bar.style.display = (res.wood + res.stone + res.crop) || built.length ? 'block' : 'none'; bar.textContent = `🪵 ${res.wood}  🪨 ${res.stone}  🌱 ${res.seed}  🌾 ${res.crop}`; };
  // ---------- Zbieranie ----------
  function gather() {
    const e = near(x => TREES.has(x.data.type) || ROCKS.has(x.data.type), 3.5);
    if (!e) return false;
    const n = used.get(e.data.id) || 0, tree = TREES.has(e.data.type);
    if (n >= 4) { toast('Nic tu już nie zostało'); return true; }
    used.set(e.data.id, n + 1); res[tree ? 'wood' : 'stone'] += 1 + (Math.random() < 0.3 ? 1 : 0);
    if (tree && Math.random() < 0.25) res.seed++;
    api.sfx()?.hit(); api.fx()?.burst(e.obj.position.x, e.obj.position.y + 1.2, e.obj.position.z, tree ? 0x8a5a2b : 0x999999, 6, 3, 0.4, 7, 0.14);
    toast(tree ? '🪵 +drewno' : '🪨 +kamień'); paint(); return true;
  }
  // ---------- Budowanie ----------
  function place(kind) {
    const [fx, fz] = api.facing(), x = player.x + fx * 3, z = player.z + fz * 3, y = api.groundAt(x, z), g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = Math.atan2(fx, fz);
    const o = { kind, g, x, z, y, cd: 0, stage: 0, t: 0 };
    if (kind === 'wall') { const m = new THREE.Mesh(new THREE.BoxGeometry(4, 2.2, 0.6), mat(0x8b6b3e)); m.position.y = 1.1; g.add(m); api.addCollider({ minX: x - 2.1, maxX: x + 2.1, minY: y, maxY: y + 2.2, minZ: z - 2.1, maxZ: z + 2.1 }); }
    if (kind === 'tower') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 4, 8), mat(0x7a5c34)); b.position.y = 2; const t = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 8), mat(0xa33b2f)); t.position.y = 4.6; g.add(b, t); api.addCollider({ minX: x - 1.1, maxX: x + 1.1, minY: y, maxY: y + 4.5, minZ: z - 1.1, maxZ: z + 1.1 }); }
    if (kind === 'trap') { for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 5), mat(0xbbbbbb)); c.position.set(Math.cos(i) * 0.5, 0.2, Math.sin(i) * 0.5); g.add(c); } }
    if (kind === 'plot') { const m = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.25, 2.4), mat(0x5b3a1e)); m.position.y = 0.12; g.add(m); o.crop = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.2, 6), mat(0x3a9d3a)); o.crop.position.y = 0.4; o.crop.visible = false; g.add(o.crop); }
    if (kind === 'hut') { const b = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), mat(0x9b7b50)); b.position.y = 1.1; const r = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 4), mat(0x8a3b2c)); r.position.y = 2.9; r.rotation.y = Math.PI / 4; g.add(b, r); api.addCollider({ minX: x - 1.7, maxX: x + 1.7, minY: y, maxY: y + 3, minZ: z - 1.7, maxZ: z + 1.7 }); }
    if (kind === 'fire') { const l = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xff8a1a })); l.position.y = 0.55; const r = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.15, 6, 10).rotateX(Math.PI / 2), mat(0x666666)); r.position.y = 0.15; g.add(l, r); o.flame = l; o.light = new THREE.PointLight(0xff9a40, 18, 10, 1.6); o.light.position.y = 1; g.add(o.light); }
    scene.add(g); built.push(o); return o;
  }
  function craft(id) {
    const r = RECIPES.find(x => x.id === id); if (!r) return;
    for (const k in r.cost) if ((res[k] || 0) < r.cost[k]) return toast('Brakuje surowców');
    for (const k in r.cost) res[k] -= r.cost[k];
    if (r.give) for (const k in r.give) api.addItem(k, r.give[k]);
    if (r.build) place(r.build);
    if (r.build === 'hut' && api.life16) api.life16().addHut();
    api.sfx()?.coin?.(); toast(`Zrobiono: ${r.name}`); paint(); render();
  }
  function farmAct() {
    const o = built.find(b => b.kind === 'plot' && Math.hypot(b.x - player.x, b.z - player.z) < 3);
    if (!o) return false;
    if (o.stage === 0) { if (res.seed < 1) { toast('Brak nasion (zbieraj z drzew)'); return true; } res.seed--; o.stage = 1; o.t = 0; o.crop.visible = true; toast('Posadzono'); }
    else if (o.stage === 3) { o.stage = 0; o.crop.visible = false; res.crop += 2; res.seed += 1; api.addScore(5); toast('🌾 Zbiory! +2 plony'); } else toast('Rośnie…');
    paint(); return true;
  }
  const render = () => {
    if (!panel) return;
    panel.innerHTML = `<h3>🛠 Warsztat i farma</h3><p class="sys-dim">T — zbierz drewno/kamień z drzew i skał · T przy grządce — sadź/zbierz</p><p>🪵 ${res.wood} · 🪨 ${res.stone} · 🌱 ${res.seed} · 🌾 ${res.crop} · 🏹 ${api.countItem('arrow')}</p>` +
      RECIPES.map(r => `<button type="button" class="sys-choice" data-c="${r.id}">${r.icon} ${esc(r.name)} <small>(${Object.entries(r.cost).map(([k, v]) => v + ' ' + ({ wood: 'drewna', stone: 'kamienia' }[k])).join(', ')})</small></button>`).join('') +
      `<button type="button" class="sys-choice" data-c="sell">🌾 Sprzedaj plony (+3 zł każdy)</button><button type="button" data-c="x">Zamknij</button>`;
  };
  const toggle = () => {
    if (panel) { panel.remove(); panel = null; api.setFrozen?.(false); return; }
    panel = document.createElement('div'); panel.className = 'sys-box'; panel.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;max-height:80%;overflow:auto';
    panel.addEventListener('click', ev => { const c = ev.target.closest('[data-c]')?.dataset.c; if (!c) return; if (c === 'x') return toggle(); if (c === 'sell') { api.addGold(res.crop * 3); toast(`Sprzedano plony: +${res.crop * 3} zł`); res.crop = 0; paint(); return render(); } craft(c); });
    hud.appendChild(panel); render();
  };
  // ---------- Panel osady, handlu i frakcji (P) ----------
  let panel2 = null;
  const L = () => api.life16 && api.life16();
  const render2 = () => {
    if (!panel2 || !L()) return; const l = L(), nt = l.nearTown(), FAC = api.factions || [];
    const goods = api.goods16 || [];
    const inv = api.countItem;
    panel2.innerHTML = `<h3>🏘 Osada, handel, frakcje</h3>
      <p><b>Osada:</b> chat ${l.town.huts} · mieszkańców ${l.town.pop} · morale ${Math.round(l.town.morale)}% · dochód ${l.town.income} zł/30 s<br><small>Mieszkańcy jedzą plony (🌾 ${res.crop}). Chaty budujesz w warsztacie (U).</small></p>
      <p><b>Handel:</b> ${nt ? `${esc(nt.t.name)} (runda cen ${l.tradeRound()})` : '<i>jesteś poza miastem, podejdź do skupiska domów</i>'}</p>
      ${nt ? goods.map(g => `<div>${g.icon} ${esc(g.name)}: ${api.price(nt.i, g.id)} zł · masz ${l.cargo[g.id] || 0} <button type="button" data-p="buy:${g.id}">Kup</button> <button type="button" data-p="sell:${g.id}">Sprzedaj</button></div>`).join('') : ''}
      <p><b>Zwierzęta:</b> 🥚 ${inv('egg')} 🥛 ${inv('milk')} 🧶 ${inv('wool')} 🥓 ${inv('meat')} 🦌 skóry ${inv('hide')} <button type="button" data-p="sellfarm">Sprzedaj produkty</button></p>
      <p><b>Frakcje:</b> ${FAC.map(f => `${f.icon} ${esc(f.name)} ${l.fac[f.id] > 0 ? '+' : ''}${l.fac[f.id]}`).join(' · ')}</p>
      <button type="button" data-p="x">Zamknij</button>`;
  };
  const toggle2 = () => {
    if (panel2) { panel2.remove(); panel2 = null; return; }
    panel2 = document.createElement('div'); panel2.className = 'sys-box'; panel2.style.cssText = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:30;max-height:80%;overflow:auto;pointer-events:auto';
    panel2.addEventListener('click', ev => { const c = ev.target.closest('[data-p]')?.dataset.p; if (!c) return; if (c === 'x') return toggle2(); if (c === 'sellfarm') { let sum = 0; for (const [k, v] of [['egg', 2], ['milk', 3], ['wool', 4], ['meat', 5], ['hide', 6]]) { const n = api.countItem(k); if (n > 0) { api.addItem(k, -n); sum += n * v; } } api.addGold(sum); toast(`Sprzedano: +${sum} zł`); } else { const [a, g] = c.split(':'); L().trade(a, g); } render2(); });
    hud.appendChild(panel2); render2();
  };
  // ---------- Koń ----------
  function tryMount() {
    if (mounted) { mounted.obj.visible = true; mounted.data.pos && 0; mounted = null; mountSpeed = 0; toast('Zsiadasz z konia'); return true; }
    const h = near(x => x.data.type === 'horse', 3.5); if (!h) return false;
    mounted = h; toast('Na koń! (E = zsiadasz)'); return true;
  }
  // ---------- Towarzysz ----------
  function summon() {
    companion.on = !companion.on;
    if (companion.on && !companion.mesh) {
      const g = new THREE.Group(), b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.9), mat(0xc8905a)), h = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), mat(0xd9a06a));
      b.position.y = 0.55; h.position.set(0, 0.8, 0.55); const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.4), mat(0x8a5a30)); tail.position.set(0, 0.7, -0.6); g.add(b, h, tail);
      companion.mesh = g; companion.tail = tail; scene.add(g);
    }
    if (companion.mesh) { companion.mesh.visible = companion.on; if (companion.on) companion.mesh.position.set(player.x + 1, player.y, player.z + 1); }
    toast(companion.on ? '🐕 Towarzysz z Tobą: walczy i leczy' : 'Towarzysz odpoczywa');
  }
  // ---------- Scenki ----------
  function cutscene(text, sec = 3.5, filter = '') {
    if (!bars) {
      bars = document.createElement('div'); bars.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:25;opacity:0;transition:opacity .5s';
      bars.innerHTML = '<div style="position:absolute;left:0;right:0;top:0;height:11%;background:#000"></div><div style="position:absolute;left:0;right:0;bottom:0;height:11%;background:#000"></div><div class="cap" style="position:absolute;left:0;right:0;bottom:14%;text-align:center;color:#fff;font:700 26px system-ui;text-shadow:0 2px 8px #000;padding:0 8%"></div>';
      hud.appendChild(bars); cap = bars.querySelector('.cap');
    }
    cap.textContent = text; bars.style.opacity = 1; cutT = sec;
    if (filter) api.canvas && (api.canvas.style.filter = filter);
  }
  // ---------- Duch najlepszego przejścia ----------
  const rec = []; let recT = 0, ghost = null, ghostRun = null, gT = 0;
  if (st.ghost !== false) {
    try { const g = JSON.parse(localStorage.getItem('kai-ghost:' + (api.projectName || 'g')) || 'null'); if (g && g.p && g.p.length > 8) ghostRun = g; } catch { /* ok */ }
    if (ghostRun) { ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1, 4, 8), new THREE.MeshBasicMaterial({ color: 0x66ccff, transparent: true, opacity: 0.35, depthWrite: false })); scene.add(ghost); }
  }
  let bossSeen = false, introDone = false, tutI = -1, tutT = 3;
  const tutKey = 'kai-tut-' + (api.projectName || 'g');
  const tutSteps = Array.isArray(st.tutorial) ? st.tutorial : [];
  try { if (tutSteps.length && localStorage.getItem(tutKey)) tutI = 99; } catch { /* brak storage */ }
  return {
    res, built, companion, cutscene, craft, gather, tryMount, summon, place,
    onWin(t) {
      if (st.ghost === false) return;
      try { const k = 'kai-ghost:' + (api.projectName || 'g'), prev = JSON.parse(localStorage.getItem(k) || 'null'); if (!prev || t < prev.time) localStorage.setItem(k, JSON.stringify({ time: t, p: rec })); } catch { /* ok */ }
    },
    isMounted: () => !!mounted,
    stats: () => ({ ...res, built: built.length, mounted: !!mounted, companion: companion.on }),
    update(dt, s = {}) {
      if (!introDone && st.intro !== false && settings.game15?.introText) { introDone = true; cutscene(settings.game15.introText, 4, settings.game15.introFilter || ''); }
      if (tutSteps.length && tutI < tutSteps.length && !s.frozen) {
        tutT -= dt;
        if (tutT <= 0) { tutI = Math.max(0, tutI + 1); if (tutI < tutSteps.length) { api.showMessage(`📘 ${tutI + 1}/${tutSteps.length}: ${tutSteps[tutI]}`, 5); tutT = 6; } else { try { localStorage.setItem(tutKey, '1'); } catch { /* ok */ } } }
      }
      if (!s.frozen) {
        recT += dt; gT += dt;
        if (recT >= 0.25 && rec.length < 4800) { recT = 0; rec.push([Math.round(player.x * 10) / 10, Math.round(player.y * 10) / 10, Math.round(player.z * 10) / 10]); }
        if (ghost && ghostRun) { const f = gT / 0.25, i = Math.floor(f), a = ghostRun.p[Math.min(i, ghostRun.p.length - 1)], b = ghostRun.p[Math.min(i + 1, ghostRun.p.length - 1)], k = f - i; ghost.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 1, a[2] + (b[2] - a[2]) * k); ghost.visible = i < ghostRun.p.length - 1; }
      }
      if (cutT > 0) { cutT -= dt; if (cutT <= 0) { bars.style.opacity = 0; if (api.canvas) api.canvas.style.filter = ''; } }
      if (!bossSeen) for (const e of api.chasers) if (e.logical && e.comps.stompable && (e.comps.stompable.hp || 0) >= 8) { bossSeen = true; try { api.sfx()?.motif(e.data.id, 'brass'); } catch (_) { /* ok */ } cutscene(`${e.comps.stompable.name || 'Boss'} nadchodzi!`, 3, 'contrast(1.25) saturate(0.7)'); break; }
      if (api.consume('t') && !s.driving && !s.frozen) { if (!farmAct()) if (!gather()) toast('Podejdź do drzewa, skały lub grządki'); }
      if (api.consume('u') && !s.driving) toggle();
      if (api.consume('p') && !s.driving) toggle2();
      if (api.consume('n') && !s.driving) summon();
      // Koń: szybkość + koń pod graczem.
      if (mounted) {
        if (s.driving) { mounted = null; } else {
          api.buffs.speed = Math.max(api.buffs.speed, 0.2); api.buffs.speedMul = 2.2;
          mounted.obj.position.set(player.x, api.groundAt(player.x, player.z), player.z); mounted.obj.rotation.y = Math.atan2(...api.facing());
        }
      }
      // Budowle: wieże strzelają, pułapki ranią, ognisko leczy, grządki rosną.
      for (const b of built) {
        b.cd -= dt;
        if (b.kind === 'plot' && b.stage > 0 && b.stage < 3) { b.t += dt; if (b.t > 18) { b.t = 0; b.stage++; b.crop.scale.setScalar(b.stage === 2 ? 2 : 3.2); b.crop.material.color.setHex(b.stage === 3 ? 0xe5c64a : 0x58b84a); } }
        if (b.kind === 'fire') { b.flame.scale.y = 0.8 + Math.sin(performance.now() / 90) * 0.2; if (Math.hypot(b.x - player.x, b.z - player.z) < 4 && b.cd <= 0) { b.cd = 6; if (api.healLife()) toast('🔥 Ognisko cię leczy'); } }
        if (b.kind === 'tower' || b.kind === 'trap') for (const e of api.chasers) {
          if (!e.logical) continue; e.obj.getWorldPosition(api.tmp);
          const d = Math.hypot(api.tmp.x - b.x, api.tmp.z - b.z);
          if (b.kind === 'tower' && d < 16 && b.cd <= 0) { b.cd = 1.6; api.hurtEnemy(e, 1); api.fx()?.burst(api.tmp.x, api.tmp.y + 1, api.tmp.z, 0xffd23f, 5, 3, 0.3, 4, 0.14); }
          if (b.kind === 'trap' && d < 1.4 && b.cd <= 0) { b.cd = 2.5; api.hurtEnemy(e, 2, 'Pułapka!'); }
        }
      }
      // Towarzysz.
      if (companion.on && companion.mesh) {
        const m = companion.mesh, dx = player.x - m.position.x, dz = player.z - m.position.z, d = Math.hypot(dx, dz);
        let tx = player.x, tz = player.z, chase = null;
        companion.atk -= dt; companion.heal -= dt;
        for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(api.tmp); const ed = Math.hypot(api.tmp.x - player.x, api.tmp.z - player.z); if (ed < 12 && (!chase || ed < chase.d)) chase = { e, d: ed, x: api.tmp.x, z: api.tmp.z }; }
        if (chase) { tx = chase.x; tz = chase.z; }
        const ddx = tx - m.position.x, ddz = tz - m.position.z, dd = Math.hypot(ddx, ddz), sp = chase ? 7 : (d > 3 ? Math.min(9, 3 + d) : 0);
        if (dd > 1.2 && sp) { m.position.x += ddx / dd * sp * dt; m.position.z += ddz / dd * sp * dt; m.rotation.y = Math.atan2(ddx, ddz); }
        m.position.y = api.groundAt(m.position.x, m.position.z); companion.tail.rotation.y = Math.sin(performance.now() / 120) * 0.6;
        if (chase && dd < 2 && companion.atk <= 0) { companion.atk = 1.1; api.hurtEnemy(chase.e, 1, '🐕'); }
        if (companion.heal <= 0) { companion.heal = 25; if (api.healLife()) toast('🐕 Towarzysz cię opatrzył'); }
      }
      if (noteT <= 0) { noteT = 1; paint(); } else noteT -= dt;
    },
    dispose() { panel2?.remove(); ghost && scene.remove(ghost); bar.remove(); panel?.remove(); bars?.remove(); for (const b of built) scene.remove(b.g); if (companion.mesh) scene.remove(companion.mesh); if (api.canvas) api.canvas.style.filter = ''; }
  };
}
