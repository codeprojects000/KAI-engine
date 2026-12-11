// Buduje jeden plik KAI-Engine.html, który działa po dwukliknięciu (bez serwera).
// Moduły ES są łączone w jeden inline <script type="module">; three.js ładowany z CDN przez importmap.
// Uruchom: node tools/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

// Łączy graf modułów w jedną listę definicji z leniwym ładowaniem (__load).
// Importy z 'three' i 'three/addons/...' są wynoszone na górę; lokalne zamieniane na __load.
function bundle(entry) {
  const hoisted = new Set();
  const defs = [];
  const seen = new Set();
  const visit = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const out = [];
    const exported = [];
    const deps = [];
    for (const line of read(rel).split('\n')) {
      const m = line.match(/^import\s+(.+?)\s+from\s+'([^']+)';\s*$/);
      if (m) {
        const [, spec, from] = m;
        if (!from.startsWith('.')) { hoisted.add(line.trim()); continue; }
        if (spec.startsWith('*')) throw new Error(`${rel}: import * z lokalnego modułu nie jest obsługiwany`);
        const target = normalize(join(dirname(rel), from)).replace(/\\/g, '/');
        deps.push(target);
        const names = spec.replace(/^\{|\}$/g, '').split(',').map(s => s.trim()).filter(Boolean)
          .map(s => s.replace(/\s+as\s+/, ': '));
        out.push(`  const { ${names.join(', ')} } = __load(${JSON.stringify(target)});`);
        continue;
      }
      const ex = line.match(/^export\s*\{([^}]*)\};?\s*$/);
      if (ex) {
        exported.push(...ex[1].split(',').map(s => s.trim()).filter(Boolean));
        continue;
      }
      const decl = line.match(/^export\s+((?:async\s+)?(?:const|let|var|function\*?|class)\s+(\w+))/);
      if (decl) {
        exported.push(decl[2]);
        out.push(line.replace(/^export\s+/, ''));
        continue;
      }
      out.push(line);
    }
    defs.push(`__defs[${JSON.stringify(rel)}] = () => {\n${out.join('\n')}\n  return { ${exported.join(', ')} };\n};`);
    deps.forEach(visit);
  };
  visit(entry);
  const head = [...hoisted].join('\n');
  return [
    head,
    'const __defs = {};',
    'const __cache = {};',
    'function __load(k) { if (!(k in __cache)) { if (!__defs[k]) throw new Error("Brak modułu " + k); __cache[k] = __defs[k](); } return __cache[k]; }',
    ...defs
  ].join('\n');
}

const safeForScript = (s) => {
  if (/<\/script/i.test(s)) throw new Error('Kod zawiera </script – nie można go osadzić inline.');
  return s;
};

// 1) Silnik runtime (używany przez wyeksportowaną grę).
const runtimeSrc = safeForScript(bundle('js/runtime/game.js') + '\nconst { createGame } = __load("js/runtime/game.js");');

// 2) Edytor.
const editorSrc = safeForScript(bundle('js/editor/app.js') + '\n__load("js/editor/app.js");');
const gameCss = read('css/game.css');
const editorCss = read('css/editor.css');

const jsonForScript = (s) => JSON.stringify(s).replace(/<\/script/gi, '<\\/script');
const preamble = [
  `globalThis.__KAI_RUNTIME_SRC = ${jsonForScript(runtimeSrc)};`,
  `globalThis.__KAI_CSS = ${jsonForScript(gameCss)};`
].join('\n');

let html = read('index.html');
const replaceOnce = (from, to) => {
  if (!html.includes(from)) throw new Error(`Nie znaleziono w index.html: ${from}`);
  html = html.replace(from, () => to);
};
replaceOnce('<link rel="stylesheet" href="css/editor.css">', '');
replaceOnce('<link rel="stylesheet" href="css/game.css">', `<style>\n${editorCss}\n${gameCss}\n</style>`);
replaceOnce('<script type="module" src="js/editor/app.js"></script>', `<script type="module">\n${preamble}\n${editorSrc}\n</script>`);

writeFileSync(join(root, 'KAI-Engine.html'), html);
console.log(`Zbudowano KAI-Engine.html (${(html.length / 1024).toFixed(0)} KB).`);
