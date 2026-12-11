// Kreator gry: wieloetapowy formularz z ilustracjami i animacjami. Odpowiedzi -> planner (bez AI) -> gotowa gra.
// To główna droga tworzenia gier w edytorze: po lewej lista kroków pogrupowana w sekcje, pośrodku karty z obrazkami.
import { QUESTIONS, DEFAULT_ANSWERS, EXTRAS, KINDS, buildPlan, THEMES, IDEAS } from '../shared/planner.js';
import { art, previewArt } from './wizard-art.js';
import { wizardComment, wizardQuestionTip, wizardMultiComment } from '../shared/helper-texts.js';
import { cardThought } from '../shared/kai-lines.js';
import { startGeneratedMusic } from '../runtime/music.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomSeed = () => 1 + Math.floor(Math.random() * 9998);
const labelOf = (q, v) => q.options.find((o) => String(o.id) === String(v))?.label ?? String(v);

// Otwiera kreator. onBuild(project) dostaje gotowy projekt po kliknięciu „Zbuduj grę”.
// initial: opcjonalne odpowiedzi startowe (np. z istniejącej gry), seed: ziarno.
export function openWizard({ onBuild, initial = null, seed: seed0 = null }) {
  document.querySelector('.wiz-ov')?.remove();
  const a = { ...DEFAULT_ANSWERS, extras: [], bonuses: [], ...(initial || {}) };
  a.extras = [...(a.extras || [])]; a.bonuses = [...(a.bonuses || [])];
  let seed = seed0 || randomSeed();
  let step = 0, dir = 1;
  const IDEA_Q = { id: 'idea', section: 'Start', ideas: true, text: 'Zacznij od gotowego pomysłu albo ułóż wszystko sam', options: [{ id: 'blank', label: 'Zacznę od zera', hint: 'Odpowiem na wszystkie pytania sam', art: 'collect' }, ...IDEAS.map((i) => ({ id: i.id, label: i.label, hint: i.hint, art: i.art }))] };
  const visible = () => [IDEA_Q, ...QUESTIONS.filter((q) => !(q.skipFor || []).includes(a.kind))];

  const ov = document.createElement('div');
  ov.className = 'wiz-ov';
  ov.innerHTML = `<div class="wiz" role="dialog" aria-modal="true" aria-label="Kreator gry">
    <aside class="wiz-side"><div class="wiz-brand"><span class="wiz-logo">✦</span><b>Kreator gry</b></div><nav class="wiz-nav"></nav></aside>
    <section class="wiz-main">
      <div class="wiz-head"><span class="wiz-title"></span><span class="wiz-prog"></span><button class="small wiz-x" title="Zamknij (Esc)">✕</button></div>
      <div class="wiz-bar"><span></span></div>
      <div class="wiz-body"></div>
      <div class="wiz-foot"></div>
    </section>
    <aside class="wiz-prev">
      <div class="wiz-prev-t">Podgląd gry</div>
      <div class="wiz-prev-art"></div>
      <div class="wiz-prev-tags"></div>
      <div class="wiz-kai"><span class="wiz-kai-av">K</span><div><b>Kai, pomocnik</b><p class="wiz-kai-t"></p></div></div>
    </aside>
  </div>`;
  document.body.appendChild(ov);
  const nav = ov.querySelector('.wiz-nav'), body = ov.querySelector('.wiz-body'), foot = ov.querySelector('.wiz-foot');
  const prevArt = ov.querySelector('.wiz-prev-art'), prevTags = ov.querySelector('.wiz-prev-tags'), kaiT = ov.querySelector('.wiz-kai-t');
  const prog = ov.querySelector('.wiz-prog'), title = ov.querySelector('.wiz-title'), bar = ov.querySelector('.wiz-bar span');

  // Odsłuch muzyki: jeden kontekst audio, utwór gra ok. 12 s.
  let ac = null, stopMusic = null, musicTimer = 0, playingId = null;
  const stopAudition = () => { if (stopMusic) { stopMusic(); stopMusic = null; } clearTimeout(musicTimer); playingId = null; body.querySelectorAll('.wiz-play.on').forEach((b) => { b.classList.remove('on'); b.textContent = '▶'; }); };
  const audition = (id, btn) => {
    const was = playingId === id;
    stopAudition();
    if (was || id === 'none') return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      ac.resume?.();
      const style = id === 'auto' ? 'happy' : id;
      stopMusic = startGeneratedMusic(ac, ac.destination, style, seed, 0.5);
      playingId = id; btn.classList.add('on'); btn.textContent = '■';
      musicTimer = setTimeout(stopAudition, 12000);
    } catch (e) { kai('Nie udało się włączyć dźwięku w tej przeglądarce.'); }
  };
  // Pomocnik Kai: komentarz z maszyną do pisania.
  let kaiTimer = 0;
  function kai(text) {
    clearInterval(kaiTimer);
    let i = 0;
    kaiT.textContent = '';
    kaiTimer = setInterval(() => { i += 2; kaiT.textContent = text.slice(0, i); if (i >= text.length) clearInterval(kaiTimer); }, 16);
  }
  function renderPreview() {
    prevArt.innerHTML = previewArt(a);
    const kindL = KINDS.find((k) => k.id === a.kind)?.label || '';
    const q = (id) => QUESTIONS.find((x) => x.id === id);
    const tags = [kindL, labelOf(q('difficulty'), a.difficulty), labelOf(q('theme'), a.theme), labelOf(q('music'), a.music), labelOf(q('menuStyle'), a.menuStyle), 'Pomocnik: ' + labelOf(q('helper'), a.helper)].filter(Boolean);
    prevTags.innerHTML = tags.map((t) => `<span>${esc(t)}</span>`).join('');
  }

  const close = () => { stopAudition(); clearInterval(kaiTimer); try { ac?.close(); } catch (e) { /* brak */ } ov.classList.add('out'); setTimeout(() => ov.remove(), 180); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight' && e.target.tagName !== 'INPUT') go(step + 1);
    else if (e.key === 'ArrowLeft' && e.target.tagName !== 'INPUT') go(step - 1);
  };
  document.addEventListener('keydown', onKey);
  ov.querySelector('.wiz-x').onclick = close;
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });

  const go = (n) => {
    const total = visible().length;
    const nx = Math.max(0, Math.min(total, n));
    stopAudition();
    dir = nx >= step ? 1 : -1;
    step = nx;
    render();
  };

  function renderNav() {
    const qs = visible();
    let html = '', last = '';
    qs.forEach((q, i) => {
      if (q.section !== last) { html += `<div class="wiz-sec">${esc(q.section)}</div>`; last = q.section; }
      const v = q.ideas ? '' : q.type === 'text' ? (a[q.id] ? esc(String(a[q.id]).slice(0, 14)) : '') : q.multi ? (a[q.id].length ? `${a[q.id].length} wybr.` : '—') : esc(labelOf(q, a[q.id]));
      html += `<button class="wiz-step${i === step ? ' cur' : ''}${i < step ? ' done' : ''}" data-i="${i}"><i>${i < step ? '✓' : i + 1}</i><span>${esc(q.text.replace(/\?.*$/, '?').slice(0, 34))}</span><em>${v}</em></button>`;
    });
    html += `<div class="wiz-sec">Na koniec</div><button class="wiz-step${step === qs.length ? ' cur' : ''}" data-i="${qs.length}"><i>★</i><span>Podsumowanie i budowa</span></button>`;
    nav.innerHTML = html;
    nav.querySelectorAll('.wiz-step').forEach((b) => b.onclick = () => go(Number(b.dataset.i)));
    nav.querySelector('.cur')?.scrollIntoView({ block: 'nearest' });
  }

  const cardHtml = (q, o, on, i) => `<button class="wiz-card${on ? ' on' : ''}" style="--i:${i}" data-id="${esc(o.id)}" aria-pressed="${on}">
      <span class="wiz-img">${art(o.art, o)}</span>
      <span class="wiz-card-t">${esc(o.label)}</span>${o.hint ? `<span class="wiz-card-h">${esc(o.hint)}</span>` : ''}<span class="wiz-tick">✓</span>${q.id === 'music' && o.id !== 'none' ? '<span class="wiz-play" role="button" title="Posłuchaj próbki">▶</span>' : ''}</button>`;

  function renderQuestion(q) {
    title.textContent = q.section;
    if (q.type === 'text') {
      body.innerHTML = `<div class="wiz-q">${esc(q.text)}</div><div class="wiz-text-art">${art(q.id === 'helperName' ? 'helper-friendly' : 'mus-auto')}</div><input class="wiz-text" type="text" maxlength="60" placeholder="${esc(q.placeholder || '')}" value="${esc(a[q.id])}">`;
      const inp = body.querySelector('.wiz-text');
      inp.oninput = () => { a[q.id] = inp.value; renderPreview(); if (inp.value.trim()) kai(q.id === 'helperName' ? `${inp.value.trim()}? Podoba mi się. Od teraz tak do mnie mów!` : `„${inp.value.trim()}” brzmi jak hit. Zapisuję na plakacie.`); };
      inp.onkeydown = (e) => { if (e.key === 'Enter') go(step + 1); };
      setTimeout(() => inp.focus(), 60);
    } else {
      const chosen = q.multi ? a[q.id] : [a[q.id]];
      body.innerHTML = `<div class="wiz-q">${esc(q.text)}</div>
        ${q.multi ? '<div class="wiz-tools"><button class="small" data-all>Zaznacz wszystko</button><button class="small" data-none>Wyczyść</button></div>' : ''}
        <div class="wiz-cards${q.multi ? ' multi' : ''}${q.options.length > 8 ? ' dense' : ''}">${q.options.map((o, i) => cardHtml(q, o, chosen.some((c) => String(c) === String(o.id)), i)).join('')}</div>`;
      const refresh = () => body.querySelectorAll('.wiz-card').forEach((btn) => {
        const o = q.options.find((x) => String(x.id) === btn.dataset.id);
        const on = q.multi ? a[q.id].some((c) => String(c) === String(o.id)) : String(a[q.id]) === String(o.id);
        btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', String(on));
      });
      // Kai myśli na głos po najechaniu na kartę (po krótkiej chwili, żeby nie migotało).
      let hoverT = 0;
      body.querySelectorAll('.wiz-card').forEach((btn) => {
        btn.addEventListener('mouseenter', () => { clearTimeout(hoverT); hoverT = setTimeout(() => { const t = cardThought(q.id, btn.dataset.id); if (t) kai(t); }, 380); });
        btn.addEventListener('mouseleave', () => clearTimeout(hoverT));
        btn.addEventListener('focus', () => { const t = cardThought(q.id, btn.dataset.id); if (t) kai(t); });
      });
      body.querySelectorAll('.wiz-card').forEach((btn) => btn.onclick = (ev) => {
        const o = q.options.find((x) => String(x.id) === btn.dataset.id);
        if (ev.target.closest('.wiz-play')) { ev.stopPropagation(); audition(o.id, ev.target.closest('.wiz-play')); kai(wizardComment('music', o.id)); return; }
        if (q.ideas) {
          if (o.id !== 'blank') { const idea = IDEAS.find((i) => i.id === o.id); Object.assign(a, { ...DEFAULT_ANSWERS, extras: [], bonuses: [], scenery: [], title: a.title }, JSON.parse(JSON.stringify(idea.answers)));
            kai(`Pomysł „${idea.label}” gotowy! Zerknij na podsumowanie albo cofnij się i popraw szczegóły.`); renderPreview(); renderNav(); refresh(); setTimeout(() => go(visible().length), 420); }
          else { kai('Zero ściągania. Szanuję. Zaczynamy od rodzaju gry!'); refresh(); setTimeout(() => go(step + 1), 260); }
          return;
        }
        if (q.multi) {
          a[q.id] = a[q.id].some((c) => String(c) === String(o.id)) ? a[q.id].filter((x) => String(x) !== String(o.id)) : [...a[q.id], o.id];
          refresh(); renderNav(); renderPreview(); kai(wizardMultiComment(q.id, a[q.id]));
        } else {
          a[q.id] = o.id;
          renderPreview(); kai(wizardComment(q.id, o.id));
          if (q.id === 'kind') { const vis = visible(); if (step >= vis.length) step = vis.length - 1; }
          refresh();
          setTimeout(() => go(step + 1), 230);
        }
      });
      body.querySelector('[data-all]')?.addEventListener('click', () => { a[q.id] = q.options.map((o) => o.id); refresh(); renderNav(); renderPreview(); kai(wizardMultiComment(q.id, a[q.id])); });
      body.querySelector('[data-none]')?.addEventListener('click', () => { a[q.id] = []; refresh(); renderNav(); renderPreview(); kai(wizardMultiComment(q.id, [])); });
    }
    const last = step === visible().length - 1;
    foot.innerHTML = `<button class="small" id="wiz-back" ${step === 0 ? 'disabled' : ''}>← Wstecz</button>
      <button class="small" id="wiz-surprise" title="Losuje wszystkie odpowiedzi">🎲 Zaskocz mnie</button>
      <span class="wiz-spacer"></span>
      <button class="small primary" id="wiz-next">${last ? 'Podsumowanie →' : 'Dalej →'}</button>`;
    wireFoot();
  }

  function wireFoot() {
    foot.querySelector('#wiz-back')?.addEventListener('click', () => go(step - 1));
    foot.querySelector('#wiz-next')?.addEventListener('click', () => go(step + 1));
    foot.querySelector('#wiz-surprise')?.addEventListener('click', surprise);
  }

  function surprise() {
    const keep = { title: a.title, helperName: a.helperName };
    for (const q of QUESTIONS) {
      if (q.type === 'text') continue;
      if (q.id === 'extras') a.extras = EXTRAS.filter(() => Math.random() < 0.3).map((e) => e.id);
      else if (q.multi) a[q.id] = q.options.filter(() => Math.random() < (q.id === 'hud' ? 0.8 : 0.35)).map((o) => o.id);
      else if (q.id === 'levels') a.levels = pick([1, 1, 3]);
      else if (q.id === 'music') a.music = pick(q.options).id;
      else if (q.id === 'lives') a.lives = pick(['auto', 'auto', '5', '7']);
      else a[q.id] = pick(q.options).id;
    }
    if (!a.hud.length) a.hud = ['score'];
    Object.assign(a, keep);
    seed = randomSeed();
    kai('Wylosowane! Jak się nie spodoba, wciąż można poprawić każdy krok.');
    step = visible().length;
    renderPreview();
    render();
  }

  function renderSummary() {
    title.textContent = 'Podsumowanie';
    body.innerHTML = `<div class="wiz-building"><div class="wiz-spin"></div><div>Układam grę i sprawdzam ją botem…</div></div>`;
    foot.innerHTML = '';
    setTimeout(() => {
      const plan = buildPlan(a, seed);
      const s = plan.summary;
      const rows = visible().filter((q) => q.id !== 'kind' && q.type !== 'text').map((q) => {
        const v = q.multi ? (a[q.id].length ? a[q.id].map((x) => labelOf(q, x)).join(', ') : 'brak') : labelOf(q, a[q.id]);
        return `<div class="wiz-sum-row"><span>${esc(q.text.replace(/\?.*$/, ''))}</span><b>${esc(v)}</b></div>`;
      }).join('');
      body.innerHTML = `<div class="wiz-sum">
        <div class="wiz-sum-hero"><div class="wiz-sum-art">${art(a.kind)}</div><div><div class="wiz-sum-title">${esc(s.title)}</div><div class="wiz-sum-goal">Cel: ${esc(s.goal)}</div>
          <div class="wiz-badges"><span>${esc(s.difficulty)}</span><span>${esc(s.length)}</span><span>${esc(s.theme)}</span><span>${s.lives ? s.lives + ' życ' : 'bez limitu żyć'}</span><span>${s.par ? `★★★ do ${Math.round(s.par * 1.35)} s` : 'bez gwiazdek'}</span></div></div></div>
        ${s.levels && s.levels.length > 1 ? `<ul class="wiz-lvls">${s.levels.map((l) => `<li>${esc(l.title)}: ${esc(l.difficulty)}, idealny czas ${l.par || '?'} s</li>`).join('')}</ul>` : ''}
        <div class="wiz-sum-cols">
          <div class="wiz-sum-list">${rows}</div>
          <div class="wiz-phys">
            <div class="wiz-phys-title">Fizyka i kontrola (mierzone na silniku, najlepszy z ${s.variants} wariantów, ocena ${s.score})</div>
            <div class="wiz-phys-grid">
              <div><span>Wysokość skoku</span><b>${s.physics.jumpHeight} m</b></div><div><span>Prędkość skoku</span><b>${s.physics.jumpSpeed} m/s</b></div>
              <div><span>Czas w powietrzu</span><b>${s.physics.airTime} s</b></div><div><span>Zasięg skoku</span><b>${s.physics.reach} m</b></div>
              <div><span>Bieg ustawiony</span><b>${s.physics.speed} m/s</b></div><div><span>Bieg realny</span><b>${s.physics.runSpeed} m/s</b></div>
            </div>
            <ul class="wiz-checks">${(s.checks || []).map((c) => `<li class="${c.ok ? 'ok' : 'bad'}">${c.ok ? '✓' : '!'} ${esc(c.text)}</li>`).join('')}</ul>
            <ul class="wiz-notes">${s.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
          </div>
        </div>
        <label class="wiz-seed">Ziarno (ten sam numer = ta sama gra) <input id="wiz-seed" type="number" min="1" max="99999" value="${seed}"></label>
      </div>`;
      body.querySelector('#wiz-seed').onchange = (e) => { seed = Math.max(1, Math.min(99999, Math.floor(Number(e.target.value)) || 1)); renderSummary(); };
      foot.innerHTML = `<button class="small" id="wiz-back">← Wstecz</button>
        <button class="small" id="wiz-surprise">🎲 Zaskocz mnie</button><button class="small" id="wiz-reroll">↻ Inne ziarno</button>
        <span class="wiz-spacer"></span><button class="small primary big" id="wiz-build">Zbuduj grę ▶</button>`;
      wireFoot();
      foot.querySelector('#wiz-reroll').onclick = () => { seed = randomSeed(); renderSummary(); };
      foot.querySelector('#wiz-build').onclick = () => { const project = plan.project; close(); onBuild(project); };
    }, 60);
  }

  function render() {
    const qs = visible();
    renderNav();
    bar.style.width = `${Math.min(100, (step / qs.length) * 100)}%`;
    prog.textContent = step < qs.length ? `Krok ${step + 1} z ${qs.length + 1}` : 'Ostatni krok';
    body.classList.remove('in-fwd', 'in-back');
    void body.offsetWidth;
    body.classList.add(dir > 0 ? 'in-fwd' : 'in-back');
    renderPreview();
    if (step < qs.length) { renderQuestion(qs[step]); if (!kaiT.textContent || kaiT.dataset.q !== qs[step].id) { kaiT.dataset.q = qs[step].id; kai(qs[step].ideas ? 'Cześć, jestem Kai! Wybierz gotowy pomysł albo zaczynaj od zera. Ja będę komentował.' : wizardQuestionTip(qs[step].id)); } }
    else { kaiT.dataset.q = 'sum'; kai('Gotowe! Zajrzyj w liczby po prawej: skoki policzyłem prawdziwą fizyką, a gry przeszedł bot.'); renderSummary(); }
  }

  render();
  return { close };
}
