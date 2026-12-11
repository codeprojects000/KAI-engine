// Mądrzejsze układanie świata (1.08): detale otoczenia, ogródki przy domach, latarnie, klocki zasad.
import { put, spread, addRule, groundY, round } from './blocks.js';
import { createObject } from '../project.js';
import { DETAIL_OPTIONS } from './settings-opts.js';

const HOUSES = ['house', 'hut', 'farm', 'shop', 'school', 'cafe', 'apartment', 'church', 'garage', 'treehouse', 'warehouse'];
const SMALL_BY_THEME = {
  default: ['rock', 'flower', 'bush', 'stump', 'log', 'mushroom'],
  desert: ['rock', 'cactus', 'boulder', 'stump', 'hay'],
  winter: ['rock', 'pinesnow', 'stump', 'boulder', 'snowman'],
  city: ['bins', 'hydrant', 'trafficcone', 'bench', 'flowerbed', 'dumpster'],
  forest: ['mushroom', 'fern', 'log', 'stump', 'rock', 'flower']
};

// Drobne detale rozrzucone co kilka metrów (gęstość z wyboru „Ile detali”).
export function applyDetail(ctx, id, spawn, notes) {
  const o = DETAIL_OPTIONS.find(d => d.id === id) || DETAIL_OPTIONS[1];
  if (!o.n) return;
  const key = ctx.answers.theme || 'default';
  const set = SMALL_BY_THEME[key] || SMALL_BY_THEME.default;
  let n = 0;
  for (let k = 0; k < o.n; k++) {
    const s = spread(ctx, ctx.L.radius * 1.4, 2.6, spawn[0], spawn[1], 12);
    if (!s) continue;
    const type = set[k % set.length];
    const sc = 0.75 + ctx.rng() * 0.7;
    put(ctx, type, s[0], s[1], { name: 'Detal', rotation: [0, Math.round(ctx.rng() * 360), 0], scale: [sc, sc, sc] });
    n++;
  }
  if (n) notes.push(`Detale otoczenia: ${n} drobnych obiektów (${o.label.toLowerCase()}).`);
}

// Ogródki: przy każdym domu krzak, kwietnik, skrzynka na listy i latarnia, ustawione od strony „frontu”.
export function applyGardens(ctx, notes) {
  const houses = ctx.p.objects.filter(o => HOUSES.includes(o.type) && o.visible !== false).slice(0, 14);
  let n = 0;
  for (const h of houses) {
    const [x, , z] = h.position;
    const a = (h.rotation?.[1] || 0) * Math.PI / 180;
    const fx = Math.sin(a), fz = Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
    const at = (f, r) => [x + fx * f + rx * r, z + fz * f + rz * r];
    const parts = [['flowerbed', 5.2, -2.6], ['bush', 5.4, 2.8], ['mailbox', 7, 1.2], ['lamp', 6.4, -4.6], ['fence', 8, -1.5], ['fence', 8, 3.2]];
    for (const [t, f, r] of parts) {
      const [px, pz] = at(f, r);
      put(ctx, t, px, pz, { name: 'Ogródek', rotation: [0, h.rotation?.[1] || 0, 0] });
      n++;
    }
  }
  if (n) notes.push(`Ogródki przy domach: ${n} obiektów (kwietniki, krzaki, płoty, latarnie).`);
}

// Latarnie i ławki wzdłuż dróg.
export function applyStreetLife(ctx, notes) {
  const roads = ctx.p.objects.filter(o => o.type === 'road').slice(0, 6);
  let n = 0;
  for (const r of roads) {
    const len = (r.scale?.[2] || 20), w = (r.scale?.[0] || 6) / 2 + 1.2;
    const a = (r.rotation?.[1] || 0) * Math.PI / 180;
    const dx = Math.sin(a), dz = Math.cos(a), nx = Math.cos(a), nz = -Math.sin(a);
    for (let t = -len / 2 + 4; t < len / 2; t += 9) {
      for (const side of [-1, 1]) {
        const px = r.position[0] + dx * t + nx * w * side, pz = r.position[2] + dz * t + nz * w * side;
        put(ctx, (Math.round(t / 9) % 3 === 0 && side > 0) ? 'bench' : 'lamp', px, pz, { name: 'Ulica', rotation: [0, Math.round((a + (side > 0 ? Math.PI / 2 : -Math.PI / 2)) * 180 / Math.PI), 0] });
        n++;
      }
    }
  }
  if (n) notes.push(`Życie ulicy: ${n} latarni i ławek wzdłuż dróg.`);
}

// Klocki zasad: każdy dodaje obiekty i reguły oznaczone jako generowane.
export function applyRuleBlocks(ctx, ids, spawn, notes) {
  const want = (id) => (ids || []).includes(id);
  if (want('checkpoints')) {
    let ok = 0;
    for (let k = 0; k < 3; k++) {
      const s = spread(ctx, ctx.L.radius * 1.5, 4, spawn[0], spawn[1], 80);
      if (!s) continue;
      const cp = put(ctx, 'checkpoint', s[0], s[1], { name: `Punkt kontrolny ${k + 1}` });
      addRule(ctx.p, { type: 'touch', target: cp.id }, [{ type: 'message', text: `Punkt kontrolny ${k + 1}/3! +25`, seconds: 2.5 }, { type: 'score', value: 25 }, { type: 'sound', target: 'win' }]);
      ok++;
    }
    if (ok) notes.push(`Punkty kontrolne: ${ok} flagi, każda daje 25 punktów.`);
  }
  if (want('chests')) {
    let ok = 0;
    for (let k = 0; k < 4; k++) {
      const s = spread(ctx, ctx.L.radius * 1.6, 4, spawn[0], spawn[1], 80);
      if (!s) continue;
      const c = put(ctx, 'chest', s[0], s[1], { name: `Skrzynia ${k + 1}` });
      addRule(ctx.p, { type: 'touch', target: c.id }, [{ type: 'message', text: 'Skrzynia! +40 punktów', seconds: 2 }, { type: 'score', value: 40 }, { type: 'sound', target: 'coin' }, { type: 'hide', target: c.id }]);
      ok++;
    }
    if (ok) notes.push(`Ukryte skrzynie: ${ok} (po 40 punktów).`);
  }
  if (want('waves')) {
    const type = ctx.answers.enemy || 'guard';
    [[25, 2], [55, 3]].forEach(([sec, cnt], wi) => {
      const ids2 = [];
      for (let k = 0; k < cnt; k++) {
        const s = spread(ctx, ctx.L.radius * 1.5, 4, spawn[0], spawn[1], 80);
        if (!s) continue;
        const e = put(ctx, type, s[0], s[1], { name: `Fala ${wi + 1} wróg ${k + 1}`, visible: false, color: '#7a2c2c' });
        ids2.push(e.id);
      }
      if (ids2.length) addRule(ctx.p, { type: 'timeout', value: sec }, [{ type: 'message', text: `Fala ${wi + 1}: uwaga, wrogowie!`, seconds: 3 }, ...ids2.map(id => ({ type: 'show', target: id })), { type: 'sound', target: 'lose' }]);
    });
    notes.push('Fale wrogów: druga i trzecia grupa pojawia się po 25 i 55 sekundach.');
  }
  if (want('story')) {
    const goal = ctx.recipeGoal || 'Dotrzyj do celu';
    addRule(ctx.p, { type: 'start' }, [{ type: 'message', text: `Zadanie: ${goal}.`, seconds: 4 }]);
    addRule(ctx.p, { type: 'timeout', value: 12 }, [{ type: 'message', text: 'Wskazówka: rozglądaj się, bonusy bywają za rogiem.', seconds: 4 }]);
    notes.push('Fabuła: komunikat na starcie i wskazówka po 12 sekundach.');
  }
  if (want('hearts')) {
    let ok = 0;
    for (let k = 0; k < 3; k++) {
      const s = spread(ctx, ctx.L.radius * 1.6, 4, spawn[0], spawn[1], 80);
      if (!s) continue;
      const h = put(ctx, 'heart', s[0], s[1], { name: `Serce ${k + 1}`, components: [{ type: 'collectible', props: { value: 20, sound: 'coin' } }] });
      addRule(ctx.p, { type: 'collect', target: h.id }, [{ type: 'message', text: 'Serce! +20', seconds: 1.5 }]);
      ok++;
    }
    if (ok) notes.push(`Serca: ${ok} do znalezienia (po 20 punktów).`);
  }
  if (want('bonusTime')) {
    let ok = 0;
    for (let k = 0; k < 6; k++) {
      const s = spread(ctx, ctx.L.radius * 1.5, 4, spawn[0], spawn[1], 80);
      if (!s) continue;
      put(ctx, 'star', s[0], s[1], { name: `Gwiazda ${k + 1}`, components: [{ type: 'collectible', props: { value: 30, sound: 'coin' } }] });
      ok++;
    }
    if (ok) notes.push(`Gwiazdy bonusowe: ${ok} (po 30 punktów).`);
  }
}

// Misje na ekranie: cele dobrane do tego, co faktycznie jest w grze.
export function buildMissions(p) {
  const objs = p.objects.filter(o => o.visible !== false);
  const count = (types) => objs.filter(o => types.includes(o.type)).length;
  const coins = count(['coin', 'gem', 'star', 'heart', 'key']);
  const enemies = count(['guard', 'zombie', 'robot', 'skeleton', 'vampire', 'soldier']);
  const chests = count(['chest']);
  const list = [];
  if (coins >= 3) list.push({ id: 'm-collect', type: 'collect', goal: Math.max(3, Math.ceil(coins * 0.6)), text: 'Zbierz przedmioty', reward: 40 });
  if (enemies >= 2) list.push({ id: 'm-defeat', type: 'defeat', goal: Math.max(1, Math.floor(enemies / 2)), text: 'Pokonaj wrogów (atak F lub skok)', reward: 60 });
  if (chests >= 2) list.push({ id: 'm-chests', type: 'chests', goal: Math.min(chests, 3), text: 'Otwórz skrzynie', reward: 50 });
  list.push({ id: 'm-survive', type: 'survive', goal: 40, text: 'Przetrwaj 40 sekund', reward: 25 });
  if (coins >= 3) list.push({ id: 'm-score', type: 'score', goal: Math.max(60, coins * 12), text: 'Zdobądź punkty', reward: 30 });
  return list.slice(0, 4);
}

// ---------- 1.10: miasto z kwartałów, typy dróg, pory roku ----------
const ROAD_STYLES = {
  asphalt: '#3a3c40', dirt: '#8a6a45', cobble: '#7d7468', highway: '#2c2e33'
};
// Siatka ulic z chodnikami, przejściami, domami zwróconymi do ulicy, latarniami i drzewami.
export function applyCityBlocks(ctx, spawn, notes, big = false) {
  const cx = spawn[0], cz = spawn[1], B = 34, W = 7, N = big ? 2 : 1;
  let houses = 0, lamps = 0;
  const H = ['house', 'shop', 'apartment', 'cafe', 'school', 'warehouse', 'garage'];
  for (let i = -N; i <= N; i++) {
    put(ctx, 'road', cx + i * B, cz, { name: 'Ulica', rotation: [0, 0, 0], scale: [W, 0.1, B * (2 * N + 1)] });
    put(ctx, 'road', cx, cz + i * B, { name: 'Ulica', rotation: [0, 90, 0], scale: [W, 0.1, B * (2 * N + 1)] });
  }
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    const x = cx + i * B, z = cz + j * B;
    // skrzyżowanie: przejścia dla pieszych
    for (const s of [-1, 1]) {
      put(ctx, 'plane', x + s * (W / 2 + 1.2), z, { name: 'Przejście', scale: [1.6, 1, W], color: '#e8e8e8' });
      put(ctx, 'plane', x, z + s * (W / 2 + 1.2), { name: 'Przejście', scale: [W, 1, 1.6], color: '#e8e8e8' });
    }
  }
  for (let i = 0; i < 2 * N; i++) for (let j = 0; j < 2 * N; j++) {
    const x = cx + (i - N + 0.5) * B, z = cz + (j - N + 0.5) * B;
    put(ctx, 'plane', x, z, { name: 'Chodnik', scale: [B - W - 1, 1, B - W - 1], color: '#a7a7a2' });
    for (const [dx, dz, rot] of [[0, -1, 0], [0, 1, 180], [-1, 0, 270], [1, 0, 90]]) {
      const off = (B - W) / 2 - 5;
      for (const t of [-1, 1]) {
        const px = x + (dx ? dx * off : t * 7), pz = z + (dz ? dz * off : t * 7);
        put(ctx, H[Math.floor(ctx.rng() * H.length)], px, pz, { name: 'Budynek', rotation: [0, rot, 0] });
        houses++;
      }
    }
    for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(ctx, ctx.rng() < 0.5 ? 'lamp' : 'cityplanter', x + lx * ((B - W) / 2 - 1.2), z + lz * ((B - W) / 2 - 1.2), { name: 'Ulica' }); lamps++; }
  }
  notes.push(`Miasto z kwartałów: siatka ulic 3×3, chodniki, przejścia, ${houses} budynków i ${lamps} latarni/donic.`);
}

// Typy dróg: kolor i oznakowanie. style: asphalt | dirt | cobble | highway
export function applyRoadStyle(ctx, style, notes) {
  const col = ROAD_STYLES[style] || ROAD_STYLES.asphalt;
  const roads = ctx.p.objects.filter(o => o.type === 'road');
  let n = 0;
  for (const r of roads) {
    r.color = col; n++;
    if (style === 'asphalt' || style === 'highway') {
      const len = r.scale?.[2] || 20, a = (r.rotation?.[1] || 0) * Math.PI / 180;
      for (let t = -len / 2 + 3; t < len / 2 - 2; t += 7) {
        put(ctx, 'plane', r.position[0] + Math.sin(a) * t, r.position[2] + Math.cos(a) * t, { name: 'Linia', rotation: [0, r.rotation?.[1] || 0, 0], scale: [0.25, 1, 2.6], color: style === 'highway' ? '#ffffff' : '#e9d65a' });
      }
    }
  }
  if (n) notes.push(`Typ dróg: ${{ asphalt: 'asfalt z linią', dirt: 'polna ziemia', cobble: 'bruk', highway: 'autostrada' }[style] || style} (${n} odcinków).`);
}

// Pory roku: koloruje roślinność i dokłada charakterystyczne obiekty.
const SEASON_TINT = { spring: '#7fd16b', autumn: '#d9822b', winter: '#e8f1f8' };
export function applySeason(ctx, season, spawn, notes) {
  const tint = SEASON_TINT[season];
  let n = 0;
  for (const o of ctx.p.objects) {
    if (['tree', 'pine', 'bush', 'fern', 'oak', 'birch'].includes(o.type)) { o.color = tint; n++; }
    if (season === 'winter' && HOUSES.includes(o.type)) { o.color = '#e9eef3'; n++; }
  }
  const extra = { spring: 'sunflower2', autumn: 'pumpkinpatch', winter: 'snowman2' }[season];
  const flower = season === 'spring' ? 'rosebush' : season === 'autumn' ? 'campfire2' : 'pinesnow';
  for (let k = 0; k < 8; k++) {
    const s = spread(ctx, ctx.L.radius * 1.5, 3, spawn[0], spawn[1], 40);
    if (s) put(ctx, k % 2 ? extra : flower, s[0], s[1], { name: 'Pora roku' });
  }
  notes.push(`Pora roku: ${{ spring: 'wiosna – zielone drzewa i kwiaty', autumn: 'jesień – rude liście i dynie', winter: 'zima – śnieg na drzewach i dachach' }[season]} (${n} zmian).`);
}

// ---------- 1.12: dzielnice i regiony ----------
const DISTRICTS = {
  downtown: { label: 'Śródmieście', objs: ['apartment', 'shop', 'cafe', 'atm', 'newsstand', 'trashcan2', 'lantern2', 'bikerack'], n: 16 },
  suburb: { label: 'Osiedle domków', objs: ['house', 'house', 'hut', 'rosebush', 'bench', 'mailbox', 'tree', 'flowerbed'], n: 18 },
  industrial: { label: 'Strefa przemysłowa', objs: ['warehouse', 'container', 'crane', 'barrelstack', 'parkbin', 'tvtower', 'barrier', 'trafficcone'], n: 14 },
  park: { label: 'Park', objs: ['tree', 'oak', 'bench', 'fountain2', 'picnictable', 'bush', 'flower', 'trashcan2', 'greenhouse'], n: 20 },
  port: { label: 'Port', objs: ['container', 'crane', 'lighthouse', 'barrelstack', 'chest2', 'sailboat', 'radarstation'], n: 12 }
};
export function applyDistrict(ctx, key, spawn, notes, slot = 0) {
  const d = DISTRICTS[key]; if (!d) return;
  const a = slot * 1.7 + (ctx.rng() * 0.6), r = 75;
  const cx = spawn[0] + Math.cos(a) * r, cz = spawn[1] + Math.sin(a) * r;
  put(ctx, 'plane', cx, cz, { name: d.label, scale: [46, 1, 46], color: key === 'park' ? '#4f9a46' : key === 'port' ? '#6d7b88' : '#8c8c88' });
  let ok = 0;
  for (let k = 0; k < d.n; k++) {
    const ang = ctx.rng() * 6.283, dist = 4 + ctx.rng() * 18;
    const o = put(ctx, d.objs[k % d.objs.length], cx + Math.cos(ang) * dist, cz + Math.sin(ang) * dist, { name: d.label, rotation: [0, Math.round(ctx.rng() * 4) * 90, 0] });
    if (o) ok++;
  }
  put(ctx, 'road', (spawn[0] + cx) / 2, (spawn[1] + cz) / 2, { name: 'Droga do dzielnicy', rotation: [0, Math.round(Math.atan2(cx - spawn[0], cz - spawn[1]) * 180 / Math.PI), 0], scale: [6, 0.1, Math.hypot(cx - spawn[0], cz - spawn[1])] });
  notes.push(`Dzielnica „${d.label}”: ${ok} obiektów i droga dojazdowa.`);
}
const REGION_SETS = [
  { name: 'pustynia', ground: '#d9bf86', objs: ['cactus', 'rock', 'boulder', 'palm', 'hay'] },
  { name: 'śnieg', ground: '#eef3f8', objs: ['pinesnow', 'snowman2', 'rock', 'icerink'] },
  { name: 'las', ground: '#3d7a3a', objs: ['tree', 'pine', 'oak', 'fern', 'mushroom', 'log'] },
  { name: 'miasto', ground: '#8c8c88', objs: ['house', 'shop', 'lamp', 'bench', 'trashcan2'] }
];
export function applyRegions(ctx, spawn, notes) {
  REGION_SETS.forEach((reg, i) => {
    const a = i * Math.PI / 2 + Math.PI / 4, r = 120, cx = spawn[0] + Math.cos(a) * r, cz = spawn[1] + Math.sin(a) * r;
    put(ctx, 'plane', cx, cz, { name: 'Region: ' + reg.name, scale: [70, 1, 70], color: reg.ground });
    for (let k = 0; k < 18; k++) { const ang = ctx.rng() * 6.283, d = 4 + ctx.rng() * 30; put(ctx, reg.objs[k % reg.objs.length], cx + Math.cos(ang) * d, cz + Math.sin(ang) * d, { name: 'Region: ' + reg.name }); }
    put(ctx, 'road', (spawn[0] + cx) / 2, (spawn[1] + cz) / 2, { name: 'Droga regionu', rotation: [0, Math.round(Math.atan2(cx - spawn[0], cz - spawn[1]) * 180 / Math.PI), 0], scale: [7, 0.1, r] });
  });
  notes.push('Mapa regionów: pustynia, śnieg, las i miasto połączone drogami z miejscem startu.');
}

// Zatoka z dnem: woda wzniesiona 5 m nad gruntem (głębokość do ~4 m), skały dookoła,
// motorówka i łódź podwodna przy brzegu oraz skrzynie ze skarbami na dnie.
export function applySeabed(ctx, spawn, notes) {
  const a = ctx.rng() * 6.283, r = 60;
  const cx = spawn[0] + Math.cos(a) * r, cz = spawn[1] + Math.sin(a) * r, gy = groundY(ctx, cx, cz);
  const w = put(ctx, 'water', cx, cz, { name: 'Zatoka', scale: [44, 1, 44], color: '#1d6fa5' });
  w.position[1] = round(gy + 5);
  put(ctx, 'plane', cx, cz, { name: 'Dno zatoki', scale: [44, 1, 44], color: '#c9b27a' }).position[1] = round(gy + 0.05);
  for (let i = 0; i < 16; i++) { const t = i / 16 * 6.283; const o = put(ctx, 'rock', cx + Math.cos(t) * 23, cz + Math.sin(t) * 23, { name: 'Skała', scale: [3, 5, 3] }); o.position[1] = round(gy); }
  let n = 0;
  for (let i = 0; i < 6; i++) {
    const t = ctx.rng() * 6.283, d = 4 + ctx.rng() * 13;
    const c = put(ctx, 'chest', cx + Math.cos(t) * d, cz + Math.sin(t) * d, { name: 'Skarb z dna', components: [{ type: 'powerup', props: { kind: 'score', amount: 60, seconds: 8 } }] });
    c.position[1] = round(gy + 0.1); n++;
  }
  const sx = cx + 25, sz = cz;
  for (const [type, off, col] of [['motorboat', -6, '#e63946'], ['submarine', 6, '#f2c200']]) {
    const v = put(ctx, type, sx - 20 + 2, cz + off, { name: type === 'submarine' ? 'Łódź podwodna' : 'Motorówka', color: col, rotation: [0, 90, 0],
      components: [{ type: 'vehicle', props: { maxSpeed: type === 'submarine' ? 10 : 20, accel: 8, brake: 14, turnRate: 1.6 } }, { type: 'follow-camera', props: { distance: 9, height: 3 } }] });
    v.position[1] = round(gy + 5.1);
  }
  notes.push(`Zatoka z dnem: motorówka, łódź podwodna (Spacja w górę, C w dół) i ${n} skarbów na dnie.`);
}
