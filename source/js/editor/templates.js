// Trzy gotowe, edytowalne projekty demonstracyjne.
import { createProject, createObject } from '../shared/project.js';
import { createTerrain, sampleHeight, mulberry32 } from '../shared/terrain.js';
import { zeroWorldProject } from '../shared/helpers.js';

const DEG = 180 / Math.PI;

function place(project, type, pos, extra = {}) {
  const o = createObject(type, { position: pos, ...extra });
  project.objects.push(o);
  return o;
}

function staticBox(project, pos, size, color, name = 'Platforma') {
  return place(project, 'box', pos, {
    name, scale: size, color,
    physics: { enabled: true, dynamic: false, mass: 1, friction: 0.7, restitution: 0.05 }
  });
}

// 1) Gra platformowa 3D ze zbieraniem monet.
export function platformerTemplate() {
  const p = createProject('Platformówka 3D');
  p.settings.quality = 'high';
  p.settings.sky = { time: 0.55, cycle: false, speed: 0.01 };
  p.terrain.enabled = false;

  const platforms = [
    [0, 0, 0, 6, 1, 6], [7, 0.5, 0, 3, 1, 3], [13, 1.7, 0, 3, 1, 3], [19, 2.9, 1, 3, 1, 3],
    [25, 2.9, -4, 4, 1, 4], [31, 4.1, -7, 3, 1, 3], [36, 4.1, -2, 3, 1, 3], [42, 4.1, -2, 6, 1, 6]
  ];
  platforms.forEach(([x, y, z, sx, sy, sz], i) => {
    staticBox(p, [x, y, z], [sx, sy, sz], i % 2 ? '#8aa0b8' : '#6f8f5c', `Platforma ${i + 1}`);
  });
  // Ściany ochronne i ozdoby
  place(p, 'cylinder', [22, 0, -12], { name: 'Kolumna', scale: [1.2, 6, 1.2], color: '#c9b08a', physics: { enabled: true, dynamic: false, mass: 1, friction: 0.6, restitution: 0 } });
  place(p, 'cylinder', [34, 0, 6], { name: 'Kolumna 2', scale: [1, 3, 1], color: '#c9b08a', physics: { enabled: true, dynamic: false, mass: 1, friction: 0.6, restitution: 0 } });

  // Monety: nad każdą platformą (w sumie 14).
  const coinSpots = [[3.5, 2, 0], [7, 2.3, 0], [10, 2.2, 0], [13, 3, 0], [19, 4.3, 1], [22, 4.5, 2],
    [25, 4.3, -4], [28, 4.5, -4], [31, 5.5, -7], [36, 5.5, -2], [38, 5.5, -4], [42, 6, 0], [42, 6, -4], [40, 6, -2]];
  coinSpots.forEach(([x, y, z], i) => place(p, 'coin', [x, y, z], { name: `Moneta ${i + 1}`, color: '#f5c842' }));

  place(p, 'spawn', [0, 1, 0], { name: 'Start', components: [{ type: 'timer', props: { limit: 0 } }] });
  place(p, 'person', [0, 1, 0], {
    name: 'Bohater', color: '#3c6fd1',
    components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7.2, distance: 6, height: 2.2 } }]
  });
  place(p, 'goal', [42, 5.1, -2], { name: 'Meta', color: '#e04848', components: [{ type: 'goal', props: { message: 'Dotarłeś do mety!' } }] });

  p.rules = [
    { id: 'r-start', when: { type: 'start' }, actions: [{ type: 'message', text: 'Zbieraj monety i dotrzyj do mety!', seconds: 4 }] },
    { id: 'r-all', when: { type: 'collectAll' }, actions: [{ type: 'message', text: 'Wszystkie monety zebrane! +50 pkt', seconds: 3 }, { type: 'score', value: 50 }] }
  ];
  return p;
}

// 2) Małe miasto z postacią sterowaną z trzeciej osoby.
export function cityTemplate() {
  const p = createProject('Małe miasto');
  p.settings.quality = 'high';
  p.settings.sky = { time: 0.4, cycle: true, speed: 0.004 };
  p.terrain = { enabled: true, ...createTerrain({ res: 129, size: 240, seed: 3, type: 'plains' }) };
  p.terrain.heights = p.terrain.heights.map(() => 0);
  const T = p.terrain;
  const rng = mulberry32(42);
  const h = (x, z) => sampleHeight(T, x, z) ?? 0;

  // Drogi (krzyż) i latarnie
  place(p, 'road', [0, 0, 0], { name: 'Droga główna Z', rotation: [0, 0, 0], scale: [8, 1, 200] });
  place(p, 'road', [0, 0, 0], { name: 'Droga główna X', rotation: [0, 90, 0], scale: [8, 1, 200] });
  for (let z = -90; z <= 90; z += 20) {
    if (Math.abs(z) < 6) continue;
    place(p, 'lamp', [5.5, 0, z], { name: 'Latarnia' });
    place(p, 'lamp', [-5.5, 0, z], { name: 'Latarnia' });
  }
  // Bloki zabudowy w czterech ćwiartkach
  const colors = ['#e8dccb', '#d9b38c', '#c7d4df', '#e3c7c0', '#cfe0c7'];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (const bx of [14, 30, 46]) for (const bz of [14, 30, 46]) {
      if (rng() < 0.25) continue;
      const x = sx * bx, z = sz * bz;
      place(p, 'house', [x, h(x, z), z], {
        name: 'Dom', color: colors[Math.floor(rng() * colors.length)],
        rotation: [0, Math.floor(rng() * 4) * 90, 0],
        params: { floors: 1 + Math.floor(rng() * 2) }
      });
    }
  }
  place(p, 'tower', [60, h(60, 60), 60], { name: 'Wieżowiec', color: '#b8c4d6', params: { floors: 12 } });
  place(p, 'tower', [-62, h(-62, -62), -62], { name: 'Wieżowiec 2', color: '#c2b8d6', params: { floors: 9 } });

  // Drzewa i skały, omijając drogi
  for (let i = 0; i < 40; i++) {
    const x = (rng() * 2 - 1) * 100, z = (rng() * 2 - 1) * 100;
    if (Math.abs(x) < 9 || Math.abs(z) < 9) continue;
    place(p, 'tree', [x, h(x, z), z], { name: 'Drzewo', color: '#3f7a35' });
  }
  for (let i = 0; i < 8; i++) {
    const x = (rng() * 2 - 1) * 100, z = (rng() * 2 - 1) * 100;
    place(p, 'rock', [x, h(x, z), z], { name: 'Skała', scale: [1.5, 1.5, 1.5], color: '#7a7a80' });
  }
  place(p, 'forest', [-85, 0, 85], { name: 'Las', params: { count: 150, radius: 22, seed: 11 } });

  // Staw i most
  place(p, 'water', [-40, 0.25, 25], { name: 'Staw', scale: [22, 1, 16], color: '#2f7fb0' });
  place(p, 'bridge', [0, 0, 22], { name: 'Most nad stawem', rotation: [0, 90, 0], scale: [14, 1, 4] });

  // Samochód i gracz
  place(p, 'car', [10, 0, 0], { name: 'Samochód', color: '#d94a3a', rotation: [0, 90, 0], components: [{ type: 'vehicle', props: { maxSpeed: 24, accel: 14, brake: 26, turnRate: 2.2 } }, { type: 'follow-camera', props: { distance: 8, height: 3 } }] });
  place(p, 'spawn', [4, 0, 4], { name: 'Start gracza' });
  place(p, 'person', [4, 0, 4], {
    name: 'Bohater', color: '#3c6fd1',
    components: [{ type: 'tp-player', props: { speed: 5.5, jump: 7, distance: 6, height: 2.2 } }]
  });
  for (const [x, z] of [[20, 4], [-20, -4], [4, -30], [-30, 6], [30, -10]]) {
    place(p, 'coin', [x, h(x, z) + 1.2, z], { name: 'Moneta', color: '#f5c842' });
  }
  p.rules = [
    { id: 'c-start', when: { type: 'start' }, actions: [{ type: 'message', text: 'Podejdź do samochodu i naciśnij E. Zbieraj monety!', seconds: 5 }] },
    { id: 'c-all', when: { type: 'collectAll' }, actions: [{ type: 'message', text: 'Zebrałeś wszystkie monety!', seconds: 3 }] }
  ];
  return p;
}

// 3) Prosty tor wyścigowy z samochodem.
export function racingTemplate() {
  const p = createProject('Tor wyścigowy');
  p.settings.quality = 'high';
  p.settings.sky = { time: 0.6, cycle: false, speed: 0.01 };
  p.terrain = { enabled: true, ...createTerrain({ res: 129, size: 260, seed: 5, type: 'plains' }) };
  p.terrain.heights = p.terrain.heights.map(() => 0);
  p.terrain.colors = p.terrain.colors.map(() => 0);
  const N = 16, RX = 70, RZ = 45;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2;
    pts.push([Math.cos(t) * RX, 0, Math.sin(t) * RZ]);
  }
  place(p, 'route', [0, 0, 0], { name: 'Tor', params: { points: pts, width: 10, loop: true } });

  // Bariery po obu stronach toru
  const ring = (k, rx, rz) => {
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const x = Math.cos(t) * rx, z = Math.sin(t) * rz;
      const tx = -Math.sin(t) * rx, tz = Math.cos(t) * rz;
      place(p, 'box', [x, 0, z], {
        name: `Bariera ${k}-${i}`, color: i % 2 ? '#e8e8e8' : '#d94a3a',
        rotation: [0, Math.atan2(tx, tz) * DEG, 0], scale: [1, 1.2, 0.8],
        physics: { enabled: true, dynamic: false, mass: 1, friction: 0.4, restitution: 0.2 }
      });
    }
  };
  ring('zewn.', RX + 7, RZ + 7);
  ring('wewn.', RX - 7, RZ - 7);

  // Punkty kontrolne i meta na torze
  const ptAt = (t) => { const i = Math.floor(t * N) % N, f = t * N - Math.floor(t * N); const a = pts[i], b = pts[(i + 1) % N]; return [a[0] + (b[0] - a[0]) * f, 0, a[2] + (b[2] - a[2]) * f]; };
  [0.25, 0.5, 0.75].forEach((t, i) => place(p, 'checkpoint', ptAt(t).map((v, k) => (k === 1 ? 0 : v)), { name: `Punkt ${i + 1}`, color: '#38bdf8' }));
  place(p, 'goal', ptAt(0.97), { name: 'Meta', color: '#e04848', components: [{ type: 'goal', props: { message: 'Meta! Świetna jazda!' } }] });

  // Monety bonusowe na trasie
  for (let i = 0; i < 12; i++) {
    const q = ptAt((i + 0.5) / 12);
    place(p, 'coin', [q[0], 1.2, q[2]], { name: 'Bonus', color: '#f5c842' });
  }

  // Samochód na starcie (kierunek zgodny z trasą: w stronę +Z)
  const start = pts[0];
  place(p, 'car', [start[0] + 3, 0, start[2] - 2], {
    name: 'Bolid', color: '#d94a3a', rotation: [0, 0, 0],
    components: [
      { type: 'vehicle', props: { maxSpeed: 30, accel: 16, brake: 28, turnRate: 2.4 } },
      { type: 'follow-camera', props: { distance: 9, height: 4 } },
      { type: 'timer', props: { limit: 0 } }
    ]
  });
  place(p, 'spawn', [start[0] + 3, 0, start[2] - 2], { name: 'Start' });
  for (const [x, z] of [[120, 60], [-110, 80], [130, -70], [-120, -60]]) {
    place(p, 'tree', [x, 0, z], { name: 'Drzewo', color: '#3f7a35' });
  }
  p.rules = [
    { id: 't-start', when: { type: 'start' }, actions: [{ type: 'message', text: 'Wsiądź do bolidu (E) i jedź! Zalicz wszystkie punkty.', seconds: 5 }] }
  ];
  return p;
}

export const TEMPLATES = [
  { id: 'platformer', name: 'Gra platformowa 3D ze zbieraniem monet', hint: 'Skacz po platformach, zbieraj monety i dojdź do mety.', make: platformerTemplate },
  { id: 'city', name: 'Małe miasto z postacią (trzecia osoba)', hint: 'Spaceruj po mieście z kamerą za plecami.', make: cityTemplate },
  { id: 'racing', name: 'Prosty tor wyścigowy z samochodem', hint: 'Jedź samochodem po torze.', make: racingTemplate },
  { id: 'zero', name: 'Od zera – pomocnik poprowadzi 3 kroki', hint: 'Pusty świat: podłoże, gracz i cel. Pomocnik pokaże każdy krok.', make: zeroTemplate }
];

export function zeroTemplate() {
  return zeroWorldProject(createProject('Nowy świat od zera'));
}
