// Ekrany gry: menu startowe, ekran ładowania i pomocnik w grze. Tylko DOM i CSS (css/game.css), bez grafik.
import { LOADING_TIPS, CONTROL_LINES, helperLine } from '../shared/helper-texts.js';

export const MENU_STYLES = ['none', 'classic', 'neon', 'retro', 'cinematic', 'comic', 'minimal'];
export const LOADING_STYLES = ['none', 'engine', 'bars', 'neon', 'retro', 'cinematic', 'tips'];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Menu startowe nad zamrożoną sceną. onPlay() po kliknięciu „Graj”. onSound(on) przełącza dźwięk. Zwraca { close }.
export function showMenu(container, { style, title, subtitle, goal, record, soundOn = true, custom, onPlay, onSound, saved = '', onContinue }) {
  const box = document.createElement('div');
  box.className = `kai-menu s-${style}`;
  box.innerHTML = `
    <div class="kai-menu-in">
      <div class="kai-menu-logo">${esc(title)}</div>
      ${subtitle ? `<div class="kai-menu-sub">${esc(subtitle)}</div>` : ''}
      <div class="kai-menu-btns">
        ${saved ? `<button type="button" class="kai-mb main" data-m="continue">⏩ Kontynuuj <small>${esc(saved)}</small></button>` : ''}
        <button type="button" class="kai-mb${saved ? '' : ' main'}" data-m="play">${saved ? '↺ Nowa gra' : '▶ Graj'}</button>
        <button type="button" class="kai-mb" data-m="how">Jak grać</button>
        <button type="button" class="kai-mb" data-m="sound">${soundOn ? '🔊 Dźwięk: wł.' : '🔇 Dźwięk: wył.'}</button>
      </div>
      ${record ? `<div class="kai-menu-rec">${esc(record)}</div>` : ''}
      <div class="kai-menu-how" hidden>
        ${goal ? `<p class="goal">${esc(goal)}</p>` : ''}
        <table>${CONTROL_LINES.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table>
      </div>
    </div>`;
  if (custom) {
    if (custom.accent) box.style.setProperty('--m-accent', custom.accent);
    if (custom.bg) box.style.background = custom.bg.startsWith('#') || custom.bg.startsWith('rgb') ? custom.bg : custom.bg;
    if (custom.color) box.style.color = custom.color;
    if (custom.play && !saved) box.querySelector('[data-m="play"]').textContent = '▶ ' + custom.play;
    if (custom.how === false) box.querySelector('[data-m="how"]').remove();
    box.classList.add('custom');
  }
  container.appendChild(box);
  let on = soundOn;
  const how = box.querySelector('.kai-menu-how');
  const handler = (e) => {
    const m = e.target.closest('[data-m]')?.dataset.m;
    if (!m) return;
    if (m === 'continue') { close(); onContinue ? onContinue() : onPlay(); }
    else if (m === 'play') { close(); onPlay(); }
    else if (m === 'how') how.hidden = !how.hidden;
    else if (m === 'sound') { on = !on; e.target.closest('[data-m]').textContent = on ? '🔊 Dźwięk: wł.' : '🔇 Dźwięk: wył.'; onSound?.(on); }
  };
  const onKey = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); close(); onPlay(); } };
  box.addEventListener('click', handler);
  window.addEventListener('keydown', onKey, true);
  function close() { window.removeEventListener('keydown', onKey, true); box.classList.add('out'); setTimeout(() => box.remove(), 260); }
  return { close: () => { window.removeEventListener('keydown', onKey, true); box.remove(); } };
}

// Ekran ładowania z paskiem i wskazówkami. seconds: czas trwania. Zwraca { cancel }.
export function showLoading(container, { style, title, tips, seconds = 1.6 }, onDone) {
  const list = (tips && tips.length ? tips : LOADING_TIPS);
  const box = document.createElement('div');
  box.className = `kai-load s-${style}`;
  box.innerHTML = `
    <div class="kai-load-in">
      <div class="kai-load-title">${esc(title)}</div>
      <div class="kai-load-spin"><i></i><i></i><i></i></div>
      <div class="kai-load-bar"><span></span></div>
      <div class="kai-load-pct">0%</div>
      <div class="kai-load-tip"></div>
    </div>`;
  container.appendChild(box);
  const bar = box.querySelector('.kai-load-bar span'), pct = box.querySelector('.kai-load-pct'), tip = box.querySelector('.kai-load-tip');
  let t0 = performance.now(), idx = Math.floor(Math.random() * list.length), done = false, raf = 0;
  tip.textContent = list[idx];
  const total = Math.max(0.4, seconds) * 1000;
  let lastTip = t0;
  const tick = (now) => {
    if (done || !box.isConnected) return;
    const p = Math.min(1, (now - t0) / total);
    const eased = 1 - Math.pow(1 - p, 2);
    bar.style.width = `${Math.round(eased * 100)}%`; pct.textContent = `${Math.round(eased * 100)}%`;
    if (now - lastTip > 1100) { idx = (idx + 1) % list.length; tip.textContent = list[idx]; lastTip = now; }
    if (p >= 1) { done = true; box.classList.add('out'); setTimeout(() => { box.remove(); onDone(); }, 220); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return { cancel: () => { done = true; cancelAnimationFrame(raf); box.remove(); } };
}

// Pomocnik w grze: dymek w lewym dolnym rogu z awatarem. say(kind, vars) pokazuje linię; wewnętrzne odstępy chronią przed spamem.
export function createGameHelper(hud, cfg = {}) {
  const tone = cfg.tone || 'friendly';
  const name = cfg.name || 'Kai';
  const el = document.createElement('div');
  el.className = 'kai-helper';
  el.hidden = true;
  el.innerHTML = `<span class="kai-helper-av">${esc(name.slice(0, 1).toUpperCase())}</span><div><b>${esc(name)}</b><span class="kai-helper-t"></span></div>`;
  hud.appendChild(el);
  const text = el.querySelector('.kai-helper-t');
  let hideAt = 0, lastSay = -99, clock = 0;
  const said = new Set();
  const api = {
    enabled: cfg.on !== false && tone !== 'off',
    // once: powtórz tylko raz w grze; minGap: minimalny odstęp od poprzedniej linii (s).
    say(kind, vars = {}, { once = false, minGap = 4 } = {}) {
      if (!api.enabled) return false;
      if (once && said.has(kind)) return false;
      if (clock - lastSay < minGap) return false;
      const line = helperLine(tone, kind, { name, ...vars });
      if (!line) return false;
      said.add(kind);
      text.textContent = line;
      el.hidden = false;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
      lastSay = clock;
      hideAt = clock + Math.max(3.2, line.length / 14);
      return true;
    },
    tick(dt) { clock += dt; if (!el.hidden && clock > hideAt) el.hidden = true; },
    get clock() { return clock; },
    dispose() { el.remove(); }
  };
  return api;
}
