// Centrum tworzenia (1.10): duże menu z kafelkami, obrazkami i animacjami – zamiast jednego przycisku „zrób grę w minutę”.
import { cardThought } from '../shared/kai-lines.js';
import { IDEAS, DEFAULT_ANSWERS, KINDS, THEMES, EXTRAS } from '../shared/planner.js';
import { art } from './wizard-art.js';
import { GALLERY } from '../shared/gallery.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function openHub({ openWizard, onBuild, creatorApi, applyFix, hasProject, onGallery }) {
  document.getElementById('hub')?.remove();
  const el = document.createElement('div');
  el.id = 'hub'; el.className = 'hub';
  const tile = (attrs, key, title, hint, cls = '') => `<button type="button" class="hub-tile ${cls}" ${attrs}><span class="hub-art">${art(key)}</span><b>${esc(title)}</b><small>${esc(hint)}</small></button>`;
  const gallery = GALLERY.map(g => tile(`data-game="${g.id}"`, g.idea.art || ('idea-' + g.id), g.idea.label, g.blurb, 'gal')).join('');
  const ideas = IDEAS.map(i => tile(`data-idea="${i.id}"`, i.art || ('idea-' + i.id), i.label, i.hint)).join('');
  const kinds = (KINDS || []).map(k => tile(`data-kind="${k.id}"`, k.id, k.label, k.goal || '')).join('');
  const themes = Object.entries(THEMES || {}).map(([id, t]) => tile(`data-theme="${id}"`, id, t.label, '')).join('');
  const extras = EXTRAS.filter(e => /^(cityblocks|citybig|district-|regions|road-|season-|gardens|streetlife|camp|seabed|vig-)/.test(e.id)).map(e => tile(`data-extra="${e.id}"`, 'extra-' + e.id, e.label, e.hint)).join('');
  const tools = [
    ['wizard', 'collect', 'Krok po kroku', 'Kreator z pytaniami i obrazkami'],
    ['paint', 'extra-gardens', 'Maluj świat', 'Pędzle: drzewa, domy, drogi, woda'],
    ['advisor', 'extra-secret', 'Doradca Kai', 'Przegląd gry i podpowiedzi'],
    ['chat', 'extra-companion', 'Zapytaj Kai', 'Rozmowa, polecenia głosem i tekstem'],
    ['sets', 'extra-quest', 'Moje zestawy', 'Zapisane przez ciebie pomysły'],
    ['music', 'extra-streetlife', 'Muzyka z klocków', 'Ułóż własny motyw'],
    ['cover', 'extra-camp', 'Okładka i zwiastun', 'Zdjęcia sceny i opis gry'],
    ['tutorial', 'extra-quest', 'Samouczek', 'Zadania z odznaką na koniec'],
    ['exportpwa', 'extra-camp', 'Eksport na telefon (PWA)', 'Dotyk, instalacja, hosting'],
    ['export', 'extra-camp', 'Eksport gry', 'Jeden plik HTML do wysłania']
  ].map(([id, key, t, h]) => tile(`data-tool="${id}"`, key, t, h, 'tool')).join('');
  el.innerHTML = `<div class="hub-box">
    <header><div><h1>Centrum tworzenia</h1><p>Wybierz gotowy pomysł, rodzaj gry, świat albo dodatek. Wszystko da się potem zmienić w edytorze.</p></div><button type="button" class="hub-x" data-hub="x" title="Zamknij">×</button></header>
    <nav class="hub-tabs"><button class="on" data-tab="gallery">🏆 Galeria gier</button><button data-tab="ideas">🎮 Gotowe pomysły</button><button data-tab="kinds">🧭 Rodzaje gier</button><button data-tab="themes">🌍 Światy</button><button data-tab="extras">🏙 Miasto i pory roku</button><button data-tab="tools">🛠 Narzędzia</button></nav>
    <section class="hub-grid" data-pane="gallery">${gallery}</section>
    <section class="hub-grid" data-pane="ideas" hidden>${ideas}</section>
    <section class="hub-grid" data-pane="kinds" hidden>${kinds}</section>
    <section class="hub-grid" data-pane="themes" hidden>${themes}</section>
    <section class="hub-grid" data-pane="extras" hidden>${extras}</section>
    <section class="hub-grid" data-pane="tools" hidden>${tools}</section>
    <footer class="hub-kai"><span class="hub-kai-av">K</span><p>Najedź na kartę, a powiem, co o niej myślę. Kliknij, by zacząć tworzyć!</p></footer>
  </div>`;
  document.body.appendChild(el);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 180); };
  const TOOL_SAY = { wizard: 'Kreator zadaje pytania obrazkami i sam układa całą grę. Ja sprawdzam ją botem.', paint: 'Maluj las, drogi i domy pędzlem. To najprzyjemniejsza część!', advisor: 'Przejrzę Twoją grę i podpowiem, co poprawić jednym kliknięciem.', chat: 'Napisz do mnie jak do kolegi: „dodaj 10 drzew” albo „zbalansuj grę”.', sets: 'Tu leżą Twoje zapisane pomysły, gotowe do ponownego użycia.', music: 'Układaj melodię z klocków. Wysłuchasz ją od razu.', cover: 'Zrobię okładkę i opis gry, żeby dobrze się prezentowała.', tutorial: 'Samouczek uczy krok po kroku, a na koniec dostaniesz odznakę.', exportpwa: 'Gra jako aplikacja na telefon: instalacja i dotyk gotowe.', export: 'Jeden plik HTML, który działa u każdego po dwukliknięciu.' };
  const kaiP = el.querySelector('.hub-kai p'); let kt = 0;
  const kaiType = (text) => { clearInterval(kt); let i = 0; kaiP.textContent = ''; kt = setInterval(() => { i += 2; kaiP.textContent = text.slice(0, i); if (i >= text.length) clearInterval(kt); }, 14); };
  el.addEventListener('mouseover', (e) => {
    const t = e.target.closest('.hub-tile'); if (!t || t === el._last) return; el._last = t;
    const d = t.dataset; let line = '';
    if (d.kind) line = cardThought('kind', d.kind); else if (d.theme) line = cardThought('theme', d.theme); else if (d.extra) line = cardThought('extras', d.extra); else if (d.tool) line = TOOL_SAY[d.tool];
    else if (d.game) { const g = GALLERY.find(x => x.id === d.game); line = `${g.idea.label}: ${g.blurb}. Kliknij, a gra wystartuje od razu.`; } else if (d.idea) { const i = IDEAS.find(x => x.id === d.idea); line = `Pomysł „${i.label}”: ${i.hint}. Kliknij, a przygotuję wszystko w kreatorze.`; }
    if (!line) line = (t.querySelector('small') || {}).textContent || '';
    if (line) kaiType(line);
  });
  el.addEventListener('click', (e) => {
    if (e.target === el || e.target.closest('[data-hub="x"]')) return close();
    const tab = e.target.closest('[data-tab]');
    if (tab) {
      el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === tab));
      el.querySelectorAll('[data-pane]').forEach(p => { p.hidden = p.dataset.pane !== tab.dataset.tab; });
      return;
    }
    const t = e.target.closest('.hub-tile'); if (!t) return;
    const d = t.dataset;
    if (d.game) { close(); return onGallery && onGallery(d.game); }
    if (d.idea) { const i = IDEAS.find(x => x.id === d.idea); close(); return openWizard({ onBuild, initial: { ...DEFAULT_ANSWERS, extras: [], bonuses: [], ...i.answers } }); }
    if (d.kind) { close(); return openWizard({ onBuild, initial: { ...DEFAULT_ANSWERS, extras: [], bonuses: [], kind: d.kind } }); }
    if (d.theme) { close(); return openWizard({ onBuild, initial: { ...DEFAULT_ANSWERS, extras: [], bonuses: [], theme: d.theme } }); }
    if (d.extra) { close(); return openWizard({ onBuild, initial: { ...DEFAULT_ANSWERS, kind: 'race', theme: 'city', extras: [d.extra] } }); }
    if (d.tool) {
      close();
      if (d.tool === 'wizard') return openWizard({ onBuild });
      if (d.tool === 'paint') return creatorApi?.setPaint(true);
      if (d.tool === 'advisor') return creatorApi?.openAdvisor();
      if (d.tool === 'chat') return creatorApi?.openChat();
      if (d.tool === 'sets') return creatorApi?.openSets();
      if (d.tool === 'music') return document.querySelector('[data-ct="music"]')?.click();
      if (d.tool === 'cover') return document.querySelector('[data-ct="cover"]')?.click();
      if (d.tool === 'tutorial') return creatorApi?.openTutorial();
      if (d.tool === 'exportpwa') return applyFix('exportpwa');
      if (d.tool === 'export') return applyFix('export');
    }
  });
  const onKey = (e) => {
    if (!document.getElementById('hub')) return document.removeEventListener('keydown', onKey, true);
    if (e.key === 'Escape') { e.stopPropagation(); close(); document.removeEventListener('keydown', onKey, true); }
  };
  document.addEventListener('keydown', onKey, true);
  return { close };
}
