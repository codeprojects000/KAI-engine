// Ucieczka: biegniesz do mety, a goniący wrogowie są wolniejsi od gracza (zmierzona realna prędkość), ale nie wybaczają błędów.
import { put, spread, okSpot, beginTerrain, hero, playerComp, timerComp, check, round, startMessage, addRule } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

export const escapeRecipe = {
  id: 'escape', label: 'Ucieczka przed pościgiem', goal: 'Dobiegnij do mety, zanim wrogowie cię złapią.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    // Meta po przeciwnej stronie mapy: szukamy dobrego miejsca na różnych kierunkach.
    const dist = L.radius * 1.3;
    let goal = null;
    const a0 = rng() * Math.PI * 2;
    for (let k = 0; k < 24 && !goal; k++) {
      const a = a0 + k * 0.45;
      const x = Math.round(start[0] + Math.cos(a) * dist), z = Math.round(start[1] + Math.sin(a) * dist);
      if (okSpot(ctx, x, z)) goal = [x, z];
    }
    goal = goal || [start[0] + 10, start[1]];
    ctx.placed.push(goal);
    const gd = Math.hypot(goal[0] - start[0], goal[1] - start[1]);
    const ux = (goal[0] - start[0]) / gd, uz = (goal[1] - start[1]) / gd;
    const chaseSpeed = round(eff * D.chase, 1);
    let made = 0;
    for (let k = 0; k < D.chasers; k++) {
      const t = 0.3 + 0.4 * (k + 0.5) / D.chasers;
      const side = (k % 2 ? 1 : -1) * (6 + rng() * 5);
      const x = Math.round(start[0] + ux * gd * t - uz * side), z = Math.round(start[1] + uz * gd * t + ux * side);
      if (!okSpot(ctx, x, z)) continue;
      ctx.placed.push([x, z]);
      made++;
      put(ctx, ctx.answers.enemy || 'guard', x, z, { name: `Prześladowca ${made}`, color: '#8a1f1f', components: [{ type: 'chaser', props: { speed: chaseSpeed, range: 26 } }] });
    }
    // Przeszkody między startem a metą: drzewa i skały, za którymi można się chować.
    for (let k = 0; k < Math.round(10 * L.scale); k++) {
      const s = spread(ctx, L.radius * 1.3, 4);
      if (s) put(ctx, theme.decor[Math.floor(rng() * theme.decor.length)], s[0], s[1], { name: 'Przeszkoda' });
    }
    // Punkt kontrolny w połowie drogi: po złapaniu wracasz tam, nie na start.
    const mid = [Math.round(start[0] + ux * gd * 0.5), Math.round(start[1] + uz * gd * 0.5)];
    if (okSpot(ctx, mid[0], mid[1])) put(ctx, 'checkpoint', mid[0], mid[1], { name: 'Punkt kontrolny', components: [{ type: 'checkpoint', props: {} }] });
    put(ctx, 'goal', goal[0], goal[1], { name: 'Meta', color: '#e04848', components: [{ type: 'goal', props: { message: 'Uciekłeś!' } }] });
    const par = gd / eff * 1.15;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor * 1.6 + 10)]);
    startMessage(ctx.p, INTRO.escape());
    return {
      score: 50 - startSlope * 40 + (made / D.chasers) * 50, spawn: start, par,
      checks: [
        check(made === D.chasers, `Rozstawiono ${made} z ${D.chasers} prześladowców na trasie do mety.`),
        check(chaseSpeed < eff, `Prześladowcy biegną ${chaseSpeed} m/s, a gracz realnie ${round(eff)} m/s, więc ucieczka jest możliwa.`)
      ],
      notes: [`Meta ${round(gd, 0)} m od startu, idealny czas około ${Math.round(par)} s. Punkt kontrolny w połowie drogi.`]
    };
  }
};
