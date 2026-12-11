// Animacje: intro po starcie programu (bryły → logo → świat) oraz sekwencja ładowania po Play
// (napisy etapów z prawdziwymi liczbami). Tylko CSS i DOM, bez dodatkowej grafiki.

import { playJingle } from '../runtime/synth.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CUBE_COLORS = ['#2dd4bf', '#60a5fa', '#f5c842', '#e04848', '#a855f7', '#4ade80'];
const CUBE_POS = [
  ['-260px', '-140px', '120px'], ['240px', '-120px', '-180px'], ['-200px', '160px', '-60px'],
  ['220px', '140px', '160px'], ['-40px', '-200px', '-240px'], ['60px', '190px', '-120px']
];

// Intro 1.07: krótkie (ok. 3,4 s), z muzyką phonk generowaną na żywo, błyskami w rytm, drganiem ekranu, cząstkami i glitchem logo.
// Dźwięk startuje, jeśli przeglądarka na to pozwala; Enter/Esc/Spacja albo klik pomija. Zwraca { skip }.
export function playIntro(onDone = () => {}) {
  const root = document.createElement('div');
  root.className = 'intro2';
  root.innerHTML = `
    <canvas class="i2-canvas"></canvas>
    <div class="i2-grid"></div>
    <div class="i2-flash"></div>
    <div class="i2-center">
      <div class="i2-logo" data-t="KAI"><span>K</span><span>A</span><span>I</span></div>
      <div class="i2-sub">GAME ENGINE <b>1.23</b></div>
      <div class="i2-tag">Zrób grę w minutę</div>
    </div>
    <div class="i2-skip">Kliknij, żeby pominąć · <span class="i2-snd"></span></div>`;
  document.body.appendChild(root);
  const canvas = root.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const fit = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
  fit(); window.addEventListener('resize', fit);

  // Muzyka phonk (jeśli się da).
  let ac = null, stopMusic = null;
  const snd = root.querySelector('.i2-snd');
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    const start = () => { if (!stopMusic && ac.state === 'running') { stopMusic = playJingle(ac, ac.destination, 0.6); snd.textContent = '🔊'; } };
    ac.resume().then(start).catch(() => {});
    start();
    if (ac.state !== 'running') snd.textContent = '🔇 dotknij ekranu, by włączyć dźwięk';
  } catch (e) { snd.textContent = ''; }

  // Cząstki i linie prędkości rysowane na canvasie.
  const parts = [];
  const burst = (n, power) => {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, v = (0.4 + Math.random()) * power;
      parts.push({ x: canvas.width / 2, y: canvas.height / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, s: 3 + Math.random() * 7, c: ['#2dd4bf', '#60a5fa', '#f0abfc', '#f5c842', '#ef4444'][k % 5], rot: Math.random() * 6 });
    }
  };
  const t0 = performance.now();
  let raf = 0, finished = false, beatNo = 0;
  const BEAT = 60 / 140;
  const frame = (now) => {
    if (finished) return;
    const t = (now - t0) / 1000;
    ctx.fillStyle = 'rgba(5,6,12,0.28)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // linie prędkości
    ctx.strokeStyle = 'rgba(96,165,250,.35)';
    const cx = canvas.width / 2, cy = canvas.height / 2;
    for (let k = 0; k < 26; k++) {
      const a = k * 0.2417 + t * 0.2, r0 = 60 + ((t * 600 + k * 97) % 700), r1 = r0 + 40 + (k % 5) * 20;
      ctx.lineWidth = 1 + (k % 3);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.stroke();
    }
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += 0.08; p.life -= 0.018; p.rot += 0.1;
      if (p.life <= 0) continue;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 2, p.s, p.s); ctx.restore();
    }
    while (parts.length && parts[0].life <= 0) parts.shift();
    // uderzenia w rytm
    const bn = Math.floor(t / BEAT);
    if (bn > beatNo) { beatNo = bn; root.classList.remove('beat'); void root.offsetWidth; root.classList.add('beat'); if (bn % 2 === 0) burst(14, 7); }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  const timers = [];
  const at = (cls, ms) => timers.push(setTimeout(() => { root.classList.add(cls); if (cls === 'p-logo') burst(60, 13); if (cls === 'p-tag') burst(30, 9); }, ms));
  at('p-logo', 450); at('p-sub', 1150); at('p-tag', 1850); at('p-out', 3000);
  const finish = () => {
    if (finished) return;
    finished = true;
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', fit);
    if (stopMusic) stopMusic();
    setTimeout(() => { try { ac && ac.close(); } catch (e) { /* brak */ } }, 400);
    root.classList.add('gone');
    setTimeout(() => root.remove(), 260);
    onDone();
  };
  const onKey = (e) => { if (['Enter', 'Escape', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); finish(); } };
  window.addEventListener('keydown', onKey, true);
  root.addEventListener('pointerdown', () => { if (ac && ac.state !== 'running') { ac.resume().then(() => { if (!stopMusic) { stopMusic = playJingle(ac, ac.destination, 0.6); snd.textContent = '🔊'; } }).catch(() => {}); } else finish(); });
  timers.push(setTimeout(finish, 3500));
  return { skip: finish };
}

// Sekwencja ładowania po Play. lines: teksty z guide/generator; onDone po ostatniej linii.
// Zwraca { cancel } – anulowanie (np. Stop) kasuje nakładkę i nie wywołuje onDone.
export function runBoot(container, lines, onDone = () => {}) {
  const box = document.createElement('div');
  box.className = 'boot';
  box.innerHTML = `
    <div class="boot-top">
      <div class="boot-cube"><div class="boot-box">${'<i></i>'.repeat(6)}</div></div>
      <div><div class="boot-title">KAI GAME ENGINE <span>1.23</span></div><div class="boot-sub">Kod, AI i reszta · kodaiireszta.pl</div></div>
    </div>
    <div class="boot-log"></div>
    <div class="boot-bar"><span></span></div>
    <div class="boot-pct">0%</div>`;
  container.appendChild(box);
  const logEl = box.querySelector('.boot-log');
  const bar = box.querySelector('.boot-bar span');
  const pct = box.querySelector('.boot-pct');
  let i = 0;
  const tick = () => {
    if (!box.isConnected) return;
    if (i < lines.length) {
      const line = document.createElement('div');
      line.className = 'boot-line';
      line.innerHTML = `<span class="boot-ok">›</span> ${esc(lines[i])}`;
      logEl.appendChild(line);
      while (logEl.children.length > 12) logEl.firstChild.remove();
      i++;
      const p = Math.round((i / lines.length) * 100);
      bar.style.width = `${p}%`;
      pct.textContent = `${p}%`;
      setTimeout(tick, i < 14 ? 18 : 28);
    } else {
      box.classList.add('done');
      setTimeout(() => { if (box.isConnected) { box.remove(); onDone(); } }, 120);
    }
  };
  tick();
  return { cancel: () => box.remove() };
}
