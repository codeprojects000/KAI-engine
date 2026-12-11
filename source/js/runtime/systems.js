// Systemy rozgrywki 1.11: ekwipunek (V), interakcje (G): handel i targowanie, kantor, wędkowanie, automat, rozmowy z wyborami,
// oswajanie zwierząt; unik (C) i blok (Q); przetrwanie (głód); drugi gracz (IJKL).
import * as THREE from 'three';
import { buildObject } from './builders.js';
import { createObject } from '../shared/project.js';
import { treeFor, repTitle, priceMul, parseTree } from './dialogs.js';
import { factionOf } from './life16.js';

const FOOD = new Set(['apple', 'mushroom', 'pumpkinpatch', 'carrot', 'berry', 'fish', 'bread']);
const STALLS = new Set(['marketstall', 'kiosk', 'newsstand', 'foodtruck', 'hotdogstand', 'cafe', 'vending']);
const WATER = new Set(['water', 'pond', 'lake', 'river']);
const ANIMALS = new Set(['dog', 'cat', 'horse', 'cow', 'sheep', 'pig', 'rabbit', 'duck', 'chicken']);
const GOODS = [
  { id: 'bread', name: 'Chleb', price: 8, icon: '🍞', use: 'food' },
  { id: 'apple', name: 'Jabłko', price: 4, icon: '🍎', use: 'food' },
  { id: 'repair', name: 'Zestaw naprawczy', price: 25, icon: '🧰', use: 'repair' },
  { id: 'potion', name: 'Eliksir tarczy', price: 30, icon: '🧪', use: 'shield' },
  { id: 'bait', name: 'Przynęta', price: 6, icon: '🪱', use: 'bait' }
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function createSystems(api) {
  const { hud, settings, player, entries, scene } = api;
  const gs = settings.game || {};
  const inv = { items: {}, gold: 0, tame: new Set() };
  const add = (id, n = 1) => { inv.items[id] = (inv.items[id] || 0) + n; };
  const have = (id) => inv.items[id] || 0;
  let hunger = 100, dodgeCd = 0, panel = null, panelKind = '', stamina = 100;
  const survival = gs.survival === true;
  const coop = gs.coop === true;

  // ---------- Panele ----------
  const box = document.createElement('div');
  box.className = 'kai-sys'; box.hidden = true;
  hud.appendChild(box);
  const prompt = document.createElement('div');
  prompt.className = 'kai-prompt'; prompt.hidden = true;
  hud.appendChild(prompt);
  let hungerBar = null;
  if (survival) { hungerBar = document.createElement('div'); hungerBar.className = 'kai-hunger'; hungerBar.innerHTML = '<span>🍖 GŁÓD</span><i></i>'; hud.appendChild(hungerBar); }
  const open = (kind, html) => { panel = kind; box.hidden = false; box.innerHTML = `<div class="sys-box"><button type="button" class="sys-x" data-s="x">×</button>${html}</div>`; };
  const close = () => { panel = null; box.hidden = true; fishing = null; };
  const invHtml = () => {
    const rows = Object.entries(inv.items).filter(([, n]) => n > 0).map(([id, n]) => {
      const g = GOODS.find(x => x.id === id);
      return `<div class="sys-row"><span>${g?.icon || '🎒'} ${esc(g?.name || id)} ×${n}</span>${g ? `<button type="button" data-use="${id}">Użyj</button>` : ''}</div>`;
    }).join('') || '<p class="sys-dim">Plecak jest pusty. Zbieraj skrzynie, kupuj na targu (G).</p>';
    return `<h3>🎒 Ekwipunek</h3><p class="sys-dim">Złoto: <b>${inv.gold}</b> · Punkty: <b>${api.getScore()}</b></p>${rows}`;
  };
  const useItem = (id) => {
    const g = GOODS.find(x => x.id === id); if (!g || !have(id)) return;
    if (g.use === 'food') { hunger = Math.min(100, hunger + 35); api.addScore(2); api.showMessage(`${g.name}: najedzony(-a)`, 1.4); }
    else if (g.use === 'repair') { api.repairCar(60); api.showMessage('Auto naprawione', 1.6); }
    else if (g.use === 'shield') { api.buffs.shield = 12; api.showMessage('Tarcza na 12 s', 1.6); }
    else if (g.use === 'bait') { baitT = 60; api.showMessage('Przynęta założona: ryby biorą częściej', 1.6); }
    inv.items[id]--;
  };
  let baitT = 0;

  // ---------- Najbliższa interakcja ----------
  const dist = (e) => { e.obj.getWorldPosition(api.tmp); return Math.hypot(api.tmp.x - player.x, api.tmp.z - player.z); };
  const near = (pred, r = 4.5) => { let best = null, bd = r; for (const e of entries.values()) { if (!e.logical && e.logical !== undefined) continue; if (!pred(e)) continue; const d = dist(e); if (d < bd) { bd = d; best = e; } } return best; };
  const target = () => {
    const t = (e) => e.data.type;
    let e;
    if (api.getVehicle() && (e = near(x => x.data.type === 'garage' || x.data.type === 'gasstation', 6)) && !api.driving()) return { kind: 'garage', e, label: 'Garaż: tuning auta' };
    if (api.visuals.nearDoor()) return { kind: 'exit', label: 'Wyjdź z domu' };
    if (api.visuals.nearStation()) { const k = api.visuals.interiorKind(); return { kind: 'station', label: k === 'store' ? 'Sklep: kupuj taniej' : k === 'bank' ? 'Bank: wpłać / wypłać złoto' : 'Warsztat: naprawa i tuning' }; }
    if ((e = near(x => api.visuals.isHouse(t(x)), 3.2)) && !api.visuals.inside()) return { kind: 'enter', e, label: 'Wejdź do środka' };
    if ((e = near(x => STALLS.has(t(x)), 4.5))) return { kind: 'shop', e, label: 'Handluj' };
    if ((e = near(x => t(x) === 'atm', 3.5))) return { kind: 'atm', e, label: 'Kantor' };
    if ((e = near(x => t(x) === 'arcade', 3.5))) return { kind: 'slots', e, label: 'Automat (10 pkt)' };
    if ((e = near(x => WATER.has(t(x)), 7)) && !api.driving()) return { kind: 'fish', e, label: 'Łów ryby' };
    if ((e = near(x => x.comps.npc || x.data.type === 'npc', 4))) return { kind: 'talk', e, label: 'Porozmawiaj' };
    if ((e = near(x => ANIMALS.has(t(x)) && x.comps.brain && !inv.tame.has(x.data.id), 3.2))) return { kind: 'tame', e, label: 'Oswój' };
    return null;
  };

  // ---------- Handel i targowanie ----------
  let stock = null;
  const shopHtml = (msg = '') => `<h3>🛒 Stragan</h3><p class="sys-dim">Złoto: <b>${inv.gold}</b> · Punkty: <b>${api.getScore()}</b> ${msg ? '· ' + esc(msg) : ''}</p>` +
    stock.map((s, i) => `<div class="sys-row"><span>${s.icon} ${esc(s.name)} · <b>${s.price}</b> pkt</span><span><button type="button" data-buy="${i}">Kup</button> <button type="button" data-haggle="${i}">Targuj się</button></span></div>`).join('');
  const openShop = () => { stock = GOODS.map(g => ({ ...g, price: Math.max(2, Math.round(g.price * (0.8 + Math.random() * 0.5) * priceMul(inv.rep || 0))), tried: false })); open('shop', shopHtml()); };
  // ---------- Kantor ----------
  let rate = 8 + Math.floor(Math.random() * 5);
  // ---------- Bank (procent składany 1% co 10 s), sklep i warsztat we wnętrzach ----------
  inv.bank = 0; let bankT = 0;
  const bankHtml = (msg = '') => `<h3>🏦 Bank</h3><p class="sys-dim">Na koncie: <b>${inv.bank.toFixed(1)}</b> złota (1% odsetek co 10 s) · przy sobie: <b>${inv.gold}</b> ${msg ? '· ' + esc(msg) : ''}</p><div class="sys-row"><span>Wpłać 1 złota</span><button type="button" data-bk="in1">Wpłać</button></div><div class="sys-row"><span>Wpłać wszystko</span><button type="button" data-bk="inall">Wpłać</button></div><div class="sys-row"><span>Wypłać wszystko</span><button type="button" data-bk="out">Wypłać</button></div>`;
  const workshopHtml = (msg = '') => `<h3>🔧 Warsztat</h3><p class="sys-dim">Punkty: <b>${api.getScore()}</b> ${msg ? '· ' + esc(msg) : ''}</p><div class="sys-row"><span>Naprawa auta (15 pkt)</span><button type="button" data-ws="fix">Napraw</button></div><div class="sys-row"><span>Tuning (lakier, spoiler, silnik)</span><button type="button" data-ws="tune">Otwórz</button></div>`;
  let storeMode = false;
  const openStore = () => { storeMode = true; stock = GOODS.map(g => ({ ...g, price: Math.max(1, Math.round(g.price * 0.7)), tried: true })); open('shop', shopHtml('Ceny sklepowe −30%')); };
  const atmHtml = () => `<h3>💱 Kantor</h3><p class="sys-dim">Kurs: <b>${rate}</b> pkt = 1 złota. Masz ${api.getScore()} pkt i ${inv.gold} złota.</p><div class="sys-row"><span>Kup 1 złota</span><button type="button" data-fx="buy">Wymień</button></div><div class="sys-row"><span>Sprzedaj 1 złota</span><button type="button" data-fx="sell">Sprzedaj</button></div>`;
  // ---------- Wędkowanie ----------
  let fishing = null;
  const fishHtml = () => `<h3>🎣 Wędkowanie</h3><p class="sys-dim">Kliknij „Podcinaj”, gdy znacznik jest w zielonym polu.</p><div class="sys-bar"><div class="sys-zone"></div><i id="sys-mark"></i></div><button type="button" data-s="hook">Podcinaj</button>`;
  const startFishing = () => { fishing = { t: 0, zone: 0.3 + Math.random() * 0.4, speed: 1.1 + Math.random() }; open('fish', fishHtml()); const z = box.querySelector('.sys-zone'); if (z) { z.style.left = (fishing.zone * 100 - 8) + '%'; } };
  // ---------- Automat ----------
  const spin = () => {
    if (api.getScore() < 10) return api.showMessage('Za mało punktów na automat', 1.6);
    api.addScore(-10);
    const s = ['🍒', '🍋', '⭐', '🔔', '7️⃣'], r = [0, 0, 0].map(() => s[Math.floor(Math.random() * s.length)]);
    const win = r[0] === r[1] && r[1] === r[2] ? 120 : (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) ? 18 : 0;
    if (win) api.addScore(win);
    open('slots', `<h3>🎰 Automat</h3><div class="sys-slots">${r.join(' ')}</div><p class="sys-dim">${win ? `Wygrana: +${win} pkt!` : 'Pudło. Kolejna próba?'}</p><button type="button" data-s="spin">Graj (10 pkt)</button>`);
  };
  // ---------- Rozmowy z drzewkiem wyborów i reputacją ----------
  let quest = null, dlg = null;
  const applyFx = (fx = {}) => {
    if (fx.score) api.addScore(fx.score);
    if (fx.gold) inv.gold = Math.max(0, inv.gold + fx.gold);
    if (fx.rep) { inv.rep = (inv.rep || 0) + fx.rep; if (api.addFac && dlg && dlg.npcId) api.addFac(factionOf(dlg.npcId).id, fx.rep); api.showMessage(`${fx.rep > 0 ? 'Reputacja +' : 'Reputacja '}${fx.rep} (${repTitle(inv.rep)})`, 1.8); }
    if (fx.shield) api.buffs.shield = Math.max(api.buffs.shield, fx.shield);
    if (fx.heal && api.repairCar) api.showMessage('Czujesz się lepiej', 1.6);
    if (fx.item) add(fx.item);
    if (fx.gamble) { if (Math.random() < 0.5) { inv.gold += fx.gamble * 2; api.showMessage('Wygrałeś rzut monetą!', 2); } else { inv.gold = Math.max(0, inv.gold - fx.gamble); api.showMessage('Przegrałeś rzut monetą', 2); } }
    if (fx.quest) { const start = api.counters().collect; quest = { goal: fx.quest.goal, start, reward: fx.quest.reward, done: () => api.counters().collect - start >= fx.quest.goal }; api.showMessage('Zadanie przyjęte', 2); }
  };
  const talk = (e) => {
    if (quest && quest.done()) { api.addScore(quest.reward); inv.gold += 3; inv.rep = (inv.rep || 0) + 1; api.showMessage(`Zadanie wykonane: +${quest.reward} pkt i 3 złota`, 3); quest = null; return; }
    if (quest) return api.showMessage(`Zadanie: zbierz jeszcze ${Math.max(0, quest.goal - (api.counters().collect - quest.start))} rzeczy`, 2);
    let custom = null; try { custom = e.data.params && e.data.params.dialog ? parseTree(e.data.params.dialog) : null; } catch (_) { custom = null; }
    dlg = { tree: custom || treeFor(e.data.id), who: e.data.name || 'Mieszkaniec', npcId: e.data.id };
    try { api.sfx()?.voice(e.data.id); } catch (_) { /* dźwięk opcjonalny */ }
    showNode(dlg.tree.start);
  };
  const showNode = (id, extra = '') => {
    const n = dlg.tree.nodes[id]; dlg.node = id;
    open('talk', `<h3>💬 ${esc(dlg.who)} <span class="sys-dim">· ${esc(repTitle(inv.rep || 0))}</span></h3><p>${esc(extra || n.q)}</p>${n.a.map((a, i) => { const ok = !a.need || (a.need.gold || 0) <= inv.gold; return `<button type="button" class="sys-choice" data-ans="${i}" ${ok ? '' : 'disabled'}>${esc(a.t)}${a.need ? ` (${a.need.gold} zł)` : ''}</button>`; }).join('')}`);
  };
  // ---------- Oswajanie ----------
  const tame = (e) => {
    const food = ['apple', 'bread'].find(f => have(f));
    if (!food) return api.showMessage('Potrzebujesz jedzenia (jabłko lub chleb) z targu', 2.2);
    inv.items[food]--;
    if (Math.random() < 0.75) {
      inv.tame.add(e.data.id);
      if (e.comps.brain) e.comps.brain.mode = 'follow';
      api.showMessage(`${e.data.name || 'Zwierzę'} zaufało ci i podąża za tobą!`, 2.6); api.addScore(20);
    } else api.showMessage('Uciekło. Spróbuj jeszcze raz.', 1.8);
  };

  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.bk) { if (d.bk === 'in1' && inv.gold >= 1) { inv.gold--; inv.bank++; } else if (d.bk === 'inall') { inv.bank += inv.gold; inv.gold = 0; } else if (d.bk === 'out') { inv.gold += Math.floor(inv.bank); inv.bank -= Math.floor(inv.bank); } return open('bank', bankHtml()); }
    if (d.ws === 'fix') { if (api.getScore() < 15) return api.showMessage('Za mało punktów', 1.2); api.addScore(-15); api.repairCar(100); return open('ws', workshopHtml('Auto naprawione')); }
    if (d.ws === 'tune') return openGarage();
    if (d.s === 'x') return close();
    if (d.use) { useItem(d.use); open('inv', invHtml()); return; }
    if (d.buy !== undefined) { const s = stock[+d.buy]; if (api.getScore() < s.price) { box.innerHTML = box.innerHTML; return api.showMessage('Za mało punktów', 1.2); } api.addScore(-s.price); add(s.id); open('shop', shopHtml(`Kupiono: ${s.name}`)); return; }
    if (d.haggle !== undefined) {
      const s = stock[+d.haggle];
      if (s.tried) return open('shop', shopHtml('Sprzedawca już nie schodzi z ceny'));
      s.tried = true;
      if (Math.random() < 0.5) { s.price = Math.max(1, Math.round(s.price * 0.75)); open('shop', shopHtml('Udało się! Niższa cena')); } else { s.price = Math.round(s.price * 1.15); open('shop', shopHtml('Nie udało się, cena poszła w górę')); }
      return;
    }
    if (d.fx === 'buy') { if (api.getScore() >= rate) { api.addScore(-rate); inv.gold++; } open('atm', atmHtml()); return; }
    if (d.fx === 'sell') { if (inv.gold > 0) { inv.gold--; api.addScore(Math.max(1, rate - 2)); } open('atm', atmHtml()); return; }
    if (d.s === 'spin') return spin();
    if (d.s === 'hook' && fishing) {
      const pos = (Math.sin(fishing.t * fishing.speed) + 1) / 2;
      const tol = baitT > 0 ? 0.14 : 0.09;
      if (Math.abs(pos - fishing.zone) < tol) { add('fish'); api.addScore(15); api.showMessage('Ryba! +15 pkt (jedzenie w plecaku)', 2); close(); }
      else { api.showMessage('Uciekła!', 1.2); }
      return;
    }
    if (d.ans !== undefined && dlg) {
      const a = dlg.tree.nodes[dlg.node].a[+d.ans];
      applyFx(a.fx);
      if (a.next) return showNode(a.next);
      return close();
    }
  });

  // ---------- Garaż i tuning ----------
  const COLORS = ['#e63946', '#1d4ed8', '#16a34a', '#f59e0b', '#111827', '#f1f5f9', '#a855f7', '#14b8a6'];
  const tune = { color: null, spoiler: false, engine: 0 };
  const paint = (hex) => {
    const v = api.getVehicle(); if (!v) return;
    const base = v.data.color ? new THREE.Color(v.data.color) : null; const nc = new THREE.Color(hex);
    const wheels = new Set(); (v.obj.userData.wheels || []).forEach(w => w.traverse(m => wheels.add(m)));
    v.obj.traverse(m => {
      if (!m.isMesh || wheels.has(m) || !m.material || !m.material.color) return;
      if (!base || (m.material.userData.kaiBody ?? (m.material.userData.kaiBody = Math.hypot(m.material.color.r - base.r, m.material.color.g - base.g, m.material.color.b - base.b) < 0.22))) { m.material = m.material.clone(); m.material.userData.kaiBody = true; m.material.color.copy(nc); }
    });
    tune.color = hex;
  };
  const addSpoiler = () => {
    const v = api.getVehicle(); if (!v || tune.spoiler) return; tune.spoiler = true;
    const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: tune.color || 0x222222, roughness: 0.5 });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.4), m); wing.position.set(0, 1.35, -2.0);
    for (const sx of [-0.7, 0.7]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.1), m); l.position.set(sx, 1.15, -2.0); g.add(l); }
    g.add(wing); v.obj.add(g);
  };
  const garageHtml = (msg = '') => `<h3>🔧 Garaż</h3><p class="sys-dim">Punkty: <b>${api.getScore()}</b> ${msg ? '· ' + esc(msg) : ''}</p><div class="sys-row"><span>Kolor</span><span class="sys-sw">${COLORS.map(c => `<button type="button" data-gc="${c}" style="background:${c}" title="${c}"></button>`).join('')}</span></div><div class="sys-row"><span>Spoiler (20 pkt)</span><button type="button" data-g="spoiler" ${tune.spoiler ? 'disabled' : ''}>${tune.spoiler ? 'Zamontowany' : 'Zamontuj'}</button></div><div class="sys-row"><span>Silnik poziom ${tune.engine}/3 (60 pkt, +10% mocy)</span><button type="button" data-g="engine" ${tune.engine >= 3 ? 'disabled' : ''}>Ulepsz</button></div>`;
  const openGarage = () => open('garage', garageHtml());
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b || panel !== 'garage') return;
    if (b.dataset.gc) { paint(b.dataset.gc); open('garage', garageHtml('Nowy lakier')); }
    if (b.dataset.g === 'spoiler') { if (api.getScore() < 20) return api.showMessage('Za mało punktów', 1.2); api.addScore(-20); addSpoiler(); open('garage', garageHtml('Spoiler zamontowany')); }
    if (b.dataset.g === 'engine') { if (api.getScore() < 60) return api.showMessage('Za mało punktów', 1.2); api.addScore(-60); tune.engine++; const vc = api.getVehicle().comps.vehicle; vc.maxSpeed *= 1.1; vc.accel *= 1.1; open('garage', garageHtml('Silnik mocniejszy')); }
  });

  // ---------- Drugi gracz ----------
  let p2 = null;
  if (coop) {
    try { const data = createObject('person', { color: '#e0533a' }); p2 = { obj: buildObject(data, api.ctx), x: player.x + 2, z: player.z + 2, st: { phase: 0, speed: 0, x: 0, y: 0, z: 0, init: false } }; scene.add(p2.obj); } catch (_) {}
  }

  return {
    inventory: inv,
    take: (id) => { if (have(id) > 0) { inv.items[id]--; return true; } return false; },
    p2: () => p2,
    event(ev) {
      if (ev.type !== 'collect' && ev.type !== 'touch') return;
      const t = api.entries.get(ev.target)?.data.type;
      if (ev.type === 'touch' && t === 'chest') { const g = GOODS[Math.floor(Math.random() * GOODS.length)]; add(g.id); api.showMessage(`W skrzyni: ${g.icon} ${g.name}`, 2); }
      if (ev.type === 'collect' && FOOD.has(t)) add(t === 'apple' ? 'apple' : 'bread');
    },
    add,
    dodgeOrBlock(dt, driving) {
      dodgeCd = Math.max(0, dodgeCd - dt);
      if (driving) return;
      const blocking = api.keys.has('q') && stamina > 0;
      if (blocking) { api.buffs.shield = Math.max(api.buffs.shield, 0.2); stamina = Math.max(0, stamina - 25 * dt); } else stamina = Math.min(100, stamina + 18 * dt);
      if (api.consume('c') && dodgeCd <= 0) {
        const [fx, fz] = api.facing();
        const nx = player.x + fx * 4.2, nz = player.z + fz * 4.2;
        if (!api.blocked(nx, nz, api.groundAt(nx, nz))) { player.x = nx; player.z = nz; }
        api.buffs.shield = Math.max(api.buffs.shield, 0.45); dodgeCd = 1.1; api.sfx()?.swing(); try { api.onDodge && api.onDodge(); } catch (_) { /* opcjonalne */ }
      }
    },
    update(dt, driving) {
      baitT = Math.max(0, baitT - dt);
      if (api.consume('v')) { if (panel === 'inv') close(); else open('inv', invHtml()); }
      if (panel === 'fish' && fishing) { fishing.t += dt; const m = box.querySelector('#sys-mark'); if (m) m.style.left = ((Math.sin(fishing.t * fishing.speed) + 1) / 2 * 100) + '%'; }
      const tg = (!panel && !driving) ? target() : null;
      prompt.hidden = !tg;
      if (tg) { prompt.textContent = `G: ${tg.label}`; if (api.consume('g')) { if (tg.kind === 'station') { const k = api.visuals.interiorKind(); if (k === 'store') openStore(); else if (k === 'bank') open('bank', bankHtml()); else open('ws', workshopHtml()); } else if (tg.kind === 'shop') openShop(); else if (tg.kind === 'atm') open('atm', atmHtml()); else if (tg.kind === 'slots') spin(); else if (tg.kind === 'fish') startFishing(); else if (tg.kind === 'talk') talk(tg.e); else if (tg.kind === 'tame') tame(tg.e); else if (tg.kind === 'garage') openGarage(); else if (tg.kind === 'enter') api.visuals.enter(tg.e); else if (tg.kind === 'exit') api.visuals.exit(); } }
      // zebrane przedmioty wpadają do plecaka
      bankT += dt; if (bankT >= 10) { bankT = 0; inv.bank *= 1.01; }
      // przetrwanie
      if (survival && hungerBar) {
        hunger = Math.max(0, hunger - dt * 1.4);
        hungerBar.querySelector('i').style.width = hunger + '%';
        hungerBar.classList.toggle('low', hunger < 25);
        if (hunger <= 0) { api.hurt('Głód!'); hunger = 12; }
      }
      // drugi gracz: IJKL
      if (p2) {
        const k = api.keys, ix = (k.has('l') ? 1 : 0) - (k.has('j') ? 1 : 0), iz = (k.has('i') ? 1 : 0) - (k.has('k') ? 1 : 0);
        const len = Math.hypot(ix, iz);
        if (len > 0) { const nx = p2.x + ix / len * 6 * dt, nz = p2.z + iz / len * 6 * dt; if (!api.blocked(nx, nz, api.groundAt(nx, nz))) { p2.x = nx; p2.z = nz; } p2.obj.rotation.y = Math.atan2(ix, iz); }
        p2.obj.position.set(p2.x, api.groundAt(p2.x, p2.z), p2.z);
        const d = Math.hypot(p2.x - player.x, p2.z - player.z);
        if (d > 40) { p2.x = player.x + 2; p2.z = player.z + 2; }
        api.coopTouch(p2.x, p2.obj.position.y, p2.z);
        if (api.animate) api.animate(p2.obj, p2.st, dt);
      }
    },
    dispose() { box.remove(); prompt.remove(); hungerBar?.remove(); if (p2) scene.remove(p2.obj); }
  };
}
