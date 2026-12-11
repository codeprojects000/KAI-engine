// Obóz przetrwania: zbierz drewno i zapasy, zanim noc ściągnie zwierzynę; ognisko to bezpieczna baza, a serca leczą.
import { put, spread, beginTerrain, hero, playerComp, timerComp, tourLength, check, round, addRule, win, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const survivalRecipe = {
  id: 'survival', label: 'Obóz przetrwania', goal: 'Zbierz drewno i zapasy do obozu, unikając drapieżników.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    // Obóz: ognisko, dwa namioty, pochodnie i skrzynia na zapasy.
    put(ctx, 'campfire', start[0] + 2.5, start[1], { name: 'Ognisko obozowe' });
    put(ctx, 'campingtent', start[0] - 3, start[1] - 2, { name: 'Namiot 1', color: '#6b8f4e' });
    put(ctx, 'tent', start[0] - 3, start[1] + 3, { name: 'Namiot 2', color: '#a0522d' });
    put(ctx, 'torch', start[0] + 4.5, start[1] + 2, { name: 'Pochodnia' });
    put(ctx, 'torch', start[0] + 4.5, start[1] - 2, { name: 'Pochodnia' });
    const n = Math.round((D.chests + 3) * L.scale), items = [];
    const kinds = [['log', 'Drewno', '#8a5a2b'], ['berrybush', 'Jagody', '#b0304a'], ['sacks', 'Zapasy', '#c8a56a'], ['logpile', 'Chrust', '#7a4f2c']];
    for (let k = 0; k < n; k++) {
      const s = spread(ctx, L.radius * 1.3, 8);
      if (!s) continue;
      const [type, name, color] = kinds[k % kinds.length];
      items.push(s); put(ctx, type, s[0], s[1], { name: `${name} ${Math.floor(k / kinds.length) + 1}`, color, components: [{ type: 'collectible', props: { value: 15, sound: 'coin' } }] });
    }
    // Drapieżniki krążą wokół zapasów i gonią tylko z bliska, żeby można było się wymknąć.
    const chaseSpeed = round(eff * D.chase, 1), wolves = D.chasers + 1;
    let made = 0;
    for (let k = 0; k < wolves; k++) {
      const s = spread(ctx, L.radius * 1.2, 16, start[0], start[1]);
      if (!s) continue;
      made++;
      put(ctx, ctx.answers.enemy && ctx.answers.enemy !== 'guard' ? ctx.answers.enemy : 'zombie', s[0], s[1], { name: `Drapieżnik ${made}`, color: '#5a2a2a', components: [{ type: 'chaser', props: { speed: chaseSpeed, range: 17 } }] });
    }
    for (let k = 0; k < 2; k++) { const s = spread(ctx, L.radius * 1.1, 9); if (s) put(ctx, 'heart', s[0], s[1], { name: 'Serce', color: '#ff4d6d', components: [{ type: 'powerup', props: { kind: 'life' } }] }); }
    for (let k = 0; k < Math.round(12 * L.scale); k++) { const s = spread(ctx, L.radius * 1.3, 4); if (s) put(ctx, theme.decor[Math.floor(rng() * theme.decor.length)], s[0], s[1], { name: 'Dekoracja' }); }
    const len = tourLength(start, items), par = len / eff + items.length * 2.5;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 30)]);
    addRule(ctx.p, { type: 'collectAll' }, win('Obóz zaopatrzony! Ognisko płonie do rana.'));
    startMessage(ctx.p, INTRO.survival(items.length));
    return {
      score: 50 - startSlope * 40 + (items.length / n) * 40 + (made === wolves ? 10 : 0), spawn: start, par, compass: true,
      checks: [check(items.length === n, `Rozłożono ${items.length} z ${n} zapasów daleko od siebie.`), check(chaseSpeed < eff, `Drapieżniki biegną ${chaseSpeed} m/s, gracz realnie ${round(eff)} m/s: można uciec.`)],
      notes: [`Obóz ma ognisko, dwa namioty i pochodnie. ${made} drapieżników goni z bliska (zasięg 17 m), dwa serca leczą.`]
    };
  }
};
