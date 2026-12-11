// Arena fal: ogrodzona arena, wrogowie wchodzą falami (kolejna fala dopiero po pokonaniu poprzedniej), serca leczą między falami.
import { put, beginTerrain, hero, playerComp, check, round, addRule, startMessage, win, groundY } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

const COLORS = ['#8a2a2a', '#2a5a8a', '#6a3a8a', '#8a6a1f', '#1f6a4a'];

export const arenaRecipe = {
  id: 'arena', label: 'Arena fal', goal: 'Pokonaj wszystkie fale wrogów na arenie, skacząc im na głowy.', terrain: true,
  blocked: ['guards', 'coins', 'decor', 'village', 'cars', 'quest', 'hazards'],
  plan(ctx) {
    const { D, eff, jm } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const R = 16, segs = 18, chord = 2 * R * Math.sin(Math.PI / segs) + 0.4;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2, x = start[0] + Math.cos(a) * R, z = start[1] + Math.sin(a) * R;
      ctx.p.objects.push(createObject('box', { name: `Mur areny ${k + 1}`, position: [round(x), round(groundY(ctx, x, z) - 0.3), round(z)], rotation: [0, round(-(a * 180 / Math.PI + 90), 1), 0], scale: [round(chord), 3.2, 0.9], color: ctx.theme.wall, physics: { enabled: true, dynamic: false, mass: 1, friction: 0.5, restitution: 0 } }));
      if (k % 3 === 0) put(ctx, 'torch', start[0] + Math.cos(a) * (R - 1.2), start[1] + Math.sin(a) * (R - 1.2), { name: 'Pochodnia areny' });
    }
    ctx.placed.push(...Array.from({ length: segs }, (_, k) => [start[0] + Math.cos(k / segs * 6.283) * R, start[1] + Math.sin(k / segs * 6.283) * R]));
    hero(ctx, start, [playerComp(D)]);
    const waves = 2 + ['easy', 'normal', 'hard'].indexOf(ctx.answers.difficulty) + 1;
    const speed = round(eff * D.chase * 0.75, 1), enemy = ctx.answers.enemy || 'guard';
    const foes = [];
    for (let w = 0; w < waves; w++) {
      const a = (w / waves) * Math.PI * 2 + 0.7, d = 9 + (w % 2) * 2;
      const hp = 1 + (w >= 2 ? 1 : 0), sc = 1 + w * 0.08;
      const foe = put(ctx, enemy, start[0] + Math.cos(a) * d, start[1] + Math.sin(a) * d, { name: `Wróg fali ${w + 1}`, color: COLORS[w % COLORS.length], scale: [sc, sc, sc], visible: w === 0,
        components: [{ type: 'chaser', props: { speed: round(speed * (1 + w * 0.06), 1), range: 40 } }, { type: 'stompable', props: { hp, name: `Wróg ${w + 1}` } }] });
      foes.push(foe);
    }
    for (let k = 0; k < 2; k++) put(ctx, 'heart', start[0] + Math.cos(k * 3.1 + 1) * 5, start[1] + Math.sin(k * 3.1 + 1) * 5, { name: 'Serce', color: '#ff4d6d', components: [{ type: 'powerup', props: { kind: 'life' } }] });
    for (let k = 0; k < 6; k++) put(ctx, 'coin', start[0] + Math.cos(k + 0.5) * 7.5, start[1] + Math.sin(k + 0.5) * 7.5, { name: `Moneta ${k + 1}`, color: '#f5c842' });
    foes.forEach((f, i) => {
      const last = i === foes.length - 1;
      addRule(ctx.p, { type: 'defeat', target: f.id }, last ? win('Arena zdobyta! Wszystkie fale pokonane.') : [{ type: 'message', text: `Fala ${i + 2} wchodzi na arenę!`, seconds: 2.5 }, { type: 'show', target: foes[i + 1].id }, { type: 'sound', target: 'powerup' }]);
    });
    startMessage(ctx.p, INTRO.arena(waves));
    const need = 1.84 * 1.32 - 1.1;
    return {
      score: 55 - startSlope * 40 + (jm.height >= need + 0.2 ? 40 : -60), spawn: start, par: waves * 14,
      checks: [check(jm.height >= need + 0.2, `Skok gracza (${round(jm.height)} m) sięga głów wrogów, zapas ${Math.round((jm.height - need) * 100)} cm.`), check(speed < eff, `Wrogowie biegną ${speed} m/s, gracz realnie ${round(eff)} m/s.`)],
      notes: [`Arena o promieniu ${R} m, ${waves} fal. Kolejny wróg pojawia się po pokonaniu poprzedniego, dwa serca leczą.`]
    };
  }
};
