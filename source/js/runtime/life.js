// Żywy świat (1.11): obrażenia aut, przechodnie, policja i poziomy poszukiwania, burza z błyskawicami, wiatr w drzewach.
import * as THREE from 'three';
import { buildObject } from './builders.js';
import { createObject } from '../shared/project.js';
import { animateRig } from './characters.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const PED_TYPES = ['person', 'scientist', 'chef', 'doctor', 'mechanic', 'cowboy'];

export function createLife(api) {
  const { scene, hud, player, settings, entries } = api;
  const on = settings.game?.life !== false;
  const hasCar = !!api.vehicleState;
  const roadCount = [...entries.values()].filter(e => e.data.type === 'road').length;
  const city = hasCar && (roadCount > 1 || settings.game?.pedestrians === true);
  const build = (type, x, z, color) => {
    const data = createObject(type, color ? { color } : {});
    const obj = buildObject(data, api.ctx);
    obj.position.set(x, api.groundAt(x, z), z);
    scene.add(obj);
    return obj;
  };

  // ---------- Stan auta ----------
  const car = { hp: 100, smoke: [], repairT: 0 };
  const bar = document.createElement('div');
  bar.className = 'kai-carhp'; bar.innerHTML = '<span>AUTO</span><i></i>'; bar.hidden = true;
  const crack = document.createElement('div'); crack.className = 'kai-crack'; crack.hidden = true;
  const stars = document.createElement('div'); stars.className = 'kai-stars'; stars.hidden = true;
  if (on) hud.append(bar, crack, stars);
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 1, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
  for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: 0x555555, transparent: true, opacity: 0, depthWrite: false })); s.userData.t = i / 10; s.visible = false; scene.add(s); car.smoke.push(s); }

  // ---------- Przechodnie ----------
  const peds = [];
  const spawnPed = () => {
    const a = Math.random() * 6.283, d = rnd(25, 60);
    const x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
    const type = PED_TYPES[Math.floor(Math.random() * PED_TYPES.length)];
    let obj; try { obj = build(type, x, z); } catch (_) { return; }
    obj.rotation.y = Math.random() * 6.283;
    peds.push({ obj, st: { phase: 0, speed: 0, x, y: 0, z, init: false }, dir: obj.rotation.y, t: 0, down: 0 });
  };
  const wanted = { level: 0, heat: 0, quiet: 0 };
  const cops = [];
  const addHeat = (n, why) => {
    wanted.heat += n; wanted.quiet = 0;
    const lv = Math.min(3, Math.floor(wanted.heat / 2));
    if (lv > wanted.level) { wanted.level = lv; api.showMessage(`Poszukiwany! Poziom ${lv}${why ? ': ' + why : ''}`, 2.4); }
  };
  const spawnCop = (ahead) => {
    const hx = Math.sin(api.heading()), hz = Math.cos(api.heading());
    const d = ahead ? 70 : -60 + rnd(-10, 10);
    let obj; try { obj = build('police', player.x + hx * d, player.z + hz * d); } catch (_) { return; }
    cops.push({ obj, v: 0, h: ahead ? api.heading() + Math.PI : api.heading() });
  };

  // ---------- Burza i wiatr ----------
  let storm = settings.weather?.type === 'storm';
  const flash = document.createElement('div'); flash.className = 'kai-flash'; hud.appendChild(flash);
  let bolt = rnd(5, 10), boltK = 0;
  const swayers = [...entries.values()].filter(e => ['tree', 'pine', 'bush', 'palm', 'oak', 'birch', 'willow', 'cypress'].includes(e.data.type));
  let swayT = 0;

  const o = {
    hp: () => car.hp,
    wanted: () => wanted.level,
    setStorm(v) { storm = !!v; if (!storm) flash.style.opacity = '0'; },
    repair(n) { car.hp = Math.min(100, car.hp + n); },
    speedCap: () => (!on ? 1 : car.hp <= 0 ? 0.25 : car.hp < 25 ? 0.6 : car.hp < 50 ? 0.85 : 1),
    onCrash(speed) {
      if (!on) return;
      const dmg = Math.min(40, speed * 1.4);
      car.hp = Math.max(0, car.hp - dmg);
      if (car.hp <= 0) api.showMessage('Silnik padł! Dojedź do warsztatu lub stacji.', 3);
      if (speed > 9 && city && wanted.level < 1 && peds.some(p => Math.hypot(p.obj.position.x - player.x, p.obj.position.z - player.z) < 25)) addHeat(1, 'wypadek');
    },
    update(dt, driving) {
      if (!on) return;
      // HUD auta
      bar.hidden = !driving || !hasCar;
      if (driving) {
        bar.querySelector('i').style.width = car.hp + '%';
        bar.classList.toggle('low', car.hp < 35);
        crack.hidden = car.hp > 40;
        crack.style.opacity = String(Math.min(1, (40 - car.hp) / 40 + 0.2));
        // naprawa przy stacji i garażu
        car.repairT -= dt;
        if (car.hp < 100 && car.repairT <= 0) {
          for (const e of entries.values()) {
            if (e.data.type !== 'garage' && e.data.type !== 'gasstation') continue;
            e.obj.getWorldPosition(api.tmp);
            if (Math.hypot(api.tmp.x - player.x, api.tmp.z - player.z) < 7 && Math.abs(api.speed()) < 6) { car.hp = Math.min(100, car.hp + 40); car.repairT = 2; api.showMessage('Naprawa w warsztacie: +40 wytrzymałości auta', 2); api.sfx()?.hit(); break; }
          }
        }
      }
      // dym spod maski
      const sm = driving && car.hp < 55;
      const hx = Math.sin(api.heading()), hz = Math.cos(api.heading());
      for (const s of car.smoke) {
        s.visible = sm;
        if (!sm) continue;
        s.userData.t = (s.userData.t + dt * (car.hp < 25 ? 0.7 : 0.45)) % 1;
        const k = s.userData.t;
        s.position.set(player.x + hx * 1.8 + Math.sin(k * 6 + s.id) * 0.2, player.y + 1 + k * 3, player.z + hz * 1.8);
        s.scale.setScalar(0.7 + k * 2.2);
        s.material.opacity = (1 - k) * (car.hp < 25 ? 0.7 : 0.4);
        s.material.color.setHex(car.hp < 25 ? 0x1a1a1a : 0x777777);
      }
      // przechodnie
      if (city) {
        while (peds.length < 16) spawnPed();
        const sp = Math.abs(api.speed());
        for (let i = peds.length - 1; i >= 0; i--) {
          const p = peds[i], pos = p.obj.position;
          const dx = pos.x - player.x, dz = pos.z - player.z, d = Math.hypot(dx, dz);
          if (d > 80) { scene.remove(p.obj); peds.splice(i, 1); continue; }
          if (p.down > 0) {
            p.down -= dt; p.obj.rotation.x = Math.min(1.5, p.obj.rotation.x + dt * 6);
            if (p.down <= 0) { scene.remove(p.obj); peds.splice(i, 1); }
            continue;
          }
          let v = 1.2;
          if (driving && d < 14 && sp > 3) { p.dir = Math.atan2(dx, dz) + rnd(-0.4, 0.4); v = 4.5; }
          else { p.t -= dt; if (p.t <= 0) { p.dir += rnd(-1, 1); p.t = rnd(2, 5); } }
          const nx = pos.x + Math.sin(p.dir) * v * dt, nz = pos.z + Math.cos(p.dir) * v * dt;
          if (!api.blocked(nx, nz, api.groundAt(nx, nz))) { pos.x = nx; pos.z = nz; pos.y = api.groundAt(nx, nz); } else p.dir += 2;
          p.obj.rotation.y = p.dir;
          animateRig(p.obj, p.st, dt, api.elapsed());
          if (driving && d < 1.7 && sp > 5) {
            p.down = 1.4; api.addScore(-5); api.sfx()?.hit(); api.shake(0.4);
            api.showMessage('Potrąciłeś przechodnia!', 1.6);
            addHeat(2, 'potrącenie');
          }
        }
      }
      // policja
      if (city && driving) {
        wanted.quiet += dt;
        if (wanted.quiet > 25 && wanted.heat > 0) { wanted.heat = Math.max(0, wanted.heat - dt * 0.25); wanted.level = Math.min(wanted.level, Math.floor(wanted.heat / 2)); }
        stars.hidden = wanted.level < 1; stars.textContent = '★'.repeat(wanted.level) + '☆'.repeat(3 - wanted.level);
        const want = wanted.level === 0 ? 0 : wanted.level + 0;
        if (cops.length < want) spawnCop(wanted.level >= 3 && cops.length === 2);
        for (let i = cops.length - 1; i >= 0; i--) {
          const c = cops[i], pos = c.obj.position;
          const dx = player.x - pos.x, dz = player.z - pos.z, d = Math.hypot(dx, dz);
          if (wanted.level === 0 && d > 40) { scene.remove(c.obj); cops.splice(i, 1); continue; }
          if (d > 150) { scene.remove(c.obj); cops.splice(i, 1); continue; }
          const want2 = Math.atan2(dx, dz);
          let da = want2 - c.h; da = Math.atan2(Math.sin(da), Math.cos(da));
          c.h += da * Math.min(1, dt * 2.4);
          const top = 13 + wanted.level * 3;
          c.v += ((d > 5 ? top : 2) - c.v) * Math.min(1, dt * 1.5);
          const nx = pos.x + Math.sin(c.h) * c.v * dt, nz = pos.z + Math.cos(c.h) * c.v * dt;
          if (api.blocked(nx, nz, api.groundAt(nx, nz))) { c.h += 0.9; c.v *= 0.5; } else { pos.x = nx; pos.z = nz; pos.y = api.groundAt(nx, nz); }
          c.obj.rotation.y = c.h;
          if (d < 3.4 && c.hitT === undefined) c.hitT = 0;
          if (c.hitT !== undefined) { c.hitT += dt; if (c.hitT > 1.2) c.hitT = undefined; else if (c.hitT < dt * 2) { api.hurt('Aresztowanie!'); o.onCrash(8); api.shake(0.7); } }
        }
      } else if (!driving) { stars.hidden = true; }
    }
    ,
    ambient(dt) {
      // wiatr w drzewach
      swayT += dt;
      const wind = storm ? 0.1 : (settings.weather?.type === 'rain' ? 0.05 : 0.025);
      const t = api.elapsed();
      for (let i = 0; i < swayers.length; i += 1) {
        const e = swayers[i]; if (!e.obj.visible) continue;
        e.obj.rotation.z = Math.sin(t * 1.6 + i * 0.7) * wind;
      }
      if (!storm) return;
      bolt -= dt;
      if (bolt <= 0) { bolt = rnd(6, 14); boltK = 1; const nearK = Math.random(); setTimeout(() => api.sfx()?.thunder(nearK), (1 - nearK) * 3200 + 250); }
      if (boltK > 0) { boltK = Math.max(0, boltK - dt * 3); flash.style.opacity = String(Math.min(0.85, boltK * (Math.random() > 0.3 ? 1 : 0.4))); } else flash.style.opacity = '0';
    },
    dispose() { bar.remove(); crack.remove(); stars.remove(); flash.remove(); for (const p of peds) scene.remove(p.obj); for (const c of cops) scene.remove(c.obj); car.smoke.forEach(s => scene.remove(s)); }
  };
  return o;
}
