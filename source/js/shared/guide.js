// Logika prowadzenia użytkownika: proste reguły, gotowe zachowania, lista „Co dalej?”,
// automatyczna jakość grafiki i podsumowanie sesji. Bez three.js (testowalne w Node).
import { uid, createObject } from './project.js';
import { GAME_KINDS } from './generator.js';

// ---------- Reguły: opis zdaniem i tworzenie domyślnych akcji ----------

export const SOUND_CHOICES = [
  { id: 'coin', label: 'Moneta (dźwięk)' },
  { id: 'win', label: 'Fanfara wygranej' },
  { id: 'door', label: 'Drzwi (dźwięk)' }
];

// Domyślne wartości nowej akcji. `rule` pozwala podpowiedzieć cel (np. obiekt z wyzwalacza dotknięcia).
export function makeAction(type, rule = null) {
  const defaultTarget = rule?.when?.type === 'touch' ? rule.when.target || '' : '';
  switch (type) {
    case 'score': return { type, value: 10 };
    case 'message': return { type, text: 'Brawo!', seconds: 2.5 };
    case 'sound': return { type, target: 'coin' };
    case 'hide':
    case 'show':
    case 'door':
    case 'teleport': return { type, target: defaultTarget };
    case 'win': return { type };
    case 'lose': return { type, text: 'Przegrałeś!' };
    default: throw new Error(`Nieznana akcja: ${type}`);
  }
}

// Nowa reguła: domyślnie „Gdy start → komunikat”.
export function makeRule(when = { type: 'start' }, actions = null) {
  const rule = { id: uid('r'), when: { ...when }, actions: [] };
  rule.actions = actions || [makeAction('message', rule)];
  return rule;
}

// Zmienia wyzwalacz i dopasowuje cele, jeśli są puste (np. dotknięcie → obiekt z listy).
export function setTrigger(rule, type, selectedId = '') {
  const when = { type };
  if (['touch', 'collect', 'defeat'].includes(type)) when.target = selectedId || '';
  if (type === 'timeout') when.seconds = 10;
  rule.when = when;
  for (const a of rule.actions || []) {
    if (['hide', 'show', 'door', 'teleport'].includes(a.type) && !a.target && ['touch', 'collect', 'defeat'].includes(type)) a.target = when.target;
  }
  return rule;
}

const TRIGGER_TEXT = {
  start: () => 'Na starcie gry',
  touch: (r, name) => `Gdy gracz dotknie „${name(r.when.target)}”`,
  collectAll: () => 'Gdy zbierze wszystkie monety',
  collect: (r, name) => `Gdy gracz zbierze „${name(r.when.target)}”`,
  defeat: (r, name) => `Gdy gracz pokona „${name(r.when.target)}”`,
  timeout: (r) => `Po ${Number(r.when.seconds) || 0} s od startu`
};

function actionText(a, name) {
  switch (a.type) {
    case 'score': return `dodaj ${Number(a.value) || 0} pkt`;
    case 'message': return `pokaż „${a.text || ''}” (${Number(a.seconds) || 2.5} s)`;
    case 'sound': return `odtwórz dźwięk „${a.target || 'coin'}”`;
    case 'hide': return `ukryj „${name(a.target)}”`;
    case 'show': return `pokaż „${name(a.target)}”`;
    case 'door': return `otwórz drzwi „${name(a.target)}”`;
    case 'teleport': return `przenieś gracza do „${name(a.target)}”`;
    case 'win': return 'wygrana';
    case 'lose': return 'przegrana';
    default: return a.type;
  }
}

// Zdanie opisujące regułę po polsku, np. „Gdy gracz dotknie „Moneta 1”: dodaj 10 pkt, ukryj „Moneta 1”.”
// nameOf(id) zwraca nazwę obiektu albo „(nie wybrano)”.
export function describeRule(rule, nameOf) {
  const name = (id) => (id ? nameOf(id) : null) || '(nie wybrano)';
  const when = (TRIGGER_TEXT[rule.when?.type] || (() => 'Gdy…'))(rule, name);
  const acts = (rule.actions || []).map(a => actionText(a, name));
  if (!acts.length) return `${when}: (brak akcji)`;
  return `${when}: ${acts.join(', ')}.`;
}

// Ostrzeżenia dla pojedynczej reguły (wyświetlane przy regule, nie blokują zapisu).
export function ruleWarnings(rule, objectIds) {
  const out = [];
  const has = (id) => id && objectIds.has(id);
  if (['touch', 'collect', 'defeat'].includes(rule.when?.type) && !has(rule.when.target)) out.push('Wybierz obiekt, którego dotyczy ta reguła.');
  if (rule.when?.type === 'timeout' && !(Number(rule.when.seconds) > 0)) out.push('Podaj czas większy od zera.');
  if (!(rule.actions || []).length) out.push('Dodaj co najmniej jedną akcję.');
  for (const a of rule.actions || []) {
    if (['hide', 'show', 'door', 'teleport'].includes(a.type) && !has(a.target)) out.push(`Wybierz cel dla akcji „${a.type}”.`);
    if (a.type === 'message' && !String(a.text || '').trim()) out.push('Wpisz treść komunikatu.');
  }
  return out;
}

// ---------- Gotowe zachowania (jednym kliknięciem) ----------

export const PRESETS = [
  { id: 'collect', label: 'Zbieraj monety', hint: 'Każda moneta daje punkty i znika. Po zebraniu wszystkich pojawia się komunikat.', needs: 'none' },
  { id: 'hello', label: 'Powitanie na starcie', hint: 'Komunikat na początku gry.', needs: 'none' },
  { id: 'timer-win', label: 'Wygrana po 60 s', hint: 'Gracz wygrywa, gdy przetrwa 60 sekund.', needs: 'none' },
  { id: 'patrol', label: 'Wróg patroluje', hint: 'Zaznaczony obiekt chodzi po kwadracie 8 × 8 m wokół swojej pozycji.', needs: 'selection' },
  { id: 'door-button', label: 'Dotknięcie otwiera drzwi', hint: 'Zaznaczony obiekt (przycisk) otwiera pierwsze drzwi w scenie.', needs: 'selection' }
];

// Punkty trasy patrolu: kwadrat o boku 2r wokół pozycji (y bez zmian).
export function patrolPoints(pos, r = 4) {
  const [x, y, z] = pos.map(Number);
  return [[x - r, y, z - r], [x + r, y, z - r], [x + r, y, z + r], [x - r, y, z + r]];
}

// Stosuje gotowe zachowanie do projektu (mutuje project). Zwraca { ok, message }.
export function applyPreset(project, id, selectedId = null) {
  const objects = project.objects || [];
  const selected = selectedId ? objects.find(o => o.id === selectedId) : null;
  project.rules = project.rules || [];
  switch (id) {
    case 'collect': {
      const coins = objects.filter(o => o.type === 'coin');
      if (!coins.length) return { ok: false, message: 'Najpierw dodaj monety (typ „Moneta”).' };
      for (const c of coins) {
        if (!(c.components || []).some(k => k.type === 'collectible')) {
          c.components = [...(c.components || []), { type: 'collectible', props: { value: 10, sound: 'coin' } }];
        }
      }
      if (!project.rules.some(r => r.when?.type === 'collectAll')) {
        project.rules.push(makeRule({ type: 'collectAll' }, [makeAction('message')]));
        project.rules[project.rules.length - 1].actions[0].text = 'Zebrałeś wszystkie monety!';
      }
      return { ok: true, message: `Monety (${coins.length}) zbierane z punktami.` };
    }
    case 'hello': {
      const r = makeRule({ type: 'start' });
      r.actions[0].text = 'Powodzenia!';
      project.rules.push(r);
      return { ok: true, message: 'Dodano komunikat na starcie.' };
    }
    case 'timer-win': {
      const r = makeRule({ type: 'timeout' }, [makeAction('message'), makeAction('win')]);
      r.when.seconds = 60;
      r.actions[0].text = 'Czas minął – wygrywasz!';
      project.rules.push(r);
      return { ok: true, message: 'Wygrana po 60 sekundach.' };
    }
    case 'patrol': {
      if (!selected) return { ok: false, message: 'Zaznacz obiekt, który ma patrolować.' };
      selected.components = [...(selected.components || []), {
        type: 'npc-path',
        props: { speed: 2.5, loop: true, points: patrolPoints(selected.position) }
      }];
      return { ok: true, message: `„${selected.name}” patroluje po kwadracie.` };
    }
    case 'door-button': {
      if (!selected) return { ok: false, message: 'Zaznacz przycisk (obiekt, który ma otwierać drzwi).' };
      const door = objects.find(o => o.type === 'door');
      if (!door) return { ok: false, message: 'Dodaj najpierw drzwi (typ „Drzwi”).' };
      project.rules.push(makeRule({ type: 'touch', target: selected.id }, [makeAction('door', { when: { type: 'touch', target: selected.id } })]));
      project.rules[project.rules.length - 1].actions[0].target = door.id;
      return { ok: true, message: `Dotknięcie „${selected.name}” otworzy „${door.name}”.` };
    }
    default: return { ok: false, message: `Nieznane zachowanie: ${id}` };
  }
}

// ---------- Lista „Co dalej?” ----------

const PLAYER_COMPONENTS = ['fp-player', 'tp-player', 'vehicle'];

export function projectChecklist(project, { played = false } = {}) {
  const objects = project.objects || [];
  const hasComp = (types) => objects.some(o => (o.components || []).some(c => types.includes(c.type)));
  return [
    { id: 'objects', label: 'Dodaj coś do świata (np. podłogę)', done: objects.length > 0 },
    { id: 'player', label: 'Dodaj gracza (postać albo pojazd)', done: hasComp(PLAYER_COMPONENTS) },
    { id: 'goal', label: 'Dodaj cel: monety albo metę', done: objects.some(o => o.type === 'coin' || o.type === 'goal') },
    { id: 'play', label: 'Uruchom grę i sprawdź (Enter)', done: !!played }
  ];
}

// Tworzy obiekt-gracza z zachowaniem sterowania z trzeciej osoby.
export function makePlayer(position) {
  return createObject('person', {
    name: 'Bohater',
    position,
    color: '#3c6fd1',
    components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7.2, distance: 6, height: 2.2 } }]
  });
}

// ---------- Automatyczna jakość grafiki ----------

const QUALITY_ORDER = ['ultra', 'high', 'medium', 'low'];

export function lowerQuality(q) {
  const i = QUALITY_ORDER.indexOf(q);
  return i >= 0 && i < QUALITY_ORDER.length - 1 ? QUALITY_ORDER[i + 1] : null;
}

// Na podstawie próbek FPS decyduje, czy obniżyć jakość. Pierwsze dwie próbki pomijamy (rozgrzewka).
export function qualityVerdict(samples, { minFps = 40, minSamples = 6 } = {}) {
  const used = samples.slice(2).filter(v => Number.isFinite(v));
  if (used.length < minSamples) return { downgrade: false, median: null };
  const sorted = [...used].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return { downgrade: median < minFps, median };
}

// ---------- Podsumowanie sesji ----------

export function summarizeSession(stats) {
  if (!stats) return 'Brak danych z sesji.';
  const s = Math.max(0, Math.round(Number(stats.elapsed) || 0));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `Wynik: ${Number(stats.score) || 0} pkt · czas ${mm}:${ss}`;
}

// ---------- Pakiety gotowych zestawów (jedno kliknięcie) ----------
// Zwraca listę obiektów względem punktu startu (dx, dz w metrach; rot w stopniach).
export const PACKS = [
  { id: 'village', label: 'Wioska', hint: 'Trzy domy, dwie choinki i płot.' },
  { id: 'warehouse', label: 'Magazyn', hint: 'Stos skrzyń, beczki i tablica.' },
  { id: 'park', label: 'Park', hint: 'Dwie ławki, cztery choinki i tablica.' },
  { id: 'yard', label: 'Plac z płotem', hint: 'Płot dookoła placu 6 × 6 m.' }
];

export function packSpecs(id) {
  const P = {
    village: [
      { type: 'house', name: 'Dom 1', dx: 0, dz: 0 }, { type: 'house', name: 'Dom 2', dx: 9, dz: 0 },
      { type: 'house', name: 'Dom 3', dx: 0, dz: 9 }, { type: 'pine', name: 'Choinka 1', dx: 4, dz: 4 },
      { type: 'pine', name: 'Choinka 2', dx: 12, dz: 5 }, { type: 'fence', name: 'Płot 1', dx: 1.5, dz: -3 },
      { type: 'fence', name: 'Płot 2', dx: 4.5, dz: -3 }, { type: 'fence', name: 'Płot 3', dx: 7.5, dz: -3 }
    ],
    warehouse: [
      { type: 'crate', name: 'Skrzynia 1', dx: 0, dz: 0 }, { type: 'crate', name: 'Skrzynia 2', dx: 1.4, dz: 0 },
      { type: 'crate', name: 'Skrzynia 3', dx: 2.8, dz: 0 }, { type: 'crate', name: 'Skrzynia 4', dx: 0, dz: 1.4 },
      { type: 'crate', name: 'Skrzynia 5', dx: 1.4, dz: 1.4 }, { type: 'barrel', name: 'Beczka 1', dx: 5, dz: 0 },
      { type: 'barrel', name: 'Beczka 2', dx: 5, dz: 1.6 }, { type: 'sign', name: 'Tablica', dx: -2, dz: -2 }
    ],
    park: [
      { type: 'bench', name: 'Ławka 1', dx: 0, dz: 0 }, { type: 'bench', name: 'Ławka 2', dx: 0, dz: 4 },
      { type: 'pine', name: 'Choinka 1', dx: 6, dz: 0 }, { type: 'pine', name: 'Choinka 2', dx: 6, dz: 4 },
      { type: 'pine', name: 'Choinka 3', dx: -6, dz: 0 }, { type: 'pine', name: 'Choinka 4', dx: -6, dz: 4 },
      { type: 'sign', name: 'Tablica parku', dx: 0, dz: -3 }
    ],
    yard: [
      { type: 'fence', name: 'Płot N', dx: 0, dz: -3, rot: 0 }, { type: 'fence', name: 'Płot S', dx: 0, dz: 3, rot: 0 },
      { type: 'fence', name: 'Płot W', dx: -3, dz: 0, rot: 90 }, { type: 'fence', name: 'Płot E', dx: 3, dz: 0, rot: 90 }
    ]
  };
  return (P[id] || []).map(s => ({ rot: 0, ...s }));
}

// ---------- Tryb ułatwienia: szukanie wolnego miejsca ----------
// Boksy w formie { minX, maxX, minY, maxY, minZ, maxZ }. Zwraca przesunięcie w X (m), które nie nachodzi
// na żaden z pozostałych boksów, albo null. Szuka w prawo, krokami szerokości obiektu + odstęp.
export function overlapsBox(a, b, gap = 0) {
  return a.minX < b.maxX + gap && a.maxX + gap > b.minX
    && a.minZ < b.maxZ + gap && a.maxZ + gap > b.minZ
    && a.minY < b.maxY && a.maxY > b.minY;
}

export function freeSlotOffset(target, others, { gap = 0.5, steps = 12 } = {}) {
  const w = target.maxX - target.minX;
  for (let k = 0; k <= steps; k++) {
    const dx = k * (w + gap);
    const t = { ...target, minX: target.minX + dx, maxX: target.maxX + dx };
    if (!others.some(o => overlapsBox(t, o, 0))) return dx;
  }
  return null;
}

// ---------- Pomocnik (lekka, regułowa „inteligencja”) ----------
// Na podstawie stanu sceny wskazuje jeden następny krok: tekst, element do podświetlenia i akcję.
export function assistantAdvice(project, { played = false, skip = [] } = {}) {
  const ok = (id) => !skip.includes(id);
  const objs = project.objects || [];
  const hasComp = (types) => objs.some(o => (o.components || []).some(c => types.includes(c.type)));
  const coins = objs.filter(o => o.type === 'coin');
  const ids = new Set(objs.map(o => o.id));
  const badRule = (project.rules || []).some(r => ruleWarnings(r, ids).length > 0);

  if (ok('objects') && !objs.length) return {
    id: 'objects', text: 'Zacznijmy od podłogi. Kliknij „Zrób to za mnie”.',
    target: '#ai-fab', action: { type: 'step', id: 'objects' }
  };
  if (ok('player') && !hasComp(['fp-player', 'tp-player', 'vehicle'])) return {
    id: 'player', text: 'Dodaj gracza, którym będziesz sterować. Kliknij „Zrób to za mnie”.',
    target: '#ai-fab', action: { type: 'step', id: 'player' }
  };
  if (ok('terrain') && project.terrain?.enabled && (project.terrain.heights || []).every(h => h === 0)) return {
    id: 'terrain', text: 'Teren jest płaski. Podnieś go pędzlem w zakładce „Teren” albo wylosuj grę z górami.',
    target: '[data-tool="terrain"]', action: { type: 'tab', tab: 'terrain' }
  };
  if (ok('goal-choice') && !coins.length && !objs.some(o => o.type === 'goal' || o.type === 'route')) return {
    id: 'goal-choice', text: 'Co ma być celem gry? Wybierz jeden rodzaj, a dodam potrzebne elementy.',
    target: '#ai-fab', action: { type: 'choose', options: GAME_KINDS }
  };
  if (ok('collect') && coins.length && !coins.every(c => (c.components || []).some(k => k.type === 'collectible'))) return {
    id: 'collect', text: 'Monety są, ale jeszcze nie dają punktów. Gotowe „Zbieraj monety” zrobisz jednym kliknięciem.',
    target: '[data-tab="rules"]', action: { type: 'preset', id: 'collect' }
  };
  if (ok('rule') && badRule) return {
    id: 'rule', text: 'Jedna z reguł czegoś nie ma (ostrzeżenie żółte). Popraw ją w zakładce „Logika”.',
    target: '[data-tab="rules"]', action: { type: 'tab', tab: 'rules' }
  };
  if (ok('play') && !played) return {
    id: 'play', text: 'Wszystko gotowe. Naciśnij Enter albo kliknij Play, żeby sprawdzić grę.',
    target: '#btn-play', action: { type: 'play' }
  };
  return {
    id: 'done', text: 'Świetnie, gra działa. Możesz ją zapisać albo wyeksportować jako jeden plik HTML.',
    target: '#btn-export-game', action: null
  };
}
