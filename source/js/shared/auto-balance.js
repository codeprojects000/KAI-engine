// Automatyczny balans 1.13: Kai puszcza bota na kilku wariantach ustawień i dobiera limit czasu oraz tempo rywali.
import { playtest } from './gen/bot.js';

const compOf = (o, t) => (o.components || []).find(c => c.type === t);

// Zwraca { ok, changes:[opis], before:{...}, after:{...}, apply(project) } – nie zmienia projektu, dopóki nie wywołasz apply.
export function autoBalance(project) {
  const base = playtest(project);
  const T = base.time || 0;
  const changes = [], edits = [];
  const timers = project.objects.filter(o => compOf(o, 'timer'));
  const rivals = project.objects.filter(o => compOf(o, 'rival') && compOf(o, 'npc-path'));
  const before = { botOk: !!base.ok, botTime: Math.round(T), limit: timers.length ? Math.max(...timers.map(o => compOf(o, 'timer').props.limit || 0)) : 0 };
  // 1) limit czasu: wybieramy wariant, w którym człowiek (≈1,7× wolniejszy od bota) ma ~15% zapasu
  if (timers.length && T > 0) {
    const cur = before.limit;
    const variants = [0.6, 0.8, 1, 1.25, 1.6, 2.2].map(m => ({ m, limit: Math.max(15, Math.round(cur * m / 5) * 5) }));
    const want = T * 1.7 * 1.15;
    variants.sort((a, b) => Math.abs(a.limit - want) - Math.abs(b.limit - want));
    const pick = variants[0];
    if (Math.abs(pick.limit - cur) >= 5) { edits.push(p => { for (const o of p.objects) { const c = compOf(o, 'timer'); if (c) c.props.limit = pick.limit; } }); changes.push(`limit czasu ${cur} s → ${pick.limit} s (bot: ${Math.round(T)} s)`); }
  }
  // 2) rywale: gracz ma wygrywać z ~25% zapasu, ale nie bez wysiłku
  if (rivals.length && T > 0) {
    const pts = (compOf(rivals[0], 'npc-path').props.points || []);
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]);
    const cur = compOf(rivals[0], 'npc-path').props.speed || 8;
    const targetT = T * 1.45; // rywal dojeżdża, gdy człowiek ma jeszcze szansę
    const sp = Math.max(3, Math.min(40, Math.round(len / targetT * 10) / 10));
    if (len > 0 && Math.abs(sp - cur) / cur > 0.08) { edits.push(p => { for (const o of p.objects) { const c = compOf(o, 'npc-path'); if (c && compOf(o, 'rival')) c.props.speed = sp; } }); changes.push(`tempo rywali ${cur} → ${sp} m/s`); }
  }
  // 3) przeciwnicy i monety: tylko raport (liczby), bez zmian, gdy bot przechodzi
  const enemies = project.objects.filter(o => compOf(o, 'chaser') || compOf(o, 'patrol')).length;
  const coins = project.objects.filter(o => o.type === 'coin' || compOf(o, 'collectible')).length;
  if (!base.ok && !rivals.length && enemies > 4) { edits.push(p => { const st = p.settings.game; st.enemySpeedMul = Math.max(0.6, (st.enemySpeedMul || 1) * 0.85); }); changes.push('przeciwnicy o 15% wolniejsi (bot nie przeszedł gry)'); }
  if (coins < 6 && !rivals.length) changes.push(`mało monet (${coins}) – dodaj ich więcej w doradcy`);
  return { ok: true, changes, before: { ...before, enemies, coins }, bot: base, apply(p) { for (const f of edits) f(p); return changes.length; } };
}
