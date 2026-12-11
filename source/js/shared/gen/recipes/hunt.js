// Polowanie na skarby: skrzynie rozstawione daleko od siebie, strzałka kompasu wskazuje najbliższą.
import { put, spread, beginTerrain, hero, playerComp, timerComp, tourLength, check, round, addRule, win, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const huntRecipe = {
  id: 'hunt', label: 'Polowanie na skarby', goal: 'Odnajdź wszystkie skrzynie ze skarbami, kierując się strzałką.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const count = Math.round(D.chests * L.scale);
    const chests = [];
    for (let k = 0; k < count; k++) {
      const s = spread(ctx, L.radius * 1.5, 12);
      if (s) { chests.push(s); put(ctx, 'chest', s[0], s[1], { name: `Skarb ${k + 1}`, color: '#8a5a2b', components: [{ type: 'collectible', props: { value: 50, sound: 'coin' } }] }); }
    }
    for (let k = 0; k < Math.round(8 * L.scale); k++) {
      const s = spread(ctx, L.radius * 1.4, 5);
      if (s) put(ctx, theme.decor[Math.floor(rng() * theme.decor.length)], s[0], s[1], { name: 'Dekoracja' });
    }
    const len = tourLength(start, chests);
    const par = len / eff + chests.length * 3;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 20)]);
    addRule(ctx.p, { type: 'collectAll' }, win('Znalazłeś wszystkie skarby!'));
    startMessage(ctx.p, INTRO.hunt(chests.length));
    return {
      score: 50 - startSlope * 40 + (chests.length / count) * 50, spawn: start, par, compass: true,
      checks: [check(chests.length === count, `Ukryto ${chests.length} z ${count} skarbów, co najmniej 12 m od siebie.`)],
      notes: [`Trasa po skarbach (do najbliższego): ${round(len, 0)} m, idealny czas około ${Math.round(par)} s, limit ${Math.round(par * D.slackFactor + 20)} s. Strzałka kompasu wskazuje najbliższy skarb.`]
    };
  }
};
