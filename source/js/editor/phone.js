// 1.23: ekran główny na telefonie: od razu granie (galeria gotowych gier lub plik gry), edytor dopiero na życzenie.
import { GALLERY } from '../shared/gallery.js';
import { art } from './wizard-art.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function isPhone() {
  try { if (/[?&]telefon\b/.test(location.search)) return true; if (/[?&]edytor\b/.test(location.search)) return false; } catch (_) { /* ok */ }
  return window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) < 720;
}

export function showPhoneHome({ onPlay, onOpenFile, onEditor }) {
  document.getElementById('phone-home')?.remove();
  const el = document.createElement('div'); el.id = 'phone-home'; el.className = 'phone-home';
  el.innerHTML = `<header><div class="ph-logo">K</div><div><h1>KAI Game Engine</h1><p>Wybierz grę i graj. Na telefonie sterujesz palcem.</p></div></header>
    <div class="ph-grid">${GALLERY.map(g => `<button type="button" data-game="${g.id}"><span class="ph-art">${art(g.idea.art || ('idea-' + g.id))}</span><b>${esc(g.idea.label)}</b><small>${esc(g.blurb)}</small></button>`).join('')}</div>
    <div class="ph-actions">
      <label class="ph-btn">📂 Otwórz plik gry<input type="file" accept=".html,.kai,.json" hidden data-ph="file"></label>
      <button type="button" class="ph-btn" data-ph="editor">🛠 Pokaż edytor</button>
    </div>
    <p class="ph-note">Edytor jest wygodniejszy na komputerze. Tu możesz grać, a gry zrobione na komputerze otworzysz z pliku.</p>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    const g = e.target.closest('[data-game]');
    if (g) { el.remove(); onPlay(g.dataset.game); return; }
    if (e.target.closest('[data-ph="editor"]')) { el.remove(); onEditor(); }
  });
  el.querySelector('[data-ph="file"]').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { await onOpenFile(f); el.remove(); } catch (err) { alert(err.message); }
    e.target.value = '';
  });
  return el;
}
