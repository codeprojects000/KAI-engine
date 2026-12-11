// Pomocnik „Co dalej?” w prawym dolnym rogu: jedna lista kroków, podpowiedzi, wskazywanie kursorem i wykonywanie kroków za użytkownika.
// Dane (kroki, porada, wskazówka) dostarcza app.js; tu tylko interfejs.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DECLINED_KEY = 'kai-engine.assist.declined';

let cfg = null;
let els = null;
let open = false;
let hl = null;
let listOpen = false;
let lastId = null;
const skipped = new Set();
let currentAdvice = null;

export function initAssistant(config) {
  cfg = config;
  const dock = document.createElement('div');
  dock.className = 'ai-dock';
  dock.innerHTML = `
    <div class="ai-say" hidden></div>
    <div class="ai-bubble" hidden></div>
    <button class="ai-fab" id="ai-fab" title="Pomocnik: co zrobić dalej">
      <span class="ai-avatar">✦</span><span class="ai-fab-txt">Co dalej?</span><span class="ai-prog" id="ai-prog">0/0</span>
    </button>`;
  const pointer = document.createElement('div');
  pointer.className = 'ai-pointer';
  pointer.hidden = true;
  pointer.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l6 17 2.6-6.6L19 11z"/></svg>';
  document.body.append(dock, pointer);
  els = { say: dock.querySelector('.ai-say'), dock, bubble: dock.querySelector('.ai-bubble'), fab: dock.querySelector('.ai-fab'), prog: dock.querySelector('#ai-prog'), pointer };

  els.fab.addEventListener('click', () => (open ? close() : showAdvice()));
  els.bubble.addEventListener('click', (e) => {
    const t = e.target.closest('[data-ai]');
    if (!t) return;
    const act = t.dataset.ai;
    if (act === 'yes') showAdvice();
    else if (act === 'no') { localStorage.setItem(DECLINED_KEY, '1'); close(); }
    else if (act === 'close') close();
    else if (act === 'run') { cfg.run(currentAdvice?.action); refresh(); }
    else if (act === 'skip') { if (currentAdvice) skipped.add(currentAdvice.id); showAdvice(); }
    else if (act === 'unskip') { skipped.clear(); showAdvice(); }
    else if (act === 'list') { listOpen = !listOpen; render(); }
    else if (act === 'step') { cfg.run({ type: 'step', id: t.dataset.id }); refresh(); }
    else if (act === 'wizard') { cfg.run({ type: 'wizard' }); }
    else if (act === 'choose') { const kind = t.dataset.kind; if (kind) { cfg.run({ type: 'kit', kind }); refresh(); } }
  });
  window.addEventListener('resize', () => { if (open && hl) moveTo(hl); });
  updateFab();

  if (cfg.askOnLoad && !localStorage.getItem(DECLINED_KEY) && !localStorage.getItem('kai-engine.assist.asked')) {
    setTimeout(() => { localStorage.setItem('kai-engine.assist.asked', '1'); if (!open && !document.querySelector('.welcome-backdrop, .tour-card, .wiz-backdrop')) showQuestion(); }, 1800);
  }
}

function pop() { els.bubble.classList.remove('bump'); void els.bubble.offsetWidth; els.bubble.classList.add('bump'); }

function showQuestion() {
  open = true;
  els.bubble.hidden = false;
  els.bubble.innerHTML = `
    <div class="ai-head"><span class="ai-avatar">✦</span><strong>Pomocnik</strong></div>
    <p>Mogę prowadzić Cię krok po kroku: pokażę, co kliknąć, a w razie potrzeby zrobię to za Ciebie.</p>
    <div class="ai-btns"><button class="primary small" data-ai="yes">Tak, prowadź</button><button class="small" data-ai="no">Nie, dziękuję</button></div>`;
  pop();
}

function showAdvice() {
  open = true;
  render(true);
}

function render(movePointer = false) {
  if (!open) return;
  const a = currentAdvice = cfg.advise([...skipped]);
  const items = cfg.checklist();
  const done = items.filter(i => i.done).length;
  const tip = cfg.tip?.() || '';
  els.bubble.hidden = false;
  els.bubble.innerHTML = `
    <div class="ai-head"><span class="ai-avatar">✦</span><strong>Co dalej?</strong><span class="ai-count">${done}/${items.length}</span><button class="ai-x" data-ai="close" title="Zamknij">×</button></div>
    <div class="ai-bar"><i style="width:${items.length ? Math.round(done / items.length * 100) : 0}%"></i></div>
    <p class="ai-main">${esc(a.text)}</p>
    ${a.action?.type === 'choose' ? `<div class="ai-choices">${a.action.options.map(o => `<button class="small" data-ai="choose" data-kind="${esc(o.id)}">${esc(o.label)}<small>${esc(o.goal)}</small></button>`).join('')}</div>` : ''}
    <div class="ai-btns">
      ${a.action && a.action.type !== 'choose' ? '<button class="primary small" data-ai="run">Zrób to za mnie</button>' : ''}
      ${a.id !== 'done' ? '<button class="small" data-ai="skip" title="Przejdź do kolejnej podpowiedzi">Później ›</button>' : ''}
      <button class="small" data-ai="wizard" title="Ułóż całą grę z formularza">✨ Kreator</button>
    </div>
    ${tip ? `<div class="ai-tip">💡 ${esc(tip)}</div>` : ''}
    <button class="ai-list-toggle" data-ai="list">${listOpen ? '▾' : '▸'} Wszystkie kroki${skipped.size ? ` (odłożone: ${skipped.size})` : ''}</button>
    ${listOpen ? `<div class="ai-list">${items.map(it => `<div class="ai-row${it.done ? ' done' : ''}"><span>${it.done ? '✓' : '○'}</span><span>${esc(it.label)}</span>${it.done ? '' : `<button class="small" data-ai="step" data-id="${esc(it.id)}">Zrób</button>`}</div>`).join('')}${skipped.size ? '<button class="small" data-ai="unskip">Przywróć odłożone</button>' : ''}</div>` : ''}`;
  if (lastId !== a.id) pop();
  if (movePointer || lastId !== a.id) highlight(a.target);
  lastId = a.id;
  updateFab();
}

// Odświeżenie po zmianie projektu: licznik na przycisku i (gdy otwarte) treść porady.
export function refreshAssistant() {
  if (!cfg) return;
  updateFab();
  if (open && !els.bubble.querySelector('[data-ai="yes"]')) render(false);
}

function refresh() { if (open) setTimeout(() => render(true), 120); }

function updateFab() {
  if (!els) return;
  const items = cfg.checklist();
  const done = items.filter(i => i.done).length;
  els.prog.textContent = `${done}/${items.length}`;
  els.fab.classList.toggle('all-done', done === items.length);
}

function highlight(sel) {
  if (hl) hl.classList.remove('ai-hl');
  hl = sel ? document.querySelector(sel) : null;
  if (!hl || !hl.getClientRects().length) { els.pointer.hidden = true; hl = null; return; }
  hl.classList.add('ai-hl');
  els.pointer.hidden = false;
  requestAnimationFrame(() => moveTo(hl));
}

function moveTo(el) {
  const r = el.getBoundingClientRect();
  els.pointer.style.transform = `translate(${Math.round(r.left + r.width / 2)}px, ${Math.round(r.top + r.height / 2)}px)`;
}

function close() {
  open = false;
  lastId = null;
  els.bubble.hidden = true;
  els.pointer.hidden = true;
  if (hl) hl.classList.remove('ai-hl');
  hl = null;
}

// Krótki komentarz pomocnika po akcji użytkownika (znika sam po kilku sekundach, nie przeszkadza otwartej karcie).
let sayTimer = 0, lastSayAt = 0;
export function assistantSay(text, { minGap = 5000, ms = 6500 } = {}) {
  if (!els || !text) return;
  // 1.19: komentarze pomocnika są domyślnie wyłączone (przeszkadzały); włącza je localStorage 'kai-engine.assist.chatty' = '1'.
  if (localStorage.getItem('kai-engine.assist.chatty') !== '1') return;
  const now = performance.now();
  if (now - lastSayAt < minGap || localStorage.getItem(DECLINED_KEY) === 'mute') return;
  lastSayAt = now;
  els.say.hidden = false;
  els.say.innerHTML = `<span class="ai-avatar">✦</span><span>${esc(text)}</span>`;
  els.say.classList.remove('bump'); void els.say.offsetWidth; els.say.classList.add('bump');
  clearTimeout(sayTimer);
  sayTimer = setTimeout(() => { els.say.hidden = true; }, ms);
}

export function setAssistAskOnLoad(on) { if (cfg) cfg.askOnLoad = on; }

// Otwiera pomocnika od razu, np. po wybraniu szablonu „od zera”.
export function openAssistant() { if (cfg) showAdvice(); }
