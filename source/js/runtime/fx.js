// Efekty dymu (ognisko). Obiekty z userData.smoke dostają obłoczki, które unoszą się i zanikają.
import * as THREE from 'three';

export class TireSmoke {
  constructor(scene, n = 48) {
    this.items = [];
    for (let i = 0; i < n; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: 0xe8e8ee, transparent: true, opacity: 0, depthWrite: false }));
      sprite.visible = false; scene.add(sprite);
      this.items.push({ sprite, life: 0, vx: 0, vy: 0, vz: 0, max: 1 });
    }
    this.k = 0;
  }
  emit(x, y, z, vx = 0, vz = 0) {
    const it = this.items[this.k++ % this.items.length];
    it.life = it.max = 0.7 + Math.random() * 0.4;
    it.sprite.position.set(x + (Math.random() - .5) * 0.3, y, z + (Math.random() - .5) * 0.3);
    it.vx = vx * 0.2 + (Math.random() - .5) * 0.6; it.vy = 0.6 + Math.random() * 0.6; it.vz = vz * 0.2 + (Math.random() - .5) * 0.6;
    it.sprite.visible = true;
  }
  update(dt) {
    for (const it of this.items) {
      if (it.life <= 0) continue;
      it.life -= dt;
      if (it.life <= 0) { it.sprite.visible = false; continue; }
      const k = 1 - it.life / it.max;
      it.sprite.position.x += it.vx * dt; it.sprite.position.y += it.vy * dt; it.sprite.position.z += it.vz * dt;
      it.sprite.scale.setScalar(0.5 + k * 2.2);
      it.sprite.material.opacity = (1 - k) * 0.5;
    }
  }
}

let puffTex = null;
function puffTexture() {
  if (puffTex) return puffTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  puffTex = new THREE.CanvasTexture(c);
  return puffTex;
}

export class Smoke {
  constructor(root, perEmitter = 6) {
    this.puffs = [];
    const emitters = [];
    root.traverse(o => { if (o.userData?.smoke) emitters.push(o); });
    for (const group of emitters) {
      for (let i = 0; i < perEmitter; i++) {
        const mat = new THREE.SpriteMaterial({ map: puffTexture(), color: 0xc9d1da, transparent: true, opacity: 0, depthWrite: false });
        const sprite = new THREE.Sprite(mat);
        group.add(sprite);
        this.puffs.push({ sprite, t: i / perEmitter, wob: Math.random() * 6 });
      }
    }
  }

  update(dt) {
    for (const p of this.puffs) {
      p.t += dt * 0.22;
      if (p.t > 1) p.t -= 1;
      const k = p.t;
      p.sprite.position.set(Math.sin(k * 5 + p.wob) * 0.15, 1.1 + k * 2.6, 0);
      p.sprite.scale.setScalar(0.5 + k * 2.0);
      p.sprite.material.opacity = (1 - k) * 0.42 * Math.min(1, k / 0.12);
    }
  }
}
