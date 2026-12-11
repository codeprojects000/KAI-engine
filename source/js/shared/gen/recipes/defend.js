// Przetrwaj patrole: strażnicy naprawdę odbierają życie, a ich prędkość jest dobrana do realnej prędkości gracza.
import { put, spread, beginTerrain, hero, playerComp, check, round, addRule, win, startMessage } from '../blocks.js';
import { INTRO } from '../dialogs.js';

export const defendRecipe = {
  id: 'defend', label: 'Przetrwaj patrole', goal: 'Przetrwaj czas, unikając strażników (tracisz życie przy dotknięciu).', terrain: true,
  plan(ctx) {
    const { D, L, eff } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const guardSpeed = Math.min(D.patrolSpeed, round(eff * 0.8, 1));
    hero(ctx, start, [playerComp(D)]);
    let made = 0;
    for (let k = 0; k < D.patrols; k++) {
      const r = D.patrolR;
      const s = spread(ctx, L.radius * 1.1, 10 + r);
      if (!s) continue;
      made++;
      const [cx, cz] = s;
      const pts = [[cx - r, 0, cz - r], [cx + r, 0, cz - r], [cx + r, 0, cz + r], [cx - r, 0, cz + r]];
      put(ctx, ctx.answers.enemy || 'guard', cx, cz, { name: `Strażnik ${k + 1}`, color: '#8a2a2a', components: [{ type: 'npc-path', props: { speed: guardSpeed, loop: true, points: pts } }, { type: 'hazard', props: {} }] });
    }
    // Monety na trasie między strażnikami: nagroda za odwagę.
    for (let k = 0; k < Math.round(6 * L.scale); k++) { const s = spread(ctx, L.radius * 1.1, 5); if (s) put(ctx, 'coin', s[0], s[1], { name: `Moneta ${k + 1}`, color: '#f5c842' }); }
    startMessage(ctx.p, INTRO.defend(D.timer));
    addRule(ctx.p, { type: 'timeout', seconds: D.timer }, win('Przetrwałeś!'));
    return {
      score: 50 - startSlope * 40 + (made / D.patrols) * 50, spawn: start, par: D.timer,
      checks: [
        check(made === D.patrols, `Rozstawiono ${made} z ${D.patrols} patroli, każdy co najmniej ${10 + D.patrolR} m od startu i od siebie.`),
        check(guardSpeed < eff, `Strażnicy idą ${guardSpeed} m/s, a gracz biegnie realnie ${round(eff)} m/s, więc zawsze może uciec.`)
      ],
      notes: [`Czas do przetrwania: ${D.timer} s. Dotknięcie strażnika odbiera życie.`]
    };
  }
};
