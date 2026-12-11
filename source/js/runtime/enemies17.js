// 1.22: style walki wrogów. Komponent „archetype” zmienia zachowanie goniącego wroga:
//  shooter – trzyma dystans i strzela kulami (uciekaj lub użyj uniku C / tarczy Q),
//  charger – zatrzymuje się, mruga na czerwono i szarżuje w linii prostej,
//  brute   – wolny i duży, uderza falą uderzeniową, gdy podejdziesz blisko (skacz!).
import * as THREE from 'three';

const shotGeo = new THREE.SphereGeometry(0.22, 10, 8);

export function createEnemies17(api) {
  const { scene, player, chasers } = api;
  const shots = [];
  const list = [];
  const tmp = new THREE.Vector3();

  for (const e of chasers) {
    const a = e.comps.archetype;
    if (!a || !a.kind || a.kind === 'none') continue;
    e.arch = { kind: a.kind, cd: 1.5 + Math.random() * 2, t: 0, phase: 'idle', dir: [0, 0], busy: false, keep: 0 };
    if (a.kind === 'shooter') e.arch.keep = 11;
    if (a.kind === 'brute') { e.obj.scale.multiplyScalar(1.3); e.arch.baseScale = e.obj.scale.x; }
    list.push(e);
  }

  function flash(e, on) {
    e.obj.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      if (on) { if (!o.userData.__em) o.userData.__em = o.material.emissive.getHex(); o.material.emissive.setHex(0xff2a1a); }
      else if (o.userData.__em !== undefined) { o.material.emissive.setHex(o.userData.__em); }
    });
  }

  function fire(e, px, py, pz) {
    const m = new THREE.Mesh(shotGeo, new THREE.MeshBasicMaterial({ color: 0xff5a3c }));
    m.position.set(px, py + 1.3, pz);
    const dx = player.x - px, dz = player.z - pz, d = Math.hypot(dx, dz) || 1;
    const dy = (player.y + 1.0) - (py + 1.3);
    scene.add(m);
    shots.push({ m, vx: dx / d * 12, vz: dz / d * 12, vy: dy / d * 12, t: 0 });
    try { api.sfx()?.swing?.(); } catch (_) { /* dźwięk opcjonalny */ }
  }

  return {
    count: list.length,
    // zwraca true, gdy wróg jest „zajęty” i zwykłe ściganie ma być pominięte
    control(e, dist, dx, dz, h) {
      const A = e.arch; if (!A) return false;
      if (e.stun > 0) { e.stun -= h; return true; }
      return A.busy || (A.keep > 0 && dist < A.keep);
    },
    update(h) {
      for (const e of list) {
        if (!e.logical) continue;
        const A = e.arch; e.obj.getWorldPosition(tmp);
        const dx = player.x - tmp.x, dz = player.z - tmp.z, dist = Math.hypot(dx, dz) || 1;
        const alert = e.alert > 0;
        A.cd -= h;
        if (A.kind === 'shooter') {
          if (alert && dist < 24) e.obj.rotation.y = Math.atan2(dx, dz);
          if (alert && dist > 5 && dist < 22 && A.cd <= 0) { A.cd = 2.2 + Math.random() * 1.2; fire(e, tmp.x, tmp.y, tmp.z); }
        } else if (A.kind === 'charger') {
          if (A.phase === 'idle' && alert && dist > 4 && dist < 16 && A.cd <= 0) { A.phase = 'wind'; A.t = 0.8; A.busy = true; A.dir = [dx / dist, dz / dist]; flash(e, true); e.obj.rotation.y = Math.atan2(dx, dz); api.showMessage('⚠ Szarża!', 0.8); }
          else if (A.phase === 'wind') { A.t -= h; e.obj.rotation.y = Math.atan2(A.dir[0], A.dir[1]); e.obj.position.y += Math.sin(A.t * 60) * 0.01; if (A.t <= 0) { A.phase = 'dash'; A.t = 0.6; flash(e, false); } }
          else if (A.phase === 'dash') {
            A.t -= h; e.obj.position.x += A.dir[0] * 15 * h; e.obj.position.z += A.dir[1] * 15 * h;
            e.obj.position.y = api.groundAt(e.obj.position.x, e.obj.position.z);
            if (A.t <= 0) { A.phase = 'rest'; A.t = 1.0; }
          } else if (A.phase === 'rest') { A.t -= h; if (A.t <= 0) { A.phase = 'idle'; A.busy = false; A.cd = 3 + Math.random() * 1.5; } }
        } else if (A.kind === 'brute') {
          if (A.phase === 'idle' && alert && dist < 4.5 && A.cd <= 0) { A.phase = 'wind'; A.t = 0.7; A.busy = true; flash(e, true); }
          else if (A.phase === 'wind') {
            A.t -= h;
            if (A.t <= 0) {
              flash(e, false); A.phase = 'idle'; A.busy = false; A.cd = 3.2;
              const f = api.fx && api.fx(); if (f && f.ring) f.ring(tmp.x, tmp.y + 0.15, tmp.z, 0xff7a3c, 4.5);
              api.shake && api.shake(0.6);
              if (Math.hypot(player.x - tmp.x, player.z - tmp.z) < 4.2 && player.y < tmp.y + 0.9) api.hurt('Fala uderzeniowa! Skacz!');
            }
          }
        }
      }
      for (let i = shots.length - 1; i >= 0; i--) {
        const s = shots[i]; s.t += h;
        s.m.position.x += s.vx * h; s.m.position.y += s.vy * h; s.m.position.z += s.vz * h;
        const d = Math.hypot(s.m.position.x - player.x, s.m.position.z - player.z);
        const hit = d < 0.8 && Math.abs(s.m.position.y - (player.y + 0.9)) < 1.2;
        if (hit) api.hurt('Trafił cię pocisk!');
        if (hit || s.t > 3.2 || s.m.position.y < api.groundAt(s.m.position.x, s.m.position.z)) {
          scene.remove(s.m); s.m.material.dispose(); shots.splice(i, 1);
        }
      }
    },
    dispose() { for (const s of shots) { scene.remove(s.m); s.m.material.dispose(); } shots.length = 0; }
  };
}
