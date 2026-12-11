// 1.23: Galeria gotowych gier. Każda to pomysł z kreatora z ustalonym ziarnem, więc zawsze wychodzi ta sama, sprawdzona gra.
import { IDEAS, DEFAULT_ANSWERS, buildPlan } from './planner.js';

export const GALLERY = [
  { id: 'dino-hunt', seed: 4101, blurb: 'Dżungla, dinozaury i skarby do znalezienia' },
  { id: 'camp-night', seed: 4102, blurb: 'Przetrwaj noc przy ognisku' },
  { id: 'arena-fury', seed: 4103, blurb: 'Fale wrogów na arenie' },
  { id: 'city-courier', seed: 4104, blurb: 'Kurier w mieście, wyścig z czasem' },
  { id: 'spy-night', seed: 4105, blurb: 'Skradanka: unikaj latarni strażników' },
  { id: 'lost-temple', seed: 4106, blurb: 'Relikwie, wirujące belki i ruiny' },
  { id: 'zombie', seed: 4107, blurb: 'Obrona bazy przed zombie' },
  { id: 'pirates', seed: 4108, blurb: 'Wyspa, piraci i skrzynie' },
  { id: 'village', seed: 4109, blurb: 'Spokojna wioska pełna rozmów i zadań' },
  { id: 'phonk-race', seed: 4110, blurb: 'Nocny wyścig w mieście' }
].map(g => ({ ...g, idea: IDEAS.find(i => i.id === g.id) })).filter(g => g.idea);

export function galleryTitle(g) { return g.idea.label; }

export function buildGalleryGame(id) {
  const g = GALLERY.find(x => x.id === id);
  if (!g) throw new Error('Nie ma takiej gry w galerii.');
  const answers = { ...DEFAULT_ANSWERS, extras: [], bonuses: [], ...g.idea.answers };
  return buildPlan(answers, g.seed).project;
}
