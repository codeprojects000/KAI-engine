// 1.14: scenki z nowych obiektów, punkty orientacyjne, prowadzenie gracza i wyzwania.
// Każda gra dostaje „szlif” (applyPolish): drobne scenki pasujące do motywu, żeby świat miał sens i dało się w nim pobyć.
import { put, spread, groundY, round } from './blocks.js';

const compOf = (o, t) => (o.components || []).find(c => c.type === t);

// Gotowe scenki: [typ, dx, dz, obrót Y]. Środek wybiera generator, scenka jest zawsze spójna.
export const VIGNETTES = {
  picnic: { label: 'Piknik', pieces: [['picnictable', 0, 0, 0], ['parasol2', 2.6, 0.5, 0], ['plantpot', -2, 1.5, 0], ['backpack', 1.2, -1.6, 20], ['daisypatch', -2.8, -1.2, 0], ['haybale', 3.4, -2.6, 0]] },
  camp: { label: 'Obozowisko', pieces: [['campfire3', 0, 0, 0], ['campingtent', 3.6, 1.2, 200], ['campingtent', -3.4, 1.8, 160], ['logpile', 0.5, -3, 0], ['sleepingbag', -1.6, 3, 70], ['backpack', 1.8, 2.4, 0], ['fishingrod', -3.8, -1.6, 40]] },
  market: { label: 'Targ', pieces: [['marketstall', -3, 0, 0], ['marketstall', 0, 0, 0], ['marketstall', 3, 0, 0], ['sacks', -3, 2.2, 0], ['cratestack', 0, 2.4, 10], ['barrelwood', 3, 2.2, 0], ['marketflag', 0, -2.4, 0], ['lantern2', -4.6, 1.5, 0], ['lantern2', 4.6, 1.5, 0]] },
  farm: { label: 'Gospodarstwo', pieces: [['haystack', -3.5, 0, 0], ['haybale', 0, 2.4, 0], ['haybale', 1.4, 2.4, 0], ['cornfield', 4.5, -1, 0], ['wheelbarrow', -1.2, -2.4, 30], ['rainbarrel', -4.8, 2.2, 0], ['scarecrow', 4.5, 3.4, 0], ['birdhouse2', 0, -4, 0]] },
  dock: { label: 'Przystań', pieces: [['dockpost', -2, 0, 0], ['dockpost', 2, 0, 0], ['kayak', 0, 2.4, 90], ['fishnet', -3.4, -1.4, 0], ['lifebuoy', 3.4, -1.4, 0], ['anchor2', 0, -2.8, 0], ['barrelwood', 3.6, 1.8, 0], ['lighthouselamp', -4.6, -3, 0]] },
  playground: { label: 'Plac zabaw', pieces: [['swing', -3, 0, 0], ['slide', 1, 0, 0], ['seesaw', 4, 0.5, 0], ['benchwood', 0, 4, 180], ['planterlong', -3.6, 3.4, 0], ['postbox', 4.6, 3.6, 0]] },
  workshop: { label: 'Warsztat', pieces: [['forge', 0, 0, 0], ['anvil2', 2.4, 0.5, 0], ['workbench', -2.8, 0.4, 0], ['toolwall', 0, -1.6, 0], ['barrelwood', -4, 2.2, 0], ['cratestack', 3.6, 2.4, 0], ['ladder2', 4.8, -1, 90]] },
  ruins: { label: 'Ruiny', pieces: [['archway', 0, 0, 0], ['pillar', -3.2, 1.2, 0], ['pillar', 3.4, 2, 0], ['boulder2', 2, -2.6, 0], ['fallentree', -2.2, -3, 25], ['crystalcluster', 0, 3.4, 0], ['treasurechest', -0.8, -1.4, 0]] },
  park: { label: 'Skwerek', pieces: [['fountain2', 0, 0, 0], ['benchwood', -3.6, 0, 90], ['benchwood', 3.6, 0, 270], ['planterlong', 0, 3.6, 0], ['lantern2', -3.4, 3.2, 0], ['lantern2', 3.4, 3.2, 0], ['drinkfountain', 0, -3.6, 0], ['bikeshare', 5.4, -2.4, 0]] },
  roadside: { label: 'Przydrożny postój', pieces: [['kebabstand', 0, 0, 0], ['cafetable', 2.6, 1.4, 0], ['cafetable', -2.4, 1.6, 0], ['cafechair2', 3.4, 1.4, 0], ['parasol2', -2.4, 1.6, 0], ['dumpster2', -4, -1.8, 0], ['signpost2', 4.8, -1.4, 0]] },
  graveyard: { label: 'Cmentarz', pieces: [['gate', 0, 0, 0], ['cypress2', -3.4, 1.4, 0], ['cypress2', 3.4, 1.4, 0], ['stumpring', -2, 3.6, 0], ['candelabra', 0, 3, 0], ['bookpile', 2, 3.8, 0]] },
  lab: { label: 'Laboratorium polowe', pieces: [['desk', 0, 0, 0], ['telescope', 2.6, 0.6, 0], ['globe', -1.8, 0.2, 0], ['cauldron2', -3.4, 2.4, 0], ['hourglass', 1, -1.2, 0], ['scroll', -0.8, -1.4, 0], ['bookpile', 3.2, 2.2, 0]] }
};

// Zestawy tła pod motyw: z nich losujemy drobne akcenty rozrzucone po całym świecie.
const ACCENTS = {
  meadow: ['oak2', 'birch2', 'daisypatch', 'tulips', 'lavender', 'berrybush', 'hedgeround', 'beehouse', 'birdhouse2', 'haybale', 'rainbarrel'],
  forest: ['oak2', 'fern2', 'mushroomring', 'giantmushroom', 'logpile', 'fallentree', 'stumpring', 'berrybush', 'boulder2', 'bamboo', 'fireflyjar'],
  desert: ['cactus2', 'tumbleweed', 'dune', 'cliff', 'baobab', 'beachrock', 'stalagmite', 'crystalcluster', 'seashell'],
  winter: ['frozenpine', 'snowdrift', 'icicle', 'iceblock', 'snowman2', 'logpile', 'campfire3', 'leafpile'],
  city: ['benchwood', 'busshelter', 'bollard', 'planterlong', 'mailboxrow', 'cafetable', 'newsbox', 'postbox', 'streetmirror', 'manholecover', 'solarlamp', 'bikeshare', 'evcharger', 'drinkfountain', 'trafficisland']
};
const SCENE_BY_THEME = {
  meadow: ['picnic', 'farm', 'park', 'playground'],
  forest: ['camp', 'ruins', 'picnic', 'workshop'],
  desert: ['camp', 'ruins', 'roadside', 'workshop'],
  winter: ['camp', 'workshop', 'roadside'],
  city: ['park', 'market', 'roadside', 'playground', 'workshop']
};
// Punkty orientacyjne: wysokie, rozpoznawalne z daleka (dla opcji „punkty orientacyjne”).
export const LANDMARKS = {
  lighthouse: ['lighthouse', 'Latarnia morska'], windmill: ['windmill', 'Wiatrak'], clocktower: ['clocktower', 'Wieża zegarowa'], obelisk: ['obelisk2', 'Obelisk'],
  statue: ['statuehorse', 'Pomnik konia'], baobab: ['baobab', 'Baobab'], waterfall: ['waterfall', 'Wodospad'], volcano: ['volcano', 'Wulkan'], crystals: ['crystalcluster', 'Kryształy'],
  crane: ['cranehook', 'Dźwig'], castle: ['castle', 'Zamek'], radar: ['radarstation', 'Radar']
};

const have = (types) => types.filter(t => t);

// Stawia scenkę wokół (cx,cz); zwraca liczbę obiektów.
export function placeVignette(ctx, key, cx, cz, rotDeg = 0) {
  const v = VIGNETTES[key]; if (!v) return 0;
  const a = rotDeg * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  let n = 0;
  for (const [t, dx, dz, ry] of v.pieces) {
    const type = t;
    const x = cx + dx * ca - dz * sa, z = cz + dx * sa + dz * ca;
    put(ctx, type, x, z, { name: v.label, rotation: [0, (ry + rotDeg) % 360, 0] }); n++;
  }
  return n;
}

export function applyVignette(ctx, key, spawn, notes, slot = 0) {
  const v = VIGNETTES[key]; if (!v) return;
  const s = spread(ctx, ctx.L.radius * 1.1, 9, spawn[0], spawn[1], 40); if (!s) return;
  const n = placeVignette(ctx, key, s[0], s[1], Math.round(ctx.rng() * 3) * 90);
  notes.push(`Scenka „${v.label}”: ${n} obiektów.`);
}

// Szlif: każda gra dostaje 2–4 scenki i garść akcentów pod motyw (gęstość z „ile detali”).
export function applyPolish(ctx, spawn, notes) {
  const theme = ctx.answers.theme || 'meadow';
  const dens = { sparse: 0.4, normal: 1, rich: 1.5, lush: 2 }[ctx.answers.detail] ?? 1;
  const scenes = SCENE_BY_THEME[theme] || SCENE_BY_THEME.meadow;
  const nScenes = Math.max(1, Math.round(2 * dens));
  let total = 0;
  const used = new Set((ctx.answers.extras || []).filter(e => e.startsWith('vig-')).map(e => e.slice(4)));
  for (let k = 0; k < nScenes; k++) {
    const key = scenes.find(s => !used.has(s)) || scenes[k % scenes.length];
    used.add(key);
    const s = spread(ctx, ctx.L.radius * 1.15, 10, spawn[0], spawn[1], 40); if (!s) continue;
    total += placeVignette(ctx, key, s[0], s[1], Math.round(ctx.rng() * 3) * 90);
  }
  const acc = ACCENTS[theme] || ACCENTS.meadow;
  const nAcc = Math.round(14 * dens);
  for (let k = 0; k < nAcc; k++) {
    const s = spread(ctx, ctx.L.radius * 1.4, 3.2, spawn[0], spawn[1], 12); if (!s) continue;
    const sc = 0.85 + ctx.rng() * 0.5;
    put(ctx, acc[k % acc.length], s[0], s[1], { name: 'Akcent', rotation: [0, Math.round(ctx.rng() * 360), 0], scale: [sc, sc, sc] }); total++;
  }
  if (total) notes.push(`Szlif świata: ${total} obiektów pod motyw (scenki i akcenty).`);
}

// Punkty orientacyjne: widać je z daleka, więc gracz zawsze wie, gdzie jest.
export function applyLandmarks(ctx, ids, spawn, notes) {
  let n = 0;
  (ids || []).forEach((id, k) => {
    const def = LANDMARKS[id]; if (!def) return;
    const a = k * 2.4 + ctx.rng() * 0.6, r = ctx.L.radius * (0.75 + ctx.rng() * 0.2);
    const x = spawn[0] + Math.cos(a) * r, z = spawn[1] + Math.sin(a) * r;
    const o = put(ctx, def[0], x, z, { name: 'Punkt orientacyjny: ' + def[1], scale: [1.6, 1.6, 1.6] }); if (o) n++;
    ctx.placed.push([Math.round(x), Math.round(z)]);
  });
  if (n) notes.push(`Punkty orientacyjne: ${n} (widoczne z daleka).`);
}

// Prowadzenie gracza: znaki, tablica zadań i latarnie wzdłuż trasy do celu.
export function applyGuide(ctx, mode, spawn, notes) {
  if (!mode || mode === 'none') return;
  const goal = ctx.p.objects.find(o => compOf(o, 'goal') || o.type === 'flag' || o.type === 'portal' || o.type === 'finish');
  put(ctx, 'questboard', spawn[0] + 3.2, spawn[1] + 2, { name: 'Tablica zadań', rotation: [0, 200, 0] });
  const gx = goal ? goal.position[0] : null, gz = goal ? goal.position[2] : null;
  if (goal) {
    const dx = gx - spawn[0], dz = gz - spawn[1], len = Math.hypot(dx, dz) || 1, ang = Math.atan2(dx, dz) * 180 / Math.PI;
    put(ctx, 'signpost2', spawn[0] + dx / len * 4, spawn[1] + dz / len * 4, { name: 'Drogowskaz do celu', rotation: [0, round(ang - 90), 0] });
    if (mode === 'trail') {
      let n = 0;
      for (let d = 10; d < len - 6; d += 12) {
        const x = spawn[0] + dx / len * d, z = spawn[1] + dz / len * d, nx = -dz / len * 2.2, nz = dx / len * 2.2;
        put(ctx, 'lantern2', x + nx, z + nz, { name: 'Latarnia na szlaku' }); put(ctx, 'lantern2', x - nx, z - nz, { name: 'Latarnia na szlaku' }); n += 2;
        if (n % 6 === 0) put(ctx, 'savepoint', x, z, { name: 'Punkt odpoczynku' });
      }
      if (n) notes.push(`Szlak do celu: ${n} latarni i punkty odpoczynku.`);
    }
    put(ctx, 'exitsign', gx + 2, gz + 1, { name: 'Znak celu' });
  }
  notes.push('Prowadzenie: drogowskaz, tablica zadań' + (goal ? ' i znak przy celu.' : '.'));
}
