// Udostępnianie wyniku bez serwera: kod wyniku + QR + lokalna tabela znajomych.
import { qrSvg, qrMatrix } from '../shared/qr.js';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sum = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 46656; return h.toString(36).padStart(3, '0'); };
export function makeCode({ game, who, score, time, stars }) {
  const body = `KAI1|${String(game).slice(0, 24).replace(/\|/g, '/')}|${String(who).slice(0, 14).replace(/\|/g, '/')}|${Math.round(score)}|${Math.round(time)}|${stars || 0}`;
  return `${body}|${sum(body)}`;
}
export function parseCode(code) {
  const p = String(code || '').trim().split('|');
  if (p.length !== 7 || p[0] !== 'KAI1') return null;
  if (sum(p.slice(0, 6).join('|')) !== p[6]) return null;
  return { game: p[1], who: p[2], score: +p[3], time: +p[4], stars: +p[5] };
}
export function friendsList(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }
export function addFriend(key, r) {
  const l = friendsList(key).filter(x => !(x.who === r.who && x.score === r.score));
  l.push(r); l.sort((a, b) => b.score - a.score || a.time - b.time); const top = l.slice(0, 10);
  try { localStorage.setItem(key, JSON.stringify(top)); } catch { /* brak storage */ }
  return top;
}
const plain = (t) => String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/Ł/g, 'L').replace(/[^\x20-\x7e]/g, '');
const fmt = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.round(t % 60)).padStart(2, '0')}`;
// Treść kodu QR czytelna po zeskanowaniu telefonem: opis wyniku + kod do wklejenia znajomemu.
export function qrText({ game, who, score, time, stars }, code) {
  return plain(`KAI: ${game} - ${who}: ${Math.round(score)} pkt, ${fmt(time)}, gwiazdki ${stars || 0}/3. Kod: ${code}`).slice(0, 110);
}
// Wyciąga kod KAI1|… także z dłuższego tekstu (np. po zeskanowaniu QR).
const findCode = (t) => { const m = String(t || '').match(/KAI1\|[^|]*\|[^|]*\|\d+\|\d+\|\d+\|[0-9a-z]{3}/); return m ? m[0] : String(t || '').trim(); };

// Karta wyniku jako obraz PNG (do pobrania i wysłania znajomym), z kodem QR.
export function resultCard({ game, who, score, time, stars }, code) {
  const W = 640, H = 360, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#1b2a5a'); bg.addColorStop(1, '#5b2a7a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc((i * 97) % W, (i * 53) % H, 20 + (i % 4) * 14, 0, 7); g.fill(); }
  g.fillStyle = '#fff'; g.textBaseline = 'top';
  g.font = '600 20px system-ui, sans-serif'; g.globalAlpha = .75; g.fillText('KAI Game Engine', 28, 24); g.globalAlpha = 1;
  g.font = '700 34px system-ui, sans-serif'; g.fillText(String(game).slice(0, 26), 28, 58);
  g.font = '700 84px system-ui, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText(String(Math.round(score)), 28, 112);
  g.font = '600 24px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText('punktów', 30, 205);
  g.font = '40px system-ui, sans-serif'; g.fillStyle = '#ffd23f'; g.fillText('★'.repeat(stars || 0) + '☆'.repeat(3 - (stars || 0)), 28, 245);
  g.font = '600 24px system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(`${who}  ·  czas ${fmt(time)}`, 28, 305);
  try {
    const G = qrMatrix(qrText({ game, who, score, time, stars }, code)), N = G.length, px = Math.floor(230 / (N + 4));
    const S = (N + 4) * px, x0 = W - S - 28, y0 = 40;
    g.fillStyle = '#fff'; g.fillRect(x0, y0, S, S); g.fillStyle = '#000';
    for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) if (G[r][q]) g.fillRect(x0 + (q + 2) * px, y0 + (r + 2) * px, px, px);
    g.fillStyle = '#fff'; g.font = '600 15px system-ui, sans-serif'; g.fillText('Zeskanuj, by zobaczyć wynik', x0 - 6, y0 + S + 12);
  } catch (_) { /* za długi tekst: karta bez QR */ }
  return c;
}

export function mountShare(parent, { game, id, score, time, stars }) {
  const key = `kai-friends:${id}`;
  let who = ''; try { who = localStorage.getItem('kai-player-name') || ''; } catch { /* ok */ }
  const box = document.createElement('div'); box.className = 'kai-share';
  box.style.cssText = 'margin-top:12px;padding:10px;background:rgba(255,255,255,.07);border-radius:10px;text-align:left;font-size:13px;width:min(440px,92%);flex:none';
  let open = false;
  const info = () => ({ game, who: who || 'Gracz', score, time, stars });
  const draw = () => {
    const i = info(), code = makeCode(i), fr = friendsList(key);
    let img = ''; try { img = resultCard(i, code).toDataURL('image/png'); } catch { /* brak canvas */ }
    box.innerHTML = `<button type="button" data-sh="toggle" style="width:100%;padding:8px;font-size:14px;cursor:pointer">📤 Pochwal się wynikiem ${open ? '▴' : '▾'}</button>` + (!open ? '' : `
      <div style="margin-top:8px">${img ? `<img src="${img}" alt="Karta wyniku z kodem QR" style="display:block;width:100%;max-width:400px;margin:0 auto;border-radius:8px">` : ''}</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0">
        <input data-sh="name" placeholder="Twój nick" value="${esc(who)}" maxlength="14" style="flex:1;min-width:120px">
        <button type="button" data-sh="save">⬇ Pobierz obrazek</button><button type="button" data-sh="send">↗ Udostępnij</button><button type="button" data-sh="copy">Kopiuj kod</button></div>
      <code style="word-break:break-all;display:block;user-select:all;font-size:12px">${esc(code)}</code>
      <div style="margin-top:8px"><b>🏆 Znajomi</b> <small>(wklej kod znajomego, tabela zapisuje się w tej przeglądarce)</small><div style="display:flex;gap:4px;margin:4px 0"><input data-sh="in" placeholder="KAI1|…" style="flex:1"><button type="button" data-sh="add">Dodaj</button></div>${fr.length ? '<ol style="margin:4px 0 0 18px;padding:0">' + fr.map(r => `<li>${esc(r.who)} · ${r.score} pkt · ${r.time} s ${'★'.repeat(r.stars || 0)}</li>`).join('') + '</ol>' : '<small>Jeszcze nikogo nie ma.</small>'}</div></div>`);
    if (open) box.scrollIntoView?.({ block: 'nearest' });
  };
  box.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-sh]')?.dataset.sh;
    if (a === 'toggle') { open = !open; draw(); return; }
    if (a === 'copy') { try { await navigator.clipboard.writeText(makeCode(info())); e.target.textContent = 'Skopiowano'; } catch { /* brak schowka */ } }
    if (a === 'add') { const r = parseCode(findCode(box.querySelector('[data-sh="in"]').value)); if (!r) { e.target.textContent = 'Zły kod'; return; } addFriend(key, r); draw(); }
    if (a === 'save' || a === 'send') {
      const cv = resultCard(info(), makeCode(info()));
      cv.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], 'wynik-kai.png', { type: 'image/png' });
        if (a === 'send' && navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Mój wynik w KAI', text: `${game}: ${Math.round(score)} pkt` }); return; } catch { /* anulowano */ } }
        const url = URL.createObjectURL(blob), l = document.createElement('a'); l.href = url; l.download = 'wynik-kai.png'; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      }, 'image/png');
    }
  });
  box.addEventListener('change', (e) => { if (e.target.dataset.sh === 'name') { who = e.target.value.trim(); try { localStorage.setItem('kai-player-name', who); } catch { /* ok */ } draw(); } });
  box.addEventListener('keydown', (e) => e.stopPropagation());
  draw(); parent.appendChild(box); addFriend(key, { who: who || 'Ty', score, time: Math.round(time), stars });
  return box;
}
