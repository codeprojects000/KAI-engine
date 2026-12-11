// Małe funkcje pomocnicze bez three.js: licznik w grze i przyciąganie do terenu przy przesuwaniu.

// Tekst licznika zbieranych przedmiotów w HUD. Pusty, gdy w grze nie ma nic do zebrania.
export function progressLabel(collected, total) {
  if (!total) return '';
  return collected >= total ? `Monety ${total}/${total} ✓` : `Monety ${collected}/${total}`;
}

// Nowa wysokość obiektu: dolna krawędź ląduje na wysokości terenu pod jego środkiem.
// Brak terenu (null) zostawia obiekt tam, gdzie jest.
export function snapY(groundY, currentY, bottomY) {
  if (!Number.isFinite(groundY)) return currentY;
  return currentY + groundY - bottomY;
}

// Pusty świat do startu od zera: bez obiektów i reguł, z domyślnym terenem.
export function zeroWorldProject(project) {
  return { ...project, objects: [], rules: [], name: project.name };
}
