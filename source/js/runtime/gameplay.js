// Rozgrywka 1.09: misje na ekranie, sklep za punkty, walka wręcz (klawisz F), dynamiczna muzyka.
import * as THREE from 'three';

const ENEMY_TYPES = new Set(['guard', 'zombie', 'robot', 'skeleton', 'vampire', 'soldier']);
const SHOP = [
  { id: 'speed', icon: '👟', label: 'Szybszy bieg', hint: '+10% prędkości', cost: 60 },
  { id: 'jump', icon: '🦘', label: 'Wyższy skok', hint: '+10% wysokości', cost: 60 },
  { id: 'life', icon: '💗', label: 'Dodatkowe życie', hint: '+1 życie', cost: 100 },
  { id: 'shield', icon: '🛡️', label: 'Tarcza', hint: '15 sekund ochrony', cost: 80 },
  { id: 'nitro', icon: '⚡', label: 'Pełne nitro', hint: 'Dla pojazdu', cost: 40 }
];

export function createGameplay(api) {
  const { hud, settings } = api;
  const missions = (settings.missions || []).map(m => ({ ...m, done: false, n: 0 }));
  const counters = { collect: 0, defeat: 0, chests: 0 };
  let miniT = 0;
  let panel = null, shop = null, shopOpen = false, atkCd = 0, slash = null, intensity = 0;

  if (missions.length) {
    panel = document.createElement('div');
    panel.className = 'kai-missions';
    hud.appendChild(panel);
  }
  const shopOn = !!(settings.shop && settings.shop.on);
  if (shopOn) {
    shop = document.createElement('div');
    shop.className = 'kai-shop';
    shop.hidden = true;
    hud.appendChild(shop);
    shop.addEventListener('click', (e) => {
      const b = e.target.closest('[data-buy]');
      if (b) buy(b.dataset.buy);
      if (e.target.closest('[data-shop-close]')) toggleShop(false);
    });
  }
  const render = () => {
    if (!panel) return;
    panel.innerHTML = '<b>Misje</b>' + missions.map(m => `<div class="${m.done ? 'done' : ''}"><i>${m.done ? '✔' : '○'}</i>${m.text}${m.done ? '' : ` <em>${Math.min(m.n, m.goal)}/${m.goal}</em>`}</div>`).join('');
  };
  const renderShop = () => {
    if (!shop) return;
    const pts = api.getScore();
    shop.innerHTML = `<div class="shop-box"><div class="shop-h"><b>🛒 Sklep</b><span>Masz ${pts} pkt</span><button type="button" data-shop-close>×</button></div>${SHOP.map(s => `<button type="button" data-buy="${s.id}" ${pts < s.cost ? 'disabled' : ''}><i>${s.icon}</i><span><b>${s.label}</b><small>${s.hint}</small></span><em>${s.cost}</em></button>`).join('')}<p>B zamyka sklep</p></div>`;
  };
  function toggleShop(on) {
    if (!shop) return;
    shopOpen = on ?? !shopOpen;
    shop.hidden = !shopOpen;
    if (shopOpen) { renderShop(); if (document.pointerLockElement) document.exitPointerLock(); }
  }
  function buy(id) {
    const it = SHOP.find(s => s.id === id);
    if (!it || api.getScore() < it.cost) return;
    api.addScore(-it.cost);
    if (id === 'speed') api.gs.speedMul = (Number(api.gs.speedMul) || 1) * 1.1;
    if (id === 'jump') api.gs.jumpMul = (Number(api.gs.jumpMul) || 1) * 1.1;
    if (id === 'life') api.addLife();
    if (id === 'shield') api.buffs.shield = 15;
    if (id === 'nitro') api.refillNitro();
    api.playSound('coin');
    api.showMessage(`Kupiono: ${it.label}`, 1.6);
    renderShop();
  }
  const finish = (m) => {
    m.done = true;
    api.addScore(m.reward || 0);
    api.showMessage(`Misja wykonana: ${m.text} (+${m.reward || 0})`, 3);
    api.playSound('win');
    render();
  };
  const check = () => {
    let ch = false;
    for (const m of missions) {
      if (m.done) continue;
      const n = m.type === 'collect' ? counters.collect : m.type === 'defeat' ? counters.defeat : m.type === 'chests' ? counters.chests : m.type === 'score' ? api.getScore() : m.type === 'survive' ? Math.floor(api.elapsed()) : 0;
      if (n !== m.n) { m.n = n; ch = true; }
      if (n >= m.goal) { finish(m); ch = false; }
    }
    if (ch) render();
  };
  render();

  // ---------- Walka 1.15: combo 3 uderzeń, cios w plecy, rzut kamieniem / strzał (R), fale uderzeniowe ----------
  let comboStep = 0, comboWin = 0, throwCd = 0;
  const shots = [];
  const shotGeo = new THREE.SphereGeometry(0.16, 8, 6);
  function hurtEnemy(e, dmg, tag = '') {
    if (!e.hpMax) { e.hpMax = Math.max(1, Number(e.comps.stompable?.hp) || 2); e.hp = e.hpMax; }
    e.hp -= dmg; e.stompCd = 0.5; e.stun = 0.35;
    const fx = api.fx && api.fx(); if (fx) { e.obj.getWorldPosition(api.tmp); fx.burst(api.tmp.x, api.tmp.y + 1, api.tmp.z, tag ? 0xffd23f : 0xffffff, tag ? 12 : 6, 4, 0.4, 6, 0.16); }
    if (e.hp <= 0) {
      e.logical = false; api.applyVisible(e);
      api.showMessage(`${tag ? tag + ' ' : ''}Pokonano: ${e.comps.stompable?.name || e.data.name || 'wroga'}!`, 2);
      api.addScore(20 + (tag ? 10 : 0));
      api.engine.emit({ type: 'defeat', target: e.data.id });
      api.onEvent('defeat', { id: e.data.id });
    } else api.showMessage(`${tag ? tag + ' ' : ''}${'♥'.repeat(Math.max(0, e.hp))}${'♡'.repeat(Math.max(0, e.hpMax - e.hp))}`, 0.9);
  }
  const isEnemy = (e) => e.logical && (e.comps.stompable || e.comps.chaser || ENEMY_TYPES.has(e.data.type));
  function attack() {
    comboStep = comboWin > 0 ? (comboStep % 3) + 1 : 1; comboWin = 0.95;
    atkCd = comboStep === 3 ? 0.62 : 0.3;
    api.sfx()?.swing();
    const [fx, fz] = api.facing(), p = api.player, big = comboStep === 3, reach = big ? 3.9 : 3;
    if (!slash) {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.arc(32, 36, 22, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
      slash = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xaaddff }));
      slash.visible = false; api.scene.add(slash);
    }
    slash.scale.setScalar(big ? 5 : 3); slash.material.color.setHex(big ? 0xffd23f : comboStep === 2 ? 0x9ff0ff : 0xaaddff); slash.material.rotation = comboStep === 2 ? 0.6 : comboStep === 3 ? -0.4 : 0;
    slash.position.set(p.x + fx * 1.5, p.y + 0.9, p.z + fz * 1.5); slash.visible = true; slash.userData.t = big ? 0.28 : 0.18; slash.userData.max = slash.userData.t;
    if (big) { const f = api.fx && api.fx(); if (f && f.ring) f.ring(p.x, p.y + 0.15, p.z, 0xffd23f, 4.2); api.shake && api.shake(0.5); }
    api.showMessage(comboStep > 1 ? `Combo ×${comboStep}` : '', 0.5);
    try { api.onSwing && api.onSwing(p.x, p.z, fx, fz, big); } catch (_) { /* opcjonalne */ }
    let hit = 0;
    for (const e of api.hazards) {
      if (!isEnemy(e)) continue;
      e.obj.getWorldPosition(api.tmp);
      const dx = api.tmp.x - p.x, dz = api.tmp.z - p.z, d = Math.hypot(dx, dz);
      if (d > reach || d < 0.01 || (!big && (dx * fx + dz * fz) / d < 0.15)) continue;
      const ef = [Math.sin(e.obj.rotation.y), Math.cos(e.obj.rotation.y)];
      const behind = ef[0] * (p.x - api.tmp.x) + ef[1] * (p.z - api.tmp.z) < 0; // wróg patrzy w przeciwną stronę niż gracz
      hurtEnemy(e, (big ? 2 : 1) + (behind ? 1 : 0), behind ? 'Cios w plecy!' : '');
      const push = big ? 2.2 : 1.1; e.obj.position.x += dx / d * push; e.obj.position.z += dz / d * push; hit++;
    }
    if (hit) { api.sfx()?.hit(); api.updateBossBar(); }
  }
  // Rzut kamieniem albo strzał z łuku (jeśli masz strzały w plecaku).
  function shoot() {
    throwCd = 0.7;
    const [fx, fz] = api.facing(), p = api.player, arrow = api.takeItem && api.takeItem('arrow');
    const m = new THREE.Mesh(arrow ? new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5).rotateX(Math.PI / 2) : shotGeo, new THREE.MeshStandardMaterial({ color: arrow ? 0xd9c9a0 : 0x8a8f99, roughness: 0.8 }));
    m.position.set(p.x + fx * 0.9, p.y + 1.1, p.z + fz * 0.9); m.rotation.y = Math.atan2(fx, fz); api.scene.add(m);
    shots.push({ m, vx: fx * (arrow ? 34 : 22), vy: arrow ? 0.4 : 3, vz: fz * (arrow ? 34 : 22), t: 1.4, dmg: arrow ? 2 : 1 });
    api.sfx()?.swing(); api.showMessage(arrow ? 'Strzał!' : 'Rzut kamieniem', 0.5);
  }
  function shotsUpdate(dt) {
    for (let k = shots.length - 1; k >= 0; k--) {
      const s = shots[k]; s.t -= dt; s.vy -= 9 * dt;
      s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt;
      let gone = s.t <= 0 || s.m.position.y < api.groundAt(s.m.position.x, s.m.position.z);
      if (!gone) for (const e of api.hazards) {
        if (!isEnemy(e)) continue; e.obj.getWorldPosition(api.tmp);
        if (Math.hypot(api.tmp.x - s.m.position.x, api.tmp.z - s.m.position.z) < 1.1 && Math.abs(api.tmp.y + 1 - s.m.position.y) < 1.8) { hurtEnemy(e, s.dmg, s.m.position.y > api.tmp.y + 1.5 ? 'Strzał w głowę!' : ''); api.updateBossBar(); gone = true; break; }
      }
      if (gone) { try { api.onShot && api.onShot(s.m.position.x, s.m.position.z); } catch (_) { /* opcjonalne */ } api.scene.remove(s.m); s.m.geometry.dispose?.(); shots.splice(k, 1); }
    }
  }

  // ---------- Dodatki 1.09b ----------
  // Minimapa: radar z graczem, celami, monetami, wrogami i pojazdami wokół.
  let mini = null, mctx = null;
  if (api.gs.showMinimap !== false) {
    mini = document.createElement('canvas');
    mini.className = 'kai-minimap'; mini.width = mini.height = 160;
    hud.appendChild(mini); mctx = mini.getContext('2d');
  }
  const drawMini = () => {
    if (!mctx) return;
    const R = 55, S = 160, c = S / 2, p = api.player, [fx, fz] = api.facing();
    const ang = Math.atan2(fx, fz);
    mctx.clearRect(0, 0, S, S);
    mctx.save(); mctx.beginPath(); mctx.arc(c, c, c - 2, 0, 6.283); mctx.clip();
    mctx.fillStyle = 'rgba(8,14,28,0.72)'; mctx.fillRect(0, 0, S, S);
    mctx.strokeStyle = 'rgba(120,150,220,0.25)'; mctx.lineWidth = 1;
    for (const r of [0.33, 0.66, 1]) { mctx.beginPath(); mctx.arc(c, c, (c - 2) * r, 0, 6.283); mctx.stroke(); }
    const dot = (e, col, rad) => {
      e.obj.getWorldPosition(api.tmp);
      const dx = api.tmp.x - p.x, dz = api.tmp.z - p.z;
      // obrót tak, by kierunek patrzenia gracza był „do góry”
      const rx = dx * Math.cos(ang) - dz * Math.sin(ang), rz = dx * Math.sin(ang) + dz * Math.cos(ang);
      let x = c + rx / R * (c - 4), y = c - rz / R * (c - 4);
      const d = Math.hypot(x - c, y - c), lim = c - 6;
      if (d > lim) { x = c + (x - c) / d * lim; y = c + (y - c) / d * lim; }
      mctx.fillStyle = col; mctx.beginPath(); mctx.arc(x, y, rad, 0, 6.283); mctx.fill();
    };
    for (const e of api.entries.values()) {
      if (!e.logical && e.logical !== undefined) continue;
      const t = e.data.type;
      if (t === 'goal' || e.comps.goal) dot(e, '#ffd23f', 4.5);
      else if (t === 'checkpoint') dot(e, '#7af0a8', 3.5);
      else if (e.comps.collectible) dot(e, '#f5c842', 2);
      else if (e.comps.chaser || e.comps.stompable || ENEMY_TYPES.has(t)) dot(e, '#ef4444', 3);
      else if (e.comps.vehicle) dot(e, '#60a5fa', 3.5);
    }
    mctx.restore();
    mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.moveTo(c, c - 7); mctx.lineTo(c + 5, c + 6); mctx.lineTo(c, c + 3); mctx.lineTo(c - 5, c + 6); mctx.closePath(); mctx.fill();
    mctx.strokeStyle = 'rgba(160,190,255,0.6)'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(c, c, c - 2, 0, 6.283); mctx.stroke();
  };
  // Wstrząs kamery i „kopniak” pola widzenia przy nitro.
  let shakeK = 0, fovExtra = 0;
  const flashEl = document.createElement('div');
  flashEl.className = 'kai-dmg'; hud.appendChild(flashEl);
  // Znaczniki punktów z combo.
  let combo = 0, comboT = 0, maxCombo = 0;
  const popup = (text, cls = '') => {
    const d = document.createElement('div');
    d.className = 'kai-pop ' + cls; d.textContent = text;
    d.style.left = (42 + Math.random() * 16) + '%';
    hud.appendChild(d); setTimeout(() => d.remove(), 1100);
  };
  // Światła pojazdu w nocy.
  let head = null;
  // Boss w fazach: szał przy 66% i 33% życia oraz fala uderzeniowa, przed którą trzeba skoczyć.
  let bossPhase = 1, waveT = 3, wave = null;
  const bossUpdate = (dt) => {
    const boss = api.hazards.find(e => e.comps.stompable && e.logical && e.hpMax);
    if (!boss) { if (wave) wave.visible = false; return; }
    const ratio = boss.hp / boss.hpMax, ph = ratio > 0.66 ? 1 : ratio > 0.33 ? 2 : 3;
    if (ph !== bossPhase) {
      bossPhase = ph; shakeK = 1; flashEl.className = 'kai-dmg boss'; void flashEl.offsetWidth; flashEl.classList.add('go');
      api.showMessage(ph === 2 ? 'Boss wpada w szał! Uważaj na fale uderzeniowe: skacz!' : 'Ostatnia faza! Boss jest wściekły!', 3);
      api.sfx()?.hit();
    }
    if (ph >= 2) {
      waveT -= dt;
      if (!wave) {
        const c = document.createElement('canvas'); c.width = c.height = 128;
        const g = c.getContext('2d'); g.strokeStyle = '#ff5a3a'; g.lineWidth = 10; g.beginPath(); g.arc(64, 64, 52, 0, 6.283); g.stroke();
        wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        wave.rotation.x = -Math.PI / 2; wave.visible = false; api.scene.add(wave);
      }
      if (waveT <= 0 && !wave.userData.t) { wave.userData.t = 0.001; boss.obj.getWorldPosition(api.tmp); wave.position.set(api.tmp.x, api.groundAt(api.tmp.x, api.tmp.z) + 0.1, api.tmp.z); wave.visible = true; }
      if (wave.userData.t) {
        wave.userData.t += dt;
        const k = wave.userData.t / 1.0;
        wave.scale.setScalar(2 + k * 16); wave.material.opacity = 1 - k * 0.5;
        if (k >= 1) {
          wave.visible = false; wave.userData.t = 0; waveT = ph === 3 ? 3 : 4.5;
          const dx = api.player.x - wave.position.x, dz = api.player.z - wave.position.z, d = Math.hypot(dx, dz);
          if (d < 9 && api.player.y - api.groundAt(api.player.x, api.player.z) < 0.7) { api.hurt('Fala uderzeniowa!'); }
          shakeK = Math.max(shakeK, 0.6);
        }
      }
    }
  };

  return {
    counters: () => counters,
    hurtEnemy: (e, d, t) => hurtEnemy(e, d, t),
    maxCombo: () => maxCombo,
    shake(k) { shakeK = Math.max(shakeK, k); },
    damageFlash() { flashEl.className = 'kai-dmg'; void flashEl.offsetWidth; flashEl.classList.add('go'); shakeK = Math.max(shakeK, 0.5); },
    onScore(delta) {
      if (delta <= 0) return;
      comboT = 2.6; combo++; if (combo > maxCombo) maxCombo = combo;
      popup('+' + delta);
      if (combo >= 3 && !this._busy) { this._busy = true; const bonus = (combo - 2) * 2; popup(`COMBO ×${combo}  +${bonus}`, 'combo'); api.addScore(bonus); this._busy = false; }
    },
    applyCamera(camera, baseFov, dt, nitroOn) {
      shakeK = Math.max(0, shakeK - dt * 2.2);
      fovExtra += ((nitroOn ? 14 : 0) - fovExtra) * Math.min(1, dt * 4);
      if (shakeK > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shakeK * 0.5, (Math.random() - 0.5) * shakeK * 0.4, (Math.random() - 0.5) * shakeK * 0.5));
      const f = baseFov + fovExtra;
      if (Math.abs(camera.fov - f) > 0.05) { camera.fov = f; camera.updateProjectionMatrix(); }
    },
    headlights(vehicleObj, night) {
      if (!vehicleObj) return;
      if (!head) {
        head = new THREE.SpotLight(0xfff1c8, 0, 55, 0.55, 0.6, 1.2);
        head.castShadow = true; head.shadow.mapSize.set(1024, 1024); head.shadow.bias = -0.0006;
        head.position.set(0, 1, 2.3); head.target.position.set(0, 0.2, 16);
        vehicleObj.add(head, head.target);
      }
      head.intensity = night > 0.35 ? night * 90 : 0;
    },
    event(ev) {
      if (ev.type === 'collect') counters.collect++;
      if (ev.type === 'defeat') counters.defeat++;
      if (ev.type === 'touch' && api.entries.get(ev.target)?.data.type === 'chest') counters.chests++;
    },
    update(dt, state) {
      atkCd = Math.max(0, atkCd - dt); comboWin = Math.max(0, comboWin - dt); throwCd = Math.max(0, throwCd - dt); shotsUpdate(dt);
      if (api.consume('r') && throwCd <= 0 && !state.driving && !state.frozen) shoot();
      if (slash && slash.visible) { slash.userData.t -= dt; slash.material.opacity = Math.max(0, slash.userData.t / (slash.userData.max || 0.18)); if (slash.userData.t <= 0) slash.visible = false; }
      if (api.consume('f') && atkCd <= 0 && !state.driving && !state.frozen) attack();
      if (shopOn && api.consume('b') && !state.frozen) toggleShop();
      if (shopOpen) renderShop();
      if (missions.length) check();
      // Dynamiczna muzyka: bliskość wrogów, boss i mało czasu podnoszą napięcie.
      let target = 0;
      let near = 1e9;
      for (const e of api.chasers) { if (!e.logical) continue; e.obj.getWorldPosition(api.tmp); near = Math.min(near, Math.hypot(api.tmp.x - api.player.x, api.tmp.z - api.player.z)); }
      if (near < 22) target = Math.max(target, 1 - near / 22);
      const left = api.timeLeft();
      if (left != null && left < 20) target = Math.max(target, 0.6 + 0.4 * (1 - left / 20));
      if (state.driving) target = Math.max(target, Math.min(1, Math.abs(state.speedK || 0)) * 0.8);
      intensity += (target - intensity) * Math.min(1, dt * 1.5);
      api.setMusicIntensity(intensity);
      bossUpdate(dt);
      comboT -= dt; if (comboT <= 0) combo = 0;
      miniT += dt; if (miniT > 0.06) { miniT = 0; drawMini(); }
    },
    get shopOpen() { return shopOpen; },
    dispose() { panel?.remove(); shop?.remove(); mini?.remove(); flashEl.remove(); if (slash) api.scene.remove(slash); }
  };
}
