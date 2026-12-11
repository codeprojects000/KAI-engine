// Narzędzia trybu Kreator (1.08): malowanie świata, karta wyglądu, doradca, zestawy, konfetti.
import { createObject } from '../shared/project.js';
import { OBJECT_TYPES } from '../shared/config.js';
import { screenLine } from '../shared/kai-lines.js';
import { reviewProject } from '../shared/review.js';
import { initKaiPanel } from './kai-panel.js';
import { openMusicEditor, openCover, openTutorial } from './extras-ui.js';
import { explainError, kaiAnswer, KAI_CHIPS, emptyMemory, remember, kaiGreeting, kaiCommentOnSelection, kaiIdleTip } from '../shared/kai-brain.js';
import { LOOK_OPTIONS } from '../shared/gen/settings-opts.js';

const BRUSHES = [
  { id: 'forest', icon: '🌳', label: 'Drzewa', types: ['tree', 'oak', 'birch', 'pine', 'bush'], gap: 3.2 },
  { id: 'flowers', icon: '🌸', label: 'Kwiaty', types: ['flower', 'sunflower', 'flowerbed', 'mushroom'], gap: 1.8 },
  { id: 'rocks', icon: '🪨', label: 'Skały', types: ['rock', 'boulder', 'stump', 'log'], gap: 2.6 },
  { id: 'houses', icon: '🏠', label: 'Domy', types: ['house', 'hut', 'shop', 'farm'], gap: 12 },
  { id: 'fences', icon: '🪵', label: 'Płot', types: ['fence', 'hedge'], gap: 3.4 },
  { id: 'lamps', icon: '🏮', label: 'Latarnie', types: ['lamp'], gap: 8 },
  { id: 'road', icon: '🛣️', label: 'Droga', types: ['road'], gap: 9, road: true },
  { id: 'erase', icon: '🧽', label: 'Gumka', types: [], gap: 0, erase: true }
];
const PROTECTED = ['spawn', 'goal', 'player'];

const OUTFITS = [
  ['Czarodziej', '#4b2a7a', { hat: 'wizard', pants: '#2b1f4a' }], ['Kucharz', '#f4f4f4', { hat: 'chef', pants: '#3b3b46' }], ['Pirat', '#8a2a2a', { hat: 'pirate', pants: '#2b2b33' }],
  ['Rolnik', '#c98a3b', { hat: 'straw', pants: '#2d3e5c' }], ['Policjant', '#2a4a8a', { hat: 'cap', pants: '#1f3a6a' }], ['Sportowiec', '#e63946', { hat: '', pants: '#1d3557' }],
  ['Elegancki', '#222831', { hat: '', pants: '#111827' }], ['Zimowy', '#d9e7f5', { hat: 'cap', pants: '#3a4a63' }]
];

export function initCreatorTools(api) {
  const { S, $, getViewport, dropPoint, beginEdit, changed, toast, log, say, duplicateSelected, removeSelected, groundAt, openWizard, buildFromWizard, applyFix } = api;
  const host = $('viewport');
  const bar = document.createElement('div');
  bar.id = 'ct-bar';
  bar.innerHTML = `
    <button type="button" data-ct="hub" title="Centrum tworzenia: pomysły, światy, narzędzia">🏠 Centrum</button>
    <button type="button" data-ct="paint" title="Maluj drzewa, domy, drogi prosto na terenie">🖌 Maluj świat</button>
    <button type="button" data-ct="advisor" title="Kai sprawdzi grę i podpowie poprawki">🔍 Doradca</button>
    <button type="button" data-ct="voice" title="Kai czyta podpowiedzi na głos po polsku">🔈 Głos Kai</button>
    <button type="button" data-ct="chat" title="Zapytaj Kai o cokolwiek">💬 Zapytaj Kai</button>
    <button type="button" data-ct="music" title="Ułóż własną muzykę z klocków">🎼 Muzyka</button>
    <button type="button" data-ct="cover" title="Okładka i zwiastun gry">🎬 Okładka</button>
    <button type="button" data-ct="fx" title="Tryb filmowy: bloom, ziarno, głębia ostrości">🎞 Filmowy</button>
    <button type="button" data-ct="balance" title="Kai puszcza bota i dobiera czas oraz tempo rywali">⚖ Balans</button>
    <button type="button" data-ct="autokai" title="Kai w tle poprawia grę i pokazuje listę zmian do cofnięcia">🤖 Auto-Kai</button>
    <button type="button" data-ct="kai15" title="Kai+: następny krok, audyt, dopisz fragment, ocena jak gracz, samouczek">🧭 Kai+</button>
    <button type="button" data-ct="look15" title="Szablony HUD i edytor menu startowego">🎨 Wygląd</button>
    <button type="button" data-ct="export" title="Jeden plik HTML z Twoją grą">📦 Eksport</button>
    <button type="button" data-ct="saveset" title="Zapisz odpowiedzi z Kreatora jako własny zestaw">💾 Zapisz zestaw</button>
    <button type="button" data-ct="sets" title="Twoje zapisane zestawy">📂 Moje zestawy</button>`;
  host.appendChild(bar);
  const paint = document.createElement('div');
  paint.id = 'paint-bar';
  paint.hidden = true;
  paint.innerHTML = `<div class="pb-row">${BRUSHES.map(b => `<button type="button" data-brush="${b.id}" title="${b.label}"><i>${b.icon}</i><span>${b.label}</span></button>`).join('')}</div>
    <div class="pb-row pb-opts"><label>Rozmiar pędzla <input type="range" id="pb-size" min="2" max="14" value="6"></label><label>Gęstość <input type="range" id="pb-dens" min="1" max="10" value="5"></label><button type="button" data-ct="paint-off">Gotowe ✓</button></div>
    <div class="pb-hint">Przeciągaj po scenie lewym przyciskiem. Prawy przycisk i kółko dalej obracają kamerę.</div>`;
  host.appendChild(paint);
  const card = document.createElement('div');
  card.id = 'look-card';
  card.hidden = true;
  host.appendChild(card);
  const pop = document.createElement('div');
  pop.id = 'ct-pop';
  pop.hidden = true;
  host.appendChild(pop);

  let painting = false, brush = BRUSHES[0], stroke = null;

  // ---------- Malowanie ----------
  const setPaint = (on) => {
    painting = on;
    paint.hidden = !on;
    bar.querySelector('[data-ct="paint"]').classList.toggle('on', on);
    host.classList.toggle('painting', on);
    if (on) say('Malowanie włączone. Wybierz pędzel i przeciągaj po terenie. Gumka usuwa.', { minGap: 0 });
    if (on) selectBrush(brush.id);
  };
  const selectBrush = (id) => {
    brush = BRUSHES.find(b => b.id === id) || BRUSHES[0];
    paint.querySelectorAll('[data-brush]').forEach(b => b.classList.toggle('on', b.dataset.brush === brush.id));
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const place = (x, z) => {
    const size = +$('pb-size').value, dens = +$('pb-dens').value;
    if (brush.erase) {
      const before = S.project.objects.length;
      S.project.objects = S.project.objects.filter(o => PROTECTED.includes(o.type) || Math.hypot(o.position[0] - x, o.position[2] - z) > size * 0.55);
      return before - S.project.objects.length;
    }
    const types = brush.types.filter(t => OBJECT_TYPES[t]);
    if (!types.length) return 0;
    const n = brush.road ? 0 : Math.max(1, Math.round(dens * (brush.gap > 6 ? 0.25 : 0.6)));
    let added = 0;
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * size * 0.5;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (S.project.objects.some(o => Math.hypot(o.position[0] - px, o.position[2] - pz) < Math.max(1.4, brush.gap * 0.45))) continue;
      const s = rnd(0.8, 1.25);
      S.project.objects.push(createObject(types[Math.floor(Math.random() * types.length)], { name: 'Namalowane', position: [Math.round(px * 10) / 10, groundAt(px, pz), Math.round(pz * 10) / 10], rotation: [0, Math.round(rnd(0, 360)), 0], scale: [s, s, s] }));
      added++;
    }
    return added;
  };
  const onDown = (e) => {
    if (!painting || e.button !== 0 || e.target.closest('#paint-bar, #ct-bar, #look-card, #ct-pop, #start-cta')) return;
    e.stopPropagation(); e.preventDefault();
    const pt = dropPoint(e);
    if (!pt) return;
    beginEdit('Malowanie');
    stroke = { last: [pt[0], pt[2]], t: performance.now(), count: 0, roadFrom: [pt[0], pt[2]] };
    stroke.count += place(pt[0], pt[2]);
    host.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!painting || !stroke) return;
    e.stopPropagation();
    const pt = dropPoint(e);
    if (!pt) return;
    const dx = pt[0] - stroke.last[0], dz = pt[2] - stroke.last[1];
    const dist = Math.hypot(dx, dz);
    if (brush.road) {
      // 1.16: jedna gładka wstęga (route) zamiast pojedynczych płytek, dopasowana do wzgórz.
      if (dist >= 6) {
        if (!stroke.route) {
          const r = createObject('route', { name: 'Droga', position: [0, 0, 0], params: { points: [[stroke.roadFrom[0], groundAt(stroke.roadFrom[0], stroke.roadFrom[1]), stroke.roadFrom[1]]], width: 7, loop: false } });
          S.project.objects.push(r); stroke.route = r; stroke.count++;
        }
        stroke.route.params.points.push([pt[0], groundAt(pt[0], pt[2]), pt[2]]);
        stroke.last = [pt[0], pt[2]];
      }
    } else if (dist >= Math.max(0.8, brush.gap * 0.5)) { stroke.count += place(pt[0], pt[2]); stroke.last = [pt[0], pt[2]]; }
    if (performance.now() - stroke.t > 380 && stroke.count) { stroke.t = performance.now(); changed(); }
  };
  const onUp = () => {
    if (!stroke) return;
    const n = stroke.count;
    stroke = null;
    if (n) { changed(); say(brush.erase ? `Usunięte: ${n}. Gumka nie zna litości.` : `Namalowane: ${n}. Tak się buduje świat!`, { minGap: 3000 }); }
  };
  const onPathDown = (e) => {
    if (!pathPick || e.button !== 0 || e.target.closest('#paint-bar, #ct-bar, #look-card, #ct-pop, #start-cta')) return;
    e.stopPropagation(); e.preventDefault();
    const pt = dropPoint(e), o = S.project.objects.find(x => x.id === pathPick); if (!pt || !o) return;
    let comp = o.components.find(x => x.type === 'npc-path');
    if (!comp) { beginEdit('Trasa NPC'); comp = { type: 'npc-path', props: { speed: 2, loop: true, points: [] } }; o.components.push(comp); } else if (!comp.props.points.length) beginEdit('Trasa NPC');
    comp.props.points.push([Math.round(pt[0] * 10) / 10, 0, Math.round(pt[2] * 10) / 10]); changed(); toast(`Punkt ${comp.props.points.length}`, 'ok');
  };
  window.addEventListener('keydown', (e) => { if (pathPick && e.key === 'Enter') { pathPick = null; toast('Trasa gotowa', 'ok'); e.preventDefault(); } }, true);
  host.addEventListener('pointerdown', onPathDown, true);
  host.addEventListener('pointerdown', onDown, true);
  host.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp);

  // ---------- Karta wyglądu wybranego obiektu ----------
  let cardKey = '', editing = false;
  const sameGroup = (o) => { const g = OBJECT_TYPES[o.type]?.group; return g ? Object.keys(OBJECT_TYPES).filter(t => OBJECT_TYPES[t].group === g && t !== 'group') : []; };
  const renderCard = () => {
    const id = S.selection.length === 1 ? S.selection[0] : null;
    const o = id && S.project.objects.find(x => x.id === id);
    const show = !!o && document.body.classList.contains('creator') && !painting;
    card.hidden = !show;
    if (!show) { cardKey = ''; return; }
    const key = id + '|' + o.type;
    if (key === cardKey && editing) return;
    cardKey = key;
    const t = OBJECT_TYPES[o.type] || {};
    const col = /^#[0-9a-f]{6}$/i.test(o.color || '') ? o.color : '#888888';
    const sc = Math.round(((o.scale?.[0] || 1) + (o.scale?.[1] || 1) + (o.scale?.[2] || 1)) / 3 * 100) / 100;
    const rot = Math.round(((o.rotation?.[1] || 0) % 360 + 360) % 360);
    const variants = sameGroup(o);
    const isChar = t.group === 'Postacie' && !['robot', 'skeleton'].includes(o.type);
    const pr = o.params || {};
    const sel = (k, opts) => `<label>${opts.label} <select data-lcp="${k}">${opts.items.map(([v, l]) => `<option value="${v}" ${String(pr[k] || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
    const charHtml = isChar ? `<div class="lc-sub">Edytor postaci</div>${sel('hairStyle', { label: 'Fryzura', items: [['', 'losowa'], ['short', 'krótka'], ['long', 'długie włosy'], ['spiky', 'sterczące'], ['bun', 'kok'], ['ponytail', 'kucyk']] })}<label>Włosy <input type="color" data-lcp="hair" value="${/^#[0-9a-f]{6}$/i.test(pr.hair || '') ? pr.hair : '#3a2a1a'}"></label><label>Skóra <input type="color" data-lcp="skin" value="${/^#[0-9a-f]{6}$/i.test(pr.skin || '') ? pr.skin : '#e0b090'}"></label><label>Spodnie <input type="color" data-lcp="pants" value="${/^#[0-9a-f]{6}$/i.test(pr.pants || '') ? pr.pants : '#2d3e5c'}"></label>${sel('hat', { label: 'Nakrycie', items: [['', 'domyślne'], ['none', 'brak'], ['cap', 'czapka'], ['straw', 'słomkowy'], ['chef', 'kucharska'], ['pirate', 'piracki'], ['crown', 'korona']] })}` : '';
    card.innerHTML = `<div class="lc-h"><b>${t.label || o.type}</b><span>${t.group || ''}</span><button type="button" data-lc="x" title="Odznacz">×</button></div>
      <label>Kolor <input type="color" data-lc="color" value="${col}"></label>
      <label>Rozmiar <input type="range" data-lc="size" min="0.3" max="3.5" step="0.05" value="${sc}"><em>${sc}×</em></label>
      <label>Obrót <input type="range" data-lc="rot" min="0" max="359" value="${rot}"><em>${rot}°</em></label>
      ${variants.length > 1 ? `<label>Wariant <select data-lc="variant">${variants.map(v => `<option value="${v}" ${v === o.type ? 'selected' : ''}>${OBJECT_TYPES[v].label}</option>`).join('')}</select></label>` : ''}
      ${charHtml}
      ${isChar ? `<div class="lc-sub">Szafa</div><div class="lc-outfits">${OUTFITS.map((f, i) => `<button type="button" data-lc="outfit${i}" title="${f[0]}" style="background:${f[1]}">${f[0]}</button>`).join('')}</div>` : ''}
      <div class="lc-btns"><button type="button" data-lc="ground">⤓ Do ziemi</button><button type="button" data-lc="dup">⧉ Kopia</button><button type="button" data-lc="del">🗑 Usuń</button></div>`;
  };
  const withObj = (fn, rebuild = true) => {
    const o = S.project.objects.find(x => x.id === S.selection[0]);
    if (!o) return;
    if (!editing) { beginEdit('Wygląd'); editing = true; }
    fn(o);
    changed({ rebuild });
  };
  card.addEventListener('input', (e) => {
    const k = e.target.dataset.lc;
    if (k === 'color') withObj(o => { o.color = e.target.value; });
    if (k === 'size') withObj(o => { const v = +e.target.value, f = v / (((o.scale[0] + o.scale[1] + o.scale[2]) / 3) || 1); o.scale = o.scale.map(s => Math.round(s * f * 1000) / 1000); e.target.nextElementSibling.textContent = v + '×'; });
    if (k === 'rot') withObj(o => { o.rotation = [o.rotation?.[0] || 0, +e.target.value, o.rotation?.[2] || 0]; e.target.nextElementSibling.textContent = e.target.value + '°'; });
  });
  card.addEventListener('input', (e) => {
    const k = e.target.dataset.lcp;
    if (k && e.target.type === 'color') withObj(o => { o.params = { ...(o.params || {}), [k]: e.target.value }; });
  });
  card.addEventListener('change', (e) => {
    editing = false;
    const pk = e.target.dataset.lcp;
    if (pk && e.target.tagName === 'SELECT') { withObj(o => { o.params = { ...(o.params || {}), [pk]: e.target.value }; if (!e.target.value) delete o.params[pk]; }); editing = false; say('Nowa fryzura albo czapka. Wygląda świetnie.', { minGap: 4000 }); }
    if (e.target.dataset.lc === 'variant') { withObj(o => { o.type = e.target.value; o.name = OBJECT_TYPES[o.type].label; }); editing = false; cardKey = ''; renderCard(); say('Zmiana wariantu: nowy wygląd, to samo miejsce.', { minGap: 4000 }); }
  });
  card.addEventListener('click', (e) => {
    const k = e.target.closest('[data-lc]')?.dataset.lc;
    if (k && k.startsWith('outfit')) { const f = OUTFITS[+k.slice(6)]; withObj(o => { o.color = f[1]; o.params = { ...(o.params || {}), ...f[2] }; }); editing = false; }
    if (k === 'dup') duplicateSelected();
    if (k === 'del') removeSelected();
    if (k === 'x') { S.selection = []; getViewport().setSelection([]); }
    if (k === 'ground') withObj(o => { o.position = [o.position[0], groundAt(o.position[0], o.position[2]), o.position[2]]; });
    if (k === 'ground') editing = false;
  });
  setInterval(renderCard, 350);

  // ---------- Doradca ----------
  const showPop = (html) => { pop.innerHTML = html; pop.hidden = false; };
  const hidePop = () => { pop.hidden = true; };
  const openAdvisor = () => {
    const list = reviewProject(S.project);
    const body = list.length ? list.map((r, k) => `<div class="adv-row ${r.level}"><span>${r.level === 'warn' ? '⚠️' : '💡'}</span><p>${r.text}</p>${r.fix ? `<button type="button" data-fix="${r.fix.id}" data-k="${k}">${r.fix.label}</button>` : ''}</div>`).join('') : '<p class="adv-ok">Nic mi się nie rzuca w oczy. Gra wygląda solidnie. 👏</p>';
    showPop(`<div class="pop-h"><b>🔍 Doradca Kai</b><button type="button" data-pop="x">×</button></div><div class="adv-list">${body}</div>`);
    say(list.length ? `Znalazłem ${list.length} uwag. Każdą da się naprawić jednym kliknięciem.` : 'Przejrzałem grę: czysto!', { minGap: 0 });
  };
  pop.addEventListener('click', (e) => {
    if (e.target.closest('[data-pop="x"]')) return hidePop();
    const f = e.target.closest('[data-fix]');
    if (f) { applyFix(f.dataset.fix); toast('Naprawione', 'ok'); openAdvisor(); }
    const tpl = e.target.closest('[data-tpl]');
    if (tpl) {
      const sets = loadSets(), t = sets[+tpl.dataset.tpl];
      if (e.target.closest('[data-del]')) { sets.splice(+tpl.dataset.tpl, 1); saveSets(sets); return openSets(); }
      hidePop(); openWizard({ onBuild: buildFromWizard, initial: t.answers, seed: t.seed });
    }
  });

  // ---------- Zestawy ----------
  const KEY = 'kai-engine.sets';
  const loadSets = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const saveSets = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s.slice(0, 40))); } catch { /* bez zapisu */ } };
  const openSets = () => {
    const sets = loadSets();
    showPop(`<div class="pop-h"><b>📂 Moje zestawy</b><button type="button" data-pop="x">×</button></div><div class="adv-list">${sets.length ? sets.map((t, k) => `<div class="adv-row" data-tpl="${k}"><span>🎮</span><p><b>${t.name}</b><br><small>${t.date}</small></p><button type="button">Otwórz w Kreatorze</button><button type="button" data-del title="Usuń">🗑</button></div>`).join('') : '<p class="adv-ok">Nie masz jeszcze zestawów. Zbuduj grę w Kreatorze i kliknij „Zapisz zestaw”.</p>'}</div>`);
  };
  const saveSet = () => {
    const g = S.project.generated;
    if (!g) { toast('Najpierw zbuduj grę w Kreatorze, a potem zapisz jej zestaw.', 'warn'); return; }
    const name = (prompt('Nazwa zestawu:', S.project.name || 'Mój zestaw') || '').trim();
    if (!name) return;
    const sets = loadSets();
    sets.unshift({ name: name.slice(0, 40), answers: g.answers, seed: g.seed ?? null, date: new Date().toLocaleDateString('pl-PL') });
    saveSets(sets);
    toast(`Zapisano zestaw „${name}”`, 'ok');
    say('Zestaw zapisany. Możesz go później odpalić jednym kliknięciem.', { minGap: 0 });
  };

  // ---------- Pamięć i głos Kai (1.10) ----------
  const MEM_KEY = 'kai-engine.kai-mem', VOICE_KEY = 'kai-engine.kai-voice';
  const loadMem = () => { try { return { ...emptyMemory(), ...JSON.parse(localStorage.getItem(MEM_KEY) || '{}') }; } catch (_) { return emptyMemory(); } };
  const saveMem = (m) => { try { localStorage.setItem(MEM_KEY, JSON.stringify(m)); } catch (_) {} };
  let mem = loadMem();
  let voiceOn = false;
  try { voiceOn = localStorage.getItem(VOICE_KEY) === '1'; } catch (_) {}
  const speak = (text) => {
    if (!voiceOn || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(String(text).replace(/[^\p{L}\p{N}\s.,!?:;()%-]/gu, ' '));
      u.lang = 'pl-PL'; u.rate = 1.05; u.pitch = 1.1;
      const v = window.speechSynthesis.getVoices().find(x => /^pl/i.test(x.lang));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  };
  const setVoice = (on) => {
    voiceOn = on; try { localStorage.setItem(VOICE_KEY, on ? '1' : '0'); } catch (_) {}
    const b = bar.querySelector('[data-ct="voice"]'); if (b) { b.classList.toggle('on', on); b.textContent = on ? '🔊 Głos Kai' : '🔈 Głos Kai'; }
    if (on) speak('Cześć, tu Kai. Teraz będę czytać podpowiedzi na głos.'); else if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  };
  const kaiNote = (text) => { say(text, { minGap: 0 }); speak(text); };
  // Komentarze do zaznaczanych obiektów oraz podpowiedzi, gdy nic się nie dzieje.
  let lastSel = '', idleN = 0, lastAct = Date.now();
  const touch = () => { lastAct = Date.now(); };
  window.addEventListener('pointerdown', touch, true); window.addEventListener('keydown', touch, true);
  setInterval(() => {
    const ids = (S.selection || []).join(',');
    if (ids !== lastSel) {
      lastSel = ids;
      const objs = (S.selection || []).map(id => S.project.objects.find(o => o.id === id)).filter(Boolean);
      const c = kaiCommentOnSelection(objs);
      if (c && objs.length === 1) kaiNote(c);
    } else if (Date.now() - lastAct > 48000 && S.project) {
      lastAct = Date.now();
      kaiNote(kaiIdleTip(idleN++));
    }
  }, 700);

  // ---------- 1.14: Kai komentuje, co dzieje się na ekranie ----------
  let prevN = -1, prevMode = '', prevSky = '', screenT = 0;
  const countOf = (re) => S.project.objects.filter(o => re.test(o.type)).length;
  setInterval(() => {
    if (!S.project || !document.body.classList.contains('creator')) return;
    const n = S.project.objects.length, now = Date.now();
    const playing = !$('btn-play') || $('btn-play').disabled ? 'play' : 'edit';
    const st = S.project.settings || {}, wx = st.weather && st.weather.type, tm = st.sky && st.sky.time;
    const sky = (wx === 'rain' || wx === 'storm') ? 'rain' : wx === 'snow' ? 'snow' : (tm > 0.85 || tm < 0.1) ? 'night' : 'day';
    let kind = '';
    if (prevMode && playing !== prevMode) kind = playing === 'play' ? 'play' : 'stop';
    else if (sky !== prevSky && prevSky) kind = sky === 'day' ? 'sky' : sky;
    else if (prevN >= 0 && n !== prevN && now - screenT > 9000) {
      const d = n - prevN;
      if (d < 0) kind = 'delete';
      else if (n === 0) kind = 'empty';
      else {
        const last = S.project.objects[n - 1] ? S.project.objects[n - 1].type : '';
        const g = (OBJECT_TYPES[last] || {}).group;
        kind = /^(tree|oak|pine|birch|palm|forest|willow|cypress)/.test(last) ? 'trees' : /^(house|shop|school|farm|apartment|cafe|garage|hut|church)/.test(last) ? 'houses'
          : g === 'Pojazdy' ? 'vehicles' : /^(water|pond|lake)/.test(last) ? 'water' : g === 'Postacie' ? 'enemies' : /^(coin|gem|star|heart)/.test(last) ? 'coins' : /lamp|lantern/.test(last) ? 'lamps'
          : n < 12 ? 'few' : n > 400 ? 'crowded' : n > 40 ? 'rich' : '';
      }
    }
    prevN = n; prevMode = playing; prevSky = sky;
    if (kind && now - screenT > 4500) { const t = screenLine(kind); if (t) { screenT = now; kaiNote(t); } }
  }, 1500);

  // ---------- Czat z Kai ----------
  const history = [];
  const chatLog = () => pop.querySelector('.chat-log');
  const addMsg = (who, text, actions = []) => {
    history.push({ who, text, actions });
    const log2 = chatLog();
    if (!log2) return;
    const d = document.createElement('div');
    d.className = 'chat-msg ' + who;
    d.innerHTML = `${who === 'kai' ? '<span class="chat-av">K</span>' : ''}<div class="chat-b">${text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>')}${actions.length ? `<div class="chat-acts">${actions.map(a => `<button type="button" data-kfix="${a.fix}">${a.label}</button>`).join('')}</div>` : ''}</div>`;
    log2.appendChild(d);
    log2.scrollTop = log2.scrollHeight;
  };
  const ask = (text) => {
    if (!text.trim()) return;
    addMsg('me', text);
    const r = kaiAnswer(text, S.project, history.length);
    mem.asks++; saveMem(mem);
    setTimeout(() => { addMsg('kai', r.text, r.actions); speak(r.text); }, 260);
  };
  const openChat = () => {
    showPop(`<div class="pop-h"><b>💬 Kai, Twój pomocnik</b><button type="button" data-pop="x">×</button></div><div class="chat-log"></div><div class="chat-chips">${KAI_CHIPS.map(c => `<button type="button" data-chip="${c}">${c}</button>`).join('')}</div><form class="chat-form"><input type="text" id="chat-in" placeholder="Napisz, np. „dodaj 10 drzew” albo „jest za trudno”" autocomplete="off"><button type="submit">Wyślij</button></form>`);
    if (!history.length) { const g = kaiGreeting(mem, S.project); mem.seen++; saveMem(mem); history.push({ who: 'kai', text: g.text, actions: g.actions.map(a => ({ label: a.label, fix: a.fix })) }); speak(g.text); }
    const h = history.splice(0);
    h.forEach(m => addMsg(m.who, m.text, m.actions));
    pop.querySelector('#chat-in').focus();
  };
  pop.addEventListener('submit', (e) => {
    if (!e.target.classList.contains('chat-form')) return;
    e.preventDefault();
    const inp = pop.querySelector('#chat-in');
    ask(inp.value); inp.value = '';
  });
  pop.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) ask(chip.dataset.chip);
    const kf = e.target.closest('[data-kfix]');
    if (kf) { const fx = kf.dataset.kfix; kf.disabled = true; if (fx === 'paint') { hidePop(); setPaint(true); } else if (fx === 'advisor') openAdvisor(); else { const n0 = S.project.objects.length; applyFix(fx); mem = remember(mem, fx); saveMem(mem); if (fx !== 'selftest' && fx !== 'undo') { const n1 = S.project.objects.length; addMsg('kai', `Zrobione. Przed: ${n0} obiektów, po: ${n1} (${n1 >= n0 ? '+' : ''}${n1 - n0}). Zerknij na scenę, a jak coś nie gra, mogę to cofnąć.`, [{ label: 'Cofnij', fix: 'undo' }]); } } }
  });
  window.addEventListener('keydown', (e) => { if (e.target && e.target.id === 'chat-in') e.stopPropagation(); }, true);

  let pathPick = null;
  const startPathPick = (id) => { pathPick = id; toast('Klikaj w teren, by dodać punkty trasy. Enter kończy.', 'ok'); };
  const kp = initKaiPanel({ startPathPick, S, showPop, hidePop, pop, beginEdit, changed, toast, applyFix, say: (t, actions) => { kaiNote(t); if (!pop.hidden && chatLog()) addMsg('kai', t, actions || []); else if (actions && actions.length) { openChat(); addMsg('kai', t, actions); } } });
  bar.addEventListener('click', (e) => {
    const k = e.target.closest('[data-ct]')?.dataset.ct;
    if (k === 'voice') setVoice(!voiceOn);
    if (k === 'balance') applyFix('balance');
    if (k === 'autokai') setAuto(!autoOn);
    if (k === 'fx') openFx();
    if (k === 'music') openMusicEditor(api);
    if (k === 'cover') openCover(api);
    if (k === 'kai15') kp.openKai('next');
    if (k === 'look15') kp.openLook();
    if (k === 'hub') api.openHub && api.openHub();
    if (k === 'chat') openChat();
    if (k === 'export') $('btn-export-game').click();
    if (k === 'paint') setPaint(!painting);
    if (k === 'advisor') openAdvisor();
    if (k === 'saveset') saveSet();
    if (k === 'sets') openSets();
  });
  paint.addEventListener('click', (e) => {
    const b = e.target.closest('[data-brush]');
    if (b) selectBrush(b.dataset.brush);
    if (e.target.closest('[data-ct="paint-off"]')) setPaint(false);
  });
  // ---------- 1.13: tryb filmowy (suwaki) ----------
  const openFx = () => {
    const fx = { bloom: 0, grain: 0, dof: 0, ...((S.project.settings.look || {}).fx || {}) };
    const row = (k, l) => `<label class="fx-row">${l}<input type="range" min="0" max="1" step="0.05" value="${fx[k]}" data-fx="${k}"><b>${Math.round(fx[k] * 100)}%</b></label>`;
    showPop(`<div class="pop-h"><b>🎞 Tryb filmowy</b><button type="button" data-pop="x">×</button></div><div class="pop-b">${row('bloom', 'Bloom (poświata)')}${row('grain', 'Ziarno i winieta')}${row('dof', 'Głębia ostrości')}<p class="sys-dim">Efekty widać w grze (F5). Na słabszych komputerach ustaw 0%.</p></div>`);
  };
  pop.addEventListener('input', (e) => {
    const r = e.target.closest('[data-fx]'); if (!r) return;
    const look = S.project.settings.look = S.project.settings.look || {};
    look.fx = { bloom: 0, grain: 0, dof: 0, ...(look.fx || {}), [r.dataset.fx]: +r.value };
    r.nextElementSibling.textContent = Math.round(+r.value * 100) + '%';
  });
  pop.addEventListener('change', (e) => { if (e.target.closest('[data-fx]')) { beginEdit('Efekty filmowe'); changed(); } });
  // ---------- 1.13: Kai tłumaczy błędy ----------
  let lastErr = '', lastErrT = 0;
  const onErr = (msg) => {
    const now = Date.now(); if (msg === lastErr && now - lastErrT < 20000) return; lastErr = msg; lastErrT = now;
    const x = explainError(msg);
    if (!document.body.classList.contains('creator')) return;
    kaiNote(x.text);
    if (pop.hidden || !chatLog()) openChat();
    addMsg('kai', x.text, x.fix ? [{ label: x.fix === 'selftest' ? 'Autotest' : x.fix === 'undo' ? 'Cofnij' : 'Napraw', fix: x.fix }] : []);
  };
  window.addEventListener('error', (e) => onErr(e.message || ''));
  window.addEventListener('unhandledrejection', (e) => onErr(String(e.reason && e.reason.message || e.reason || '')));
  // ---------- 1.13: Auto-Kai poprawia w tle ----------
  const SAFE = new Set(['detail', 'music', 'helper', 'loading', 'menu', 'lamps']);
  let autoOn = false, autoTimer = null; const autoLog = [];
  const AUTOKEY = 'kai-engine.autokai';
  const setAuto = (on) => {
    autoOn = on; try { localStorage.setItem(AUTOKEY, on ? '1' : '0'); } catch (_) {}
    const b = bar.querySelector('[data-ct="autokai"]'); if (b) { b.classList.toggle('on', on); b.textContent = on ? '🤖 Auto-Kai: włączony' : '🤖 Auto-Kai'; }
    clearInterval(autoTimer);
    if (on) { toast('Auto-Kai włączony: gdy chwilę nic nie robisz, wprowadzę drobne poprawki i pokażę listę.', 'ok'); autoTimer = setInterval(autoTick, 30000); }
  };
  const autoTick = () => {
    if (!autoOn || Date.now() - lastAct < 90000 || S.project.objects.length < 5 || autoLog.length >= 3) return;
    const todo = reviewProject(S.project).find(r => r.fix && SAFE.has(r.fix.id));
    if (!todo) return;
    applyFix(todo.fix.id); autoLog.push(todo.fix.label);
    if (autoLog.length >= 1) { kaiNote('Zrobiłem to w tle: ' + autoLog.join(', ') + '. Możesz cofnąć.'); if (pop.hidden || !chatLog()) openChat(); addMsg('kai', 'Zrobiłem to w tle: ' + autoLog.map(x => '• ' + x).join('\n') + '\nMożesz to cofnąć.', [{ label: 'Cofnij ostatnią', fix: 'undo' }]); }
  };
  try { if (localStorage.getItem(AUTOKEY) === '1') setTimeout(() => setAuto(true), 500); } catch (_) {}
  return { setPaint, openAdvisor, celebrate, openChat, openSets, openTutorial: () => openTutorial({ S, toast, celebrate, creatorApi: null }), kaiSay: (t, actions) => { kaiNote(t); if (!pop.hidden && chatLog()) addMsg('kai', t, actions || []); else if (actions && actions.length) { openChat(); addMsg('kai', t, actions); } } };
}

// ---------- Konfetti po zbudowaniu gry ----------
export function celebrate() {
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  cv.width = window.innerWidth; cv.height = window.innerHeight;
  document.body.appendChild(cv);
  const g = cv.getContext('2d');
  const cols = ['#2dd4bf', '#60a5fa', '#f0abfc', '#f5c842', '#ef4444', '#4ade80'];
  const ps = Array.from({ length: 140 }, (_, k) => ({ x: cv.width / 2 + (Math.random() - .5) * 200, y: cv.height * 0.55, vx: (Math.random() - .5) * 16, vy: -8 - Math.random() * 12, s: 5 + Math.random() * 7, c: cols[k % cols.length], r: Math.random() * 6, vr: (Math.random() - .5) * .4 }));
  let t = 0;
  const step = () => {
    g.clearRect(0, 0, cv.width, cv.height);
    ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += 0.38; p.vx *= 0.99; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 3, p.s, p.s * .66); g.restore(); });
    if (++t < 110) requestAnimationFrame(step); else cv.remove();
  };
  requestAnimationFrame(step);
}
export { LOOK_OPTIONS };
