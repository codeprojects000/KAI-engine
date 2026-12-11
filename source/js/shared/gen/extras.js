// Dodatki wybierane w ostatnim kroku kreatora. Każdy dodatek jest osobną funkcją; nowy dodatek = nowa funkcja + wpis w EXTRAS.
import { put, spread } from './blocks.js';
import { createObject, uid } from '../project.js';
import { pickQuest } from './dialogs.js';
import { round, groundY, addRule } from './blocks.js';
import { SCENERY } from './settings-opts.js';
import { applyDetail, applyGardens, applyStreetLife, applyRuleBlocks, applyCityBlocks, applyRoadStyle, applySeason, applyDistrict, applyRegions, applySeabed } from './world.js';
import { applyPolish, applyVignette, applyLandmarks, applyGuide, VIGNETTES } from './vignettes.js';
import { applyBonuses, applyFolk, applyAnimals, applyCompanion, applyCamp, applySecret, applyEnemyAI } from './ai.js';

export const EXTRAS = [
  ...Object.entries(VIGNETTES).map(([k, v]) => ({ id: 'vig-' + k, label: 'Scenka: ' + v.label.toLowerCase(), hint: v.pieces.length + ' pasujących obiektów w jednym miejscu.', terrain: true })),
  { id: 'guards', label: 'Strażnicy na patrolu', hint: 'Dwóch strażników krąży po mapie i odbiera życie.', terrain: true },
  { id: 'coins', label: 'Dodatkowe monety', hint: 'Osiem monet więcej do zebrania.', terrain: true },
  { id: 'decor', label: 'Drzewa i kwiaty', hint: 'Dekoracje zgodne z motywem świata.', terrain: true },
  { id: 'village', label: 'Wioska', hint: 'Budynki zgodne z motywem świata.', terrain: true },
  { id: 'cars', label: 'Zaparkowane auta', hint: 'Dwa auta przy drodze.', terrain: true },
  { id: 'quest', label: 'Postać z zadaniem', hint: 'NPC prosi o przyniesienie przedmiotu i nagradza.', terrain: true },
  { id: 'hazards', label: 'Pułapki', hint: 'Lawa i kolce (na terenie) lub kolce na platformach.', terrain: true, platforms: true },
  { id: 'moving', label: 'Ruchome platformy i belka', hint: 'Tylko w parkourze: platformy jeżdżą, belka się kręci.', platforms: true },
  { id: 'birds', label: 'Chmury i balony', hint: 'Ozdoby na niebie.', terrain: true, platforms: true },
  { id: 'companion', label: 'Pies towarzysz', hint: 'Biegnie za tobą i szczeka.', terrain: true },
  { id: 'secret', label: 'Ukryty pokój z kluczem', hint: 'Klucz otwiera komorę z klejnotami (opcjonalnie).', terrain: true },
  { id: 'camp', label: 'Obóz', hint: 'Namiot, ognisko i kłody.', terrain: true },
  { id: 'gardens', label: 'Ogródki przy domach', hint: 'Kwietniki, krzaki, płoty i latarnie przy budynkach.', terrain: true },
  { id: 'streetlife', label: 'Latarnie i ławki przy drogach', hint: 'Wzdłuż dróg stają latarnie i ławki.', terrain: true },
  { id: 'cityblocks', label: 'Miasto z kwartałów', hint: 'Siatka ulic, chodniki, przejścia, budynki zwrócone do ulicy.', terrain: true },
  { id: 'road-dirt', label: 'Drogi polne', hint: 'Wszystkie drogi stają się polną ziemią.', terrain: true },
  { id: 'road-cobble', label: 'Drogi z bruku', hint: 'Stare miasto: bruk zamiast asfaltu.', terrain: true },
  { id: 'road-highway', label: 'Autostrada', hint: 'Ciemny asfalt i białe linie.', terrain: true },
  { id: 'season-spring', label: 'Wiosna', hint: 'Zielone drzewa, kwiaty, słoneczniki.', terrain: true },
  { id: 'season-autumn', label: 'Jesień', hint: 'Rude liście, dynie, ognisko.', terrain: true },
  { id: 'district-downtown', label: 'Dzielnica: śródmieście', hint: 'Bloki, sklepy, kawiarnie, bankomat i latarnie.', terrain: true },
  { id: 'district-suburb', label: 'Dzielnica: osiedle', hint: 'Domki z różami, ławkami i skrzynkami.', terrain: true },
  { id: 'district-industrial', label: 'Dzielnica: przemysł', hint: 'Magazyny, kontenery, dźwig i bariery.', terrain: true },
  { id: 'district-park', label: 'Dzielnica: park', hint: 'Drzewa, fontanna, stoły piknikowe, szklarnia.', terrain: true },
  { id: 'seabed', label: 'Zatoka z łodzią podwodną', hint: 'Motorówka, łódź podwodna i skarby na dnie zatoki.', terrain: true },
  { id: 'district-port', label: 'Dzielnica: port', hint: 'Kontenery, dźwig, latarnia morska, żaglówka.', terrain: true },
  { id: 'regions', label: 'Cztery regiony świata', hint: 'Pustynia, śnieg, las i miasto połączone drogami.', terrain: true },
  { id: 'citybig', label: 'Duże miasto (siatka 5×5)', hint: 'Większa wersja miasta z kwartałów.', terrain: true },
  { id: 'season-winter', label: 'Zima', hint: 'Śnieg na drzewach i dachach, bałwany.', terrain: true }
];

const SKY = (ctx, spawn, count, kind, lift, spreadR) => {
  for (let k = 0; k < count; k++) {
    const a = ctx.rng() * 6.28, d = 8 + ctx.rng() * spreadR;
    const x = spawn[0] + Math.cos(a) * d, z = spawn[1] + Math.sin(a) * d;
    const y = (ctx.t ? groundY(ctx, spawn[0], spawn[1]) : 0) + lift + ctx.rng() * 5;
    ctx.p.objects.push(createObject(kind, { name: kind === 'cloud' ? 'Chmura' : 'Balon', position: [round(x), round(y), round(z)] }));
  }
};

const QUESTS = (ctx, spawn, notes) => {
  const q = pickQuest(ctx.rng);
  const np = spread(ctx, 14, 5, spawn[0], spawn[1]);
  const ip = spread(ctx, ctx.L.radius * 1.3, 10);
  if (!np || !ip) { notes.push('Zadanie postaci pominięte: nie znalazłem wolnych miejsc.'); return; }
  const npc = put(ctx, q.npc, np[0], np[1], { name: q.npcName, params: { touchMargin: 3.5 } });
  const item = put(ctx, q.item, ip[0], ip[1], { name: q.itemName, components: [{ type: 'collectible', props: { value: 50, sound: 'coin' } }] });
  addRule(ctx.p, { type: 'touch', target: npc.id }, [{ type: 'message', text: `${q.npcName}: ${q.ask}`, seconds: 5 }]);
  addRule(ctx.p, { type: 'collect', target: item.id }, [{ type: 'message', text: `${q.npcName}: ${q.thanks}`, seconds: 4 }, { type: 'score', value: 50 }, { type: 'sound', target: 'win' }]);
  notes.push(`Zadanie: ${q.npcName} prosi o „${q.itemName}” (leży ${Math.round(Math.hypot(ip[0] - np[0], ip[1] - np[1]))} m dalej). Nagroda 50 punktów.`);
};

// recipe: przepis gry (terrain: true/false, blocked: lista zablokowanych dodatków). res: wynik planu (spawn).
// Dekoracje tematyczne z kreatora (paczka 1.07): rozkłada zestawione obiekty z odstępami. Trampoliny dostają odbijanie.
function applyScenery(ctx, ids, spawn, notes) {
  let count = 0;
  for (const id of ids || []) {
    const set = SCENERY.find(s => s.id === id);
    if (!set) continue;
    for (const [type, n] of set.items) for (let k = 0; k < n; k++) {
      const big = ['ferriswheel', 'castle2', 'crane', 'pyramid', 'ufo', 'carousel', 'watchtower', 'pool', 'container', 'radiotower'].includes(type);
      const s = spread(ctx, 46, big ? 12 : 5, spawn[0], spawn[1]);
      if (!s) continue;
      const comps = type === 'trampoline' ? [{ type: 'bouncer', props: { power: 14 } }] : undefined;
      put(ctx, type, s[0], s[1], { name: 'Dekoracja', ...(comps ? { components: comps } : {}) });
      count++;
    }
  }
  if (count) notes.push(`Dekoracje tematyczne: ${count} obiektów.`);
}

export function applyExtras(ctx, extras, recipe, res, notes) {
  const spawn = res.spawn || [0, 0];
  const want = (id) => extras.includes(id);
  const blocked = recipe.blocked || [];
  const skipped = [];
  const usable = (e) => (recipe.terrain ? e.terrain : e.platforms) && !blocked.includes(e.id);
  for (const e of EXTRAS) if (want(e.id) && !usable(e) && !(e.id === 'hazards' && recipe.id === 'parkour') && !(e.id === 'moving' && recipe.id === 'parkour')) skipped.push(e.label);
  if (want('birds') || recipe.id === 'parkour') { SKY(ctx, spawn, 4, 'cloud', 16, recipe.terrain ? 45 : 40); SKY(ctx, spawn, 3, 'balloon', 9, recipe.terrain ? 45 : 40); }
  if (recipe.terrain) {
    const ok = (id) => want(id) && usable(EXTRAS.find(e => e.id === id));
    if (ok('guards')) for (let k = 0; k < 2; k++) {
      const s = spread(ctx, 38, 14); if (!s) continue;
      const r = 3, [cx, cz] = s;
      put(ctx, ctx.answers.enemy || 'guard', cx, cz, { name: `Strażnik ${k + 1}`, color: '#2c4a7a', components: [{ type: 'npc-path', props: { speed: 2, loop: true, points: [[cx - r, 0, cz - r], [cx + r, 0, cz - r], [cx + r, 0, cz + r], [cx - r, 0, cz + r]] } }, { type: 'hazard', props: {} }] });
    }
    if (ok('coins')) for (let k = 0; k < 8; k++) { const s = spread(ctx, 38, 4); if (s) put(ctx, 'coin', s[0], s[1], { name: `Dodatkowa moneta ${k + 1}`, color: '#f5c842' }); }
    if (ok('decor')) {
      const types = [...ctx.theme.decor, 'flowerbed', 'pond'];
      for (let k = 0; k < 10; k++) { const s = spread(ctx, 45, 5); if (s) put(ctx, types[k % types.length], s[0], s[1], { name: 'Ozdoba' }); }
    }
    if (ok('village')) {
      const c = spread(ctx, 38, 16);
      if (c) ctx.theme.buildings.concat(['school']).slice(0, 4).forEach((t, k) => put(ctx, t, c[0] + (k % 2) * 9 - 4.5, c[1] + Math.floor(k / 2) * 10 - 5, { name: `Budynek: ${t}` }));
    }
    if (ok('cars')) ['taxi', 'police'].forEach((t, k) => {
      const s = spread(ctx, 38, 8);
      if (s) put(ctx, t, s[0], s[1], { name: `Auto ${k + 1}`, color: t === 'taxi' ? '#f2c12e' : '#f4f4f4' });
    });
    if (ok('hazards')) {
      for (let k = 0; k < ctx.D.traps; k++) {
        const s = spread(ctx, ctx.L.radius * 1.2, 6, 0, 0);
        if (!s) continue;
        if (k % 2) put(ctx, 'spikes', s[0], s[1], { name: 'Kolce', scale: [1.6, 1, 1.6] });
        else put(ctx, 'lava', s[0], s[1], { name: 'Lawa', scale: [3, 1, 3] });
      }
    }
    if (ok('quest')) QUESTS(ctx, spawn, notes);
    if (recipe.id !== 'boss') {
      if (ok('camp')) applyCamp(ctx, notes);
      if (ok('secret')) applySecret(ctx, notes);
      if (ok('companion')) applyCompanion(ctx, spawn, notes);
      applyFolk(ctx, ctx.answers.folk, notes);
      applyAnimals(ctx, ctx.answers.animals, notes);
    }
    applyEnemyAI(ctx, ctx.answers.ai, ctx.eff, notes);
    if (recipe.id !== 'boss') applyScenery(ctx, ctx.answers.scenery, spawn, notes);
    if (want('gardens')) applyGardens(ctx, notes);
    if (want('cityblocks')) applyCityBlocks(ctx, spawn, notes, false);
    else if (want('citybig')) applyCityBlocks(ctx, spawn, notes, true);
    for (const rs of ['dirt', 'cobble', 'highway']) if (want('road-' + rs)) applyRoadStyle(ctx, rs, notes);
    if (want('streetlife')) applyStreetLife(ctx, notes);
    Object.keys({ downtown: 1, suburb: 1, industrial: 1, park: 1, port: 1 }).forEach((dk, i) => { if (want('district-' + dk)) applyDistrict(ctx, dk, spawn, notes, i); });
    if (want('regions')) applyRegions(ctx, spawn, notes);
    if (want('seabed')) applySeabed(ctx, spawn, notes);
    for (const se of ['spring', 'autumn', 'winter']) if (want('season-' + se)) applySeason(ctx, se, spawn, notes);
    if (recipe.id !== 'boss') applyDetail(ctx, ctx.answers.detail, spawn, notes);
    for (const k of Object.keys(VIGNETTES)) if (want('vig-' + k)) applyVignette(ctx, k, spawn, notes);
    if (recipe.id !== 'boss') { applyPolish(ctx, spawn, notes); applyLandmarks(ctx, ctx.answers.landmarks, spawn, notes); applyGuide(ctx, ctx.answers.guide, spawn, notes); }
  }
  ctx.recipeGoal = recipe.goal;
  if (recipe.terrain && recipe.id !== 'boss') applyRuleBlocks(ctx, ctx.answers.rules, spawn, notes);
  if ((recipe.terrain && recipe.id !== 'boss') || recipe.id === 'parkour') applyBonuses(ctx, ctx.answers.bonuses || [], recipe, notes);
  if (skipped.length) notes.push(`Pominięto w tej grze: ${skipped.join(', ')}.`);
}
