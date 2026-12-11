// Eksport gry: jeden plik HTML (dwuklik, bez serwera). Silnik i dane gry są osadzone w pliku.
import { makeIconSvg } from '../shared/kai15.js';
import { downloadBlob, safeFilename } from './storage.js';
import { THREE_VERSION } from '../shared/config.js';

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const START_CSS = `
  .kai-start { position: fixed; inset: 0; display: flex; align-items: center; justify-content: center; background: rgba(5,8,16,.85); color: #e7edf7; z-index: 10; text-align: center; font-family: system-ui, sans-serif; }
  .kai-start h1 { font-size: 2.2rem; margin: 0 0 1rem; }
  .kai-start button { font-size: 1.2rem; padding: .7rem 2rem; border: 0; border-radius: 8px; background: #3b82f6; color: #fff; cursor: pointer; }
  .kai-start .msg { color: #fca5a5; max-width: 40rem; margin-top: 1rem; }
  html, body { margin: 0; height: 100%; background: #000; overflow: hidden; }
  #game { position: fixed; inset: 0; }`;

// Kod uruchamiający grę – dopisywany do silnika wewnątrz pliku.
const START_JS = `
const project = JSON.parse(document.getElementById('kai-data').textContent);
const container = document.getElementById('game');
const overlay = document.getElementById('start');
document.getElementById('start-btn').addEventListener('click', () => {
  overlay.hidden = true;
  const game = createGame({
    project,
    container,
    quality: project.settings && project.settings.quality,
    exported: true,
    onLog: (level, text) => (level === 'error' ? console.error(text) : console.log(text)),
    onRestart: () => window.location.reload(),
    onEvent: () => {}
  });
  game.start();
});`;

function emojiIcon(emoji, accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="26" fill="${accent}"/><text x="64" y="92" font-size="78" text-anchor="middle">${emoji}</text></svg>`;
}
const cleanColor = (c) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : '#3b82f6');

function manifestOf(project, relative, o = {}) {
  const icon = o.emoji ? emojiIcon(String(o.emoji).slice(0, 4), cleanColor(o.accent)) : makeIconSvg(project);
  const iconUrl = relative ? 'icon.svg' : 'data:image/svg+xml,' + encodeURIComponent(icon);
  return { icon, manifest: { name: o.title || project.name, short_name: String(o.title || project.name).slice(0, 12), start_url: relative ? './index.html' : '.', display: 'fullscreen', orientation: 'landscape', background_color: '#000000', theme_color: o.accent ? cleanColor(o.accent) : '#0b1020', icons: [{ src: iconUrl, sizes: 'any', type: 'image/svg+xml', purpose: 'any' }] } };
}

function buildHtml(project, pwa = false, o = {}) {
  const accent = cleanColor(o.accent), title = String(o.title || project.name);
  const mf = manifestOf(project, false, o);
  const runtime = globalThis.__KAI_RUNTIME_SRC;
  if (!runtime) throw new Error('Brak wbudowanego silnika. Zbuduj edytor poleceniem: node tools/build.mjs');
  const data = JSON.stringify(project).replace(/<\/script/gi, '<\\/script');
  const importMap = JSON.stringify({
    imports: {
      three: `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.js`,
      'three/addons/': `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/`
    }
  });
  return `<!doctype html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#0b1020">
<link rel="manifest" href="${pwa ? 'manifest.json' : 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(mf.manifest))}">
<link rel="icon" href="${pwa ? 'icon.svg' : mf.manifest.icons[0].src}">
<title>${escapeHtml(title)}</title>
<style>${globalThis.__KAI_CSS || ''}${START_CSS}
  .kai-start { background: radial-gradient(ellipse at 50% 40%, ${accent}55, rgba(5,8,16,.94) 70%); }
  .kai-start button { background: ${accent}; }
  .kai-start p { margin: -.4rem 0 1.2rem; opacity: .85; max-width: 32rem; }</style>
<script type="importmap">${importMap}<\/script>
</head>
<body>
<div id="game"></div>
<div id="start" class="kai-start">
  <div>
    ${o.emoji ? `<div style="font-size:3.4rem">${escapeHtml(String(o.emoji).slice(0, 4))}</div>` : ''}
    <h1>${escapeHtml(title)}</h1>
    ${o.subtitle ? `<p>${escapeHtml(String(o.subtitle).slice(0, 160))}</p>` : ''}
    <button type="button" id="start-btn">${escapeHtml(String(o.button || 'Graj').slice(0, 24))}</button>
  </div>
</div>
<script type="application/json" id="kai-data">${data}<\/script>
<script type="module">
${runtime}
${START_JS}
<\/script>
${pwa ? '<script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});<\/script>' : ''}
</body>
</html>
`;
}

// Tworzy plik HTML z grą i pobiera go.
// Pakiet PWA: index.html + manifest.json + sw.js + icon.svg (do wgrania na hosting, np. GitHub Pages).
export function exportPwa(project, o = {}) {
  const html = buildHtml(project, true, o);
  const { icon, manifest } = manifestOf(project, true, o);
  const sw = "const C='kai-game-v1';self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./manifest.json','./icon.svg'])));self.skipWaiting();});self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r;}).catch(()=>caches.match(e.request)));});";
  const name = safeFilename(project.name);
  downloadBlob(new Blob([html], { type: 'text/html' }), 'index.html');
  setTimeout(() => downloadBlob(new Blob([JSON.stringify(manifest, null, 2)], { type: 'application/json' }), 'manifest.json'), 250);
  setTimeout(() => downloadBlob(new Blob([sw], { type: 'text/javascript' }), 'sw.js'), 500);
  setTimeout(() => downloadBlob(new Blob([icon], { type: 'image/svg+xml' }), 'icon.svg'), 750);
  return name;
}

export function exportGame(project, o = {}) {
  const html = buildHtml(project, false, o);
  downloadBlob(new Blob([html], { type: 'text/html' }), `${safeFilename(o.title || project.name)}-gra.html`);
  return html.length;
}
