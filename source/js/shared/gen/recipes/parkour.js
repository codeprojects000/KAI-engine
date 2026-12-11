// Parkour: układ platform liczony symulacją fizyki gry. Opcjonalnie ruchome platformy, kolce i obracająca się belka.
import { pairOk, clamp, round, hero, playerComp, timerComp, check, addRule, startMessage } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

// Układa platformy jedna za drugą. Każda para musi przejść symulację skoku; odstęp = ułamek maksymalnego.
function layout(ctx, flags) {
  const { rng, D, L } = ctx;
  const n = L.n;
  const islandIdx = flags.moving && n >= 8 ? Math.floor(n / 2) : -1;
  const plats = [{ x: 0, z: 0, size: D.platform * 1.6, top: 1 }];
  const pattern = ['zigzag', 'spiral', 'wander'][Math.floor(rng() * 3)];
  const spin = rng() < 0.5 ? 1 : -1;
  let heading = rng() * Math.PI * 2, slackSum = 0, slackMin = Infinity, minGap = Infinity, maxGap = 0, dropped = 0;
  for (let i = 1; i < n; i++) {
    const A = plats[i - 1], prog = i / (n - 1);
    const size = i === islandIdx ? 7 : i === n - 1 ? D.platform * 1.6 : Math.max(1.8, D.platform * (1 - 0.2 * prog) * (0.92 + 0.16 * rng()));
    const frac = D.frac * (0.6 + 0.4 * prog);
    const turn = pattern === 'zigzag' ? (i % 2 ? 0.6 : -0.6) : pattern === 'spiral' ? 0.32 * spin : (rng() - 0.5) * 0.9;
    const base = heading + turn;
    const r0 = (rng() < 0.55 ? 1 : -1) * rng() * D.jump * 0.75;
    let placed = null;
    for (let t = 0; t < 16 && !placed; t++) {
      const h = base + (t ? (rng() - 0.5) * 1.8 * (0.3 + t / 16) : 0);
      const ux = Math.cos(h), uz = Math.sin(h), m = Math.max(Math.abs(ux), Math.abs(uz));
      for (const rr of [r0, r0 * 0.5, 0]) {
        const top = clamp(A.top + rr, 1, 14);
        const dMin = ((A.size + size) / 2 + 0.6) / m;
        const mk = (d) => ({ x: A.x + ux * d, z: A.z + uz * d, size, top });
        if (!pairOk(A, mk(dMin), D)) continue;
        let lo = dMin, hi = dMin + 10;
        for (let k = 0; k < 12; k++) { const mid = (lo + hi) / 2; if (pairOk(A, mk(mid), D)) lo = mid; else hi = mid; }
        if (lo - dMin < 0.35) continue;
        const dist = dMin + (lo - dMin) * frac;
        const B = mk(dist);
        if (plats.slice(0, i - 1).some(P => Math.max(Math.abs(P.x - B.x), Math.abs(P.z - B.z)) - (P.size + B.size) / 2 < 1.4)) continue;
        if (!pairOk(A, B, D)) continue;
        B.ux = ux; B.uz = uz; B.island = i === islandIdx;
        placed = { B, slack: lo - dist, gap: dist * m - (A.size + size) / 2, h };
        break;
      }
    }
    if (!placed) { dropped = n - i; break; }
    placed.B.slack = placed.slack;
    plats.push(placed.B);
    heading = placed.h;
    slackSum += placed.slack; slackMin = Math.min(slackMin, placed.slack);
    minGap = Math.min(minGap, placed.gap); maxGap = Math.max(maxGap, placed.gap);
  }
  return { plats, pattern, slackMin: Number.isFinite(slackMin) ? slackMin : 0, minGap, maxGap, dropped };
}

export const parkourRecipe = {
  id: 'parkour', label: 'Parkour skoków', goal: 'Przeskocz platformy do mety przed końcem czasu.', terrain: false,
  plan(ctx) {
    const { D, L, rng, eff, theme } = ctx;
    const flags = { moving: ctx.a.extras.includes('moving'), traps: ctx.a.extras.includes('hazards') };
    const lay = layout(ctx, flags);
    const pl = lay.plats;
    const N = pl.length;
    // Ruchome platformy: co trzecia, tylko jeśli skok działa na obu końcach ruchu (sprawdza symulacja).
    const movers = new Set();
    if (flags.moving) {
      for (let i = 2; i < N - 1; i += 3) {
        const P = pl[i];
        if (P.island) continue;
        const amp = Math.min(2.2, P.slack * 0.85);
        if (amp < 0.9) continue;
        const moved = { ...P, x: P.x + P.ux * amp, z: P.z + P.uz * amp };
        if (pairOk(pl[i - 1], moved, D) && pairOk(moved, pl[i + 1], D) && !movers.has(i - 1) && !movers.has(i + 1)) { movers.add(i); P.amp = amp; }
      }
    }
    pl.forEach((P, i) => {
      const comps = movers.has(i) ? [{ type: 'mover', props: { dx: round(P.ux * P.amp), dy: 0, dz: round(P.uz * P.amp), period: round(3.5 + rng() * 1.5), phase: round(rng()) } }] : [];
      ctx.p.objects.push(createObject('box', {
        name: `Platforma ${i + 1}`, position: [round(P.x), round(P.top - 1), round(P.z)], scale: [round(P.size), 1, round(P.size)],
        color: i === 0 ? '#c9b08a' : theme.platform[i % 2], components: comps,
        physics: { enabled: true, dynamic: false, mass: 1, friction: 0.7, restitution: 0.05 }
      }));
    });
    let path = 0;
    for (let i = 1; i < N; i++) path += Math.hypot(pl[i].x - pl[i - 1].x, pl[i].z - pl[i - 1].z);
    // Pułapki: kolce w rogu platformy, poza linią skoku.
    let spikes = 0;
    if (flags.traps) {
      const want = Math.min(D.traps, Math.floor((N - 2) / 3));
      for (let i = 2; i < N - 1 && spikes < want; i += 2) {
        const P = pl[i];
        if (P.island || movers.has(i) || P.size < 2.4) continue;
        const px = -P.uz, pz = P.ux, off = P.size / 2 - 0.45;
        ctx.p.objects.push(createObject('spikes', { name: 'Kolce', position: [round(P.x + px * off), round(P.top), round(P.z + pz * off)], scale: [0.7, 1, 0.7] }));
        spikes++;
      }
    }
    // Wyspa z belką: duża platforma w środku trasy, belka kręci się wokół jej środka.
    const island = pl.find(P => P.island);
    if (island) {
      const len = island.size - 1.2;
      ctx.p.objects.push(createObject('box', { name: 'Belka', position: [round(island.x), round(island.top), round(island.z)], scale: [round(len), 0.35, 0.35], color: '#ff6b3d',
        components: [{ type: 'spinner', props: { length: round(len), speed: round(1.3 + 0.35 * ['easy', 'normal', 'hard'].indexOf(ctx.a.difficulty)), phase: 0 } }] }));
    }
    const S = pl[0], E = pl[N - 1];
    for (let i = 1; i < N - 1; i++) {
      const P = pl[i];
      if (movers.has(i) || P.island) continue;
      ctx.p.objects.push(createObject('coin', { name: `Moneta ${i}`, color: '#f5c842', position: [round(P.x), round(P.top + 1.1), round(P.z)] }));
      if (i % 5 === 0) ctx.p.objects.push(createObject('box', { name: `Punkt kontrolny ${i / 5}`, color: '#4ade80', position: [round(P.x + P.size * 0.25), round(P.top), round(P.z + P.size * 0.25)], scale: [0.3, 1.8, 0.3], components: [{ type: 'checkpoint', props: {} }] }));
    }
    const par = path / eff + N * 0.9;
    ctx.p.objects.push(createObject(ctx.answers.hero || 'person', { name: 'Bohater', color: ctx.answers.heroColor || '#3c6fd1', position: [round(S.x), round(S.top + 0.05), round(S.z)], components: [playerComp(D), timerComp(par * D.slackFactor)] }));
    ctx.p.objects.push(createObject('goal', { name: 'Meta', color: '#e04848', position: [round(E.x), round(E.top), round(E.z)], components: [{ type: 'goal', props: { message: 'Dotarłeś do mety!' } }] }));
    startMessage(ctx.p, INTRO.parkour());
    const okCount = pl.slice(1).filter((P, i) => pairOk(pl[i], P, D)).length;
    const checks = [
      check(okCount === N - 1, `Skoki sprawdzone symulacją fizyki gry: ${okCount} z ${N - 1}.`),
      check(lay.slackMin > 0.1, `Najmniejszy zapas na skoku: ${Math.round(lay.slackMin * 100)} cm (przy skoku wciśniętym 0,06 s za wcześnie).`)
    ];
    if (lay.dropped) checks.push(check(false, `Trasa skrócona o ${lay.dropped} platform: dalej nie dało się bezpiecznie ułożyć.`));
    const notes = [
      `Układ: ${lay.pattern === 'zigzag' ? 'zygzak' : lay.pattern === 'spiral' ? 'spirala' : 'wijąca się trasa'}, ${N} platform, trasa ${round(path, 0)} m. Platformy maleją i skoki trudnieją ku końcowi.`,
      `Odstępy krawędzi: ${round(lay.minGap)}–${round(lay.maxGap)} m. Idealne przejście trwa około ${Math.round(par)} s, limit czasu ${Math.round(par * D.slackFactor)} s.`
    ];
    if (movers.size) notes.push(`Ruchome platformy: ${movers.size} (każda sprawdzona na obu końcach ruchu).`);
    if (spikes) notes.push(`Kolce: ${spikes}, w rogach platform poza linią skoku.`);
    if (island) notes.push('Wyspa z obracającą się belką: przeskocz ją, gdy przechodzi.');
    return { score: (N / L.n) * 100 + lay.slackMin * 30 + (okCount === N - 1 ? 20 : -50), spawn: [S.x, S.z], par, checks, notes };
  }
};
