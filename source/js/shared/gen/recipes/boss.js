// Walka z bossem: arena z ogrodzeniem, boss goni gracza i przyspiesza z każdym trafieniem. Pokonuje się go skokiem na głowę.
import { put, beginTerrain, hero, playerComp, check, round, addRule, win, startMessage, groundY } from '../blocks.js';
import { createObject } from '../../project.js';
import { INTRO } from '../dialogs.js';

const BOSS_SCALE = 1.3, GUARD_TOP = 1.84;   // wysokość modelu „guard” bez skali

export const bossRecipe = {
  id: 'boss', label: 'Walka z bossem', goal: 'Pokonaj bossa: skocz mu na głowę, zanim straci cię z oczu.', terrain: true,
  blocked: ['guards', 'coins', 'decor', 'village', 'cars', 'quest', 'hazards'],   // arena jest ogrodzona, reszta świata byłaby nieosiągalna
  plan(ctx) {
    const { D, eff, jm, rng } = ctx;
    const { start, startSlope } = beginTerrain(ctx);
    const R = 14, segs = 16;
    const chord = 2 * R * Math.sin(Math.PI / segs) + 0.4;
    for (let k = 0; k < segs; k++) {
      const a = (k / segs) * Math.PI * 2;
      const x = start[0] + Math.cos(a) * R, z = start[1] + Math.sin(a) * R;
      ctx.p.objects.push(createObject('box', { name: `Ogrodzenie ${k + 1}`, position: [round(x), round(groundY(ctx, x, z) - 0.3), round(z)], rotation: [0, round(-(a * 180 / Math.PI + 90), 1), 0],
        scale: [round(chord), 3, 0.8], color: ctx.theme.wall, physics: { enabled: true, dynamic: false, mass: 1, friction: 0.5, restitution: 0 } }));
    }
    ctx.placed.push(...Array.from({ length: segs }, (_, k) => [start[0] + Math.cos(k / segs * 6.283) * R, start[1] + Math.sin(k / segs * 6.283) * R]), ...Array.from({ length: 8 }, (_, k) => [start[0] + Math.cos(k / 8 * 6.283) * 7, start[1] + Math.sin(k / 8 * 6.283) * 7]));
    hero(ctx, start, [playerComp(D)]);
    const bossSpeed = round(eff * D.chase * 0.8, 1);
    const bx = start[0] + 8, bz = start[1];
    const boss = put(ctx, ctx.answers.enemy || 'guard', bx, bz, { name: 'Boss', color: '#8a1f1f', scale: [BOSS_SCALE, BOSS_SCALE, BOSS_SCALE],
      components: [{ type: 'chaser', props: { speed: bossSpeed, range: 40 } }, { type: 'stompable', props: { hp: D.boss, name: 'Boss' } }] });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + rng() * 0.5, d = 5 + rng() * 5;
      put(ctx, 'coin', start[0] + Math.cos(a) * d, start[1] + Math.sin(a) * d, { name: `Moneta ${k + 1}`, color: '#f5c842' });
    }
    addRule(ctx.p, { type: 'defeat', target: boss.id }, win('Pokonałeś bossa!'));
    startMessage(ctx.p, INTRO.boss(D.boss));
    const top = GUARD_TOP * BOSS_SCALE, need = top - 1.1;
    return {
      score: 55 - startSlope * 40 + (jm.height >= need + 0.2 ? 40 : -60), spawn: start, par: D.boss * 8,
      checks: [
        check(jm.height >= need + 0.2, `Skok gracza (${round(jm.height)} m) sięga strefy głowy bossa od ${round(need)} m, z zapasem ${Math.round((jm.height - need) * 100)} cm.`),
        check(bossSpeed < eff, `Boss biegnie ${bossSpeed} m/s (do ${round(bossSpeed * 1.4, 1)} m/s po trafieniach), gracz realnie ${round(eff)} m/s.`)
      ],
      notes: [`Arena o promieniu ${R} m z ogrodzeniem, boss ma ${D.boss} punktów życia, każdy skok na głowę odbiera jeden.`]
    };
  }
};
