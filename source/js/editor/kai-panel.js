// Panele 1.15: „Kai+” (następny krok, audyt, dopisz fragment, ocena, samouczek) oraz „Wygląd” (szablony HUD i edytor menu).
import { nextStep, auditWorld, fixAudit, fillArea, rateLikePlayer, makeTutorial, makeBlurb, makeIconSvg, makeRiver } from '../shared/kai15.js';
import { MOODS } from '../shared/music.js';
import { startGeneratedMusic } from '../runtime/music.js';
import { parseTree, validateTree } from '../runtime/dialogs.js';
import { createObject } from '../shared/project.js';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const HUD_STYLES = [
  { id: 'classic', label: 'Klasyczny', hint: 'Czytelne ciemne pola' }, { id: 'neon', label: 'Neon', hint: 'Cyber i parkour' },
  { id: 'minimal', label: 'Minimalny', hint: 'Sam tekst, zero ramek' }, { id: 'retro', label: 'Retro', hint: 'Żółte litery jak w automatach' },
  { id: 'rpg', label: 'RPG', hint: 'Drewno i złoto' }, { id: 'racing', label: 'Wyścigowy', hint: 'Pochylone, czerwone' }, { id: 'horror', label: 'Horror', hint: 'Krwista czerwień' }
];
const MENU_THEMES = [
  { id: 'sky', label: 'Niebo', accent: '#3b82f6', bg: 'linear-gradient(160deg,#0b1d3a,#1f4e8c)' },
  { id: 'lava', label: 'Lawa', accent: '#ff5a1f', bg: 'linear-gradient(160deg,#2a0a05,#7a1d0a)' },
  { id: 'forest', label: 'Las', accent: '#3fbf5a', bg: 'linear-gradient(160deg,#06200f,#14532d)' },
  { id: 'candy', label: 'Cukierek', accent: '#ff5fb0', bg: 'linear-gradient(160deg,#3a0a2e,#8a2d7a)' },
  { id: 'mono', label: 'Mono', accent: '#e5e7eb', bg: 'linear-gradient(160deg,#050505,#262626)' }
];
export function initKaiPanel({ S, showPop, hidePop, pop, beginEdit, changed, toast, say, applyFix, startPathPick }) {
  const stars = (n) => '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n));
  const selCenter = () => {
    const o = S.project.objects.find(x => x.id === S.selection?.[0]);
    if (o) return [o.position[0], o.position[2], 'zaznaczonego obiektu'];
    const sp = S.project.objects.find(x => x.type === 'spawn'); return sp ? [sp.position[0] + 15, sp.position[2] + 15, 'okolicy startu'] : [0, 0, 'środka mapy'];
  };
  let lastAudit = [];
  const head = (t) => `<div class="pop-h"><b>${t}</b><button type="button" data-pop="x">×</button></div>`;
  function openKai(tab = 'next') {
    const p = S.project; let body = '';
    const tabs = [['next', '🧭 Następny krok'], ['audit', '🛡 Audyt'], ['fill', '🧩 Dopisz'], ['rate', '🎮 Ocena'], ['tut', '📘 Samouczek'], ['mus', '🎵 Melodia'], ['dlg', '💬 Rozmowy'], ['path', '🚶 Ścieżka'], ['pub', '📣 Publikacja']];
    const nav = `<div class="k15-tabs" style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:8px">${tabs.map(([k, l]) => `<button type="button" data-k15="tab:${k}" ${k === tab ? 'class="on"' : ''}>${l}</button>`).join('')}</div>`;
    if (tab === 'next') {
      const st = nextStep(p);
      body = st.map(s => `<p>• ${esc(s.text)} ${s.fix ? `<button type="button" data-k15="fix:${s.fix.id}">${esc(s.fix.label)}</button>` : ''}</p>`).join('') || '<p>Wszystko ważne jest na swoim miejscu. Pora na testy z prawdziwym graczem.</p>';
    } else if (tab === 'audit') {
      lastAudit = auditWorld(p);
      body = lastAudit.length ? `<p>Znalazłem ${lastAudit.length} niespójności:</p><ul>${lastAudit.slice(0, 12).map(i => `<li>${esc(i.text)}</li>`).join('')}</ul><button type="button" data-k15="auditfix">Napraw, co się da</button>` : '<p>Świat jest spójny: nic nie wisi, nie jest zakopane ani poza mapą.</p>';
    } else if (tab === 'fill') {
      const [, , where] = selCenter();
      body = `<p>Dopiszę fragment świata wokół ${esc(where)}: scenki dobrane do tego, co tam stoi.</p><label>Promień <input type="range" min="10" max="45" value="22" data-k15r="1"> <b id="k15rv">22</b> m</label><br><button type="button" data-k15="fillgo">Dopisz fragment</button>`;
    } else if (tab === 'rate') {
      const r = rateLikePlayer(p);
      body = `<p><b>${stars(r.stars)} ${r.stars}/5</b></p><p>${esc(r.verdict)}</p><table style="width:100%">${r.cats.map(c => `<tr><td>${esc(c.name)}</td><td>${stars(c.score)}</td><td style="opacity:.7;font-size:12px">${esc(c.say)}</td></tr>`).join('')}</table>`;
    } else if (tab === 'mus') {
      const cur = p.settings.music || {};
      body = `<p>Kai układa melodię z nastroju. Każde losowanie to nowy utwór (ziarno ${cur.seed || '—'}).</p><div>${MOODS.map(m => `<button type="button" data-k15="mood:${m.id}" title="${esc(m.desc)}" ${cur.style === 'mood:' + m.id ? 'class="on"' : ''}>${esc(m.label)}</button>`).join(' ')}</div><p><button type="button" data-k15="moodplay">▶ Posłuchaj</button> <button type="button" data-k15="moodstop">■ Stop</button> <button type="button" data-k15="moodnew">🎲 Nowy motyw</button></p><p style="opacity:.7;font-size:12px">Aktualny styl: ${esc(cur.style || 'brak')}</p>`;
    } else if (tab === 'dlg') {
      const o = p.objects.find(x => x.id === S.selection?.[0]);
      const src = o ? (o.params?.dialog || '# start\nWitaj, wędrowcze! Co Cię sprowadza?\n> Szukam pracy -> praca [rep 1]\n> Tylko przechodzę -> koniec\n# praca\nPomóż mi zebrać 5 rzeczy, a dobrze zapłacę.\n> Zgoda -> koniec [quest 5 60]\n> Nie dziś -> koniec [rep -1]\n# koniec\nDo zobaczenia!') : '';
      body = o ? `<p>Rozmowa dla: <b>${esc(o.name)}</b>. Zapis: <code># węzeł</code>, linie tekstu, odpowiedzi <code>&gt; tekst -&gt; cel [rep 1] [gold -5] [score 20] [quest 5 60] [need 10]</code>.</p><textarea data-k15d="1" rows="12" style="width:100%;font-family:monospace">${esc(src)}</textarea><p><button type="button" data-k15="dlgsave">Zapisz rozmowę</button> <button type="button" data-k15="dlgclear">Usuń własną</button></p><p class="k15-dlgerr" style="color:#ffb4b4"></p>` : '<p>Zaznacz mieszkańca (obiekt „npc” lub „person”) w scenie, a potem otwórz tę kartę.</p>';
    } else if (tab === 'path') {
      const o = p.objects.find(x => x.id === S.selection?.[0]); const c = o && o.components.find(x => x.type === 'npc-path');
      body = o ? `<p>Postać: <b>${esc(o.name)}</b>. Punktów trasy: <b>${c ? c.props.points.length : 0}</b>.</p><p><button type="button" data-k15="pathstart">Rysuj trasę (klikaj w teren, Enter kończy)</button> <button type="button" data-k15="pathclear">Wyczyść trasę</button></p><p style="opacity:.7;font-size:12px">Trasa jest pętlą: dzień pracy postaci możesz rozpisać na kilka punktów (dom, praca, karczma).</p>` : '<p>Zaznacz postać, której chcesz narysować trasę.</p>';
    } else if (tab === 'pub') {
      const bl = makeBlurb(p);
      body = `<p>Opis do publikacji:</p><textarea readonly rows="8" style="width:100%">${esc(bl.text)}</textarea><p><button type="button" data-k15="copyblurb">Kopiuj opis</button></p><p><button type="button" data-k15="river">🌊 Dodaj rzekę z gór do morza</button></p><p>Ikona gry (trafia do eksportu):</p><div style="width:96px;height:96px">${makeIconSvg(p).replace("viewBox='0 0 64 64'", "viewBox='0 0 64 64' width='96' height='96'")}</div>`;
    } else {
      const t = makeTutorial(p), on = Array.isArray(p.settings.game15?.tutorial);
      body = `<p>Samouczek dopasowany do Twojej gry (pokaże się graczowi raz, na początku):</p><ol>${t.map(x => `<li>${esc(x)}</li>`).join('')}</ol><button type="button" data-k15="tut:${on ? 'off' : 'on'}">${on ? 'Wyłącz samouczek' : 'Włącz samouczek w grze'}</button>`;
    }
    showPop(head('🧭 Kai+') + `<div class="pop-b">${nav}${body}</div>`);
  }
  function openLook() {
    const st = S.project.settings, cur = st.hudStyle || 'classic', mc = st.menu?.custom || {};
    const hud = HUD_STYLES.map(h => `<button type="button" data-k15="hud:${h.id}" title="${esc(h.hint)}" ${h.id === cur ? 'class="on"' : ''}>${esc(h.label)}</button>`).join(' ');
    const themes = MENU_THEMES.map(m => `<button type="button" data-k15="mt:${m.id}" style="background:${m.bg};color:#fff;border:2px solid ${m.accent}">${esc(m.label)}</button>`).join(' ');
    showPop(head('🎨 Wygląd gry') + `<div class="pop-b"><p><b>Szablon HUD</b></p><div>${hud}</div><div class="k15-prev" style="margin:8px 0;padding:10px;background:#223;border-radius:8px"><span class="kai-hud hud-${cur}" style="position:static;display:inline-block;pointer-events:none"><span class="kai-score" style="display:inline-block;margin-right:6px">Punkty: 120</span><span class="kai-timer" style="display:inline-block">1:24</span></span></div>
      <p><b>Menu startowe</b></p><div>${themes}</div>
      <label>Tytuł <input data-k15i="title" value="${esc(st.menu?.title || '')}" placeholder="nazwa gry"></label><br><label>Podtytuł <input data-k15i="subtitle" value="${esc(st.menu?.subtitle || '')}"></label><br><label>Napis na przycisku <input data-k15i="play" value="${esc(mc.play || '')}" placeholder="Graj"></label><br><label>Kolor akcentu <input type="color" data-k15i="accent" value="${mc.accent || '#3b82f6'}"></label>
      <p class="menu-prev" style="margin-top:8px;padding:16px;border-radius:10px;text-align:center;background:${mc.bg || '#111'};color:#fff"><b style="font-size:20px;text-shadow:0 0 14px ${mc.accent || '#3b82f6'}">${esc(st.menu?.title || S.project.name || 'Gra')}</b><br><span style="display:inline-block;margin-top:6px;padding:4px 14px;border-radius:8px;background:${mc.accent || '#3b82f6'}">▶ ${esc(mc.play || 'Graj')}</span></p></div>`);
  }
  pop.addEventListener('input', (e) => {
    const k = e.target.dataset?.k15i, r = e.target.dataset?.k15r;
    if (r) { pop.querySelector('#k15rv').textContent = e.target.value; return; }
    if (!k) return;
    const st = S.project.settings; st.menu = st.menu || { style: 'clean' };
    if (st.menu.style === 'none') st.menu.style = 'clean';
    if (k === 'title' || k === 'subtitle') st.menu[k] = e.target.value; else { st.menu.custom = st.menu.custom || {}; st.menu.custom[k] = e.target.value; }
    S.dirty = true;
  });
  pop.addEventListener('change', (e) => { if (e.target.dataset?.k15i) { beginEdit('Menu gry'); changed({ rebuild: false }); openLook(); } });
  let preview = null;
  const stopPrev = () => { if (preview) { try { preview(); } catch (_) { /* ok */ } preview = null; } };
  let prevCtx = null;
  pop.addEventListener('click', (e) => {
    const b = e.target.closest('[data-k15]'); if (!b) return;
    const [cmd, arg] = b.dataset.k15.split(':'), p = S.project;
    if (cmd === 'tab') { stopPrev(); return openKai(arg); }
    if (cmd === 'mood') { beginEdit('Melodia z nastroju'); p.settings.music = { ...(p.settings.music || {}), style: 'mood:' + arg, seed: Math.floor(Math.random() * 99999) + 1, volume: p.settings.music?.volume ?? 0.4 }; changed({ rebuild: false }); stopPrev(); return openKai('mus'); }
    if (cmd === 'moodnew') { beginEdit('Nowy motyw'); p.settings.music = { ...(p.settings.music || {}), seed: Math.floor(Math.random() * 99999) + 1 }; changed({ rebuild: false }); stopPrev(); return openKai('mus'); }
    if (cmd === 'moodstop') return stopPrev();
    if (cmd === 'moodplay') { stopPrev(); try { prevCtx = prevCtx || new (window.AudioContext || window.webkitAudioContext)(); prevCtx.resume?.(); const m = p.settings.music || {}; preview = startGeneratedMusic(prevCtx, prevCtx.destination, m.style && m.style !== 'none' ? m.style : 'mood:wonder', m.seed || 1, 0.35); if (preview && preview.setIntensity) preview.setIntensity(0.7); } catch (err) { toast('Nie mogę odtworzyć: ' + err.message, 'warn'); } return; }
    if (cmd === 'dlgsave') { const o = p.objects.find(x => x.id === S.selection?.[0]); const ta = pop.querySelector('[data-k15d]'); if (!o || !ta) return; const tree = parseTree(ta.value), errs = validateTree(tree); if (errs.length) { pop.querySelector('.k15-dlgerr').textContent = errs.join(' '); return; } beginEdit('Rozmowa'); o.params = { ...(o.params || {}), dialog: ta.value }; changed({ rebuild: false }); toast('Rozmowa zapisana', 'ok'); return; }
    if (cmd === 'dlgclear') { const o = p.objects.find(x => x.id === S.selection?.[0]); if (o) { beginEdit('Rozmowa'); delete o.params.dialog; changed({ rebuild: false }); openKai('dlg'); } return; }
    if (cmd === 'pathstart') { const o = p.objects.find(x => x.id === S.selection?.[0]); if (o && startPathPick) { hidePop(); startPathPick(o.id); } return; }
    if (cmd === 'pathclear') { const o = p.objects.find(x => x.id === S.selection?.[0]); const c = o && o.components.find(x => x.type === 'npc-path'); if (c) { beginEdit('Trasa'); c.props.points = []; changed(); openKai('path'); } return; }
    if (cmd === 'river') { const pts = makeRiver(p); if (!pts) { toast('Do rzeki potrzebny jest teren ze wzgórzami', 'warn'); return; } beginEdit('Rzeka'); p.objects.push(createObject('route', { gen: true, name: 'Rzeka', position: [0, 0, 0], params: { points: pts, width: 6, loop: false, river: true } })); changed(); toast('Rzeka płynie z gór w dół', 'ok'); return; }
    if (cmd === 'copyblurb') { try { navigator.clipboard.writeText(makeBlurb(p).text); toast('Skopiowano opis', 'ok'); } catch (_) { toast('Zaznacz tekst i skopiuj ręcznie', 'warn'); } return; }
    if (cmd === 'hud') { beginEdit('Szablon HUD'); p.settings.hudStyle = arg; changed({ rebuild: false }); toast('Szablon HUD: ' + arg, 'ok'); return openLook(); }
    if (cmd === 'mt') { const m = MENU_THEMES.find(x => x.id === arg); beginEdit('Motyw menu'); p.settings.menu = p.settings.menu || { style: 'clean' }; if (p.settings.menu.style === 'none') p.settings.menu.style = 'clean'; p.settings.menu.custom = { ...(p.settings.menu.custom || {}), accent: m.accent, bg: m.bg }; changed({ rebuild: false }); return openLook(); }
    if (cmd === 'fix') { if (arg === 'tutorial') { beginEdit('Samouczek'); p.settings.game15 = { ...(p.settings.game15 || {}), tutorial: makeTutorial(p) }; changed({ rebuild: false }); toast('Samouczek włączony', 'ok'); return openKai('next'); } applyFix(arg); toast('Gotowe', 'ok'); return openKai('next'); }
    if (cmd === 'auditfix') { beginEdit('Audyt Kaia'); const n = fixAudit(p, lastAudit); changed(); say && say(`Naprawiłem ${n} z ${lastAudit.length} problemów. Możesz to cofnąć.`, [{ label: 'Cofnij', fix: 'undo' }]); return openKai('audit'); }
    if (cmd === 'fillgo') { const [cx, cz] = selCenter(), rad = +(pop.querySelector('[data-k15r]')?.value || 22); beginEdit('Dopisz fragment'); const r = fillArea(p, cx, cz, rad, Math.floor(Math.random() * 1e6)); changed(); say && say(`Dopisałem ${r.scenes} scenek (${r.ids.length} obiektów) w klimacie: ${r.themes.join(', ')}. Możesz to cofnąć.`, [{ label: 'Cofnij', fix: 'undo' }]); return hidePop(); }
    if (cmd === 'tut') { beginEdit('Samouczek'); p.settings.game15 = { ...(p.settings.game15 || {}), tutorial: arg === 'on' ? makeTutorial(p) : false }; changed({ rebuild: false }); return openKai('tut'); }
  });
  return { openKai, openLook };
}
