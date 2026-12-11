// 1.20 „Żywy świat”: gra generowana z kreatora ma być pełna rzeczy do zrobienia. Poziom życia wybiera pytanie „world”
// (calm / lively / busy). Zamiast samych ozdób dokładamy interakcje: rozmowy i zadania poboczne, handel, łowienie,
// skrzynie, rozbijane skrzynki, ścieżki monet, zwierzęta, pojazdy, skoczki i miejsca odpoczynku.
import { put, spread, round } from './blocks.js';
import { createObject } from '../project.js';

export const WORLD_OPTIONS = [
  { id: 'calm', label: 'Spokojny', hint: 'Tylko to, co potrzebne do gry' },
  { id: 'lively', label: 'Żywy (zalecane)', hint: 'Mieszkańcy, zadania poboczne, skrzynie, handel, zwierzęta' },
  { id: 'busy', label: 'Tętniący życiem', hint: 'Dwa razy więcej wszystkiego: miasteczko pełne ludzi i zdarzeń' }
];

const NOT_LIVE = new Set(['arena', 'boss', 'parkour', 'maze']);
export const isLiveKind = (recipe) => !!recipe.terrain && !NOT_LIVE.has(recipe.id);

// Podnosi domyślne odpowiedzi tak, by świat był gęstszy; wybory użytkownika (inne niż „brak”) zostają nietknięte.
export function withWorld(a, recipe) {
  const w = a.world || 'lively';
  if (w === 'calm' || !isLiveKind(recipe)) return a;
  const busy = w === 'busy', out = { ...a, extras: [...(a.extras || [])], bonuses: [...(a.bonuses || [])] };
  if (out.folk === 'none') out.folk = busy ? 'many' : 'few';
  if (out.animals === 'none') out.animals = ({ desert: 'wild', winter: 'wild', city: 'pets', forest: 'wild' })[a.theme] || 'farm';
  if (out.detail === 'normal') out.detail = busy ? 'lush' : 'rich';
  const want = ['coins', 'decor', 'quest', 'camp', 'secret', 'birds', 'companion', ...(busy ? ['gardens'] : [])];
  for (const e of want) if (!out.extras.includes(e)) out.extras.push(e);
  for (const b of ['hearts', 'stars']) if (!out.bonuses.includes(b)) out.bonuses.push(b);
  return out;
}

const PEOPLE = {
  meadow: ['farmer', 'kid', 'chef', 'doctor'], forest: ['wizard', 'knight', 'farmer', 'kid'], desert: ['pirate', 'cowboy', 'farmer', 'kid'],
  winter: ['viking', 'kid', 'chef', 'doctor'], city: ['policeman', 'mechanic', 'chef', 'kid']
};
const NAMES = { farmer: 'Rolnik', kid: 'Dziecko', chef: 'Kucharz', doctor: 'Lekarz', wizard: 'Czarodziej', knight: 'Rycerz', pirate: 'Pirat', cowboy: 'Kowboj', viking: 'Wiking', policeman: 'Policjant', mechanic: 'Mechanik' };
const GREET = [
  'Witaj, podróżniku! Ostatnio w okolicy dzieje się naprawdę dużo.', 'O, nowa twarz! Rozgość się, jest co robić.', 'Hej! Dobrze Cię widzieć. Masz chwilę?', 'Dzień dobry! Rozglądasz się za przygodą?'
];
const GOSSIP = [
  'Mówią, że gdzieś w pobliżu ukryto skrzynię pełną skarbów.', 'Słyszałem o ścieżce z monet prowadzącej do czegoś ciekawego.', 'W skrzynkach i beczkach często coś siedzi. Warto je rozbić.',
  'Na straganie dobrze płacą za drobiazgi, a w stawie podobno biorą ryby.', 'Zwierzęta da się oswoić, jak ktoś ma cierpliwość.'
];

// Rozmowa w składni edytora (Kai+ → Rozmowy): powitanie, plotka, zadanie poboczne z nagrodą i pożegnanie.
function dialogFor(rng, name, goal, reward) {
  const pick = (a) => a[Math.floor(rng() * a.length)];
  return [
    '# start', `${pick(GREET)}`,
    '> Co słychać w okolicy? -> plotka [rep 1]', `> Masz dla mnie zadanie? -> zadanie`, '> Do zobaczenia -> koniec',
    '# plotka', pick(GOSSIP), '> Dzięki! -> start', '> To wszystko -> koniec',
    '# zadanie', `${name} potrzebuje pomocy: zbierz ${goal} rzeczy po drodze, a odwdzięczę się ${reward} punktami.`,
    `> Zgoda -> koniec [quest ${goal} ${reward}] [rep 1]`, '> Może później -> start',
    '# koniec', pick(['Powodzenia!', 'Uważaj na siebie.', 'Wpadnij znowu!'])
  ].join('\n');
}

export function applyLive(ctx, recipe, spawn, notes) {
  const w = ctx.answers.world || 'lively';
  if (w === 'calm' || !isLiveKind(recipe)) return;
  const k = (w === 'busy' ? 2 : 1) * Math.max(0.7, ctx.L.scale), cnt = (n) => Math.max(1, Math.round(n * k));
  const rng = ctx.rng, theme = ctx.answers.theme || 'meadow', stats = {};
  const bump = (key, n = 1) => { stats[key] = (stats[key] || 0) + n; };
  // spread z łagodnieniem wymagań: gdy mapa jest zatłoczona, zmniejszamy odstęp zamiast rezygnować.
  const near = (r, d, cx = spawn[0], cz = spawn[1]) => spread(ctx, r, d, cx, cz) || spread(ctx, r * 1.3, d * 0.55, cx, cz) || spread(ctx, r * 1.6, 2.5, cx, cz);

  // 1) Osada przy starcie: stragan, studnia, staw do łowienia, tablica ogłoszeń i dwa budynki. Zawsze blisko, żeby było co robić od pierwszej minuty.
  const hubs = w === 'busy' ? 2 : 1;
  for (let h = 0; h < hubs; h++) {
    const c = h === 0 ? near(16, 9) : near(ctx.L.radius, 14);
    if (!c) continue;
    put(ctx, 'marketstall', c[0] + 3, c[1], { name: 'Stragan' }); bump('stragany');
    put(ctx, theme === 'desert' ? 'well' : 'pond', c[0] - 4, c[1] + 2, { name: theme === 'desert' ? 'Studnia' : 'Staw (łów ryby)' }); bump('łowiska');
    put(ctx, 'questboard', c[0], c[1] - 4, { name: 'Tablica ogłoszeń' });
    put(ctx, ctx.theme.buildings[0] || 'hut', c[0] - 4, c[1] - 6, { name: 'Dom mieszkańca' });
    put(ctx, 'lamppost2', c[0] + 6, c[1] - 3, { name: 'Latarnia' }); put(ctx, 'bench', c[0] + 1, c[1] + 4, { name: 'Ławka' });
    put(ctx, 'campfire', c[0] + 5, c[1] + 3, { name: 'Ognisko osady' });
  }

  // 2) Mieszkańcy, którzy gadają, mają dzienny rytm i dają zadania poboczne.
  const roles = PEOPLE[theme] || PEOPLE.meadow;
  const folk = cnt(3);
  for (let i = 0; i < folk; i++) {
    const s = i < 2 ? near(18, 4) : near(ctx.L.radius * 1.2, 7);
    if (!s) continue;
    const role = roles[(i + Math.floor(rng() * 3)) % roles.length], name = `${NAMES[role] || 'Mieszkaniec'} ${i + 1}`;
    const goal = 3 + Math.floor(rng() * 4), reward = 30 + 10 * goal;
    put(ctx, role, s[0], s[1], { name, params: { dialog: dialogFor(rng, name, goal, reward), touchMargin: 0.4 }, components: [{ type: 'npc', props: {} }] });
    bump('rozmówcy');
  }

  // 3) Skrzynie ze skarbem i ścieżki monet prowadzące do nagrody.
  for (let i = 0; i < cnt(3); i++) {
    const s = near(ctx.L.radius * 1.3, 9); if (!s) continue;
    put(ctx, i % 2 ? 'treasurechest' : 'chest', s[0], s[1], { name: 'Skrzynia ze skarbem', components: [{ type: 'collectible', props: { value: 60, sound: 'coin' } }] });
    bump('skrzynie');
  }
  for (let i = 0; i < cnt(2); i++) {
    const a = near(ctx.L.radius * 1.1, 10), b = near(ctx.L.radius * 1.3, 8); if (!a || !b) continue;
    for (let j = 0; j < 5; j++) { const t = (j + 1) / 6; put(ctx, 'coin', a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, { name: 'Moneta na szlaku', color: '#f5c842' }); }
    put(ctx, 'gem', b[0], b[1], { name: 'Klejnot na końcu szlaku', color: '#5cf0ff', components: [{ type: 'collectible', props: { value: 40, sound: 'coin' } }] }); bump('szlaki');
  }

  // 4) Skrzynki i beczki do rozbijania (atak F lub taranowanie), gromadzone w kupkach.
  for (let i = 0; i < cnt(3); i++) {
    const s = near(ctx.L.radius * 1.2, 7); if (!s) continue;
    ['crate', 'barrel', 'crate'].forEach((t, j) => put(ctx, t, s[0] + (j - 1) * 1.4, s[1] + (j % 2) * 1.2, { name: t === 'crate' ? 'Skrzynka' : 'Beczka' })); bump('kupki do rozbicia');
  }

  // 5) Zwierzęta do oswojenia, skoczki, przyspieszacz i pojazd do wsiadania.
  const pets = ({ city: ['dog', 'cat'], desert: ['horse', 'rabbit'], winter: ['rabbit', 'dog'] })[theme] || ['cow', 'sheep', 'dog'];
  for (let i = 0; i < cnt(3); i++) {
    const s = near(ctx.L.radius * 1.1, 6); if (!s) continue;
    put(ctx, pets[i % pets.length], s[0], s[1], { name: 'Zwierzak', components: [{ type: 'brain', props: { mode: 'wander', speed: 0.9, radius: 6, range: 8, say: '' } }] }); bump('zwierzęta');
  }
  for (let i = 0; i < cnt(2); i++) { const s = near(ctx.L.radius, 9); if (s) { put(ctx, i % 2 ? 'trampoline2' : 'jumppad', s[0], s[1], { name: 'Skoczek' }); bump('skoczki'); } }
  { const s = near(ctx.L.radius, 12); if (s) { put(ctx, ({ city: 'scooter', desert: 'jeep', winter: 'sleigh' })[theme] || 'bike', s[0], s[1], { name: 'Pojazd do przejażdżki' }); bump('pojazdy'); } }

  // 6) Miejsca odpoczynku i ciekawostki: ławka z ogniskiem, lornetka na wzgórzu, tablice.
  for (let i = 0; i < cnt(2); i++) {
    const s = near(ctx.L.radius * 1.2, 10); if (!s) continue;
    put(ctx, 'campfire', s[0], s[1], { name: 'Biwak' }); put(ctx, 'bench', s[0] + 2, s[1] + 1, { name: 'Ławka' }); put(ctx, 'signpost', s[0] - 2.4, s[1], { name: 'Drogowskaz' }); bump('biwaki');
  }
  const parts = Object.entries(stats).map(([key, n]) => `${n} ${key}`).join(', ');
  if (parts) notes.push(`Żywy świat (${w === 'busy' ? 'tętniący' : 'żywy'}): ${parts}.`);
}
