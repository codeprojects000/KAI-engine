// Życie w świecie: mieszkańcy, zwierzęta, bonusy, towarzysz, ukryty pokój z kluczem, obóz i inteligencja przeciwników.
// Wszystko deterministyczne (z ziarna) i bez AI. Używane przez applyExtras oraz bezpośrednio przez planner.
import { put, spread, groundY, addRule, round } from './blocks.js';
import { createObject } from '../project.js';

const SAY = {
  farmer: ['Dzień dobry! Piękna pogoda na żniwa.', 'Uważaj na kolce, tam dalej!'],
  kid: ['Cześć! Lubisz skakać?', 'Zbierasz monety? Ja też bym chciał!'],
  doctor: ['Dbaj o siebie i unikaj pułapek.', 'W razie czego mam plaster.'],
  chef: ['Pachnie obiadem, prawda?', 'Przepis jest tajny!'],
  policeman: ['Spokojnie, tu jest bezpiecznie.', 'Nie biegaj po ulicy!'],
  king: ['Witaj w moim królestwie!', 'Skarbiec jest pełen monet.'],
  wizard: ['Czuję magię w powietrzu.', 'Kryształy lubią się chować.'],
  knight: ['Strzegę tej okolicy.', 'Gdybyś szukał przygody, idź dalej.'],
  pirate: ['Arrr! Szukam skarbu.', 'Widziałeś mapę?'],
  astronaut: ['Tu grawitacja jest śmieszna.', 'Lecę na Księżyc po weekendzie.']
};
const NAMES = { farmer: 'Rolnik', kid: 'Dziecko', doctor: 'Lekarz', chef: 'Kucharz', policeman: 'Policjant', king: 'Król', wizard: 'Czarodziej', knight: 'Rycerz', pirate: 'Pirat', astronaut: 'Astronauta' };
const COLORS = ['#3d8b3d', '#ffd23f', '#f4f4f4', '#f4f4f4', '#3a6ea5', '#c0392b', '#6b3fa0', '#b8bcc4', '#8b2c2c', '#f2f2f2'];
export const FOLK_COUNTS = { none: 0, few: 3, many: 6 };
export const ANIMAL_SETS = { none: [], farm: ['cow', 'sheep', 'pig', 'chicken', 'duck', 'sheep'], pets: ['dog', 'cat', 'rabbit', 'duck', 'dog', 'cat'], wild: ['rabbit', 'horse', 'sheep', 'rabbit', 'cow', 'horse'] };

export const BONUSES = [
  { id: 'hearts', label: 'Serca (dodatkowe życie)', hint: 'Dwa serca leżą na mapie.' },
  { id: 'speed', label: 'Mikstury szybkości', hint: 'Kilka sekund szybszego biegu.' },
  { id: 'jump', label: 'Mikstury skoku', hint: 'Wyższy skok przez kilka sekund.' },
  { id: 'shield', label: 'Tarcze', hint: 'Chwilowa odporność na pułapki i wrogów.' },
  { id: 'time', label: 'Bonusy czasu', hint: 'Dodają sekundy do limitu.' },
  { id: 'stars', label: 'Gwiazdki', hint: 'Dodatkowe punkty.' },
  { id: 'gems', label: 'Klejnoty', hint: 'Duże punkty, ukryte dalej od startu.' }
];

const POWER = {
  hearts: () => ['heart', { kind: 'life' }, 'Serce', '#ff4d6d'],
  speed: () => ['potion', { kind: 'speed', seconds: 8 }, 'Mikstura szybkości', '#7c4dff'],
  jump: () => ['potion', { kind: 'jump', seconds: 8 }, 'Mikstura skoku', '#2ecc71'],
  shield: () => ['potion', { kind: 'shield', seconds: 8 }, 'Tarcza', '#3498db'],
  time: () => ['potion', { kind: 'time', amount: 15 }, 'Bonus czasu', '#ff9f1c'],
  stars: () => ['star', { kind: 'score', amount: 25 }, 'Gwiazdka', '#ffd23f'],
  gems: () => ['gem', { kind: 'score', amount: 60 }, 'Klejnot', '#4dd0ff']
};
const per = (id) => (id === 'stars' ? 4 : id === 'gems' ? 3 : 2);

function powerComp(pu) { return { type: 'powerup', props: { kind: 'score', amount: 25, seconds: 8, ...pu } }; }

// Bonusy na terenie (rozrzucone) albo na platformach parkouru.
export function applyBonuses(ctx, bonuses, recipe, notes) {
  if (!bonuses.length) return;
  let made = 0;
  if (recipe.terrain) {
    for (const id of bonuses) for (let k = 0; k < per(id); k++) {
      const [model, pu, name, color] = POWER[id]();
      const s = spread(ctx, id === 'gems' ? ctx.L.radius * 1.6 : 40, 5);
      if (!s) continue;
      put(ctx, model, s[0], s[1], { name, color, components: [powerComp(pu)] });
      made++;
    }
  } else if (recipe.id === 'parkour') {
    const plats = ctx.p.objects.filter(o => /^Platforma \d+$/.test(o.name));
    let k = 1;
    for (const id of bonuses) {
      for (let n = 0; n < Math.min(per(id), 2); n++) {
        const pl = plats[Math.min(plats.length - 2, k * 2)];
        k++;
        if (!pl) continue;
        const [model, pu, name, color] = POWER[id]();
        ctx.p.objects.push(createObject(model, { name, color, position: [pl.position[0], round(pl.position[1] + pl.scale[1] + 0.05), pl.position[2]], components: [powerComp(pu)] }));
        made++;
      }
    }
  } else { notes.push('Bonusy pominięte: ten rodzaj gry nie ma miejsca na rozrzucone przedmioty.'); return; }
  if (made) notes.push(`Bonusy: ${made} przedmiotów do zebrania (${bonuses.map(b => BONUSES.find(x => x.id === b)?.label).filter(Boolean).join(', ')}).`);
}

// Mieszkańcy z dymkami i błądzeniem; zwierzęta (uciekają, jeśli to króliki).
export function applyFolk(ctx, folk, notes) {
  const n = FOLK_COUNTS[folk] || 0;
  if (!n) return;
  const roles = Object.keys(NAMES).sort(() => ctx.rng() - 0.5);
  let made = 0;
  for (let k = 0; k < n; k++) {
    const role = roles[k % roles.length];
    const s = spread(ctx, 40, 6);
    if (!s) continue;
    const say = SAY[role];
    put(ctx, role, s[0], s[1], { name: NAMES[role], color: COLORS[Object.keys(NAMES).indexOf(role)], params: { touchMargin: 0.4 }, components: [{ type: 'npc', props: {} }, { type: 'brain', props: { mode: 'wander', speed: 1.1 + ctx.rng() * 0.5, radius: 7, range: 9, say: say.join('|') } }] });
    made++;
  }
  notes.push(`Mieszkańcy: ${made} postaci chodzi po okolicy i zagaduje, gdy podejdziesz.`);
}
export function applyAnimals(ctx, set, notes) {
  const list = ANIMAL_SETS[set] || [];
  if (!list.length) return;
  const count = ctx.L.n >= 12 ? list.length : Math.max(3, list.length - 2);
  let made = 0;
  for (let k = 0; k < count; k++) {
    const type = list[k % list.length];
    const s = spread(ctx, 40, 5);
    if (!s) continue;
    put(ctx, type, s[0], s[1], { name: `Zwierzę: ${type}` });
    made++;
  }
  notes.push(`Zwierzęta (${set}): ${made}, same się poruszają.`);
}

// Pies idący za graczem.
export function applyCompanion(ctx, spawn, notes) {
  const s = spread(ctx, 8, 2, spawn[0], spawn[1]) || [spawn[0] + 2, spawn[1] + 2];
  put(ctx, 'dog', s[0], s[1], { name: 'Towarzysz: pies', components: [{ type: 'brain', props: { mode: 'follow', speed: 2.2, radius: 4, range: 10, say: 'Hau! Idę z tobą.' } }] });
  notes.push('Towarzysz: pies biegnie za tobą.');
}

// Obóz: namiot, ognisko, kłody i pnie.
export function applyCamp(ctx, notes) {
  const s = spread(ctx, 36, 10);
  if (!s) return;
  const [cx, cz] = s;
  put(ctx, 'campfire', cx, cz, { name: 'Ognisko' });
  put(ctx, 'tent', cx + 4, cz - 1, { name: 'Namiot', rotation: [0, -70, 0] });
  put(ctx, 'log', cx - 2.2, cz + 1.2, { name: 'Kłoda', rotation: [0, 80, 0], scale: [0.8, 0.8, 0.8] });
  put(ctx, 'stump', cx + 1.5, cz + 2.4, { name: 'Pień' });
  put(ctx, 'lantern', cx + 2.5, cz + 3.2, { name: 'Lampion' });
  notes.push('Obóz: namiot, ognisko i kłody.');
}

// Ukryty pokój: zamknięta komora z klejnotami; klucz leży gdzie indziej. Dodatek opcjonalny (nie jest wymagany do wygranej).
export function applySecret(ctx, notes) {
  const s = spread(ctx, 40, 8), k = spread(ctx, 44, 10);
  if (!s || !k) { notes.push('Ukryty pokój pominięty: brak wolnych miejsc.'); return; }
  const [cx, cz] = s;
  const solid = { enabled: true, dynamic: false, mass: 1, friction: 0.5, restitution: 0 };
  const wall = (x, z, w, d) => put(ctx, 'wall', x, z, { name: 'Ściana pokoju', scale: [w, 1, d], physics: solid, color: '#8c8c8c' });
  wall(cx, cz - 2.5, 5.4, 0.5);
  wall(cx - 2.5, cz, 0.5, 5);
  wall(cx + 2.5, cz, 0.5, 5);
  wall(cx - 1.6, cz + 2.5, 2.0, 0.5);
  wall(cx + 1.6, cz + 2.5, 2.0, 0.5);
  const door = put(ctx, 'door', cx, cz + 2.5, { name: 'Zamknięte drzwi', scale: [1.2, 1, 1], physics: solid, color: '#7a4f2c', components: [{ type: 'door', props: { openHeight: 3.2, speed: 2 } }] });
  for (let i = 0; i < 3; i++) put(ctx, i === 1 ? 'chest' : 'gem', cx - 1 + i, cz - 0.5, { name: 'Skarb w pokoju', components: [powerComp({ kind: 'score', amount: 80 })] });
  const key = put(ctx, 'key', k[0], k[1], { name: 'Klucz do pokoju', components: [{ type: 'powerup', props: { kind: 'key' } }] });
  addRule(ctx.p, { type: 'collect', target: key.id }, [{ type: 'message', text: 'Masz klucz! Drzwi ukrytego pokoju się otworzyły.', seconds: 4 }, { type: 'door', target: door.id }]);
  notes.push(`Ukryty pokój ${Math.round(Math.hypot(cx - k[0], cz - k[1]))} m od klucza (opcjonalny, daje ok. 240 punktów).`);
}

// Inteligencja przeciwników: patrol (domyślnie), mądry (strażnik wypada z posterunku, gdy podejdziesz) albo łowcy (gonią z daleka).
export function applyEnemyAI(ctx, mode, eff, notes) {
  if (mode !== 'smart' && mode !== 'hunters') return;
  let n = 0;
  for (const o of ctx.p.objects) {
    const cs = o.components || [];
    const np = cs.find(c => c.type === 'npc-path');
    if (!np || !cs.some(c => c.type === 'hazard') || !o.name.startsWith('Strażnik')) continue;
    const speed = Math.min(np.props.speed * 1.2, eff * 0.7);
    o.components = cs.filter(c => c.type !== 'npc-path');
    o.components.push(mode === 'smart'
      ? { type: 'brain', props: { mode: 'guard', speed: round(speed), radius: 6, range: 11, say: '' } }
      : { type: 'chaser', props: { speed: round(Math.min(speed, eff * 0.6)), range: 24 } });
    n++;
  }
  if (n) notes.push(mode === 'smart' ? `Mądrzy strażnicy (${n}): stoją na posterunku, ale ruszają za tobą, gdy podejdziesz bliżej niż 11 m, i wracają, gdy uciekniesz.` : `Łowcy (${n}): gonią cię z odległości 24 m, ale są wolniejsi od ciebie.`);
}
