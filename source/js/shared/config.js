// Stałe wspólne dla edytora i runtime (bez three.js).
import { PROP_TYPES, ANIMAL_IDS } from './props-list.js';

export const ENGINE_NAME = 'KAI Game Engine';
export const ENGINE_VERSION = '1.23';
export const THREE_VERSION = '0.160.0';

// Grawitacja dobrana tak, by skok (prędkość 7 m/s) dawał ok. 1,75 m wysokości i ~1 s w powietrzu.
export const GRAVITY = -14;

export const OBJECT_TYPES = {
  box:        { label: 'Sześcian', group: 'Bryły' },
  sphere:     { label: 'Kula', group: 'Bryły' },
  cylinder:   { label: 'Walec', group: 'Bryły' },
  cone:       { label: 'Stożek', group: 'Bryły' },
  plane:      { label: 'Płaszczyzna', group: 'Bryły' },
  group:      { label: 'Grupa (pusty węzeł)', group: 'Struktura' },
  house:      { label: 'Dom', group: 'Miasto' },
  tower:      { label: 'Wieżowiec', group: 'Miasto' },
  road:       { label: 'Droga (odcinek)', group: 'Miasto' },
  route:      { label: 'Trasa (wstęga drogi)', group: 'Miasto' },
  bridge:     { label: 'Most', group: 'Miasto' },
  lamp:       { label: 'Latarnia uliczna', group: 'Miasto' },
  tree:       { label: 'Drzewo', group: 'Natura' },
  bush:       { label: 'Krzew', group: 'Natura' },
  rock:       { label: 'Skała', group: 'Natura' },
  forest:     { label: 'Las (instancing)', group: 'Natura' },
  water:      { label: 'Woda (animowana)', group: 'Natura' },
  car:        { label: 'Samochód', group: 'Pojazdy' },
  person:     { label: 'Postać', group: 'Postacie' },
  coin:       { label: 'Moneta', group: 'Gra' },
  spikes:     { label: 'Kolce (pułapka)', group: 'Gra' },
  lava:       { label: 'Lawa (pułapka)', group: 'Gra' },
  spawn:      { label: 'Start gracza', group: 'Gra' },
  goal:       { label: 'Meta', group: 'Gra' },
  checkpoint: { label: 'Punkt kontrolny', group: 'Gra' },
  door:       { label: 'Drzwi', group: 'Gra' },
  teleport:   { label: 'Teleport', group: 'Gra' },
  crate:      { label: 'Skrzynia', group: 'Rekwizyty' },
  barrel:     { label: 'Beczka', group: 'Rekwizyty' },
  bench:      { label: 'Ławka', group: 'Rekwizyty' },
  fence:      { label: 'Płot (3 m)', group: 'Rekwizyty' },
  sign:       { label: 'Znak / tablica', group: 'Rekwizyty' },
  pine:       { label: 'Choinka', group: 'Natura' },
  chest:      { label: 'Skarb (skrzynia ze złotem)', group: 'Rekwizyty' },
  tent:       { label: 'Namiot', group: 'Rekwizyty' },
  campfire:   { label: 'Ognisko', group: 'Natura' },
  mushroom:   { label: 'Grzyb', group: 'Natura' },
  flower:     { label: 'Kwiaty', group: 'Natura' },
  fountain:   { label: 'Fontanna', group: 'Miasto' },
  statue:     { label: 'Posąg', group: 'Miasto' },
  stairs:     { label: 'Schody', group: 'Miasto' },
  ramp:       { label: 'Rampa (zjazd)', group: 'Miasto' },
  well:        { label: 'Studnia', group: 'Miasto' },
  palm:        { label: 'Palma', group: 'Natura' },
  cactus:      { label: 'Kaktus', group: 'Natura' },
  snowman:     { label: 'Bałwan', group: 'Natura' },
  lighthouse:  { label: 'Latarnia morska', group: 'Miasto' },
  castle:      { label: 'Zamek (cztery wieże)', group: 'Miasto' },
  gate:        { label: 'Brama', group: 'Miasto' },
  crystal:     { label: 'Kryształ (świecący)', group: 'Natura' },
  boat:        { label: 'Łódka', group: 'Pojazdy' },
  hay:         { label: 'Stóg siana', group: 'Natura' },
  wall:       { label: 'Mur obronny', group: 'Miasto' },
  kid:         { label: 'Dziecko', group: 'Postacie' },
  guard:       { label: 'Strażnik', group: 'Postacie' },
  robot:       { label: 'Robot', group: 'Postacie' },
  wizard:      { label: 'Czarodziej', group: 'Postacie' },
  farmer:      { label: 'Rolnik', group: 'Postacie' },
  sportcar:    { label: 'Sportowe auto', group: 'Pojazdy' },
  truck:       { label: 'Ciężarówka', group: 'Pojazdy' },
  taxi:        { label: 'Taksówka', group: 'Pojazdy' },
  police:      { label: 'Radiowóz', group: 'Pojazdy' },
  bus:         { label: 'Autobus', group: 'Pojazdy' },
  bike:        { label: 'Rower', group: 'Pojazdy' },
  windmill:    { label: 'Wiatrak', group: 'Miasto' },
  hut:         { label: 'Chatka', group: 'Miasto' },
  shop:        { label: 'Sklep', group: 'Miasto' },
  school:      { label: 'Szkoła', group: 'Miasto' },
  farm:        { label: 'Stodoła z silosem', group: 'Miasto' },
  signpost:    { label: 'Drogowskaz', group: 'Miasto' },
  gazebo:      { label: 'Altanka', group: 'Miasto' },
  pillar:      { label: 'Słup kamienny', group: 'Miasto' },
  bins:        { label: 'Kosz na śmieci', group: 'Rekwizyty' },
  mailbox:     { label: 'Skrzynka pocztowa', group: 'Rekwizyty' },
  balloon:     { label: 'Balon', group: 'Rekwizyty' },
  hedge:       { label: 'Żywopłot', group: 'Natura' },
  flowerbed:   { label: 'Rabata kwiatowa', group: 'Natura' },
  oak:         { label: 'Dąb', group: 'Natura' },
  birch:       { label: 'Brzoza', group: 'Natura' },
  sunflower:   { label: 'Słonecznik', group: 'Natura' },
  pumpkin:     { label: 'Dynia', group: 'Natura' },
  cloud:       { label: 'Chmura', group: 'Natura' },
  pond:        { label: 'Oczko wodne', group: 'Natura' },
  glb:        { label: 'Model GLB/GLTF', group: 'Import' }
};

for (const [id, p] of Object.entries(PROP_TYPES)) OBJECT_TYPES[id] = { label: p.label, group: p.group };

// Komponenty zachowań. "defaults" to domyślne właściwości.
export const COMPONENTS = {
  'fp-player':     { label: 'Gracz – pierwsza osoba', defaults: { speed: 5.5, jump: 7, eyeHeight: 1.6 } },
  'tp-player':     { label: 'Gracz – trzecia osoba', defaults: { speed: 5.5, jump: 7, distance: 6, height: 2.2 } },
  'npc':           { label: 'Rozmowny mieszkaniec (klawisz G)', defaults: {} },
  'vehicle':       { label: 'Pojazd (sterowanie)', defaults: { maxSpeed: 24, accel: 14, brake: 26, turnRate: 2.2 } },
  'follow-camera': { label: 'Kamera podążająca', defaults: { distance: 7, height: 3 } },
  'npc-path':      { label: 'NPC po trasie', defaults: { speed: 2.5, loop: true, points: [] } },
  'collectible':   { label: 'Zbieranie przedmiotu', defaults: { value: 10, sound: 'coin' } },
  'door':          { label: 'Drzwi (otwieranie)', defaults: { openHeight: 3, speed: 2, open: false } },
  'teleport':      { label: 'Teleport do obiektu', defaults: { target: '' } },
  'checkpoint':    { label: 'Punkt kontrolny', defaults: {} },
  'goal':          { label: 'Warunek zwycięstwa', defaults: { message: 'Wygrałeś!' } },
  'timer':         { label: 'Licznik czasu', defaults: { limit: 0 } },
  'hazard':        { label: 'Zagrożenie (odbiera życie)', defaults: {} },
  'chaser':        { label: 'Goni gracza', defaults: { speed: 2.5, range: 30 } },
  'archetype':     { label: 'Styl walki wroga (shooter / charger / brute)', defaults: { kind: 'charger' } },
  'stompable':     { label: 'Do pokonania skokiem na głowę', defaults: { hp: 3, name: 'Wróg' } },
  'mover':         { label: 'Ruchoma platforma', defaults: { dx: 0, dy: 0, dz: 0, period: 4, phase: 0 } },
  'spinner':       { label: 'Obracająca się belka', defaults: { length: 6, speed: 1.6, phase: 0 } },
  'rival':         { label: 'Rywal w wyścigu', defaults: { goalIndex: 1 } },
  'brain':         { label: 'Inteligencja (zachowanie AI)', defaults: { mode: 'wander', speed: 1.3, radius: 8, range: 9, say: '' } },
  'powerup':       { label: 'Bonus do zebrania', defaults: { kind: 'score', amount: 25, seconds: 8 } },
  'bouncer':       { label: 'Trampolina (wyrzuca w górę)', defaults: { power: 15 } },
  'boost':         { label: 'Przyspieszenie po wejściu', defaults: { factor: 1.8, seconds: 2.5 } }
};

// Komponenty dodawane automatycznie przy tworzeniu obiektu danego typu.
export const TYPE_PRESETS = {
  coin:       [{ type: 'collectible', props: {} }],
  goal:       [{ type: 'goal', props: {} }],
  checkpoint: [{ type: 'checkpoint', props: {} }],
  teleport:   [{ type: 'teleport', props: {} }],
  door:       [{ type: 'door', props: {} }],
  spikes:     [{ type: 'hazard', props: {} }],
  lava:       [{ type: 'hazard', props: {} }],
  key:        [{ type: 'powerup', props: { kind: 'key' } }],
  heart:      [{ type: 'powerup', props: { kind: 'life' } }],
  star:       [{ type: 'powerup', props: { kind: 'score', amount: 25 } }],
  gem:        [{ type: 'powerup', props: { kind: 'score', amount: 60 } }],
  potion:     [{ type: 'powerup', props: { kind: 'speed', seconds: 8 } }],
  jumppad:    [{ type: 'bouncer', props: {} }],
  boostpad:   [{ type: 'boost', props: {} }]
};
for (const id of ANIMAL_IDS) TYPE_PRESETS[id] = [{ type: 'brain', props: { mode: id === 'rabbit' ? 'flee' : 'wander', speed: id === 'chicken' || id === 'duck' ? 0.9 : 1.2, radius: 7, range: 7 } }];

// Akcje reguł zdarzeń (wizualna logika).
export const TRIGGERS = {
  start:      { label: 'Start gry' },
  touch:      { label: 'Gracz dotyka obiektu' },
  collectAll: { label: 'Zebrano wszystkie monety' },
  timeout:    { label: 'Upłynął czas (s)' },
  collect:    { label: 'Gracz zbiera przedmiot' },
  defeat:     { label: 'Gracz pokonuje wroga' }
};

export const ACTIONS = {
  score:   { label: 'Dodaj punkty' },
  message: { label: 'Pokaż komunikat' },
  sound:   { label: 'Odtwórz dźwięk' },
  hide:    { label: 'Ukryj obiekt' },
  show:    { label: 'Pokaż obiekt' },
  door:    { label: 'Otwórz drzwi' },
  teleport:{ label: 'Teleportuj gracza' },
  win:     { label: 'Wygrana' },
  lose:    { label: 'Przegrana' }
};

// Paleta materiałów do malowania terenu (indeks zapisany w projekcie).
// 255 = automatyczny kolor zależny od wysokości i nachylenia.
export const PALETTE = [
  { name: 'Trawa',   color: '#4f8a3c' },
  { name: 'Piasek',  color: '#d8c27a' },
  { name: 'Skała',   color: '#7a7a80' },
  { name: 'Śnieg',   color: '#eef3f7' },
  { name: 'Ziemia',  color: '#6b4a2b' },
  { name: 'Asfalt',  color: '#3a3c40' },
  { name: 'Woda',    color: '#2f7fb0' }
];
export const AUTO_COLOR = 255;

// Ustawienia jakości grafiki.
export const QUALITY = {
  low:    { label: 'Niska',   shadowMap: 0,    pixelRatio: 0.75, antialias: false, lamps: false, cullDistance: 90 },
  medium: { label: 'Średnia', shadowMap: 1024, pixelRatio: 1,    antialias: true,  lamps: false, cullDistance: 160 },
  high:   { label: 'Wysoka',  shadowMap: 2048, pixelRatio: 1.5,  antialias: true,  lamps: true,  cullDistance: 260 },
  ultra:  { label: 'Ultra',   shadowMap: 4096, pixelRatio: 2,    antialias: true,  lamps: true,  cullDistance: 500 }
};

// Typy obiektów, które są wyłączane poza odległością cullDistance (drobne detale).
export const CULLABLE_TYPES = new Set(['tree', 'pine', 'bush', 'rock', 'forest', 'lamp', 'person', 'house', 'tower', 'coin', 'crate', 'barrel', 'bench', 'fence', 'sign', 'chest', 'tent', 'campfire', 'mushroom', 'flower', 'fountain', 'statue', 'stairs', 'ramp', 'wall', 'well', 'palm', 'cactus', 'snowman', 'lighthouse', 'castle', 'gate', 'crystal', 'boat', 'hay', 'kid', 'guard', 'robot', 'wizard', 'farmer', 'sportcar', 'truck', 'taxi', 'police', 'bus', 'bike', 'windmill', 'hut', 'shop', 'school', 'farm', 'signpost', 'gazebo', 'pillar', 'bins', 'mailbox', 'balloon', 'hedge', 'flowerbed', 'oak', 'birch', 'sunflower', 'pumpkin', 'cloud', 'pond']);

// Wzory tekstur proceduralnych (params.pattern). Pusty = brak wzoru.
export const PATTERNS = [
  { id: '', label: '(brak)' },
  { id: 'brick', label: 'Cegła' },
  { id: 'wood', label: 'Deski' },
  { id: 'check', label: 'Krata' },
  { id: 'stripes', label: 'Paski' }
];
