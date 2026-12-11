// 1.23: instalacja jako aplikacja (PWA), pliki projektów (.kai), wersje projektu, zgłaszanie problemów, okno eksportu gry.
import { downloadBlob, safeFilename } from './storage.js';
import { ENGINE_NAME, ENGINE_VERSION } from '../shared/config.js';
import { normalizeProject } from '../shared/project.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const modal = (html, cls = '') => {
  document.getElementById('f23-modal')?.remove();
  const el = document.createElement('div'); el.id = 'f23-modal'; el.className = 'f23-modal ' + cls;
  el.innerHTML = `<div class="f23-box">${html}</div>`;
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-f23="x"]')) el.remove(); });
  document.body.appendChild(el);
  return el;
};

// ---------- Instalacja (PWA) ----------
let deferred = null;
export function isInstalled() { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; }
export function initInstall({ onChange } = {}) {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; onChange && onChange(true); });
  window.addEventListener('appinstalled', () => { deferred = null; onChange && onChange(false); });
  if (/^https?:$/.test(location.protocol) && !document.querySelector('link[rel=manifest]')) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.appendChild(l); }
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => { /* brak sw.js (np. sam plik html) */ });
}
export const canInstall = () => !!deferred && !isInstalled();
export async function installApp() {
  if (deferred) { const d = deferred; deferred = null; d.prompt(); try { await d.userChoice; } catch (_) { /* anulowano */ } return true; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const online = /^https?:$/.test(location.protocol);
  modal(`<h2>📲 Instalacja jako aplikacja</h2>
    ${isInstalled() ? '<p>KAI już działa jako zainstalowana aplikacja.</p>' : !online ? '<p>Instalacja działa, gdy KAI jest otwarty z adresu internetowego (np. strona na GitHub Pages), a nie z pliku na dysku.</p>' : ios ? '<p>Na iPhonie i iPadzie: stuknij przycisk <b>Udostępnij</b> w Safari, potem <b>Do ekranu początkowego</b>.</p>' : '<p>W Chrome lub Edge kliknij ikonę instalacji po prawej stronie paska adresu (monitor ze strzałką) albo menu ⋮ → <b>Zainstaluj aplikację</b>.</p>'}
    <div class="f23-row"><button data-f23="x">OK</button></div>`);
  return false;
}

// ---------- Pliki projektów ----------
export function saveProjectFile(project) {
  const data = JSON.stringify({ kai: ENGINE_VERSION, project }, null, 1);
  downloadBlob(new Blob([data], { type: 'application/json' }), `${safeFilename(project.name)}.kai`);
}
// Czyta projekt z pliku .kai / .json lub z wyeksportowanej gry HTML (zawiera dane projektu).
export function parseProjectText(text) {
  let obj;
  const t = String(text).trim();
  if (t.startsWith('<')) {
    const m = t.match(/<script type="application\/json" id="kai-data">([\s\S]*?)<\/script>/);
    if (!m) throw new Error('Ten plik HTML nie jest grą wyeksportowaną z KAI.');
    obj = JSON.parse(m[1].replace(/<\\\/script/gi, '<' + '/script'));
  } else obj = JSON.parse(t);
  return normalizeProject(obj && obj.project ? obj.project : obj);
}
export const readFileText = (file) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsText(file); });
export async function openProjectFile(file) { return parseProjectText(await readFileText(file)); }

// ---------- Wersje projektu ----------
const vkey = (id) => `kai-engine.versions.${id}`;
export function listVersions(id) { try { return JSON.parse(localStorage.getItem(vkey(id)) || '[]'); } catch (_) { return []; } }
export function snapshotVersion(project, label = 'Autozapis') {
  const id = project.projectId; if (!id) return false;
  let list = listVersions(id);
  const json = JSON.stringify(project);
  if (list.length && list[0].json === json) return false;
  list.unshift({ at: Date.now(), label, name: project.name, objects: (project.objects || []).length, json });
  list = list.slice(0, 8);
  for (;;) {
    try { localStorage.setItem(vkey(id), JSON.stringify(list)); return true; } catch (_) { if (list.length <= 1) return false; list.pop(); }
  }
}
export function openVersions(project, { onRestore }) {
  const list = listVersions(project.projectId || '');
  const el = modal(`<h2>🕘 Wcześniejsze wersje</h2>
    <p class="f23-dim">KAI zapisuje kopie projektu przy zapisie i przed zastąpieniem go inną grą (ostatnie 8). Przywrócenie nie kasuje obecnej wersji: trafi do listy.</p>
    ${list.length ? list.map((v, i) => `<div class="f23-item"><span><b>${esc(v.label)}</b> · ${new Date(v.at).toLocaleString('pl-PL')} · ${v.objects} obiektów</span><button data-ver="${i}">Przywróć</button></div>`).join('') : '<p>Jeszcze nie ma zapisanych wersji. Pojawią się po pierwszym zapisie.</p>'}
    <div class="f23-row"><button data-f23="x">Zamknij</button></div>`);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    snapshotVersion(project, 'Przed przywróceniem');
    try { onRestore(normalizeProject(JSON.parse(list[Number(b.dataset.ver)].json))); el.remove(); } catch (err) { b.textContent = 'Błąd'; }
  });
}

// ---------- Zgłoś problem ----------
export function openReport({ project, logs }) {
  const info = () => [
    `${ENGINE_NAME} ${ENGINE_VERSION}`, `Przeglądarka: ${navigator.userAgent}`, `Ekran: ${innerWidth}x${innerHeight}, dotyk: ${navigator.maxTouchPoints || 0}`,
    `Adres: ${location.protocol}//${location.host || '(plik)'}`, `Zainstalowana: ${isInstalled() ? 'tak' : 'nie'}`,
    `Projekt: ${project ? `${project.name}, obiektów ${(project.objects || []).length}, jakość ${project.settings && project.settings.quality}` : '-'}`,
    '', 'Ostatnie komunikaty:', ...logs.slice(-40)
  ].join('\n');
  const el = modal(`<h2>🐞 Zgłoś problem</h2>
    <p>Opisz, co się stało, a potem skopiuj raport i wyślij go osobie, która utrzymuje KAI (np. jako zgłoszenie na GitHubie).</p>
    <textarea data-f23="what" rows="3" placeholder="Co robiłeś i co poszło nie tak?" style="width:100%"></textarea>
    <textarea data-f23="rep" rows="10" readonly style="width:100%;font:12px monospace"></textarea>
    <div class="f23-row"><button data-f23="copy">Kopiuj raport</button><button data-f23="dl">Pobierz .txt</button><button data-f23="x">Zamknij</button></div>`);
  const what = el.querySelector('[data-f23="what"]'), rep = el.querySelector('[data-f23="rep"]');
  const full = () => (what.value.trim() ? `Opis: ${what.value.trim()}\n\n` : '') + info();
  const upd = () => { rep.value = full(); }; what.addEventListener('input', upd); upd();
  el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-f23]')?.dataset.f23;
    if (a === 'copy') { try { await navigator.clipboard.writeText(full()); e.target.textContent = 'Skopiowano'; } catch (_) { rep.select(); } }
    if (a === 'dl') downloadBlob(new Blob([full()], { type: 'text/plain' }), 'kai-raport.txt');
  });
}

// ---------- Okno eksportu gry ----------
const SAVED_KEY = 'kai-engine.export-opts';
export function openExport(project, { onExport }) {
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SAVED_KEY) || '{}'); } catch (_) { /* ok */ }
  const title = String(project.name).split(' – ')[0];
  const o = { title, subtitle: '', button: 'Graj', accent: '#3b82f6', emoji: '🎮', pwa: false, ...saved, title };
  const el = modal(`<h2>📦 Eksport gry</h2>
    <p class="f23-dim">Gra trafi do jednego pliku HTML, który działa po dwukliknięciu (potrzebny internet do wczytania three.js).</p>
    <label>Tytuł <input data-o="title" value="${esc(o.title)}" maxlength="40"></label>
    <label>Krótki opis na ekranie startowym <input data-o="subtitle" value="${esc(o.subtitle)}" maxlength="160" placeholder="np. Znajdź wszystkie skarby, zanim zapadnie noc"></label>
    <div class="f23-grid"><label>Napis przycisku <input data-o="button" value="${esc(o.button)}" maxlength="24"></label>
    <label>Ikona (emoji) <input data-o="emoji" value="${esc(o.emoji)}" maxlength="4"></label>
    <label>Kolor <input type="color" data-o="accent" value="${esc(o.accent)}"></label></div>
    <label class="f23-check"><input type="checkbox" data-o="pwa" ${o.pwa ? 'checked' : ''}> Pakiet do hostingu i instalacji (index.html + manifest + sw.js + ikona)</label>
    <div class="f23-prev" data-f23="prev"></div>
    <div class="f23-row"><button data-f23="go" class="main">Eksportuj</button><button data-f23="x">Anuluj</button></div>`);
  const read = () => { const r = { ...o }; el.querySelectorAll('[data-o]').forEach(i => { r[i.dataset.o] = i.type === 'checkbox' ? i.checked : i.value; }); return r; };
  const prev = el.querySelector('[data-f23="prev"]');
  const draw = () => { const r = read(); prev.style.background = `radial-gradient(ellipse at 50% 40%, ${r.accent}88, #070b16 75%)`; prev.innerHTML = `<div style="font-size:30px">${esc(r.emoji)}</div><b style="font-size:20px">${esc(r.title)}</b><div style="opacity:.8;font-size:12px">${esc(r.subtitle)}</div><span style="background:${esc(r.accent)}">${esc(r.button || 'Graj')}</span>`; };
  el.addEventListener('input', draw); draw();
  el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-f23="go"]')) return;
    const r = read(); try { localStorage.setItem(SAVED_KEY, JSON.stringify({ ...r, title: undefined })); } catch (_) { /* ok */ }
    el.remove(); onExport(r);
  });
}
