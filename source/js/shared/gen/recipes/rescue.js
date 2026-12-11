// Misja ratunkowa: uwolnij uwięzionych (każdy otoczony kolcami), potem dobiegnij do portalu ewakuacyjnego.
import { put, spread, okSpot, beginTerrain, hero, playerComp, timerComp, check, round, addRule, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const rescueRecipe = {
  id: 'rescue', label: 'Misja ratunkowa', goal: 'Uratuj wszystkich uwięzionych i uciekaj portalem.', terrain: true,
  plan(ctx) {
    const { D, L, eff, theme, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const n = 2 + ['easy', 'normal', 'hard'].indexOf(ctx.answers.difficulty) + 1, saved = [];
    for (let k = 0; k < n; k++) {
      const s = spread(ctx, L.radius * 1.3, 16);
      if (!s) continue;
      saved.push(s);
      put(ctx, ['kid', 'farmer', 'doctor', 'scientist'][k % 4], s[0], s[1], { name: `Uwięziony ${k + 1}`, components: [{ type: 'collectible', props: { value: 60, sound: 'coin' } }] });
      // Pierścień z czterech kolców z odstępami: wejście od strony skoku.
      for (let j = 0; j < 4; j++) { const a = j * Math.PI / 2 + Math.PI / 4; put(ctx, 'spikes', s[0] + Math.cos(a) * 2.6, s[1] + Math.sin(a) * 2.6, { name: 'Pułapka', components: [{ type: 'hazard', props: {} }] }); }
      put(ctx, 'torch', s[0] + 3.4, s[1], { name: 'Pochodnia' });
    }
    const chaseSpeed = round(eff * D.chase * 0.85, 1);
    for (let k = 0; k < D.chasers; k++) { const s = spread(ctx, L.radius * 1.2, 16); if (s) put(ctx, ctx.answers.enemy || 'guard', s[0], s[1], { name: `Strażnik więzienny ${k + 1}`, color: '#7a2222', components: [{ type: 'chaser', props: { speed: chaseSpeed, range: 20 } }] }); }
    for (let k = 0; k < Math.round(10 * L.scale); k++) { const s = spread(ctx, L.radius * 1.3, 4); if (s) put(ctx, theme.decor[Math.floor(rng() * theme.decor.length)], s[0], s[1], { name: 'Dekoracja' }); }
    const mid = [Math.round(start[0] + (saved[0]?.[0] ?? 10) * 0.5), Math.round(start[1] + (saved[0]?.[1] ?? 0) * 0.5)];
    if (okSpot(ctx, mid[0], mid[1])) put(ctx, 'checkpoint', mid[0], mid[1], { name: 'Punkt kontrolny', components: [{ type: 'checkpoint', props: {} }] });
    const portal = put(ctx, 'portal', start[0] - 4, start[1], { name: 'Portal ewakuacyjny', color: '#7a6bff', visible: false, components: [{ type: 'goal', props: { message: 'Wszyscy uratowani!' } }] });
    const len = [start, ...saved].reduce((s, p, i, a) => s + (i ? Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) : 0), 0) + Math.hypot((saved.at(-1)?.[0] ?? 0) - start[0], (saved.at(-1)?.[1] ?? 0) - start[1]);
    const par = len / eff + saved.length * 4;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 25)]);
    addRule(ctx.p, { type: 'collectAll' }, [{ type: 'message', text: 'Wszyscy wolni! Biegnij do portalu przy obozie.', seconds: 3 }, { type: 'show', target: portal.id }]);
    startMessage(ctx.p, INTRO.rescue(saved.length));
    return {
      score: 50 - startSlope * 40 + (saved.length === n ? 40 : 0), spawn: start, par, compass: true,
      checks: [check(saved.length === n, `Uwięziono ${saved.length} z ${n} osób, każda w kręgu kolców.`), check(chaseSpeed < eff, `Strażnicy biegną ${chaseSpeed} m/s, gracz realnie ${round(eff)} m/s.`)],
      notes: [`Każdy więzień jest za pierścieniem kolców (szczeliny po przekątnych), trasa ok. ${round(len, 0)} m. Portal pojawia się po uwolnieniu wszystkich.`]
    };
  }
};
