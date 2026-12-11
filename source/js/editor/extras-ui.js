// Dodatki kreatora 1.12: edytor muzyki z klocków, okładka i zwiastun, samouczek z nagrodami.
import { startCustomMusic } from '../runtime/music.js';
import { summarize, rate } from '../shared/kai-brain.js';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const overlay = (html, cls = '') => {
  document.querySelectorAll('.xu-ov').forEach(n => n.remove());
  const el = document.createElement('div'); el.className = 'xu-ov ' + cls;
  el.innerHTML = `<div class="xu-box"><button type="button" class="xu-x" data-xu="x">×</button>${html}</div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-xu="x"]')) { el.dispatchEvent(new Event('xu-close')); el.remove(); } });
  return el;
};

// ---------- Edytor muzyki ----------
const ROWS = [['kick', '🥁 Bęben', false], ['snare', '🪘 Werbel', false], ['hat', '🎩 Talerz', false], ['bass', '🎸 Bas', true], ['lead', '🎹 Melodia', true]];
export function openMusicEditor({ S, beginEdit, changed, toast }) {
  const cur = S.project.settings.music?.custom;
  const pat = cur ? JSON.parse(JSON.stringify(cur)) : { bpm: 112, rows: { kick: [1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snare: [0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0], hat: [1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0], bass: [0,-1,-1,0,-1,-1,2,-1,0,-1,-1,0,-1,3,-1,-1], lead: [-1,-1,4,-1,-1,5,-1,-1,4,-1,-1,2,-1,-1,-1,-1] } };
  const el = overlay('');
  const box = el.querySelector('.xu-box');
  let stop = null, ac = null;
  const render = () => {
    box.innerHTML = `<button type="button" class="xu-x" data-xu="x">×</button><h2>🎼 Muzyka z klocków</h2><p class="xu-dim">Klikaj pola, żeby układać rytm i melodię. Bas i melodia mają 8 wysokości (klikaj wielokrotnie, by zmienić dźwięk).</p>
      ${ROWS.map(([id, label, tonal]) => `<div class="xu-row"><span>${label}</span>${pat.rows[id].map((v, i) => `<button type="button" class="xu-cell${(tonal ? v >= 0 : v) ? ' on' : ''}${i % 4 === 0 ? ' beat' : ''}" data-r="${id}" data-i="${i}">${tonal && v >= 0 ? v + 1 : ''}</button>`).join('')}</div>`).join('')}
      <label class="xu-bpm">Tempo <input type="range" min="70" max="180" value="${pat.bpm}" id="xu-bpm"><b>${pat.bpm}</b></label>
      <div class="xu-btns"><button type="button" data-xu="play">${stop ? '⏹ Stop' : '▶ Odtwórz'}</button><button type="button" data-xu="rand">🎲 Losuj</button><button type="button" data-xu="save">💾 Użyj w grze</button></div>`;
  };
  const toggle = () => { if (stop) { stop(); stop = null; } else { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); stop = startCustomMusic(ac, ac.destination, pat, 0.5); } render(); };
  const rand = () => { for (const [id, , tonal] of ROWS) pat.rows[id] = pat.rows[id].map((_, i) => tonal ? (Math.random() < 0.35 ? Math.floor(Math.random() * 8) : -1) : (id === 'kick' ? (i % 4 === 0 ? 1 : 0) : id === 'snare' ? (i % 8 === 4 ? 1 : 0) : (Math.random() < 0.6 ? 1 : 0))); if (stop) { stop(); stop = null; toggle(); } else render(); };
  el.addEventListener('click', (e) => {
    const c = e.target.closest('.xu-cell');
    if (c) { const id = c.dataset.r, i = +c.dataset.i, tonal = id === 'bass' || id === 'lead'; const v = pat.rows[id][i]; pat.rows[id][i] = tonal ? (v >= 7 ? -1 : v + 1) : (v ? 0 : 1); if (stop) { stop(); stop = null; toggle(); } else render(); return; }
    const a = e.target.closest('[data-xu]')?.dataset.xu;
    if (a === 'play') toggle();
    if (a === 'rand') rand();
    if (a === 'save') { beginEdit('Własna muzyka'); S.project.settings.music = { ...S.project.settings.music, style: 'custom', custom: JSON.parse(JSON.stringify(pat)), volume: S.project.settings.music?.volume ?? 0.4 }; changed({ rebuild: false }); toast('Muzyka zapisana w grze', 'ok'); }
  });
  el.addEventListener('input', (e) => { if (e.target.id === 'xu-bpm') { pat.bpm = +e.target.value; e.target.nextElementSibling.textContent = pat.bpm; } });
  el.addEventListener('xu-close', () => { if (stop) stop(); try { ac && ac.close(); } catch (_) {} });
  render();
}

// ---------- Okładka i zwiastun ----------
export function openCover({ S, getViewport, toast }) {
  const vp = getViewport();
  const shots = [];
  const w = 640, h = 360;
  const grab = () => { vp.renderer.render(vp.scene, vp.camera); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const src = vp.canvas; const k = Math.max(w / src.width, h / src.height); g.drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); return c; };
  const cam = vp.camera, pos0 = cam.position.clone(), tgt0 = vp.controls.target.clone();
  try {
    const R = Math.max(40, pos0.distanceTo(tgt0));
    const sets = [[0, 0.5], [1.57, 0.4], [3.14, 0.55], [4.7, 0.35]];
    for (const [a, el] of sets) { cam.position.set(tgt0.x + Math.cos(a) * R, tgt0.y + R * el, tgt0.z + Math.sin(a) * R); cam.lookAt(tgt0); shots.push(grab()); }
  } finally { cam.position.copy(pos0); vp.controls.target.copy(tgt0); cam.lookAt(tgt0); }
  const p = S.project, sm = summarize(p);
  const title = p.name || 'Moja gra';
  const cover = document.createElement('canvas'); cover.width = 1280; cover.height = 720;
  const g = cover.getContext('2d');
  g.drawImage(shots[0], 0, 0, 1280, 720);
  const gr = g.createLinearGradient(0, 380, 0, 720); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.85)'); g.fillStyle = gr; g.fillRect(0, 380, 1280, 340);
  g.fillStyle = '#fff'; let fs = 76; g.font = `800 ${fs}px system-ui, sans-serif`; while (g.measureText(title.toUpperCase()).width > 1180 && fs > 28) { fs -= 4; g.font = `800 ${fs}px system-ui, sans-serif`; } g.fillText(title.toUpperCase(), 48, 640);
  g.fillStyle = '#7af0ff'; g.font = '600 28px system-ui, sans-serif'; g.fillText('Zrobione w KAI Game Engine', 52, 686);
  const sheet = document.createElement('canvas'); sheet.width = 1280; sheet.height = 720;
  const sg = sheet.getContext('2d'); sg.fillStyle = '#0b1020'; sg.fillRect(0, 0, 1280, 720);
  shots.forEach((c, i) => { sg.drawImage(c, (i % 2) * 640, Math.floor(i / 2) * 360, 640, 360); });
  sg.fillStyle = 'rgba(0,0,0,0.6)'; sg.fillRect(0, 330, 1280, 60); sg.fillStyle = '#fff'; sg.font = '700 34px system-ui, sans-serif'; sg.textAlign = 'center'; sg.fillText(`${title}: zwiastun`, 640, 372);
  const rt = (() => { try { return rate(p); } catch (_) { return null; } })();
  const desc = `${title}\n${sm.total} obiektów w świecie${sm.music && sm.music !== 'none' ? ', muzyka ' + sm.music : ''}. Steruj strzałkami lub WASD, F to atak, V plecak, M mapa.${rt ? ' Ocena Kaia: ' + rt.stars + '/5.' : ''} Zrobione w KAI Game Engine.`;
  const el = overlay(`<h2>🎬 Okładka i zwiastun</h2><div class="xu-grid"><figure><img src="${cover.toDataURL('image/png')}"><figcaption>Okładka</figcaption><button type="button" data-dl="cover">Pobierz PNG</button></figure><figure><img src="${sheet.toDataURL('image/png')}"><figcaption>Zwiastun: 4 ujęcia</figcaption><button type="button" data-dl="sheet">Pobierz PNG</button></figure></div><textarea class="xu-desc" rows="4">${esc(desc)}</textarea><div class="xu-btns"><button type="button" data-xu="copy">Kopiuj opis</button></div>`, 'wide');
  el.addEventListener('click', (e) => {
    const d = e.target.closest('[data-dl]')?.dataset.dl;
    if (d) { const a = document.createElement('a'); a.href = (d === 'cover' ? cover : sheet).toDataURL('image/png'); a.download = `${title.replace(/\W+/g, '-')}-${d}.png`; a.click(); }
    if (e.target.closest('[data-xu="copy"]')) { try { navigator.clipboard.writeText(el.querySelector('textarea').value); toast('Opis skopiowany', 'ok'); } catch (_) {} }
  });
}

// ---------- Samouczek z nagrodami ----------
const TUT_KEY = 'kai-engine.tutorial';
export function openTutorial({ S, toast, celebrate, creatorApi }) {
  let done = {}; try { done = JSON.parse(localStorage.getItem(TUT_KEY) || '{}'); } catch (_) {}
  const base = { n: S.project.objects.length, music: S.project.settings.music?.style, look: S.project.settings.look?.style };
  const TASKS = [
    ['wizard', '✨ Zbuduj grę w Kreatorze', 'Otwórz Centrum i wybierz gotowy pomysł.', () => !!S.project.generated],
    ['add', '🧱 Dodaj dowolny obiekt', 'Przeciągnij coś z biblioteki lub poproś Kaia.', () => S.project.objects.length > base.n],
    ['music', '🎵 Zmień muzykę', 'Wybierz styl albo ułóż własny motyw (🎼 Muzyka).', () => S.project.settings.music?.style !== base.music],
    ['look', '🎨 Zmień styl obrazu', 'W Grafika wybierz inny filtr.', () => S.project.settings.look?.style !== base.look],
    ['chat', '💬 Zapytaj Kaia', 'Napisz do niego cokolwiek.', () => { try { return JSON.parse(localStorage.getItem('kai-engine.kai-mem') || '{}').asks > 0; } catch (_) { return false; } }],
    ['sel', '🖱 Kliknij obiekt na scenie', 'Pojawi się karta wyglądu.', () => (S.selection || []).length > 0]
  ];
  const el = overlay('', 'wide');
  const box = el.querySelector('.xu-box');
  let timer = null;
  const render = () => {
    const n = TASKS.filter(t => done[t[0]]).length;
    box.innerHTML = `<button type="button" class="xu-x" data-xu="x">×</button><h2>🎓 Samouczek: ${n}/${TASKS.length}</h2><div class="xu-prog"><i style="width:${n / TASKS.length * 100}%"></i></div>${TASKS.map(([id, t, h]) => `<div class="xu-task ${done[id] ? 'ok' : ''}"><b>${done[id] ? '✅' : '⬜'} ${esc(t)}</b><small>${esc(h)}</small></div>`).join('')}${n === TASKS.length ? '<p class="xu-win">🏆 Odznaka „Twórca gier” zdobyta!</p>' : '<p class="xu-dim">Wykonuj zadania. To okno możesz zamknąć, postęp się zapisuje.</p>'}`;
  };
  const tick = () => {
    let changed = false;
    for (const [id, , , test] of TASKS) if (!done[id] && test()) { done[id] = true; changed = true; toast('Zadanie samouczka zaliczone', 'ok'); }
    if (changed) { try { localStorage.setItem(TUT_KEY, JSON.stringify(done)); } catch (_) {} if (TASKS.every(t => done[t[0]])) celebrate && celebrate(); }
    if (document.body.contains(el)) render();
  };
  timer = setInterval(() => { if (!document.body.contains(el)) { clearInterval(timer); return; } tick(); }, 800);
  tick();
}
