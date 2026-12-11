// Świątynia relikwii: relikwie strzeżone przez wirujące belki; filary, pochodnie i obeliski budują nastrój.
import { put, spread, beginTerrain, hero, playerComp, timerComp, tourLength, check, round, addRule, win, startMessage } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

export const relicRecipe = {
  id: 'relic', label: 'Świątynia relikwii', goal: 'Zabierz relikwie, przeskakując nad wirującymi belkami.', terrain: true,
  plan(ctx) {
    const { D, L, eff, jm, theme } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    put(ctx, 'archway', start[0] + 3, start[1], { name: 'Brama świątyni' });
    const n = 3 + ['easy', 'normal', 'hard'].indexOf(ctx.answers.difficulty) + 1, relics = [];
    const speed = round(1.1 + 0.3 * ['easy', 'normal', 'hard'].indexOf(ctx.answers.difficulty), 2);
    for (let k = 0; k < n; k++) {
      const s = spread(ctx, L.radius * 1.3, 11);
      if (!s) continue;
      relics.push(s);
      const rel = put(ctx, ['crown', 'gem', 'trophy', 'goldbar', 'magicorb'][k % 5], s[0], s[1], { name: `Relikwia ${k + 1}`, color: '#f5c842', components: [{ type: 'collectible', props: { value: 80, sound: 'coin' } }] });
      const y = rel.position[1];
      // Belka wiruje tuż nad podłożem: trzeba ją przeskoczyć (wysokość 0,35 m, a skok gracza sięga wyżej).
      ctx.p.objects.push(createObject('box', { name: `Belka strażnicza ${k + 1}`, position: [s[0], round(y + 0.25), s[1]], scale: [4.2, 0.35, 0.35], color: '#ff6b3d', components: [{ type: 'spinner', props: { length: 4.2, speed, phase: k * 0.8 } }] }));
      put(ctx, 'pillar', s[0] + 3, s[1] + 3, { name: 'Filar' }); put(ctx, 'pillar', s[0] - 3, s[1] - 3, { name: 'Filar' });
      put(ctx, 'torch', s[0] + 3, s[1] - 3, { name: 'Pochodnia' });
    }
    for (let k = 0; k < Math.round(5 * L.scale); k++) { const s = spread(ctx, L.radius * 1.3, 6); if (s) put(ctx, ['obelisk', 'totem', 'statue', 'pyramid'][k % 4], s[0], s[1], { name: 'Ruina' }); }
    for (let k = 0; k < Math.round(7 * L.scale); k++) { const s = spread(ctx, L.radius * 1.3, 4); if (s) put(ctx, theme.decor[k % theme.decor.length], s[0], s[1], { name: 'Dekoracja' }); }
    for (let k = 0; k < Math.round(3 * L.scale); k++) { const s = spread(ctx, L.radius * 1.2, 8); if (s) put(ctx, 'heart', s[0], s[1], { name: 'Serce', color: '#ff4d6d', components: [{ type: 'powerup', props: { kind: 'life' } }] }); }
    const len = tourLength(start, relics), par = len / eff + relics.length * 4;
    hero(ctx, start, [playerComp(D), timerComp(par * D.slackFactor + 25)]);
    addRule(ctx.p, { type: 'collectAll' }, win('Wszystkie relikwie w twoich rękach!'));
    startMessage(ctx.p, INTRO.relic(relics.length));
    return {
      score: 50 - startSlope * 40 + (relics.length / n * 40) + (jm.height > 0.6 ? 10 : -50), spawn: start, par, compass: true,
      checks: [check(relics.length >= 3, `Ukryto ${relics.length} relikwii (z ${n} planowanych), każda pod wirującą belką.`), check(jm.height > 0.6, `Skok gracza (${round(jm.height)} m) przenosi nad belką (0,6 m).`)],
      notes: [`Belki obracają się z prędkością ${speed} rad/s tuż nad ziemią. Trasa ok. ${round(len, 0)} m.`]
    };
  }
};
