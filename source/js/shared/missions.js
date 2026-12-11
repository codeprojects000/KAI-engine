// Misje budowania: zadania, punkty doświadczenia i poziomy. Sprawdzane na podstawie projektu (bez three.js).

const PLAYER_TYPES = ['fp-player', 'tp-player', 'vehicle'];
const hasComp = (o, types) => (o.components || []).some(c => types.includes(c.type));

export const MISSIONS = [
  { id: 'objects', title: 'Pierwszy obiekt', text: 'Dodaj dowolny obiekt z biblioteki.', xp: 10,
    check: p => p.objects.length >= 1 },
  { id: 'ground', title: 'Podłoże pod stopami', text: 'Ukształtuj teren albo dodaj płaszczyznę.', xp: 10,
    check: p => p.objects.some(o => o.type === 'plane') || (!!p.terrain?.enabled && (p.terrain.heights || []).some(h => Math.abs(h) > 0.01)) },
  { id: 'hero', title: 'Bohater', text: 'Dodaj postać gracza albo pojazd do sterowania.', xp: 15,
    check: p => p.objects.some(o => hasComp(o, PLAYER_TYPES)) },
  { id: 'variety', title: 'Różnorodność', text: 'Użyj co najmniej 4 różnych typów obiektów.', xp: 15,
    check: p => new Set(p.objects.map(o => o.type)).size >= 4 },
  { id: 'goal', title: 'Cel gry', text: 'Dodaj monetę, metę albo skarb do zebrania.', xp: 15,
    check: p => p.objects.some(o => o.type === 'goal' || hasComp(o, ['collectible'])) },
  { id: 'rule', title: 'Pierwsza reguła', text: 'Dodaj regułę w zakładce Reguły.', xp: 20,
    check: p => (p.rules || []).length >= 1 },
  { id: 'decor', title: 'Ozdobny świat', text: 'Ustaw co najmniej 12 obiektów.', xp: 20,
    check: p => p.objects.length >= 12 },
  { id: 'play', title: 'Pierwsze przejście', text: 'Naciśnij Play i przetestuj grę.', xp: 25,
    check: (p, ctx) => !!ctx?.played }
];

export const LEVELS = [
  { xp: 0, name: 'Nowicjusz' },
  { xp: 40, name: 'Rzemieślnik' },
  { xp: 80, name: 'Architekt' },
  { xp: 120, name: 'Mistrz świata' }
];

// Stan misji: które zrobione, ile XP, jaki poziom i ile brakuje do następnego.
export function missionStatus(project, ctx = {}) {
  const missions = MISSIONS.map(m => ({ id: m.id, title: m.title, text: m.text, xp: m.xp, done: !!m.check(project, ctx) }));
  const xp = missions.filter(m => m.done).reduce((s, m) => s + m.xp, 0);
  const maxXp = MISSIONS.reduce((s, m) => s + m.xp, 0);
  let level = LEVELS[0];
  for (const l of LEVELS) if (xp >= l.xp) level = l;
  const next = LEVELS.find(l => l.xp > xp) || null;
  return {
    missions,
    xp,
    maxXp,
    level: level.name,
    next: next ? { name: next.name, xp: next.xp } : null,
    done: missions.filter(m => m.done).length,
    total: missions.length
  };
}
