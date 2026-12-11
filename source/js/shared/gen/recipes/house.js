// Wejście do domu: klucze rozłożone równomiernie, najkrótsza trasa po kluczach liczy limit czasu.
import { put, spread, beginTerrain, hero, playerComp, timerComp, tourLength, check, round, addRule, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const houseRecipe = {
  id: 'house', label: 'Wejście do domu', goal: 'Znajdź klucze i dotrzyj do domu.', terrain: true,
  plan(ctx) {
    const { D, L, eff } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const hp = spread(ctx, L.radius * 0.9, 10, 0, 0) || [start[0] + 12, start[1]];
    put(ctx, 'house', hp[0], hp[1], { name: 'Dom', params: { floors: 1 } });
    put(ctx, 'door', hp[0], hp[1] + 2.2, { name: 'Drzwi do domu', color: '#7a4f2c' });
    put(ctx, 'goal', hp[0] + 2.5, hp[1] + 2.5, { name: 'Meta przy domu', color: '#e04848', components: [{ type: 'goal', props: { message: 'Jesteś w domu!' } }] });
    const keys = [];
    for (let k = 0; k < D.keys; k++) {
      const s = spread(ctx, L.radius * 1.2, 7);
      if (s) { keys.push(s); put(ctx, 'coin', s[0], s[1], { name: `Klucz ${k + 1}`, color: '#f5c842' }); }
    }
    const len = tourLength(start, keys) + Math.hypot(hp[0] - (keys.length ? keys[keys.length - 1][0] : start[0]), hp[1] - (keys.length ? keys[keys.length - 1][1] : start[1]));
    const par = len / eff;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 15)]);
    startMessage(ctx.p, INTRO.house());
    return {
      score: 50 - startSlope * 40 + (keys.length / D.keys) * 40, spawn: start, par,
      checks: [check(keys.length === D.keys, `Rozmieszczono ${keys.length} z ${D.keys} kluczy, równomiernie, co najmniej 7 m od siebie.`)],
      notes: [`Najkrótsza trasa po kluczach do domu: ${round(len, 0)} m, idealny czas około ${Math.round(par)} s, limit ${Math.round(par * D.slackFactor + 15)} s.`]
    };
  }
};
