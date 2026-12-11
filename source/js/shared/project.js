// Model projektu KAI (czysty JS, bez three.js). Testowalny w Node.
import { OBJECT_TYPES, COMPONENTS, TYPE_PRESETS, GRAVITY } from './config.js';
import { createTerrain } from './terrain.js';
import { PROP_TYPES } from './props-list.js';

export const FORMAT = 'kai-project';
export const VERSION = 1;

let idCounter = 0;
export function uid(prefix = 'o') {
  idCounter++;
  return `${prefix}${Date.now().toString(36)}${idCounter.toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
}

// Domyślne ustawienia fizyki i wartości obiektu.
export function defaultPhysics() {
  return { enabled: false, dynamic: false, mass: 1, friction: 0.6, restitution: 0.1 };
}

export function createObject(type, overrides = {}) {
  if (!OBJECT_TYPES[type]) throw new Error(`Nieznany typ obiektu: ${type}`);
  const obj = {
    id: uid(),
    name: overrides.name || OBJECT_TYPES[type].label,
    type,
    parent: null,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    scale: [1, 1, 1],
    color: defaultColor(type),
    visible: true,
    physics: defaultPhysics(),
    components: (TYPE_PRESETS[type] || []).map(c => ({ type: c.type, props: { ...COMPONENTS[c.type].defaults, ...c.props } })),
    params: {},
    assetId: null,
    ...overrides
  };
  if (type === 'plane') obj.scale = [10, 1, 10];
  if (type === 'route') obj.params = { points: [[0, 0, 0], [20, 0, 0], [40, 0, 10], [40, 0, 30]], width: 7, loop: false, ...obj.params };
  if (type === 'forest') obj.params = { count: 120, radius: 25, seed: 7, ...obj.params };
  if (type === 'water') obj.scale = [30, 1, 30];
  if (type === 'road') obj.scale = [6, 1, 20];
  if (type === 'bridge') obj.scale = [14, 1, 4];
  if (type === 'tower') obj.params = { floors: 10, ...obj.params };
  if (type === 'house') obj.params = { floors: 1, ...obj.params };
  if (type === 'goal') obj.params = { ...obj.params };
  if (type === 'spawn' || type === 'checkpoint' || type === 'teleport') obj.visible = true;
  return obj;
}

export function defaultColor(type) {
  const map = {
    box: '#8aa0b8', sphere: '#c9a0dc', cylinder: '#9fb7a5', cone: '#e0a060', plane: '#6f8f5c',
    house: '#e8dccb', tower: '#b8c4d6', road: '#3a3c40', route: '#3a3c40', bridge: '#8a7458',
    lamp: '#5b5f66', tree: '#3f7a35', bush: '#4f9440', rock: '#7a7a80', forest: '#3f7a35',
    water: '#2f7fb0', car: '#d94a3a', person: '#3c6fd1', coin: '#f5c842', spawn: '#4ade80',
    goal: '#e04848', checkpoint: '#38bdf8', door: '#7a4f2c', teleport: '#a855f7', glb: '#ffffff', group: '#ffffff',
    crate: '#a77b4b', barrel: '#6f7f8f', bench: '#8b5a3c', fence: '#c9b08a', sign: '#d94f4f', pine: '#2f6b3a', chest: '#8a5a2b', tent: '#c9a66b', campfire: '#6b6b6b', mushroom: '#d94f4f', flower: '#ff6b9d', fountain: '#9aa4ad', statue: '#d9d2c5', stairs: '#b8b2a7', ramp: '#a0a0a0', wall: '#8c8c8c', kid: '#ffd23f', guard: '#2c4a7a', robot: '#9aa4ad', wizard: '#6b3fa0', farmer: '#3d8b3d', sportcar: '#d62b2b', truck: '#3a6fb0', taxi: '#f2c12e', police: '#f4f4f4', bus: '#ff8c1a', bike: '#2b6cb0', windmill: '#e8e0cf', hut: '#c9a66b', shop: '#e0b070', school: '#d9c7a8', farm: '#b33a2a', signpost: '#8b5a2b', gazebo: '#f0f0f0', pillar: '#a8a39a', bins: '#3f6f4f', mailbox: '#2b5fa8', balloon: '#ff4d6d', hedge: '#2f7d3a', flowerbed: '#6b4a2b', oak: '#3f7f3a', birch: '#8fc46a', sunflower: '#ffd23f', pumpkin: '#ff8c1a', cloud: '#ffffff', pond: '#3d8fd1', well: '#8a8f96', palm: '#3f9d4e', cactus: '#4caf50', snowman: '#f5f8ff', lighthouse: '#f5f5f5', castle: '#9a9a9a', gate: '#8c8c8c', crystal: '#7fe3ff', boat: '#8b5a2b', hay: '#e8c15a', spikes: '#9aa0a8', lava: '#ff5a1f'
  };
  return map[type] || PROP_TYPES[type]?.color || '#aaaaaa';
}

export function createProject(name = 'Nowy projekt') {
  const now = new Date().toISOString();
  return {
    format: FORMAT,
    version: VERSION,
    engine: 'KAI Game Engine 1.09',
    name,
    created: now,
    updated: now,
    settings: {
      quality: 'high',
      gridSize: 1,
      snap: true,
      sky: { time: 0.35, cycle: false, speed: 0.01 },
      fog: { enabled: true, density: 0.006, color: '#b9d8ea' },
      music: { assetId: null, volume: 0.4, style: 'none', seed: 1 },
      masterVolume: 1,
      gravity: GRAVITY,
      lives: 0,        // 0 = bez limitu żyć (upadek tylko cofa do startu)
      par: 0,          // idealny czas w sekundach (do gwiazdek); 0 = brak gwiazdek
      compass: false,  // strzałka do najbliższego przedmiotu
      menu: { style: 'none', title: '', subtitle: '' },            // menu startowe gry: none/classic/neon/retro/cinematic/comic/minimal
      loading: { style: 'engine', seconds: 1.6, tips: [] },         // ekran ładowania: none/engine/bars/neon/retro/cinematic/tips
      helper: { on: false, name: 'Kai', tone: 'friendly', goal: '' }, // pomocnik w grze
      look: { style: 'natural' },
      weather: { type: 'none' },
      missions: [],
      shop: { on: false },
      game: { speedMul: 1, jumpMul: 1, fov: 65, camDist: 1, mouseSens: 1, enemySpeedMul: 1, timeMul: 1, showScore: true, showTimer: true, showControls: true, vignette: false, invertSteer: false, driveStyle: 'arcade', nitro: true, showMinimap: true }
    },
    terrain: { enabled: true, ...createTerrain({ res: 129, size: 200, seed: 1, type: 'plains' }) },
    objects: [],
    rules: [],
    assets: []
  };
}

export function getObject(project, id) {
  return project.objects.find(o => o.id === id) || null;
}

export function childrenOf(project, id) {
  return project.objects.filter(o => o.parent === id);
}

// Zwraca id podanych obiektów wraz z wszystkimi potomkami.
export function collectWithDescendants(project, ids) {
  const out = new Set();
  const visit = (id) => {
    if (out.has(id)) return;
    out.add(id);
    childrenOf(project, id).forEach(c => visit(c.id));
  };
  ids.forEach(visit);
  return [...out];
}

export function deleteObjects(project, ids) {
  const toRemove = new Set(collectWithDescendants(project, ids));
  project.objects = project.objects.filter(o => !toRemove.has(o.id));
  project.rules = project.rules.filter(r => !(r.when?.target && toRemove.has(r.when.target)) &&
    !r.actions.some(a => a.target && toRemove.has(a.target)));
  project.rules.forEach(r => {
    r.actions = r.actions.filter(a => !(a.target && toRemove.has(a.target)));
  });
  return [...toRemove];
}

// Duplikuje obiekty (wraz z potomkami). Zwraca nowe, najwyższe id.
export function duplicateObjects(project, ids, offset = [1, 0, 1]) {
  const all = collectWithDescendants(project, ids);
  const map = new Map();
  all.forEach(id => map.set(id, uid()));
  const topIds = new Set(ids);
  const copies = [];
  for (const id of all) {
    const src = getObject(project, id);
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = map.get(id);
    copy.parent = src.parent && map.has(src.parent) ? map.get(src.parent) : src.parent;
    if (topIds.has(id)) {
      copy.position = [src.position[0] + offset[0], src.position[1] + offset[1], src.position[2] + offset[2]];
      copy.name = src.name + ' (kopia)';
    }
    copies.push(copy);
  }
  project.objects.push(...copies);
  return ids.map(id => map.get(id)).filter(Boolean);
}

// Grupuje obiekty o wspólnym rodzicu pod nowym węzłem "group".
// Pozycje dzieci są przeliczane na lokalne względem środka grupy (bez obrotu/skali).
export function groupObjects(project, ids) {
  const items = ids.map(id => getObject(project, id)).filter(Boolean);
  if (items.length < 2) return null;
  const parent = items[0].parent;
  if (items.some(o => o.parent !== parent)) return null;
  const center = [0, 0, 0];
  items.forEach(o => { center[0] += o.position[0]; center[1] += o.position[1]; center[2] += o.position[2]; });
  center.forEach((v, i) => { center[i] = v / items.length; });
  const group = createObject('group', { name: 'Grupa', position: [...center], parent });
  items.forEach(o => {
    o.position = [o.position[0] - center[0], o.position[1] - center[1], o.position[2] - center[2]];
    o.parent = group.id;
  });
  project.objects.push(group);
  return group.id;
}

// Rozgrupowuje: dzieci przechodzą do rodzica grupy. Pozycje są przeliczane przez wywołującego (edytor),
// bo wymaga to macierzy świata; tu jedynie przesunięcie.
export function ungroupObject(project, groupId) {
  const g = getObject(project, groupId);
  if (!g) return;
  childrenOf(project, groupId).forEach(c => {
    c.position = [c.position[0] + g.position[0], c.position[1] + g.position[1], c.position[2] + g.position[2]];
    c.parent = g.parent;
  });
  project.objects = project.objects.filter(o => o.id !== groupId);
}

// Sprawdza i uzupełnia dane wczytane z pliku. Rzuca błąd przy niezgodnym formacie.
export function normalizeProject(raw) {
  if (!raw || raw.format !== FORMAT) throw new Error('To nie jest plik projektu KAI (brak format: kai-project).');
  const p = createProject(raw.name || 'Projekt');
  Object.assign(p, raw);
  p.settings = { ...createProject().settings, ...(raw.settings || {}) };
  p.settings.sky = { ...createProject().settings.sky, ...(raw.settings?.sky || {}) };
  p.settings.fog = { ...createProject().settings.fog, ...(raw.settings?.fog || {}) };
  p.settings.music = { ...createProject().settings.music, ...(raw.settings?.music || {}) };
  for (const k of ['menu', 'loading', 'helper', 'game', 'look', 'weather', 'shop']) p.settings[k] = { ...createProject().settings[k], ...(raw.settings?.[k] || {}) };
  p.terrain = raw.terrain ? { enabled: raw.terrain.enabled !== false, ...raw.terrain } : createProject().terrain;
  if (p.terrain.enabled && (!p.terrain.heights || p.terrain.heights.length !== p.terrain.res * p.terrain.res)) {
    throw new Error('Dane terenu są uszkodzone (zła liczba wysokości).');
  }
  p.objects = (raw.objects || []).map(o => {
    if (!OBJECT_TYPES[o.type]) throw new Error(`Nieznany typ obiektu w pliku: ${o.type}`);
    const base = createObject(o.type, { id: o.id || uid() });
    return { ...base, ...o, physics: { ...defaultPhysics(), ...(o.physics || {}) } };
  });
  const ids = new Set(p.objects.map(o => o.id));
  p.objects.forEach(o => { if (o.parent && !ids.has(o.parent)) o.parent = null; });
  p.rules = raw.rules || [];
  p.assets = raw.assets || [];
  return p;
}

export function touchProject(project) {
  project.updated = new Date().toISOString();
  return project;
}
