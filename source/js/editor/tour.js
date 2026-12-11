// Ekran powitalny i samouczek: podświetla element interfejsu i opisuje, co w nim kliknąć.
// Bez zależności od three.js. Kroki podaje wywołujący (app.js).

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

import { art } from './wizard-art.js';

let activeTour = null;

// Ekran startowy: wybór szablonu albo pustego projektu. onPick(id) – id szablonu albo null (pusty).
export function showWelcome(templates, onPick) {
  closeWelcome();
  const wrap = document.createElement('div');
  wrap.className = 'welcome-backdrop';
  wrap.innerHTML = `
    <div class="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <h2 id="welcome-title">Witaj w KAI Game Engine</h2>
      <p>Zacznij od gotowej gry i ją zmieniaj. Wybierz punkt startu, a potem pojawi się krótki samouczek.</p>
      <div class="welcome-cards">
        <button class="welcome-card wizard" style="--i:0" data-pick="__wizard__"><span class="wimg">${art('collect')}</span><span><strong>✨ Kreator gry</strong><br><span>Ułóż własną grę z formularza: 9 rodzajów, 5 motywów, bohaterowie, zwierzęta, wrogowie z AI, bonusy. Gotowa gra w minutę, sprawdzona botem.</span></span></button>
        ${templates.map((t, i) => `<button class="welcome-card" style="--i:${i}" data-pick="${esc(t.id)}"><strong>${esc(t.name)}</strong><span>${esc(t.hint || '')}</span></button>`).join('')}
        <button class="welcome-card" style="--i:${templates.length}" data-pick=""><strong>Pusty projekt</strong><span>Zacznij od zera i dodawaj obiekty sam.</span></button>
      </div>
      <div class="welcome-foot"><button data-skip class="small">Pomiń</button></div>
    </div>`;
  document.body.appendChild(wrap);
  wrap.addEventListener('click', (e) => {
    const card = e.target.closest('[data-pick]');
    if (card) { closeWelcome(); onPick(card.dataset.pick || null); return; }
    if (e.target.closest('[data-skip]') || e.target === wrap) { closeWelcome(); onPick(undefined); }
  });
  welcomeEl = wrap;
  wrap.querySelector('.welcome-card')?.focus();
}

let welcomeEl = null;
export function closeWelcome() {
  if (welcomeEl) welcomeEl.remove();
  welcomeEl = null;
}

// Samouczek. steps: [{ sel, title, text }]. onEnd() po ukończeniu lub pominięciu.
export function startTour(steps, onEnd = () => {}) {
  stopTour(false);
  const spot = document.createElement('div');
  spot.className = 'tour-spot';
  const card = document.createElement('div');
  card.className = 'tour-card';
  card.setAttribute('role', 'dialog');
  document.body.append(spot, card);

  let i = 0;
  const state = { spot, card, onEnd, keydown: null, resize: null };
  activeTour = state;

  const place = () => {
    const step = steps[i];
    const target = step.sel ? document.querySelector(step.sel) : null;
    const visible = !!target && target.getClientRects().length > 0;
    if (target && visible) {
      const r = target.getBoundingClientRect();
      spot.hidden = false;
      Object.assign(spot.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${r.height + 12}px` });
      const cw = 320, margin = 12;
      let top = r.bottom + margin;
      if (top + 180 > window.innerHeight) top = Math.max(margin, r.top - 180 - margin);
      const left = Math.min(Math.max(margin, r.left), window.innerWidth - cw - margin);
      Object.assign(card.style, { left: `${left}px`, top: `${top}px` });
    } else {
      spot.hidden = true;
      Object.assign(card.style, { left: '50%', top: '50%', transform: 'translate(-50%,-50%)' });
    }
    card.style.transform = target && visible ? '' : 'translate(-50%,-50%)';
    card.innerHTML = `
      <div class="tour-step">Krok ${i + 1} z ${steps.length}</div>
      <h3>${esc(step.title)}</h3>
      <p>${esc(step.text)}</p>
      <div class="tour-btns">
        <button data-tour="skip" class="small">Pomiń</button>
        <span class="grow"></span>
        <button data-tour="back" class="small" ${i === 0 ? 'disabled' : ''}>Wstecz</button>
        <button data-tour="next" class="primary small">${i === steps.length - 1 ? 'Gotowe' : 'Dalej'}</button>
      </div>`;
    card.querySelector('[data-tour="next"]').focus();
  };

  card.addEventListener('click', (e) => {
    const act = e.target.closest('[data-tour]')?.dataset.tour;
    if (act === 'skip') return stopTour(true);
    if (act === 'back' && i > 0) { i--; place(); }
    if (act === 'next') {
      if (i >= steps.length - 1) return stopTour(true);
      i++; place();
    }
  });
  state.keydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); stopTour(true); } };
  state.resize = () => place();
  window.addEventListener('keydown', state.keydown, true);
  window.addEventListener('resize', state.resize);
  place();
}

// Zamyka samouczek. notify=true wywołuje onEnd.
export function stopTour(notify = true) {
  if (!activeTour) return;
  const t = activeTour;
  activeTour = null;
  t.spot.remove();
  t.card.remove();
  window.removeEventListener('keydown', t.keydown, true);
  window.removeEventListener('resize', t.resize);
  if (notify) t.onEnd();
}

export function tourRunning() { return !!activeTour; }

// Czy nad edytorem jest otwarty ekran powitalny lub samouczek (skróty klawiszowe wtedy milkną).
export function overlayOpen() { return !!activeTour || !!welcomeEl; }
