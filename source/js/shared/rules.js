// Silnik reguł "gdy → wtedy" (wizualna logika zdarzeń). Bez three.js.
// Reguła: { id, when: { type, target?, seconds? }, actions: [{ type, target?, value?, text?, seconds? }] }
// Każda reguła wykonuje się najwyżej raz w trakcie jednej rozgrywki.

export const TRIGGER_TYPES = ['start', 'touch', 'collectAll', 'timeout', 'collect', 'defeat'];
export const ACTION_TYPES = ['score', 'message', 'sound', 'hide', 'show', 'door', 'teleport', 'win', 'lose'];
const TARGET_TRIGGERS = ['touch', 'collect', 'defeat'];

export function matchesTrigger(when, event) {
  if (!when || !event) return false;
  switch (when.type) {
    case 'start': return event.type === 'start';
    case 'touch': return event.type === 'touch' && event.target === when.target;
    case 'collect': return event.type === 'collect' && event.target === when.target;
    case 'defeat': return event.type === 'defeat' && event.target === when.target;
    case 'collectAll': return event.type === 'collectAll';
    case 'timeout': return event.type === 'time' && event.elapsed >= (Number(when.seconds) || 0);
    default: return false;
  }
}

export class RuleEngine {
  // ctx: { score(v), message(text, seconds), sound(target), hide(id), show(id), door(id), teleport(id), win(), lose(text)? }
  constructor(rules, ctx, onWarn = () => {}) {
    this.rules = rules || [];
    this.ctx = ctx;
    this.done = new Set();
    this.onWarn = onWarn;
  }

  emit(event) {
    for (const rule of this.rules) {
      if (this.done.has(rule.id)) continue;
      if (!matchesTrigger(rule.when, event)) continue;
      this.done.add(rule.id);
      for (const action of rule.actions || []) this.run(action);
    }
  }

  run(action) {
    const c = this.ctx;
    switch (action.type) {
      case 'score': return c.score(Number(action.value) || 0);
      case 'message': return c.message(action.text || '', Number(action.seconds) || 2.5);
      case 'sound': return c.sound(action.target || 'coin');
      case 'hide': return c.hide(action.target);
      case 'show': return c.show(action.target);
      case 'door': return c.door(action.target);
      case 'teleport': return c.teleport(action.target);
      case 'win': return c.win();
      case 'lose': return c.lose ? c.lose(action.text || '') : undefined;
      default: this.onWarn(`Nieznana akcja: ${action.type}`);
    }
  }
}

// Sprawdza poprawność reguł (np. po imporcie). Zwraca listę komunikatów.
export function validateRules(rules, objectIds) {
  const problems = [];
  (rules || []).forEach((r, i) => {
    if (!TRIGGER_TYPES.includes(r.when?.type)) problems.push(`Reguła ${i + 1}: nieznany wyzwalacz.`);
    if (TARGET_TRIGGERS.includes(r.when?.type) && !objectIds.has(r.when.target)) problems.push(`Reguła ${i + 1}: obiekt wyzwalacza nie istnieje.`);
    (r.actions || []).forEach(a => {
      if (!ACTION_TYPES.includes(a.type)) problems.push(`Reguła ${i + 1}: nieznana akcja ${a.type}.`);
      if (['hide', 'show', 'door', 'teleport'].includes(a.type) && !objectIds.has(a.target)) {
        problems.push(`Reguła ${i + 1}: akcja ${a.type} wskazuje nieistniejący obiekt.`);
      }
    });
  });
  return problems;
}
