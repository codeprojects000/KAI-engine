// Kai 1.15 (bez zewnętrznego API, same reguły): następny krok, audyt spójności świata z naprawą,
// „dopisz fragment”, ocena gry okiem gracza, samouczek dla Twojej gry. Czyste funkcje na danych projektu.
import { createObject } from './project.js';
import { OBJECT_TYPES } from './config.js';
import { sampleHeight } from './terrain.js';
import { reviewProject } from './review.js';
import { VIGNETTES } from './gen/vignettes.js';

const ENEMIES = new Set(['guard', 'zombie', 'robot', 'skeleton', 'vampire', 'slime', 'ghost', 'boss']);
const GOALS = new Set(['goal', 'coin', 'gem', 'star', 'chest', 'key']);
const HOUSES = new Set(['house', 'hut', 'farm', 'shop', 'school', 'cafe', 'apartment', 'church', 'warehouse']);
const LIGHTS = new Set(['lamp', 'lamppost2', 'lantern2', 'streetlight', 'torch']);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
const groundAt = (p, x, z) => { try { return p.terrain ? sampleHeight(p.terrain, x, z) : 0; } catch { return 0; } };
const vis = (p) => (p.objects || []).filter(o => o.visible !== false);

// ---- Następny krok ----
export function nextStep(p) {
  const objs = vis(p), st = p.settings || {}, types = new Set(objs.map(o => o.type)), steps = [];
  const add = (w, text, fix = null) => steps.push({ w, text, fix });
  if (!objs.length) return [{ w: 99, text: 'Zacznij od Kreatora nowej gry: w minutę dostaniesz cały świat.', fix: null }];
  if (!objs.some(o => ENEMIES.has(o.type) || (o.components || []).some(c => c.type === 'chaser' || c.type === 'stompable'))) add(7, 'Nikt tu nie przeszkadza. Dodaj kilku wrogów albo przeszkody, żeby było napięcie.');
  if (!objs.some(o => GOALS.has(o.type))) add(10, 'Brakuje celu. Postaw metę albo rozrzuć monety do zebrania.');
  if (!objs.some(o => HOUSES.has(o.type))) add(4, 'Dobrze byłoby mieć choć jeden dom do wejścia, to ożywia świat.');
  if (![...types].some(t => /npc|villager|person|human/.test(t))) add(5, 'Dodaj mieszkańca do rozmowy (G). Z drzewkiem wyborów rozmowa ma konsekwencje.');
  if (!st.music || st.music.style === 'none') add(6, 'Dodaj muzykę, najtańszy sposób na nastrój.', { id: 'music', label: 'Dodaj muzykę' });
  if (!st.menu || st.menu.style === 'none') add(5, 'Zrób menu startowe, pierwsze wrażenie robi dużo.', { id: 'menu', label: 'Dodaj menu' });
  if (objs.length < 60) add(8, `Świat ma ${objs.length} obiektów. Użyj „Dopisz fragment”, żeby wypełnić puste miejsca scenkami.`);
  if (!st.game15?.tutorial) add(3, 'Włącz samouczek Kaia, nauczy gracza Twojej gry w 5 krokach.', { id: 'tutorial', label: 'Wygeneruj samouczek' });
  if (!st.medals) add(3, 'Włącz medale, dadzą powód do ponownego grania.');
  for (const r of reviewProject(p)) if (r.level === 'warn') add(9, r.text, r.fix);
  steps.sort((a, b) => b.w - a.w);
  return steps.slice(0, 3);
}

// ---- Audyt spójności ----
export function auditWorld(p) {
  const objs = vis(p), out = [], size = p.terrain?.size || 200, half = size / 2 + 5;
  const night = (p.settings?.sky?.time ?? 0.5) > 0.85 || (p.settings?.sky?.time ?? 0.5) < 0.1;
  for (const o of objs) {
    if (o.type === 'plane' || o.type === 'route' || OBJECT_TYPES[o.type]?.group === 'Teren') continue;
    const [x, y, z] = o.position, g = groundAt(p, x, z);
    if (Math.abs(x) > half || Math.abs(z) > half) out.push({ id: 'outside', obj: o.id, text: `„${o.name}” stoi poza mapą.`, fix: 'remove' });
    else if (p.terrain && y - g > 6 && !/cloud|bird|balloon|plane|ufo|star|kite|lamp|flag|sign/.test(o.type)) out.push({ id: 'float', obj: o.id, text: `„${o.name}” wisi w powietrzu (${(y - g).toFixed(1)} m).`, fix: 'ground' });
    else if (p.terrain && y - g < -2.5 && !/water|pond|lake|seabed|tunnel|pipe|cave/.test(o.type)) out.push({ id: 'buried', obj: o.id, text: `„${o.name}” utknął pod ziemią.`, fix: 'ground' });
  }
  const seen = new Map();
  for (const o of objs) { const k = `${o.type}|${o.position.map(v => Math.round(v * 2)).join(',')}`; if (seen.has(k) && !/plane|coin|grass|flower/.test(o.type)) out.push({ id: 'dup', obj: o.id, text: `Duplikat „${o.name}” w tym samym miejscu.`, fix: 'remove' }); else seen.set(k, o.id); }
  const spawn = objs.find(o => o.type === 'spawn');
  if (spawn) for (const o of objs) if (ENEMIES.has(o.type) && dist(o.position, spawn.position) < 6) out.push({ id: 'spawnEnemy', obj: o.id, text: `Wróg „${o.name}” stoi przy starcie.`, fix: 'away' });
  if (spawn) for (const o of objs.filter(o => o.type === 'goal')) if (dist(o.position, spawn.position) < 12) out.push({ id: 'goalClose', obj: o.id, text: 'Meta jest zbyt blisko startu.', fix: 'farGoal' });
  if (night && !objs.some(o => LIGHTS.has(o.type))) out.push({ id: 'nolight', obj: null, text: 'Jest noc, a nie ma żadnej lampy.', fix: 'lamps' });
  const roads = objs.filter(o => o.type === 'route' || o.type === 'road');
  if (roads.length) for (const o of objs.filter(o => HOUSES.has(o.type))) {
    const near = roads.some(r => (r.params?.points || [[r.position[0], 0, r.position[2]]]).some(pt => Math.hypot(pt[0] + r.position[0] - o.position[0], pt[2] + r.position[2] - o.position[2]) < 45));
    if (!near) { out.push({ id: 'lonely', obj: o.id, text: `Dom „${o.name}” stoi daleko od jakiejkolwiek drogi.`, fix: null }); break; }
  }
  return out;
}
export function fixAudit(p, issues) {
  let n = 0;
  for (const it of issues) {
    const o = it.obj && p.objects.find(x => x.id === it.obj);
    if (it.fix === 'remove' && o) { p.objects.splice(p.objects.indexOf(o), 1); n++; }
    else if (it.fix === 'ground' && o) { o.position[1] = Math.round(groundAt(p, o.position[0], o.position[2]) * 100) / 100; n++; }
    else if (it.fix === 'away' && o) { const sp = p.objects.find(x => x.type === 'spawn'); const a = Math.atan2(o.position[2] - sp.position[2], o.position[0] - sp.position[0]); o.position[0] = Math.round(sp.position[0] + Math.cos(a) * 14); o.position[2] = Math.round(sp.position[2] + Math.sin(a) * 14); o.position[1] = groundAt(p, o.position[0], o.position[2]); n++; }
    else if (it.fix === 'farGoal' && o) { const sp = p.objects.find(x => x.type === 'spawn'); o.position[0] = Math.round(sp.position[0] + 40); o.position[2] = Math.round(sp.position[2] + 30); o.position[1] = groundAt(p, o.position[0], o.position[2]); n++; }
    else if (it.fix === 'lamps') { const sp = p.objects.find(x => x.type === 'spawn'); const c = sp ? sp.position : [0, 0, 0]; for (let k = 0; k < 4; k++) { const x = c[0] + (k % 2 ? 6 : -6), z = c[2] + (k < 2 ? 8 : 22); p.objects.push(createObject('lamp', { gen: true, position: [x, groundAt(p, x, z), z] })); } n++; }
  }
  return n;
}

// ---- Dopisz fragment: wypełnia okrąg scenkami pasującymi do sąsiedztwa ----
const THEME_OF = (t) => /tree|pine|oak|birch|bush|fern|flower|mushroom/.test(t) ? ['camp', 'picnic', 'park'] : /house|hut|shop|cafe|apartment/.test(t) ? ['market', 'park', 'roadside', 'playground'] : /farm|hay|cow|sheep|barn/.test(t) ? ['farm', 'picnic'] : /water|pond|lake|boat|dock/.test(t) ? ['dock', 'picnic'] : /grave|crypt|tomb|ghost|skeleton/.test(t) ? ['graveyard', 'ruins'] : /lab|robot|screen|server/.test(t) ? ['lab', 'workshop'] : ['roadside', 'park', 'ruins'];
export function fillArea(p, cx, cz, radius = 20, seed = 1) {
  let s = seed >>> 0; const rng = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
  const near = vis(p).filter(o => Math.hypot(o.position[0] - cx, o.position[2] - cz) < radius * 1.8);
  const tally = {}; for (const o of near) for (const k of THEME_OF(o.type)) tally[k] = (tally[k] || 0) + 1;
  const pool = Object.entries(tally).sort((a, b) => b[1] - a[1]).map(x => x[0]); if (!pool.length) pool.push('park', 'roadside');
  const placed = [], added = [];
  const tries = Math.max(2, Math.round(radius / 7));
  for (let i = 0; i < tries; i++) {
    const key = pool[Math.floor(rng() * Math.min(3, pool.length))], v = VIGNETTES[key]; if (!v) continue;
    const a = rng() * 6.283, r = Math.sqrt(rng()) * (radius - 4), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (placed.some(q => Math.hypot(q[0] - x, q[1] - z) < 9) || near.some(o => !/plane|route|forest|road|terrain|sky/.test(o.type) && Math.hypot(o.position[0] - x, o.position[2] - z) < 4)) continue;
    placed.push([x, z]); const rot = Math.round(rng() * 3) * 90, ca = Math.cos(rot * Math.PI / 180), sa = Math.sin(rot * Math.PI / 180);
    for (const [t, dx, dz, ry] of v.pieces) {
      if (!OBJECT_TYPES[t]) continue;
      const px = x + dx * ca - dz * sa, pz = z + dx * sa + dz * ca;
      const o = createObject(t, { gen: true, name: v.label, position: [Math.round(px * 100) / 100, Math.round(groundAt(p, px, pz) * 100) / 100, Math.round(pz * 100) / 100], rotation: [0, (ry + rot) % 360, 0] });
      p.objects.push(o); added.push(o.id);
    }
  }
  return { ids: added, scenes: placed.length, themes: pool.slice(0, 3) };
}

// ---- Ocena okiem gracza ----
export function rateLikePlayer(p) {
  const objs = vis(p), st = p.settings || {}, types = new Set(objs.map(o => o.type));
  const spawn = objs.find(o => o.type === 'spawn'), goal = objs.find(o => o.type === 'goal');
  const cats = [];
  const add = (name, score, say) => cats.push({ name, score: Math.max(1, Math.min(5, Math.round(score))), say });
  add('Pierwsze wrażenie', 2 + (st.menu && st.menu.style !== 'none' ? 1 : 0) + (st.music && st.music.style !== 'none' ? 1 : 0) + (objs.length > 60 ? 1 : 0), 'Menu, muzyka i gęstość świata decydują w pierwszych 10 sekundach.');
  add('Różnorodność', 1 + types.size / 8, `${types.size} rodzajów obiektów na ${objs.length} sztuk.`);
  const dGoal = spawn && goal ? dist(spawn.position, goal.position) : 0;
  add('Tempo', dGoal ? (dGoal < 15 ? 2 : dGoal < 120 ? 5 : 3) : 3, dGoal ? `Meta jest ${Math.round(dGoal)} m od startu.` : 'Brak mety lub startu, trudno ocenić tempo.');
  const en = objs.filter(o => ENEMIES.has(o.type) || (o.components || []).some(c => c.type === 'chaser')).length, rew = objs.filter(o => GOALS.has(o.type)).length;
  add('Wyzwanie i nagrody', en ? 3 + (rew > en ? 1 : 0) + (rew > 5 ? 1 : 0) : 2 + (rew > 5 ? 1 : 0), `${en} wrogów, ${rew} nagród do zebrania.`);
  add('Do zrobienia po drodze', 1 + (types.has('npc') || [...types].some(t => /npc|villager/.test(t)) ? 1 : 0) + (st.game15?.craft ? 1 : 0) + (st.medals ? 1 : 0) + (objs.some(o => HOUSES.has(o.type)) ? 1 : 0), 'Rozmowy, domy, medale i crafting dają czym się zająć.');
  add('Klimat', 2 + (st.weather && st.weather.type !== 'none' ? 1 : 0) + (st.look?.style && st.look.style !== 'natural' ? 1 : 0) + (objs.filter(o => LIGHTS.has(o.type)).length > 3 ? 1 : 0), 'Pogoda, styl obrazu i światła budują nastrój.');
  const stars = Math.round(cats.reduce((a, c) => a + c.score, 0) / cats.length * 10) / 10;
  const worst = [...cats].sort((a, b) => a.score - b.score)[0], best = [...cats].sort((a, b) => b.score - a.score)[0];
  return { stars, cats, verdict: `Jako gracz dałbym ${stars}/5. Najmocniejsze: ${best.name.toLowerCase()}. Do poprawy: ${worst.name.toLowerCase()}.` };
}

// ---- Samouczek dla Twojej gry ----
export function makeTutorial(p) {
  const objs = vis(p), types = new Set(objs.map(o => o.type)), st = p.settings || {}, steps = [];
  const drive = objs.some(o => (o.components || []).some(c => c.type === 'vehicle')) || [...types].some(t => /car|bike|boat|plane|heli|ship|tank/.test(t));
  steps.push('Poruszaj się klawiszami WASD lub strzałkami. Spacja to skok.');
  if (drive) steps.push('Podejdź do pojazdu i naciśnij E, żeby wsiąść. Shift to nitro.');
  if (objs.some(o => ENEMIES.has(o.type) || (o.components || []).some(c => c.type === 'chaser'))) steps.push('Uwaga na wrogów. F to atak, trzecie uderzenie z rzędu jest silniejsze. R rzuca kamieniem.');
  if (objs.some(o => GOALS.has(o.type) && o.type !== 'goal')) steps.push('Zbieraj błyszczące rzeczy, to punkty i postęp misji.');
  if ([...types].some(t => /npc|villager|person/.test(t)) || objs.some(o => HOUSES.has(o.type))) steps.push('G rozmawia z mieszkańcami i otwiera interakcje. V to plecak, B sklep.');
  steps.push('T zbiera drewno i kamień, U otwiera warsztat: mury, wieże, farma. N przywołuje towarzysza.');
  if (types.has('horse')) steps.push('Podejdź do konia i naciśnij E, żeby go dosiąść.');
  const goal = objs.find(o => o.type === 'goal'); if (goal) steps.push('Cel gry czeka na końcu drogi. M pokazuje mapę.'); else steps.push('M pokazuje mapę świata.');
  return steps;
}

// ---- Wyścigi: skróty z przyspieszaczami ----
export function addShortcuts(p, max = 2) {
  const route = (p.objects || []).find(o => o.type === 'route');
  const pts = route?.params?.points; if (!pts || pts.length < 5) return 0;
  const abs = pts.map(q => [q[0] + route.position[0], q[1] + route.position[1], q[2] + route.position[2]]);
  let n = 0;
  for (let k = 1; k + 3 < abs.length && n < max; k += Math.max(3, Math.floor(abs.length / (max + 1)))) {
    const a = abs[k], b = abs[k + 3], len = dist(a, b);
    if (len < 20) continue;
    const mid = [(a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2], off = [(b[2] - a[2]) / len * 6, -(b[0] - a[0]) / len * 6];
    const sc = createObject('route', { gen: true, name: 'Skrót', position: [0, 0, 0], params: { points: [a, [mid[0] + off[0], groundAt(p, mid[0] + off[0], mid[2] + off[1]), mid[2] + off[1]], b], width: 4, loop: false } });
    p.objects.push(sc);
    const ax = a[0] + (b[0] - a[0]) / len * 6, az = a[2] + (b[2] - a[2]) / len * 6;
    p.objects.push(createObject('boostpad', { gen: true, name: 'Przyspieszacz skrótu', position: [Math.round(ax), groundAt(p, ax, az), Math.round(az)], rotation: [0, Math.round(Math.atan2(b[0] - a[0], b[2] - a[2]) * 180 / Math.PI), 0] }));
    p.objects.push(createObject('signpost2', { gen: true, name: 'Skrót tędy', position: [Math.round(a[0] + 4), groundAt(p, a[0] + 4, a[2]), Math.round(a[2])] }));
    n++;
  }
  return n;
}
export const HUD_FOR = (kind, theme = '') => /cold|snow/.test(theme) ? 'minimal' : kind === 'race' ? 'racing' : /horror|zombie|night|survival|stealth/.test(kind + theme) ? 'horror' : /rpg|hunt|castle|escape|arena|relic|rescue/.test(kind) ? 'rpg' : kind === 'parkour' || kind === 'courier' ? 'neon' : 'classic';

// ---- Publikacja: opis, hasztagi i ikona gry ----
const KIND_GLYPH = { race: '🏎', parkour: '🧗', hunt: '🏹', escape: '🏰', survival: '🏕', arena: '⚔️', courier: '📦', stealth: '🥷', rescue: '🛟', relic: '🏺', city: '🌆', shooter: '🎯', explore: '🧭', zombie: '🧟' };
export function makeBlurb(p) {
  const objs = vis(p), a = p.generated?.answers || {}, st = p.settings || {}, types = new Set(objs.map(o => o.type));
  const title = String(p.name || 'Moja gra').split(' – ')[0];
  const bits = [];
  if (a.kind === 'race' || [...types].some(t => /car|bike|truck/.test(t))) bits.push('ściganie się po drogach i skrótach');
  if (objs.some(o => ENEMIES.has(o.type))) bits.push('walka z wrogami (combo, rzut kamieniem, magia)');
  if (objs.some(o => GOALS.has(o.type))) bits.push('zbieranie skarbów i misje');
  if ([...types].some(t => /npc|villager/.test(t))) bits.push('rozmowy z mieszkańcami, które mają konsekwencje');
  bits.push('crafting, budowanie osady i farma');
  const w = st.weather?.type && st.weather.type !== 'none' ? ({ rain: 'deszczowy', storm: 'burzowy', snow: 'zimowy' }[st.weather.type] || '') : '';
  const description = `${title} to gra 3D w przeglądarce, stworzona w KAI Game Engine. W środku: ${bits.join(', ')}. ${w ? `Świat jest ${w}, ` : 'Świat '}zmienia się wraz z porą dnia. Zagraj od razu, bez instalacji.`;
  const tags = ['#gra3d', '#przeglądarka', '#KAIGameEngine', '#indiedev', '#polskagra'];
  if (a.kind) tags.push('#' + ({ race: 'wyścigi', parkour: 'parkour', hunt: 'przygoda', escape: 'skradanka', survival: 'survival', arena: 'arena', courier: 'kurier', stealth: 'skradanka', rescue: 'misja', relic: 'przygoda' }[a.kind] || a.kind));
  return { title, description, tags, text: `${title}\n\n${description}\n\n${tags.join(' ')}` };
}
export function makeIconSvg(p) {
  const a = p.generated?.answers || {}, name = String(p.name || 'K'), glyph = KIND_GLYPH[a.kind] || '🎮';
  const t = p.settings?.sky?.time ?? 0.4, night = t > 0.85 || t < 0.1;
  const pal = /cold|snow/.test(p.settings?.look?.style || '') ? ['#bfe3ff', '#3a6ea5'] : night ? ['#1b1442', '#7a2dc9'] : /lava|desert|volc/.test(JSON.stringify(a)) ? ['#ffb347', '#c0392b'] : ['#5bc0ff', '#2563eb'];
  const letters = name.replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'K';
  return `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${pal[0]}'/><stop offset='1' stop-color='${pal[1]}'/></linearGradient></defs><rect width='64' height='64' rx='14' fill='url(#g)'/><text x='32' y='38' font-size='30' text-anchor='middle'>${glyph}</text><text x='32' y='58' font-size='15' font-weight='800' text-anchor='middle' fill='white' font-family='sans-serif'>${letters.replace(/[<>&]/g, '')}</text></svg>`;
}

// 1.16: rzeka od najwyższego punktu terenu do najniższego (morza), prowadzona w dół zbocza.
export function makeRiver(p) {
  const t = p.terrain; if (!t || !t.heights) return null;
  const size = t.size || 200, res = t.res, half = size / 2;
  const hAt = (x, z) => { const u = Math.min(res - 1, Math.max(0, Math.round((x + half) / size * (res - 1)))), v = Math.min(res - 1, Math.max(0, Math.round((z + half) / size * (res - 1)))); return t.heights[v * res + u]; };
  let best = null;
  for (let v = 2; v < res - 2; v += 2) for (let u = 2; u < res - 2; u += 2) { const h = t.heights[v * res + u]; if (!best || h > best.h) best = { h, u, v }; }
  if (!best) return null;
  let x = best.u / (res - 1) * size - half, z = best.v / (res - 1) * size - half;
  const pts = [[x, 0, z]], step = size / 40; let lx = 0, lz = 0;
  for (let i = 0; i < 80; i++) {
    let bx = 0, bz = 0, bh = hAt(x, z);
    for (let a = 0; a < 16; a++) { const ang = a / 16 * Math.PI * 2, nx = x + Math.cos(ang) * step, nz = z + Math.sin(ang) * step; if (Math.abs(nx) > half - 1 || Math.abs(nz) > half - 1) continue; const nh = hAt(nx, nz) - (Math.cos(ang) * lx + Math.sin(ang) * lz) * 0.15; if (nh < bh) { bh = nh; bx = nx - x; bz = nz - z; } }
    if (!bx && !bz) break;
    lx = bx / step; lz = bz / step; x += bx; z += bz; pts.push([Math.round(x * 10) / 10, 0, Math.round(z * 10) / 10]);
    if (Math.abs(x) > half - 2 || Math.abs(z) > half - 2) break;
  }
  return pts.length >= 4 ? pts : null;
}
