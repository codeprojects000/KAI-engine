// Generuje grę z wiersza poleceń, bez edytora: dobre do strojenia generatora i do tworzenia gier z listy.
// Użycie:
//   node tools/make-game.mjs <rodzaj> [trudnosc] [ziarno] [dlugosc] [motyw] [poziomy] [dodatki] [plik.json]
// Rodzaje: collect race house defend parkour maze hunt escape boss. Trudność: easy normal hard. Długość: short medium long.
// Motywy: meadow forest desert winter city. Poziomy: 1, 3 lub 5. Dodatki po przecinku (np. quest,hazards,moving) albo "-".
// Przykład: node tools/make-game.mjs parkour hard 7 medium forest 3 hazards,moving parkour.json
// Plik można wczytać w edytorze przyciskiem „Wczytaj projekt”.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { buildPlan, KINDS } = await import(pathToFileURL(join(root, 'js/shared/planner.js')).href);

const [kind = 'collect', difficulty = 'normal', seed = '1', length = 'medium', theme = 'meadow', levels = '1', extras = '-', out] = process.argv.slice(2);
if (!KINDS.some(k => k.id === kind)) {
  console.error(`Nieznany rodzaj gry "${kind}". Dostępne: ${KINDS.map(k => k.id).join(', ')}`);
  process.exit(1);
}
const answers = { kind, difficulty, length, theme, levels: Number(levels), extras: extras === '-' ? [] : extras.split(',').filter(Boolean) };
const { project, summary } = buildPlan(answers, Number(seed));

console.log(`${summary.title}`);
console.log(`Cel: ${summary.goal}`);
console.log(`Trudność: ${summary.difficulty}, długość: ${summary.length}, motyw: ${summary.theme}, życia: ${summary.lives || 'bez limitu'}, idealny czas: ${summary.par} s`);
const ph = summary.physics;
console.log(`Fizyka: skok ${ph.jumpHeight} m (${ph.jumpSpeed} m/s, ${ph.airTime} s w powietrzu, zasięg ${ph.reach} m), bieg ${ph.runSpeed} m/s (ustawiony ${ph.speed})`);
summary.checks.forEach(c => console.log(`${c.ok ? '  ✓' : '  ✗'} ${c.text}`));
summary.notes.forEach(n => console.log(`  · ${n}`));
if (summary.levels.length > 1) summary.levels.forEach(l => console.log(`  Poziom: ${l.title} – ${l.difficulty}, idealny czas ${l.par} s`));
console.log(`Obiektów: ${project.objects.length}, reguł: ${project.rules.length}, wariantów ocenionych: ${summary.variants}, ocena ${summary.score}`);
if (out) { writeFileSync(out, JSON.stringify(project)); console.log(`Zapisano: ${out}`); }
process.exit(summary.checks.every(c => c.ok) ? 0 : 2);
