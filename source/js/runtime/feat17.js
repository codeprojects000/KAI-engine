// 1.22: osiągnięcia (zapisywane w przeglądarce) i dziennik (klawisz J): sterowanie, wrogowie, odznaki.
import { CONTROL_LINES } from '../shared/helper-texts.js';

export const ACHIEVEMENTS = [
  { id: 'blood', icon: '⚔️', name: 'Pierwsza wygrana walka', hint: 'Pokonaj dowolnego wroga' },
  { id: 'slayer', icon: '🗡️', name: 'Łowca', hint: 'Pokonaj łącznie 10 wrogów' },
  { id: 'rich', icon: '💰', name: 'Skarbnik', hint: 'Zdobądź 100 punktów w jednej grze' },
  { id: 'tycoon', icon: '👑', name: 'Bogacz', hint: 'Zdobądź 300 punktów w jednej grze' },
  { id: 'win', icon: '🏁', name: 'Zwycięzca', hint: 'Ukończ poziom' },
  { id: 'clean', icon: '✨', name: 'Bez zadrapania', hint: 'Ukończ poziom bez trafienia' },
  { id: 'fast', icon: '⏱️', name: 'Mistrz czasu', hint: 'Zdobądź trzy gwiazdki' },
  { id: 'rider', icon: '🐴', name: 'Jeździec', hint: 'Wsiądź na konia (E)' },
  { id: 'tamer', icon: '🐾', name: 'Oswajacz', hint: 'Oswój zwierzę' },
  { id: 'pal', icon: '🐕', name: 'Przyjaciel', hint: 'Przywołaj towarzysza (U)' },
  { id: 'combo', icon: '🔥', name: 'Combo ×3', hint: 'Zadaj trzeci cios z rzędu (F)' },
  { id: 'dodge', icon: '💨', name: 'Unik', hint: 'Uskocz przed atakiem (C)' }
];
const MSG = [[/Na koń/, 'rider'], [/zaufało/, 'tamer'], [/Towarzysz z Tobą/, 'pal'], [/Combo ×3/, 'combo'], [/Szarża|Fala uderzeniowa/, null]];
const ENEMIES = [
  ['🔫 Strzelec', 'trzyma dystans i strzela: uciekaj z linii strzału, użyj uniku (C) albo tarczy (Q)'],
  ['🐗 Szarżujący', 'mruga na czerwono, potem pędzi prosto: odskocz w bok lub użyj uniku (C)'],
  ['🦍 Ciężki', 'powoli się zbliża i uderza falą: skacz, gdy stoi blisko']
];

export function createFeat17(api) {
  const { hud } = api;
  let store = { ids: [], defeats: 0 };
  try { store = { ids: [], defeats: 0, ...JSON.parse(localStorage.getItem('kai-ach') || '{}') }; } catch (_) { /* brak pamięci */ }
  const save = () => { try { localStorage.setItem('kai-ach', JSON.stringify(store)); } catch (_) { /* brak pamięci */ } };
  const toasts = document.createElement('div');
  toasts.style.cssText = 'position:absolute;top:64px;right:12px;z-index:40;display:flex;flex-direction:column;gap:6px;pointer-events:none';
  hud.appendChild(toasts);
  let panel = null;

  function unlock(id) {
    if (!id || store.ids.includes(id)) return;
    const a = ACHIEVEMENTS.find(x => x.id === id); if (!a) return;
    store.ids.push(id); save();
    const t = document.createElement('div');
    t.style.cssText = 'background:linear-gradient(135deg,#ffd23f,#ff9f1c);color:#2b1d00;padding:8px 12px;border-radius:10px;font:600 14px system-ui,sans-serif;box-shadow:0 4px 14px #0006;transition:opacity .6s,transform .4s;transform:translateX(30px);opacity:0';
    t.textContent = `🏅 Osiągnięcie: ${a.icon} ${a.name}`;
    toasts.appendChild(t);
    requestAnimationFrame(() => { t.style.opacity = '1'; t.style.transform = 'none'; });
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 700); }, 3800);
    try { api.sfx && api.sfx()?.coin?.(); } catch (_) { /* dźwięk opcjonalny */ }
    if (panel) render();
  }
  function render() {
    if (!panel) return;
    const done = store.ids.length;
    panel.innerHTML = `<div style="max-width:520px;margin:auto;background:rgba(12,16,30,.92);color:#fff;border-radius:14px;padding:14px 18px;font:14px system-ui,sans-serif;max-height:86%;overflow:auto">
      <b style="font-size:18px">📖 Dziennik</b> <small style="opacity:.7">(J zamyka)</small>
      <h4 style="margin:10px 0 4px">Sterowanie</h4>
      <table style="border-collapse:collapse">${[...CONTROL_LINES, ['R', 'strzał z łuku'], ['Q', 'blok (tarcza)'], ['C', 'unik w kierunku patrzenia'], ['U', 'przywołaj towarzysza'], ['T', 'uprawa / zbieranie'], ['G', 'rozmowa / handel'], ['V', 'plecak'], ['M', 'mapa']].map(([k, v]) => `<tr><td style="padding:1px 10px 1px 0"><kbd style="background:#333;border-radius:4px;padding:0 5px">${k}</kbd></td><td>${v}</td></tr>`).join('')}</table>
      <h4 style="margin:10px 0 4px">Wrogowie</h4>
      ${ENEMIES.map(([n, t]) => `<div><b>${n}</b>: ${t}</div>`).join('')}
      <h4 style="margin:10px 0 4px">Osiągnięcia ${done}/${ACHIEVEMENTS.length}</h4>
      ${ACHIEVEMENTS.map(a => `<div style="opacity:${store.ids.includes(a.id) ? 1 : 0.5}">${store.ids.includes(a.id) ? '✅' : '⬜'} ${a.icon} <b>${a.name}</b> <small>${a.hint}</small></div>`).join('')}
    </div>`;
  }
  return {
    unlocked: () => store.ids.length,
    toggle() {
      if (panel) { panel.remove(); panel = null; return false; }
      panel = document.createElement('div');
      panel.style.cssText = 'position:absolute;inset:0;z-index:45;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.35);pointer-events:none';
      hud.appendChild(panel); render(); return true;
    },
    close() { if (panel) { panel.remove(); panel = null; } },
    msg(text) { for (const [re, id] of MSG) if (id && re.test(text)) unlock(id); },
    event(type, d) {
      const st = api.state();
      if (type === 'defeat') { store.defeats++; save(); unlock('blood'); if (store.defeats >= 10) unlock('slayer'); }
      if (type === 'score') { if (st.score >= 100) unlock('rich'); if (st.score >= 300) unlock('tycoon'); }
      if (type === 'win') { unlock('win'); if (!st.deaths) unlock('clean'); if (d && d.stars >= 3) unlock('fast'); }
      if (type === 'dodge') unlock('dodge');
    },
    unlock
  };
}
