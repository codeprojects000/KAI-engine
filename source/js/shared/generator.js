// Losowanie gier, zestawy „kit” do sceny, teksty etapów startu (boot) i ocena wydajności.
// Bez three.js. Ten sam seed zawsze daje tę samą grę.
import { createProject, createObject, uid } from './project.js';
import { regenerate, sampleHeight, mulberry32 } from './terrain.js';


export const GAME_KINDS = [
  { id: 'collect', label: 'Zbieranie skarbów', goal: 'Zbierz wszystkie monety.' },
  { id: 'race', label: 'Wyścig samochodem', goal: 'Dojedź samochodem do mety.' },
  { id: 'house', label: 'Wejście do domu', goal: 'Dotrzyj do domu i drzwi.' },
  { id: 'defend', label: 'Przetrwaj patrole', goal: 'Przetrwaj 60 sekund wśród patroli.' }
];

const TERRAIN_BY_KIND = { collect: 'plains', race: 'plains', house: 'valleys', defend: 'mountains' };

// Losowe miejsce w promieniu r, w odległości co najmniej minDist od już ustawionych punktów.
function spot(rng, r, placed, minDist = 4) {
  for (let t = 0; t < 60; t++) {
    const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * r;
    const x = Math.round(Math.cos(a) * d), z = Math.round(Math.sin(a) * d);
    if (placed.every(p => Math.hypot(p[0] - x, p[1] - z) >= minDist)) return [x, z];
  }
  return null;
}

function put(project, type, x, z, extra = {}) {
  const y = project.terrain?.enabled ? (sampleHeight(project.terrain, x, z) ?? 0) : 0;
  const o = createObject(type, { position: [x, round(y), z], ...extra });
  project.objects.push(o);
  return o;
}
const round = (v) => Math.round(v * 100) / 100;

// Dokłada do projektu zestaw elementów danego rodzaju gry (zaczynając od punktu origin).
// Zwraca liczbę dodanych obiektów. Nie rusza terenu.
export function addGameKit(project, kind, seed = 1, origin = [0, 0]) {
  const rng = mulberry32(seed >>> 0 || 1);
  const before = project.objects.length;
  const ox = origin[0], oz = origin[1];
  const placed = [[0, 0]]; // współrzędne względne do origin
  const at = (r = 30) => { const s = spot(rng, r, placed, 4); if (s) placed.push(s); return s ? [ox + s[0], oz + s[1]] : null; };

  if (kind === 'collect') {
    const player = put(project, 'person', ox, oz, { name: 'Bohater', color: '#3c6fd1', components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7.2, distance: 6, height: 2.2 } }] });
    player.name = 'Bohater';
    for (let k = 0; k < 10; k++) { const p = at(); if (p) put(project, 'coin', p[0], p[1], { name: `Moneta ${k + 1}`, color: '#f5c842' }); }
    for (let k = 0; k < 4; k++) { const p = at(); if (p) put(project, k % 2 ? 'rock' : 'tree', p[0], p[1], { name: `Dekoracja ${k + 1}` }); }
    project.rules.push({ id: uid('r'), when: { type: 'collectAll' }, actions: [{ type: 'message', text: 'Zebrałeś wszystkie skarby!', seconds: 3 }, { type: 'win' }] });
  } else if (kind === 'race') {
    const R = 25 + Math.floor(rng() * 10);
    const pts = [];
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; pts.push([round(ox + Math.cos(a) * R), 0, round(oz + Math.sin(a) * R)]); }
    project.objects.push(createObject('route', { name: 'Tor wyścigu', position: [0, 0, 0], params: { points: pts, width: 8, loop: true } }));
    put(project, 'car', pts[0][0], pts[0][2], { name: 'Samochód', color: '#d94a3a', components: [{ type: 'vehicle', props: { maxSpeed: 24, accel: 14, brake: 26, turnRate: 2.2 } }, { type: 'follow-camera', props: { distance: 7, height: 3 } }] });
    put(project, 'goal', pts[4][0], pts[4][2], { name: 'Meta', color: '#e04848', components: [{ type: 'goal', props: { message: 'Meta! Wygrałeś wyścig.' } }] });
    project.rules.push({ id: uid('r'), when: { type: 'start' }, actions: [{ type: 'message', text: 'Start wyścigu!', seconds: 2.5 }] });
  } else if (kind === 'house') {
    const hp = at(20) || [ox + 6, oz];
    put(project, 'house', hp[0], hp[1], { name: 'Dom', params: { floors: 1 } });
    put(project, 'door', hp[0], hp[1] + 2.2, { name: 'Drzwi do domu', color: '#7a4f2c' });
    put(project, 'goal', hp[0] + 2.5, hp[1] + 2.5, { name: 'Meta przy domu', color: '#e04848', components: [{ type: 'goal', props: { message: 'Jesteś w domu!' } }] });
    put(project, 'person', ox, oz, { name: 'Bohater', color: '#3c6fd1', components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7.2, distance: 6, height: 2.2 } }] });
    for (let k = 0; k < 3; k++) { const p = at(); if (p) put(project, 'coin', p[0], p[1], { name: `Klucz ${k + 1}`, color: '#f5c842' }); }
    project.rules.push({ id: uid('r'), when: { type: 'start' }, actions: [{ type: 'message', text: 'Znajdź drzwi do domu.', seconds: 3 }] });
  } else if (kind === 'defend') {
    put(project, 'person', ox, oz, { name: 'Bohater', color: '#3c6fd1', components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7.2, distance: 6, height: 2.2 } }] });
    for (let k = 0; k < 3; k++) {
      const p = at(22);
      if (!p) continue;
      const r = 4;
      const pts = [[p[0] - r, 0, p[1] - r], [p[0] + r, 0, p[1] - r], [p[0] + r, 0, p[1] + r], [p[0] - r, 0, p[1] + r]];
      put(project, 'person', p[0], p[1], { name: `Patrol ${k + 1}`, color: '#8a2a2a', components: [{ type: 'npc-path', props: { speed: 2.5, loop: true, points: pts } }] });
    }
    project.rules.push({ id: uid('r'), when: { type: 'start' }, actions: [{ type: 'message', text: 'Przetrwaj 60 sekund!', seconds: 3 }] });
    project.rules.push({ id: uid('r'), when: { type: 'timeout', seconds: 60 }, actions: [{ type: 'message', text: 'Przetrwałeś!', seconds: 3 }, { type: 'win' }] });
  }
  return project.objects.length - before;
}

// Cała losowa gra: nowy projekt z terenem (seed) i zestawem wybranego rodzaju.
export function generateGame({ seed = 1, kind = 'collect', name } = {}) {
  const p = createProject(name || `Gra ${kind} ${seed}`);
  p.settings.quality = 'high';
  regenerate(p.terrain, { type: TERRAIN_BY_KIND[kind] || 'plains', seed });
  p.terrain.enabled = true;
  addGameKit(p, kind, seed, [0, 0]);
  return p;
}

// ---------- Teksty etapu startu (animacja przy Play) ----------
const MODULES = ['config.js', 'project.js', 'terrain.js', 'physics.js', 'rules.js', 'builders.js', 'game.js', 'audio.js', 'hud.js', 'viewport.js', 'storage.js', 'quality.js'];

export function bootLines(project, { qualityLabel = '' } = {}) {
  const objs = project.objects || [];
  const counts = {};
  for (const o of objs) counts[o.type] = (counts[o.type] || 0) + 1;
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t, n]) => `${t} ×${n}`).join(', ');
  const comps = objs.reduce((s, o) => s + (o.components || []).length, 0);
  const rules = (project.rules || []).length;
  const assets = (project.assets || []).filter(a => a.kind === 'audio').length;
  const lines = [`[init] KAI Game Engine 1.02 – start`];
  for (const m of MODULES) lines.push(`[ok] moduł ${m} załadowany`);
  lines.push(`Ładowanie obiektów: ${objs.length}${top ? ` (${top})` : ''}`);
  lines.push(`Ładowanie skryptów: ${rules} reguł, ${comps} komponentów`);
  lines.push(assets ? `Ładowanie dźwięków: ${assets} plików` : 'Ładowanie dźwięków: syntetyczne');
  lines.push(project.terrain?.enabled ? `Przygotowanie terenu: ${project.terrain.res} × ${project.terrain.res}` : 'Teren wyłączony – płaska podłoga nie jest potrzebna');
  lines.push('Budowanie siatki i cieni…');
  lines.push(`Testowanie fizyki: ${objs.filter(o => o.physics?.enabled).length} brył z kolizją`);
  lines.push(`Testowanie grawitacji: ${project.settings?.gravity ?? -14} m/s²`);
  lines.push('Sprawdzanie zasad gry…');
  lines.push('Przygotowanie kamery i sterowania…');
  lines.push(`Jakość grafiki: ${qualityLabel || project.settings?.quality || 'wysoka'}`);
  lines.push('Gotowe. Start!');
  return lines;
}

// ---------- Ocena wydajności przed eksportem ----------
export function perfAdvice({ objects = 0, triangles = 0, fps = null } = {}) {
  const out = [];
  if (objects > 300) out.push(`Dużo obiektów (${objects}). Połącz drzewa w las (typ „Las”), zamiast dodawać je pojedynczo.`);
  if (triangles > 2_000_000) out.push(`Dużo trójkątów (${Math.round(triangles / 1000)} tys.). Obniż jakość grafiki w Ustawieniach.`);
  if (fps !== null && fps < 45) out.push(`Edytor działa z FPS ${fps}. Gra może być wolna – obniż jakość albo liczbę obiektów.`);
  if (!out.length) out.push('Wszystko w porządku: liczba obiektów i trójkątów jest w normie.');
  return out;
}

// ---------- Tryb nauki: krótkie wyjaśnienia po każdej czynności ----------
export const EXPLAIN = {
  add: 'Obiekt stanął w widoku. Gdy ułatwienia są włączone, sam szuka wolnego miejsca i staje na terenie.',
  rule: 'Reguła czyta się od lewej: „Gdy… → Wtedy…”. Wyzwalacz to zdarzenie, akcje to to, co się stanie.',
  preset: 'Gotowe zachowanie dodaje reguły i komponenty za Ciebie. Możesz je potem zmienić w Logice.',
  play: 'Play uruchamia grę na kopii projektu. Edytor nie zmienia się podczas testu.',
  terrain: 'Teren to siatka wysokości. Pędzel Podnieś i Obniż zmienia kształt, Maluj zmienia materiał.',
  generate: 'Losowa gra zależy od ziarna (seed). Ten sam numer zawsze daje tę samą grę.'
};
