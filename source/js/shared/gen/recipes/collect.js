// Zbieranie skarbów: ścieżka monet po terenie, limit czasu z długości trasy.
import { put, beginTerrain, hero, trail, spread, pathLength, playerComp, timerComp, check, round, addRule, win, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const collectRecipe = {
  id: 'collect', label: 'Zbieranie skarbów', goal: 'Zbierz wszystkie monety przed końcem czasu.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const count = Math.round(D.coins * L.scale);
    const pts = trail(ctx, start, count, [4, 7.5]);
    pts.forEach((s, k) => put(ctx, 'coin', s[0], s[1], { name: `Moneta ${k + 1}`, color: '#f5c842' }));
    for (let k = 0; k < Math.round(6 * L.scale); k++) {
      const s = spread(ctx, L.radius * 1.2, 4);
      if (s) put(ctx, (k % 2 ? theme.rocks : theme.decor)[Math.floor(rng() * (k % 2 ? theme.rocks : theme.decor).length)], s[0], s[1], { name: 'Dekoracja' });
    }
    const len = pathLength(start, pts);
    const par = len / eff + pts.length * 0.4;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor)]);
    addRule(ctx.p, { type: 'collectAll' }, win('Zebrałeś wszystkie skarby!'));
    startMessage(ctx.p, INTRO.collect(pts.length));
    return {
      score: 50 - startSlope * 40 + (pts.length / count) * 50 - Math.abs(len / count - 6) * 2,
      spawn: start, par,
      checks: [check(pts.length === count, `Rozmieszczono ${pts.length} z ${count} monet, każda w zasięgu kroku od poprzedniej, bez stromych zboczy.`)],
      notes: [`Ścieżka monet: ${round(len, 0)} m. Przy realnej prędkości ${round(eff)} m/s idealny czas to około ${Math.round(par)} s, limit ${Math.round(par * D.slackFactor)} s.`]
    };
  }
};
