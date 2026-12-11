import { art2 } from './wizard-art2.js';
import { animateArt } from './wizard-anim.js';
// Ilustracje do kreatora gry: małe sceny SVG rysowane kodem (bez plików obrazów). art(klucz, opcja) -> tekst SVG.
const W = 120, H = 80;
const svg = (inner, bg = '') => `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${bg}${inner}</svg>`;
const sky = (a, b) => `<defs><linearGradient id="g${a.slice(1)}${b.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g${a.slice(1)}${b.slice(1)})"/>`;
const ground = (c, y = 56) => `<rect y="${y}" width="${W}" height="${H - y}" fill="${c}"/>`;
const circ = (x, y, r, c, extra = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${extra}/>`;
const rect = (x, y, w, h, c, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"/>`;
const poly = (pts, c) => `<polygon points="${pts}" fill="${c}"/>`;
const tree = (x, y, s = 1, c = '#3f7a35') => rect(x - 1.5 * s, y - 8 * s, 3 * s, 9 * s, '#6b4a2b') + circ(x, y - 12 * s, 7 * s, c) + circ(x + 3 * s, y - 15 * s, 4.5 * s, c);
const pine = (x, y, s = 1, c = '#2f6b3a') => rect(x - 1 * s, y - 4 * s, 2 * s, 5 * s, '#5a3d25') + poly(`${x - 6 * s},${y - 3 * s} ${x + 6 * s},${y - 3 * s} ${x},${y - 13 * s}`, c) + poly(`${x - 5 * s},${y - 9 * s} ${x + 5 * s},${y - 9 * s} ${x},${y - 18 * s}`, c);
const house = (x, y, c = '#e8dccb', r = '#a8452f') => rect(x, y - 12, 18, 12, c) + poly(`${x - 2},${y - 12} ${x + 20},${y - 12} ${x + 9},${y - 22}`, r) + rect(x + 7, y - 7, 4, 7, '#5a3a22') + rect(x + 2, y - 9, 3.5, 3.5, '#ffe39a');
const coin = (x, y, r = 3.2) => circ(x, y, r, '#f5c842') + circ(x, y, r * 0.55, '#ffe58a');
const sun = (x, y, r = 7, c = '#ffd23f') => circ(x, y, r + 3, c, 'opacity=".25"') + circ(x, y, r, c);
const cloud = (x, y, s = 1) => `<g fill="#fff" opacity=".92">${circ(x, y, 5 * s, '#fff')}${circ(x + 6 * s, y + 1, 4 * s, '#fff')}${circ(x - 6 * s, y + 1, 4 * s, '#fff')}${rect(x - 8 * s, y + 1, 16 * s, 4 * s, '#fff', 2)}</g>`;
const mountain = (x, w, h, c, snow = true) => poly(`${x},${56} ${x + w / 2},${56 - h} ${x + w},${56}`, c) + (snow ? poly(`${x + w / 2 - w * 0.14},${56 - h + h * 0.28} ${x + w / 2},${56 - h} ${x + w / 2 + w * 0.14},${56 - h + h * 0.28}`, '#fff') : '');

// Człowiek: x,y = stopy.
function person(x, y, o = {}) {
  const s = o.s ?? 1, shirt = o.shirt ?? '#3c6fd1', skin = o.skin ?? '#f1d3b3', pants = o.pants ?? '#2d3e5c';
  let out = rect(x - 3.2 * s, y - 10 * s, 2.6 * s, 10 * s, pants, 1) + rect(x + 0.6 * s, y - 10 * s, 2.6 * s, 10 * s, pants, 1);
  out += rect(x - 5 * s, y - 20 * s, 10 * s, 11 * s, o.armor ?? shirt, 3);
  out += rect(x - 7 * s, y - 19 * s, 2.4 * s, 9 * s, o.arms ?? shirt, 1.2) + rect(x + 4.6 * s, y - 19 * s, 2.4 * s, 9 * s, o.arms ?? shirt, 1.2);
  out += circ(x, y - 25 * s, 5.4 * s, skin);
  if (o.hair !== false && !o.hat) out += `<path d="M ${x - 5.4 * s} ${y - 26 * s} a ${5.4 * s} ${5.4 * s} 0 0 1 ${10.8 * s} 0 z" fill="${o.hair ?? '#4a3020'}"/>`;
  out += circ(x - 1.9 * s, y - 25 * s, 0.8 * s, '#1b1b22') + circ(x + 1.9 * s, y - 25 * s, 0.8 * s, '#1b1b22');
  if (o.hat === 'cap') out += rect(x - 6 * s, y - 31 * s, 12 * s, 3.5 * s, o.hatC ?? '#1f3a6a', 1.5) + rect(x - 7.5 * s, y - 28.5 * s, 15 * s, 1.5 * s, o.hatC ?? '#1f3a6a');
  if (o.hat === 'chef') out += rect(x - 4.5 * s, y - 35 * s, 9 * s, 6 * s, '#fff', 2) + circ(x, y - 35 * s, 5 * s, '#fff');
  if (o.hat === 'pirate') out += poly(`${x - 8 * s},${y - 28 * s} ${x + 8 * s},${y - 28 * s} ${x},${y - 36 * s}`, '#1b1b1f') + circ(x, y - 31 * s, 1.1 * s, '#fff');
  if (o.hat === 'crown') out += poly(`${x - 5 * s},${y - 29 * s} ${x - 5 * s},${y - 35 * s} ${x - 2.5 * s},${y - 31 * s} ${x},${y - 36 * s} ${x + 2.5 * s},${y - 31 * s} ${x + 5 * s},${y - 35 * s} ${x + 5 * s},${y - 29 * s}`, '#f2c12e');
  if (o.hat === 'wizard') out += poly(`${x - 7 * s},${y - 28 * s} ${x + 7 * s},${y - 28 * s} ${x + 1 * s},${y - 42 * s}`, '#4b2a7a');
  if (o.hat === 'helmet') out += `<path d="M ${x - 6 * s} ${y - 24 * s} a ${6 * s} ${6.5 * s} 0 0 1 ${12 * s} 0 z" fill="#a8aeb8"/>` + rect(x - 4 * s, y - 25 * s, 8 * s, 1.4 * s, '#2a2d33');
  if (o.hat === 'astro') out += circ(x, y - 25 * s, 7.2 * s, '#cfe9ff', 'opacity=".55"') + rect(x - 5 * s, y - 20 * s, 10 * s, 11 * s, '#f2f2f2', 3);
  if (o.mask) out += rect(x - 3.5 * s, y - 23.5 * s, 7 * s, 3 * s, '#25252b');
  if (o.ninja) out += circ(x, y - 25 * s, 5.4 * s, '#25252b') + rect(x - 4 * s, y - 26 * s, 8 * s, 2.4 * s, skin);
  if (o.cape) out += rect(x - 6 * s, y - 19 * s, 12 * s, 14 * s, o.cape, 2).replace('<rect', '<rect opacity=".85"');
  return out;
}
const ROLE = {
  person: {}, kid: { s: 0.75 }, guard: { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a' }, robot: { shirt: '#9aa4ad', skin: '#9aa4ad', arms: '#7f8a94', hair: false, pants: '#5b6670' },
  wizard: { hat: 'wizard', shirt: '#6b3fa0', pants: '#6b3fa0' }, doctor: { shirt: '#f4f4f4', pants: '#4a90a4', mask: true }, chef: { hat: 'chef', shirt: '#f4f4f4', pants: '#3b3b46' },
  policeman: { hat: 'cap', hatC: '#1f3a6a', shirt: '#3a6ea5', pants: '#1f3a6a' }, knight: { hat: 'helmet', shirt: '#aeb4bd', pants: '#7d848e', cape: '#c0392b' },
  pirate: { hat: 'pirate', shirt: '#8b2c2c', pants: '#2b2b33' }, astronaut: { hat: 'astro', shirt: '#f2f2f2', pants: '#e0e0e6', hair: false }, ninja: { ninja: true, shirt: '#25252b', pants: '#25252b', arms: '#25252b' },
  zombie: { skin: '#7a9a5a', shirt: '#5a6a4a', pants: '#4a4a3a', hair: '#2a3a20' }, skeleton: { skin: '#e8e4d8', shirt: '#e8e4d8', pants: '#e8e4d8', arms: '#e8e4d8', hair: false },
  king: { hat: 'crown', shirt: '#c0392b', pants: '#5a2a2a', cape: '#8b1a1a' }, farmer: { shirt: '#3d8b3d' },
  soldier: { hat: 'helmet', shirt: '#4b5a3a', pants: '#3d4a2e' }, firefighter: { hat: 'helmet', shirt: '#d62b2b', pants: '#2b2b33' }, scientist: { shirt: '#ffffff', pants: '#3b3b46', mask: true }, vampire: { skin: '#e8e0e8', hair: '#111', shirt: '#2a0f1a', pants: '#1a1a22', cape: '#5a0f1f' },
  princess: { hat: 'crown', shirt: '#f2a7b0', pants: '#f2a7b0', hair: '#d8a73a' }, cowboy: { hat: 'cap', hatC: '#8a5a33', shirt: '#b5532f', pants: '#2d3e5c' }, mechanic: { hat: 'cap', hatC: '#2f6f9f', shirt: '#2f6f9f', pants: '#2f6f9f' }, viking: { hat: 'helmet', shirt: '#7a5a3a', pants: '#4a3a2a', cape: '#7a3a1f' }
};

function car(x, y, col, kind = 'car') {
  const long = kind === 'suv' || kind === 'pickup' || kind === 'police' ? 1 : 0;
  let out = '';
  if (kind === 'racecar') return rect(x - 16, y - 6, 32, 4.5, col, 2) + poly(`${x - 8},${y - 6} ${x - 3},${y - 10} ${x + 4},${y - 10} ${x + 8},${y - 6}`, '#1c2b3a') + rect(x - 18, y - 11, 6, 1.6, '#15171b') + rect(x - 16, y - 11, 1.2, 5, col) + circ(x - 10, y - 2, 3.4, '#17171a') + circ(x + 10, y - 2, 3.4, '#17171a') + circ(x - 10, y - 2, 1.4, '#c9ced6') + circ(x + 10, y - 2, 1.4, '#c9ced6');
  const top = kind === 'suv' || kind === 'jeep' ? 15 : 12;
  out += rect(x - 17, y - 8, 34, 6.5, col, 2.5);
  out += poly(`${x - 10},${y - 8} ${x - 6},${y - top - 2} ${x + 6},${y - top - 2} ${x + 12 + long},${y - 8}`, '#1c2b3a');
  if (kind === 'pickup') out += rect(x - 17, y - 11, 11, 3.5, kind === 'pickup' ? '#7a3a20' : col);
  if (kind === 'taxi') out += rect(x - 3, y - top - 5, 6, 3, '#fff3c4') + rect(x - 17, y - 5.4, 34, 1.4, '#fff');
  if (kind === 'police') out += rect(x - 17, y - 5.6, 34, 2, '#1f4fb8') + rect(x - 3.5, y - top - 4.5, 3, 2.5, '#e63946') + rect(x + 0.5, y - top - 4.5, 3, 2.5, '#2b6cff');
  if (kind === 'sportcar') out += rect(x - 18, y - 11.5, 7, 1.6, '#15171b') + rect(x - 8, y - 5.4, 24, 0.9, '#fff');
  out += circ(x - 10, y - 1.5, 4, '#17171a') + circ(x + 10, y - 1.5, 4, '#17171a') + circ(x - 10, y - 1.5, 1.8, '#c9ced6') + circ(x + 10, y - 1.5, 1.8, '#c9ced6');
  out += rect(x + 15, y - 7, 2.4, 2, '#fff3c4');
  return out;
}

function animal(kind, x, y) {
  switch (kind) {
    case 'cow': return rect(x - 9, y - 12, 18, 9, '#f4f4f4', 3) + rect(x - 5, y - 11, 4, 4, '#2a2a2e', 1) + rect(x + 2, y - 8, 4, 3, '#2a2a2e', 1) + rect(x + 7, y - 15, 6, 6, '#f4f4f4', 2) + rect(x + 11, y - 12, 3, 2, '#f4a7b0') + [-7, -3, 3, 7].map(d => rect(x + d - 0.9, y - 4, 1.8, 4, '#cfcfcf')).join('') + rect(x + 7.5, y - 16.5, 1.2, 2.5, '#fff0c0');
    case 'sheep': return circ(x, y - 8, 7, '#f1efe6') + circ(x - 4, y - 8, 4, '#f1efe6') + circ(x + 4, y - 9, 4, '#f1efe6') + rect(x + 5, y - 12, 5, 5.5, '#2a2a2e', 2) + [-3, 3].map(d => rect(x + d - 0.8, y - 3, 1.6, 4, '#2a2a2e')).join('');
    case 'pig': return rect(x - 8, y - 11, 16, 8.5, '#f2a7b0', 4) + rect(x + 6, y - 11, 5.5, 5.5, '#f2a7b0', 2) + rect(x + 10, y - 9, 2.6, 2.4, '#f08a98') + [-5, 5].map(d => rect(x + d - 0.9, y - 3.5, 1.8, 4, '#f08a98')).join('');
    case 'chicken': return circ(x, y - 7, 5.5, '#f5f0e6') + circ(x + 4, y - 12, 3, '#f5f0e6') + rect(x + 6, y - 12.5, 3, 1.4, '#f2a31c') + circ(x + 4, y - 15, 1.3, '#d62b2b') + rect(x - 0.6, y - 2, 1.2, 3, '#f2a31c');
    case 'duck': return circ(x, y - 6, 5.5, '#f2c94c') + circ(x + 4.5, y - 11, 3, '#f2c94c') + rect(x + 7, y - 11.4, 3.5, 1.6, '#ff9f1c') + `<rect x="${x - 10}" y="${y - 1}" width="22" height="3" fill="#3d8fd1" opacity=".5" rx="1.5"/>`;
    case 'dog': return rect(x - 8, y - 10, 15, 6, '#b07a4a', 3) + rect(x + 5, y - 15, 6, 6, '#b07a4a', 2.5) + rect(x + 9, y - 12, 3, 2.4, '#7a4a2a') + rect(x + 4, y - 15, 2.5, 5, '#7a4a2a', 1) + [-6, 4].map(d => rect(x + d, y - 5, 1.8, 5, '#b07a4a')).join('') + rect(x - 11, y - 13, 1.6, 5, '#b07a4a');
    case 'cat': return rect(x - 6, y - 9, 12, 5.5, '#d98a3a', 3) + circ(x + 6, y - 11, 3.6, '#d98a3a') + poly(`${x + 3.6},${y - 13.5} ${x + 4.6},${y - 17} ${x + 6},${y - 14}`, '#d98a3a') + poly(`${x + 6.4},${y - 14} ${x + 8.2},${y - 17} ${x + 9},${y - 13}`, '#d98a3a') + rect(x - 11, y - 14, 1.6, 7, '#d98a3a') + [-4, 3].map(d => rect(x + d, y - 4, 1.6, 4, '#d98a3a')).join('');
    case 'rabbit': return circ(x, y - 6, 5, '#d9d2c5') + circ(x + 4, y - 10, 3, '#d9d2c5') + rect(x + 3, y - 18, 1.6, 7, '#d9d2c5', 1) + rect(x + 5.6, y - 18, 1.6, 7, '#d9d2c5', 1) + circ(x - 5, y - 5, 1.8, '#fff');
    case 'horse': return rect(x - 11, y - 14, 20, 8, '#8a5a33', 3.5) + rect(x + 6, y - 24, 5, 12, '#8a5a33', 2) + rect(x + 8, y - 26, 7, 4.5, '#8a5a33', 2) + rect(x + 5.5, y - 25, 1.8, 9, '#2a1d14') + [-9, -5, 4, 7].map(d => rect(x + d, y - 7, 1.8, 8, '#8a5a33')).join('') + rect(x - 14, y - 15, 2, 8, '#2a1d14');
    default: return '';
  }
}

const SCENES = {
  // ---- rodzaje gier ----
  collect: () => svg(sun(96, 14) + cloud(30, 14) + house(70, 56) + tree(18, 58) + coin(44, 48) + coin(54, 40) + coin(90, 50) + person(30, 58, { s: 0.9 }), sky('#7ec8f5', '#cfeaff') + ground('#5aa045')),
  race: () => svg(poly('0,60 120,52 120,80 0,80', '#3a3c40') + rect(0, 66, 120, 1.2, '#f4f4f4').replace('<rect', '<rect opacity=".7"') + rect(88, 20, 3, 32, '#e8e8e8') + rect(90, 20, 16, 9, '#e04848') + car(40, 70, '#d94a3a', 'sportcar') + car(86, 62, '#1f5fd6', 'car') + sun(18, 14), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 50)),
  house: () => svg(rect(26, 22, 68, 40, '#e8dccb') + poly('22,22 98,22 60,2', '#a8452f') + rect(52, 38, 16, 24, '#5a3a22') + rect(34, 32, 12, 12, '#ffe39a') + rect(74, 32, 12, 12, '#ffe39a') + circ(65, 52, 1.2, '#f2c12e') + `<g transform="translate(100,66) rotate(-20)">${rect(-3, -1.2, 9, 2.4, '#f5c842', 1)}${circ(-3, 0, 3.4, '#f5c842')}${circ(-3, 0, 1.4, '#e8dccb')}</g>`, sky('#9ad4f7', '#e3f4ff') + ground('#5aa045', 62)),
  defend: () => svg(person(36, 62, { s: 1 }) + person(84, 58, { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a', s: 1 }) + poly('84,30 80,22 88,22', '#e63946') + `<text x="82.6" y="29.5" font-size="7" fill="#fff" font-weight="700">!</text>` + rect(8, 14, 30, 6, '#00000055', 3) + rect(9, 15, 18, 4, '#2ecc71', 2), sky('#6a7fb0', '#c8d4ea') + ground('#4e8a3c', 58)),
  parkour: () => svg(rect(8, 56, 20, 5, '#d98a3a', 1) + rect(42, 44, 16, 5, '#e0a060', 1) + rect(72, 34, 16, 5, '#d98a3a', 1) + rect(98, 24, 16, 5, '#7ac45a', 1) + person(18, 56, { s: 0.7 }) + `<path d="M 24 40 Q 36 22 46 40" stroke="#fff" stroke-width="1.3" stroke-dasharray="3 3" fill="none" opacity=".8"/>` + rect(108, 4, 1.8, 20, '#e8e8e8') + rect(109.8, 4, 8, 5, '#e04848') + cloud(40, 14, 0.8), sky('#6fb5f0', '#cfeaff')),
  maze: () => svg(`<g stroke="#2b2f36" stroke-width="3.5" fill="none" stroke-linecap="square"><path d="M10 10 H110 V70 H10 V10 M10 30 H70 M30 50 H110 M50 30 V50 M90 10 V30 M70 50 V70"/></g>` + circ(20, 20, 4, '#3c6fd1') + rect(98, 56, 8, 8, '#e04848', 1.5), `<rect width="${W}" height="${H}" fill="#d8c9a3"/>`),
  hunt: () => svg(rect(34, 44, 26, 16, '#8a5a2b', 2) + rect(34, 44, 26, 5, '#a67340', 2) + rect(44, 47, 6, 6, '#f5c842', 1) + coin(80, 52, 3) + `<g transform="translate(92,22)">${circ(0, 0, 12, '#1b2230')}${poly('0,-9 4,4 0,1 -4,4', '#ff5a3c')}${circ(0, 0, 1.6, '#fff')}</g>` + person(18, 60, { s: 0.85, hat: 'pirate' }) + `<text x="40" y="38" font-size="12" fill="#e04848" font-weight="900">×</text>`, sky('#e6c88a', '#f6e8c8') + ground('#d8c27a', 56)),
  escape: () => svg(person(30, 62, { s: 1 }) + person(80, 62, { skin: '#7a9a5a', shirt: '#5a6a4a', s: 1.1, hair: '#2a3a20' }) + `<path d="M 44 50 h 14 m -4 -4 l 4 4 l -4 4" stroke="#fff" stroke-width="2" fill="none"/>` + rect(106, 20, 2, 42, '#e8e8e8') + rect(108, 20, 10, 6, '#e04848'), sky('#4a4f6a', '#9aa0c0') + ground('#3d6a35', 58)),
  survival: () => svg(poly('34,62 50,30 66,62', '#a0522d') + rect(46, 50, 8, 12, '#3b2a1a') + `<g transform="translate(92,52)">${poly('-6,10 0,-8 6,10', '#ff7a1a')}${poly('-3,10 0,-2 3,10', '#ffd24a')}</g>` + rect(84, 60, 16, 3, '#6b4a2b', 1.5) + person(16, 62, { s: 0.9 }) + circ(102, 14, 6, '#fff6c8'), sky('#1a2040', '#4a4f8a') + ground('#2d4a2d', 62)),
  arena: () => svg(`<ellipse cx="60" cy="58" rx="52" ry="14" fill="#a0825a" stroke="#6b4a2b" stroke-width="2"/>` + person(38, 60, { s: 0.9 }) + person(84, 58, { s: 1.1, skin: '#9aa4ad', shirt: '#8a1f1f', hat: 'helmet' }) + [10, 36, 84, 110].map(x => `<g transform="translate(${x},34)">${poly('-2,8 0,-4 2,8', '#ff7a1a')}</g>`).join('') + txt(60, 18, '1 · 2 · 3', 9, '#fff'), sky('#6a3a2a', '#d98a4a') + ground('#7a5a3a', 62)),
  courier: () => svg(rect(14, 30, 24, 32, '#cdd3dc') + rect(44, 22, 22, 40, '#a8b0bd') + rect(72, 36, 28, 26, '#cdd3dc') + rect(50, 46, 12, 8, '#e0a030', 1) + rect(52, 48, 8, 1.5, '#fff') + person(88, 64, { s: 0.9 }) + rect(20, 62, 34, 4, '#2ad4ff', 2) + `<path d="M 28 54 l 8 -6 l 8 6" stroke="#2ad4ff" stroke-width="2" fill="none"/>`, sky('#5a8ad4', '#bcd6f4') + ground('#4a4f58', 62)),
  stealth: () => svg(`<path d="M 60 6 L 36 62 L 84 62 Z" fill="#ffe27a" opacity="0.35"/>` + person(78, 62, { s: 1, hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a' }) + person(22, 64, { s: 0.85, shirt: '#222' }) + rect(44, 52, 18, 10, '#2f5a2f', 4) + rect(98, 40, 4, 22, '#6b6f76') + circ(100, 38, 4, '#ffe27a'), sky('#10162a', '#2a3a5a') + ground('#1f3a2a', 62)),
  rescue: () => svg(person(60, 62, { s: 1.1 }) + [30, 90].map(x => poly(`${x - 6},64 ${x},52 ${x + 6},64`, '#9aa0a8')).join('') + `<g transform="translate(60,20)">${circ(0, 0, 11, '#7a6bff')}${circ(0, 0, 6, '#c8c0ff')}</g>` + person(100, 64, { s: 0.7, shirt: '#e0a030' }) + `<path d="M 100 44 l 0 -8 m -4 4 l 4 -4 l 4 4" stroke="#fff" stroke-width="1.6" fill="none"/>`, sky('#3a2a4a', '#9a6a8a') + ground('#4a3a3a', 62)),
  relic: () => svg(poly('10,62 40,26 70,62', '#c8a56a') + rect(44, 52, 12, 10, '#7a5a2b') + `<g transform="translate(92,40)">${poly('-8,8 -8,-2 -4,2 0,-6 4,2 8,-2 8,8', '#f5c842')}${circ(0, 2, 2, '#e04848')}</g>` + `<g transform="translate(60,58)"><rect x="-26" y="-1.5" width="52" height="3" rx="1.5" fill="#ff6b3d"/></g>` + person(24, 62, { s: 0.85, hat: 'cap' }), sky('#e8b36a', '#f4d9a0') + ground('#c8a56a', 62)),
  boss: () => svg(person(88, 62, { s: 1.7, skin: '#9aa4ad', shirt: '#8a1f1f', hat: 'helmet', cape: '#2a2a35' }) + person(30, 60, { s: 0.9 }) + `<path d="M 30 30 Q 52 10 66 36" stroke="#fff" stroke-width="1.4" stroke-dasharray="3 3" fill="none"/>` + rect(60, 8, 50, 5, '#00000055', 2.5) + rect(61, 9, 34, 3, '#e63946', 1.5), sky('#7a4a6a', '#c8a0b0') + ground('#6a5a4a', 60)),
  // ---- trudność ----
  easy: () => svg(`<g transform="translate(60,40)">${circ(0, 0, 22, '#7ac45a')}<path d="M -9 -4 q 3 -5 6 0 M 3 -4 q 3 -5 6 0" stroke="#1b2230" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M -10 5 q 10 12 20 0" stroke="#1b2230" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>`, sky('#c6f0b8', '#eafbe0')),
  normal: () => svg(`<g transform="translate(60,40)">${circ(0, 0, 22, '#f2c12e')}${circ(-8, -4, 2.4, '#1b2230')}${circ(8, -4, 2.4, '#1b2230')}<path d="M -9 8 h 18" stroke="#1b2230" stroke-width="2.4" stroke-linecap="round"/></g>`, sky('#fff2bd', '#fffbe8')),
  hard: () => svg(`<g transform="translate(60,40)">${circ(0, 0, 22, '#e55039')}<path d="M -12 -9 l 8 4 M 12 -9 l -8 4" stroke="#1b2230" stroke-width="2.6" stroke-linecap="round"/>${circ(-7, -3, 2.2, '#1b2230')}${circ(7, -3, 2.2, '#1b2230')}<path d="M -9 11 q 9 -9 18 0" stroke="#1b2230" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`, sky('#ffb3a6', '#ffe0da')),
  'len-short': () => svg(rect(14, 34, 24, 12, '#3c6fd1', 3) + rect(42, 34, 12, 12, '#cfd6e3', 3) + rect(58, 34, 12, 12, '#cfd6e3', 3) + rect(74, 34, 12, 12, '#cfd6e3', 3), sky('#eaf1fb', '#ffffff')),
  'len-medium': () => svg(rect(10, 34, 44, 12, '#3c6fd1', 3) + rect(58, 34, 22, 12, '#cfd6e3', 3) + rect(84, 34, 22, 12, '#cfd6e3', 3), sky('#eaf1fb', '#ffffff')),
  'len-long': () => svg(rect(8, 34, 88, 12, '#3c6fd1', 3) + rect(100, 34, 12, 12, '#cfd6e3', 3), sky('#eaf1fb', '#ffffff')),
  'lv-1': () => svg(rect(46, 16, 28, 48, '#3c6fd1', 4) + `<text x="60" y="49" font-size="26" text-anchor="middle" fill="#fff" font-weight="800">1</text>`, sky('#eaf1fb', '#ffffff')),
  'lv-3': () => svg([0, 1, 2].map(i => rect(14 + i * 32, 36 - i * 8, 26, 30 + i * 8, ['#7ac45a', '#f2c12e', '#e55039'][i], 4) + `<text x="${27 + i * 32}" y="${58}" font-size="16" text-anchor="middle" fill="#fff" font-weight="800">${i + 1}</text>`).join(''), sky('#eaf1fb', '#ffffff')),
  'lv-5': () => svg([0, 1, 2, 3, 4].map(i => rect(8 + i * 22, 52 - i * 8, 18, 14 + i * 8, ['#7ac45a', '#b8d84a', '#f2c12e', '#f0883e', '#e55039'][i], 3)).join(''), sky('#eaf1fb', '#ffffff')),
  // ---- motywy ----
  meadow: () => svg(sun(100, 14) + cloud(30, 14) + mountain(60, 50, 22, '#8fb89a', false) + tree(24, 60) + tree(44, 62, 0.8) + house(78, 60) + rect(0, 66, 120, 14, '#4e9040') + [10, 30, 56, 96].map((x, i) => circ(x, 70 + (i % 2) * 4, 1.6, ['#ff6b9d', '#ffd23f', '#fff', '#c77dff'][i])).join(''), sky('#7ec8f5', '#cfeaff') + ground('#5aa045')),
  forest: () => svg(pine(14, 62, 1.1) + pine(32, 66, 1.4) + pine(52, 60, 1) + pine(74, 66, 1.5) + pine(96, 62, 1.1) + pine(110, 68, 1.3) + circ(86, 14, 6, '#fff3c4', 'opacity=".7"'), sky('#5a8f7a', '#a9cdb8') + ground('#3d6a35', 58)),
  desert: () => svg(sun(94, 16, 8, '#ffb703') + poly('0,58 40,40 80,58', '#e8b872') + poly('50,58 90,44 120,58', '#d9a55e') + rect(26, 40, 4, 18, '#4caf50', 2) + rect(20, 46, 4, 7, '#4caf50', 2) + rect(30, 44, 4, 6, '#4caf50', 2) + rect(88, 46, 3.4, 14, '#4caf50', 2), sky('#ffc98a', '#ffe9c4') + ground('#e8c27a', 58)),
  winter: () => svg(pine(20, 62, 1.2, '#2f6b4a') + pine(100, 64, 1.4, '#2f6b4a') + circ(60, 55, 9, '#fff') + circ(60, 44, 6.5, '#fff') + circ(60, 36, 4.6, '#fff') + circ(58.6, 35.4, 0.7, '#1b1b22') + circ(61.4, 35.4, 0.7, '#1b1b22') + poly('60,37 66,38 60,38.6', '#ff7a1a') + [10, 34, 50, 70, 90, 108, 22, 80].map((x, i) => circ(x, 8 + (i * 17) % 42, 1.3, '#fff')).join(''), sky('#9fc4e6', '#e6f2fc') + ground('#f4f8fb', 60)),
  city: () => svg(rect(6, 20, 20, 42, '#8a96a3') + rect(30, 8, 22, 54, '#6f7d8c') + rect(56, 28, 18, 34, '#a0aab6') + rect(78, 14, 24, 48, '#7b8896') + [[10, 26], [18, 26], [10, 38], [18, 38], [35, 16], [44, 16], [35, 30], [44, 30], [35, 44], [44, 44], [83, 22], [93, 22], [83, 36], [93, 36]].map(([x, y]) => rect(x, y, 4, 5, '#ffe39a')).join('') + rect(0, 62, 120, 18, '#3a3c40') + rect(10, 70, 16, 1.5, '#f4f4f4') + rect(50, 70, 16, 1.5, '#f4f4f4'), sky('#7a96b8', '#cfdcec')),
  // ---- teren ----
  'place-plains': () => svg(sun(96, 14) + cloud(28, 16), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 48) + `<path d="M0 54 Q 30 50 60 54 T 120 54 V80 H0Z" fill="#4e9040"/>`),
  'place-hills': () => svg(sun(96, 14) + `<path d="M0 60 Q 20 30 44 52 T 90 46 T 120 54 V80 H0Z" fill="#5aa045"/><path d="M0 70 Q 30 50 60 66 T 120 62 V80 H0Z" fill="#4e9040"/>`, sky('#7ec8f5', '#cfeaff')),
  'place-mountains': () => svg(mountain(2, 60, 44, '#7a7a80') + mountain(46, 70, 52, '#8a8a92') + mountain(84, 40, 30, '#7a7a80') + ground('#4e8a3c', 60), sky('#9fc4e6', '#e6f2fc')),
  'place-valleys': () => svg(`<path d="M0 30 Q 30 70 60 70 T 120 30 V80 H0Z" fill="#5aa045"/><path d="M0 30 Q 30 70 60 70 T 120 30" fill="none" stroke="#3d6a35" stroke-width="2"/>` + `<path d="M40 70 Q 60 62 80 70" stroke="#3d8fd1" stroke-width="3" fill="none"/>`, sky('#7ec8f5', '#cfeaff')),
  // ---- pora dnia ----
  'time-morning': () => svg(sun(26, 52, 9, '#ffb36b') + ground('#6aa05a', 58) + mountain(60, 50, 22, '#7a8aa0', false), sky('#ffc3a0', '#ffe9d6')),
  'time-noon': () => svg(sun(60, 16, 9) + cloud(26, 20) + cloud(96, 26, 0.8) + ground('#5aa045', 58), sky('#5aaaf0', '#cfeaff')),
  'time-sunset': () => svg(sun(60, 54, 11, '#ff7a3c') + ground('#3d5a35', 60), sky('#6a4a8a', '#ffa05a')),
  'time-night': () => svg(circ(90, 18, 8, '#f4f1d0') + circ(94, 16, 7, '#0e1a33') + [10, 28, 44, 62, 74, 106, 20, 54].map((x, i) => circ(x, 6 + (i * 11) % 36, 1, '#fff')).join('') + ground('#1d3a2a', 60) + rect(22, 40, 14, 20, '#2a3548') + rect(26, 46, 4, 5, '#ffe39a'), sky('#0a1430', '#2a3a6a')),
  'weather-clear': () => svg(sun(60, 24, 11) + ground('#5aa045', 58), sky('#5aaaf0', '#cfeaff')),
  'weather-haze': () => svg(sun(76, 26, 10, '#ffe08a') + mountain(10, 50, 24, '#9fb4c8', false) + `<rect width="120" height="80" fill="#fff" opacity=".35"/>` + ground('#8fb08a', 58), sky('#b8d4ec', '#eaf2f8')),
  'weather-fog': () => svg(pine(30, 62, 1.2, '#6a8a7a') + pine(80, 66, 1.4, '#7a9a8a') + `<rect width="120" height="80" fill="#e6eaee" opacity=".65"/><rect y="40" width="120" height="14" fill="#fff" opacity=".6"/>`, sky('#c3ccd4', '#e6eaee')),
  // ---- AI ----
  'ai-patrol': () => svg(`<path d="M20 20 H100 V60 H20 Z" stroke="#fff" stroke-width="2" stroke-dasharray="4 4" fill="none"/>` + person(24, 24, { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a', s: 0.7 }), sky('#6a7fb0', '#c8d4ea') + ground('#4e8a3c', 66)),
  'ai-smart': () => svg(circ(60, 40, 26, '#e63946', 'opacity=".2"') + circ(60, 40, 26, 'none', 'stroke="#e63946" stroke-width="1.5" stroke-dasharray="3 3"') + person(60, 52, { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a', s: 0.9 }) + `<path d="M104 42 L 76 42" stroke="#fff" stroke-width="2"/>` + person(104, 66, { s: 0.7 }), sky('#6a7fb0', '#c8d4ea') + ground('#4e8a3c', 66)),
  'ai-hunters': () => svg(person(24, 64, { s: 0.85 }) + person(74, 64, { skin: '#7a9a5a', shirt: '#5a6a4a', s: 0.9, hair: '#2a3a20' }) + person(100, 62, { skin: '#7a9a5a', shirt: '#5a6a4a', s: 0.8, hair: '#2a3a20' }) + `<path d="M62 36 h-18 m5 -4 l-5 4 l5 4" stroke="#e63946" stroke-width="2.2" fill="none"/>`, sky('#4a4f6a', '#9aa0c0') + ground('#3d6a35', 64)),
  'folk-none': () => svg(`<text x="60" y="50" font-size="30" text-anchor="middle" fill="#9aa8bb">∅</text>`, sky('#eaf1fb', '#ffffff')),
  'folk-few': () => svg([[30, 62, { s: 0.95, shirt: '#3d8b3d' }], [60, 64, { s: 1, shirt: '#c0392b' }], [90, 62, { s: 0.9, shirt: '#f2c12e', hat: 'chef' }]].map(([x, y, o]) => person(x, y, o)).join(''), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 62)),
  'folk-many': () => svg([[16, 60, { s: 0.7, shirt: '#3d8b3d' }], [36, 64, { s: 0.8, shirt: '#c0392b' }], [58, 62, { s: 0.75, shirt: '#f2c12e', hat: 'chef' }], [80, 65, { s: 0.85, shirt: '#7a5fa8' }], [102, 61, { s: 0.7, shirt: '#3a6ea5', hat: 'cap' }]].map(([x, y, o]) => person(x, y, o)).join(''), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 60)),
  'animals-none': () => svg(`<text x="60" y="50" font-size="30" text-anchor="middle" fill="#9aa8bb">∅</text>`, sky('#eaf1fb', '#ffffff')),
  'animals-farm': () => svg(animal('cow', 30, 64) + animal('sheep', 64, 64) + animal('pig', 94, 66) + animal('chicken', 110, 66), sky('#9ad4f7', '#e3f4ff') + ground('#6aa850', 62)),
  'animals-pets': () => svg(animal('dog', 28, 66) + animal('cat', 58, 66) + animal('rabbit', 84, 66) + animal('duck', 106, 66), sky('#ffe0c0', '#fff3e6') + ground('#6aa850', 64)),
  'animals-wild': () => svg(animal('horse', 34, 66) + animal('rabbit', 68, 66) + animal('sheep', 98, 66), sky('#9ad4f7', '#e3f4ff') + ground('#5aa045', 64)),
  // ---- życia / pomoc / muzyka ----
  'lives-auto': () => svg(`<text x="60" y="52" font-size="30" text-anchor="middle" fill="#3c6fd1" font-weight="800">AUTO</text>`, sky('#eaf1fb', '#ffffff')),
  'lives-inf': () => svg(`<text x="60" y="56" font-size="48" text-anchor="middle" fill="#3c6fd1" font-weight="800">∞</text>`, sky('#eaf1fb', '#ffffff')),
  help: () => '',
  'help-on': () => svg(person(34, 62, { s: 1 }) + `<path d="M 56 30 a 8 8 0 1 1 8 8 v 4" stroke="#f2c12e" stroke-width="3" fill="none" stroke-linecap="round"/>${circ(64, 49, 1.8, '#f2c12e')}` + person(94, 62, { skin: '#7a9a5a', shirt: '#5a6a4a', s: 0.9, hair: '#2a3a20' }), sky('#c6f0b8', '#eafbe0') + ground('#5aa045', 62)),
  'help-off': () => svg(person(34, 62, { s: 1 }) + person(94, 62, { skin: '#7a9a5a', shirt: '#5a6a4a', s: 1.1, hair: '#2a3a20' }) + `<text x="64" y="40" font-size="16" fill="#e63946" font-weight="800" text-anchor="middle">VS</text>`, sky('#ffb3a6', '#ffe0da') + ground('#5a6a4a', 62)),
  music: () => svg(`<g fill="#3c6fd1"><ellipse cx="44" cy="58" rx="8" ry="6"/><ellipse cx="78" cy="52" rx="8" ry="6"/><rect x="50" y="20" width="3" height="38"/><rect x="84" y="14" width="3" height="38"/><path d="M50 20 L87 14 V22 L50 28Z"/></g>`, sky('#e6f0ff', '#ffffff'))
};
const bonusIcon = (id) => {
  const c = { hearts: '#ff4d6d', speed: '#7c4dff', jump: '#2ecc71', shield: '#3498db', time: '#ff9f1c', stars: '#ffd23f', gems: '#4dd0ff' }[id];
  let shape = '';
  if (id === 'hearts') shape = circ(52, 34, 11, c) + circ(68, 34, 11, c) + poly('42,40 78,40 60,66', c);
  else if (id === 'stars') shape = poly('60,12 68,32 90,34 73,48 79,70 60,58 41,70 47,48 30,34 52,32', c);
  else if (id === 'gems') shape = poly('42,30 78,30 90,42 60,70 30,42', c) + poly('42,30 60,42 78,30', '#ffffff55') + poly('30,42 60,42 60,70', '#00000022');
  else shape = rect(54, 14, 12, 12, '#cfe9ff', 2) + rect(56, 10, 8, 6, '#8b5a2b', 1) + circ(60, 48, 20, '#cfe9ff', 'opacity=".6"') + circ(60, 50, 17, c) + (id === 'time' ? `<path d="M60 40 V51 H68" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>` : id === 'speed' ? poly('64,38 54,52 61,52 57,64 68,48 61,48', '#fff') : id === 'jump' ? `<path d="M52 56 L60 44 L68 56" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` : `<path d="M60 38 L72 43 V52 Q72 60 60 64 Q48 60 48 52 V43Z" fill="#fff" opacity=".9"/>`);
  return svg(shape, sky('#f4f6fb', '#ffffff'));
};
const EXTRA = {
  guards: () => svg(person(60, 62, { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a', s: 1.1 }), sky('#6a7fb0', '#c8d4ea') + ground('#4e8a3c', 62)),
  coins: () => svg(coin(34, 50, 8) + coin(64, 36, 8) + coin(90, 52, 8), sky('#fff2bd', '#fffbe8')),
  decor: () => svg(tree(30, 62, 1.3) + pine(76, 64, 1.3) + circ(100, 66, 2, '#ff6b9d') + circ(106, 68, 2, '#ffd23f'), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 62)),
  village: () => svg(house(10, 64) + house(48, 66, '#f0e0c0', '#8a3a2b') + house(84, 64, '#d9c7a8', '#4a6a8a'), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 64)),
  cars: () => svg(car(36, 64, '#f2c12e', 'taxi') + car(88, 66, '#f4f4f4', 'police'), sky('#7ec8f5', '#cfeaff') + ground('#3a3c40', 54)),
  quest: () => svg(person(30, 62, { s: 1, shirt: '#3d8b3d', hat: 'chef' }) + rect(46, 12, 50, 18, '#fff', 8) + `<text x="71" y="25" font-size="12" text-anchor="middle" fill="#1b2230" font-weight="800">...?</text>` + circ(98, 58, 8, '#ff8c1a'), sky('#9ad4f7', '#e3f4ff') + ground('#5aa045', 62)),
  hazards: () => svg(poly('14,64 22,44 30,64', '#9aa0a8') + poly('30,64 38,44 46,64', '#9aa0a8') + poly('46,64 54,44 62,64', '#9aa0a8') + rect(70, 56, 40, 10, '#ff5a1f', 3) + rect(74, 52, 32, 6, '#ffb703', 3), sky('#5a4a5a', '#a89aa8') + ground('#4a3a3a', 64)),
  moving: () => svg(rect(10, 52, 30, 6, '#d98a3a', 2) + rect(70, 40, 30, 6, '#e0a060', 2) + `<path d="M44 55 H66 m-4 -4 l4 4 l-4 4" stroke="#1b2230" stroke-width="2" fill="none"/><path d="M85 28 a 12 12 0 1 1 -0.1 0" stroke="#e63946" stroke-width="3" fill="none"/>`, sky('#6fb5f0', '#cfeaff')),
  birds: () => svg(cloud(30, 24, 1.2) + cloud(86, 36, 1) + circ(60, 20, 7, '#ff4d6d') + rect(59.4, 27, 1.2, 12, '#444'), sky('#6fb5f0', '#cfeaff')),
  companion: () => svg(person(36, 62, { s: 1 }) + animal('dog', 82, 64), sky('#9ad4f7', '#e3f4ff') + ground('#5aa045', 62)),
  secret: () => svg(rect(30, 24, 60, 38, '#8c8c8c', 2) + rect(52, 36, 16, 26, '#7a4f2c', 2) + circ(64, 50, 1.5, '#f2c12e') + `<g transform="translate(100,64) rotate(-30)">${rect(-4, -1.2, 10, 2.4, '#f5c842', 1)}${circ(-4, 0, 3.6, '#f5c842')}</g>`, sky('#9ad4f7', '#e3f4ff') + ground('#5aa045', 62)),
  camp: () => svg(poly('20,64 44,36 68,64', '#c9a66b') + poly('44,36 44,64 56,64', '#a8844a') + poly('86,64 90,52 94,64', '#ff9f1c') + poly('88,64 90,56 92,64', '#ffd23f') + rect(76, 62, 20, 3, '#6b4a2b', 1), sky('#2a3a6a', '#6a6aa0') + ground('#2d4a2a', 64))
};


// ---------- 1.07: ilustracje menu, ładowania, pomocnika, ustawień, dekoracji, pomysłów i muzyki ----------
const txt = (x, y, s, size = 10, c = '#fff', w = 800, anchor = 'middle', extra = '') => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${w}" fill="${c}" text-anchor="${anchor}" font-family="system-ui,sans-serif" ${extra}>${s}</text>`;
const MENU_LOOK = {
  none: ['#2a3a5a', '#3a4a6a', '#fff', '#22c55e', 'GRA'], classic: ['#1a2a4a', '#0a1020', '#fff', '#22c55e', 'GRA'], neon: ['#4c1d95', '#030712', '#f0abfc', '#22d3ee', 'NEON'],
  retro: ['#001a00', '#000a00', '#4ade80', '#4ade80', 'RETRO'], cinematic: ['#111', '#000', '#fff', '#888', 'FILM'], comic: ['#7c3aed', '#ec4899', '#fde047', '#fde047', 'WOW!'], minimal: ['#1b2230', '#0f141c', '#fff', '#fff', 'gra']
};
function menuArt(id) {
  const [c1, c2, tc, bc, name] = MENU_LOOK[id] || MENU_LOOK.classic;
  if (id === 'none') return svg(tree(30, 62, 1.1) + person(70, 62, { s: 1 }) + sun(96, 14, 6), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 60) + `<path d="M60 8 l-6 -6 M60 8 l6 -6" stroke="#fff" stroke-width="0"/>`) + '';
  let out = sky(c1, c2) + (id === 'cinematic' ? rect(0, 0, W, 11, '#000') + rect(0, H - 11, W, 11, '#000') : '');
  const glow = id === 'neon' ? 'filter="url(#blur)"' : '';
  out += txt(60, 30, name, id === 'cinematic' ? 11 : 16, tc, id === 'minimal' ? 500 : 900, 'middle', id === 'comic' ? 'stroke="#1e1b4b" stroke-width="1.4" paint-order="stroke"' : '');
  const bw = id === 'minimal' ? 34 : 40;
  out += id === 'retro' || id === 'cinematic' || id === 'neon' ? `<rect x="${60 - bw / 2}" y="44" width="${bw}" height="10" fill="none" stroke="${bc}" stroke-width="1.2"/>` : id === 'minimal' ? rect(60 - bw / 2, 52, bw, 1, '#fff8') : rect(60 - bw / 2, 44, bw, 11, bc, 3);
  out += txt(60, 51.5, id === 'minimal' ? 'Graj' : '▶ GRAJ', 6, id === 'retro' || id === 'neon' || id === 'cinematic' ? bc : id === 'comic' ? '#1e1b4b' : '#fff', 800);
  out += `<rect x="${60 - bw / 2}" y="${id === 'minimal' ? 60 : 58}" width="${bw}" height="${id === 'minimal' ? 1 : 8}" fill="none" stroke="${id === 'minimal' ? '#fff8' : bc}" stroke-width="${id === 'minimal' ? 0 : 0.8}" opacity=".7"/>`;
  return svg(out);
}
const LOAD_LOOK = { none: ['#7ec8f5', '#cfeaff'], engine: ['#0b1420', '#0b1420'], bars: ['#0b1220', '#0b1220'], neon: ['#3b0764', '#030712'], retro: ['#001a00', '#001a00'], cinematic: ['#000', '#000'], tips: ['#1e3a8a', '#0f766e'] };
function loadArt(id) {
  if (id === 'none') return svg(person(60, 66, { s: 1.2 }) + sun(94, 14, 6), sky('#7ec8f5', '#cfeaff') + ground('#5aa045', 62));
  const [a, b] = LOAD_LOOK[id] || LOAD_LOOK.bars;
  const barC = id === 'neon' ? '#d946ef' : id === 'retro' ? '#4ade80' : id === 'cinematic' ? '#fff' : '#22d3ee';
  let o = sky(a, b);
  if (id === 'engine') o += [0, 1, 2, 3, 4].map(i => rect(12, 14 + i * 7, 20 + (i * 13) % 50, 2.5, '#4ade80', 1)).join('') + rect(12, 58, 96, 4, '#1f2937', 2) + rect(12, 58, 70, 4, '#22d3ee', 2);
  else if (id === 'tips') o += rect(14, 20, 92, 30, '#0006', 6) + rect(22, 28, 76, 3, '#fff9', 1) + rect(22, 35, 60, 3, '#fff6', 1) + rect(14, 60, 92, 4, '#fff3', 2) + rect(14, 60, 54, 4, '#fff', 2);
  else { o += txt(60, 30, id === 'retro' ? 'LOADING' : 'Ładowanie', 10, id === 'neon' ? '#f0abfc' : id === 'retro' ? '#4ade80' : '#fff', id === 'cinematic' ? 300 : 800); o += id === 'retro' ? `<rect x="14" y="44" width="92" height="9" fill="none" stroke="#4ade80" stroke-width="1.4"/>` + Array.from({ length: 8 }, (_, i) => rect(16 + i * 8, 46, 6, 5, '#4ade80')).join('') : rect(14, 46, 92, id === 'cinematic' ? 1.5 : 5, '#fff2', 2.5) + rect(14, 46, 58, id === 'cinematic' ? 1.5 : 5, barC, 2.5); o += rect(30, 62, 60, 2.2, '#fff4', 1); }
  return svg(o);
}
function helperArt(tone) {
  const col = { funny: '#f59e0b', friendly: '#2dd4bf', serious: '#94a3b8', off: '#475569' }[tone] || '#2dd4bf';
  const line = { funny: 'Auć! Spokojnie…', friendly: 'Dasz radę!', serious: 'Cel: meta.', off: '' }[tone];
  let o = sky('#1b2a44', '#2b3f66') + ground('#3a6a3a', 62) + circ(26, 44, 12, col) + txt(26, 49, tone === 'off' ? '×' : 'K', 15, '#0b1220', 900);
  if (tone === 'funny') o += circ(22, 41, 1.4, '#0b1220') + circ(30, 41, 1.4, '#0b1220') + `<path d="M21 47 q5 5 10 0" stroke="#0b1220" stroke-width="1.5" fill="none"/>`;
  if (tone !== 'off') o += rect(44, 22, 68, 24, '#fff', 8) + poly('46,40 42,48 54,44', '#fff') + txt(78, 37, line, 7, '#1b2230', 700);
  else o += rect(44, 26, 68, 16, '#fff2', 6) + txt(78, 37, 'cisza', 7, '#fff8', 600);
  return svg(o);
}
function feelArt(id) {
  const speed = { normal: 2, fast: 4, floaty: 2, heavy: 1, turbo: 5 }[id];
  let o = sky('#9ad4f7', '#e6f4ff') + ground('#5aa045', 62);
  const y = id === 'floaty' || id === 'turbo' ? 50 : 66;
  if (id === 'floaty' || id === 'turbo') o += `<path d="M20 66 Q60 20 100 66" stroke="#fff" stroke-width="1.5" fill="none" stroke-dasharray="3 3"/>`;
  for (let i = 0; i < speed; i++) o += rect(18 + i * 3, 52 + i * 3, 20 + (i % 2) * 8, 1.6, '#fff', 1);
  o += person(id === 'heavy' ? 66 : 70, y, { s: id === 'heavy' ? 1.1 : 1, shirt: id === 'turbo' ? '#e63946' : '#3c6fd1' });
  if (id === 'heavy') o += rect(56, 66, 22, 5, '#4a4f58', 2) + txt(67, 70.4, 'KG', 4.4, '#fff', 800);
  return svg(o);
}
function camArt(id) {
  const s = { close: 1.8, normal: 1.2, far: 0.7, wide: 1.0 }[id];
  let o = sky('#9ad4f7', '#e6f4ff') + ground('#5aa045', 56) + tree(18, 60, 0.8) + tree(100, 60, 0.7) + house(80, 60);
  o += person(60, 68, { s });
  if (id === 'wide') o += `<path d="M0 0 L60 44 L0 80 M120 0 L60 44 L120 80" stroke="#fff6" stroke-width="1" fill="none"/>`;
  o += `<rect x="3" y="3" width="114" height="74" fill="none" stroke="#fff" stroke-width="1.4" stroke-dasharray="6 4" rx="4"/>`;
  return svg(o);
}
const eSpeedArt = (id) => { const n = { slow: 1, normal: 2, fast: 4 }[id]; let o = sky('#6a4a5a', '#a88a8a') + ground('#4a3a3a', 62); for (let i = 0; i < n; i++) o += rect(12 + i * 4, 46 + i * 4, 18, 1.6, '#fff', 1); o += person(54, 66, { s: 1.15, shirt: '#2c4a7a', hat: 'cap', hatC: '#1f2a3a' }) + person(92, 66, { s: 0.9 }); return svg(o); };
const timeAmtArt = (id) => { const f = { relaxed: 0.8, normal: 0.5, tight: 0.2 }[id]; const a = f * Math.PI * 2; let o = sky('#f4f6fb', '#ffffff') + circ(60, 40, 26, '#fff', 'stroke="#1b2230" stroke-width="3"') + `<path d="M60 40 L60 14 A26 26 0 ${f > 0.5 ? 1 : 0} 1 ${60 + 26 * Math.sin(a)} ${40 - 26 * Math.cos(a)} Z" fill="${id === 'tight' ? '#e63946' : id === 'relaxed' ? '#22c55e' : '#3b82f6'}" opacity=".85"/>` + circ(60, 40, 2.4, '#1b2230'); return svg(o); };
function hudArt(id) {
  let o = sky('#9ad4f7', '#e6f4ff') + ground('#5aa045', 60) + person(60, 66, { s: 1 });
  if (id === 'score') o += rect(6, 6, 38, 12, '#0b1220cc', 4) + txt(25, 15, '1240', 8);
  if (id === 'timer') o += rect(76, 6, 38, 12, '#0b1220cc', 4) + txt(95, 15, '02:15', 8);
  if (id === 'controls') o += rect(10, 62, 100, 12, '#0b1220aa', 4) + txt(60, 71, 'WASD · Spacja · Esc', 6.4, '#fff', 600);
  if (id === 'vignette') o += `<defs><radialGradient id="vg"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#vg)"/>`;
  return svg(o);
}
const SCN = {
  fair: () => circ(40, 34, 20, 'none', 'stroke="#e63946" stroke-width="2.5"') + [0, 1, 2, 3, 4, 5].map(i => circ(40 + Math.cos(i * 1.047) * 20, 34 + Math.sin(i * 1.047) * 20, 3, ['#ffd23f', '#3a8fd6', '#e63946'][i % 3])).join('') + rect(38.6, 34, 2.8, 30, '#8a919c') + rect(78, 44, 28, 20, '#f2a7b0', 3) + poly('76,46 92,36 108,46', '#e63946'),
  graveyard: () => [20, 48, 80].map((x, i) => rect(x, 40 + i * 2, 16, 24 - i * 2, '#9aa0a8', 3) + rect(x + 7, 44 + i * 2, 2, 10, '#555') + rect(x + 4, 47 + i * 2, 8, 2, '#555')).join('') + circ(98, 18, 8, '#fff6c4'),
  scifi: () => `<ellipse cx="60" cy="34" rx="30" ry="8" fill="#9aa0a8"/><ellipse cx="60" cy="28" rx="13" ry="10" fill="#9fd3ff" opacity=".8"/>` + [36, 48, 60, 72, 84].map(x => circ(x, 36, 2, '#ffd23f')).join('') + poly('46,62 74,62 66,40 54,40', '#ffe58a44'),
  market: () => rect(16, 42, 38, 20, '#a3c586', 2) + Array.from({ length: 6 }, (_, i) => rect(14 + i * 7, 34, 7, 9, i % 2 ? '#fff' : '#d62b2b')).join('') + rect(66, 50, 30, 12, '#9a6a3a', 2) + circ(72, 63, 5, '#6b4a2b') + circ(92, 63, 5, '#6b4a2b'),
  beach: () => `<rect y="52" width="120" height="28" fill="#f3dfae"/>` + rect(30, 24, 2, 34, '#d9d2c5') + poly('14,30 30,16 46,30', '#e63946') + poly('30,16 38,30 46,30', '#fff') + rect(70, 46, 18, 10, '#3a8fd6', 2) + circ(100, 60, 6, '#ffd23f'),
  fairy: () => rect(24, 40, 12, 22, '#f4ecd8', 3) + `<ellipse cx="30" cy="40" rx="20" ry="12" fill="#d62b2b"/>` + [-8, 0, 8].map(d => circ(30 + d, 36, 2.2, '#fff')).join('') + [0, 1, 2, 3, 4, 5, 6].map(i => `<path d="M${60 + i * 8},${60 - (i * 3) % 6} q4,-14 8,0" stroke="${['#e63946', '#f4a261', '#ffd23f', '#4caf50', '#3a8fd6', '#7b4fd6', '#a855f7'][i]}" stroke-width="2.4" fill="none"/>`).join(''),
  town: () => rect(10, 20, 30, 42, '#6b7a8a') + rect(44, 32, 26, 30, '#8a7a6a') + rect(76, 14, 30, 48, '#5a6a7a') + [0, 1, 2, 3].map(i => rect(16, 26 + i * 9, 6, 4, '#ffe39a') + rect(28, 26 + i * 9, 6, 4, '#ffe39a')).join('') + rect(48, 38, 18, 4, '#f0abfc') + rect(80, 22, 22, 4, '#22d3ee'),
  treasure: () => poly('14,62 44,22 74,62', '#d9b86a') + poly('44,22 44,62 74,62', '#c4a050') + rect(84, 48, 24, 14, '#6b4a2b', 2) + rect(84, 44, 24, 6, '#d9b84a', 2) + circ(96, 52, 2, '#ffd23f')
};
function scnArt(id) { const night = id === 'graveyard' || id === 'scifi'; return svg((SCN[id] || (() => ''))(), night ? sky('#1a1f3a', '#3a4a6a') + ground('#2f4a2f', 60) : id === 'beach' ? sky('#7ec8f5', '#cfeaff') + ground('#4aa6d6', 52) : sky('#8cd0f5', '#dff2ff') + ground('#5aa045', 62)); }
const IDEA_SCENES = {
  castle: () => sky('#1a1f3a', '#3a4a6a') + ground('#2f3a2f', 62) + rect(40, 24, 40, 38, '#8a8f98') + [0, 1, 2, 3].map(i => rect(40 + i * 11, 18, 7, 7, '#8a8f98')).join('') + rect(56, 44, 8, 18, '#3a2a1a') + circ(98, 14, 6, '#fff6c4') + person(24, 62, { s: 0.9, hat: 'helmet', shirt: '#aeb4bd' }),
  race: () => sky('#1a1f3a', '#6a3a6a') + `<rect y="54" width="120" height="26" fill="#2a2c32"/>` + [10, 40, 70, 100].map(x => rect(x, 66, 14, 2, '#f2c12e')).join('') + car(62, 66, '#d62b2b', 'sportcar') + rect(0, 40, 120, 2, '#f0abfc55'),
  pirate: () => sky('#7ec8f5', '#cfeaff') + `<rect y="58" width="120" height="22" fill="#e0c48a"/>` + rect(70, 46, 28, 16, '#6b4a2b', 2) + rect(70, 42, 28, 6, '#d9b84a', 2) + circ(84, 52, 2.4, '#ffd23f') + person(34, 64, { s: 1, hat: 'pirate', shirt: '#8b2c2c' }) + sun(100, 14, 6),
  zombie: () => sky('#1a2230', '#3a4a5a') + ground('#2a3a2a', 62) + person(40, 66, { s: 1, skin: '#7a9a5a', shirt: '#5a6a4a' }) + person(80, 66, { s: 1, skin: '#7a9a5a', shirt: '#4a5a3a' }) + circ(100, 14, 6, '#d8e4c0'),
  parkour: () => sky('#1b1040', '#4c1d95') + rect(8, 56, 26, 5, '#22d3ee') + rect(48, 44, 26, 5, '#f0abfc') + rect(88, 32, 26, 5, '#22d3ee') + person(20, 56, { s: 0.7, shirt: '#25252b', pants: '#25252b' }),
  farm: () => sky('#9ad4f7', '#e6f4ff') + ground('#6aaa4a', 56) + house(12, 62) + animal('cow', 72, 66) + animal('sheep', 100, 64) + sun(100, 12, 6),
  space: () => sky('#05081a', '#1a2a5a') + circ(90, 22, 12, '#c07a4a') + [[10, 12], [30, 30], [60, 10], [44, 20]].map(([x, y]) => circ(x, y, 0.9, '#fff')).join('') + ground('#6a6a72', 62) + person(36, 62, { s: 1, hat: 'astro', shirt: '#f2f2f2', hair: false }),
  boss: () => sky('#6a3a2a', '#d98a4a') + ground('#7a5a3a', 62) + person(78, 66, { s: 2, hat: 'helmet', shirt: '#6a3a3a', cape: '#8b1a1a' }) + person(26, 66, { s: 1, hat: 'helmet', shirt: '#aeb4bd' }),
  maze: () => sky('#1a2230', '#2a3a4a') + ground('#2a3a2a', 0) + [[10, 10, 100, 4], [10, 10, 4, 60], [10, 66, 100, 4], [106, 10, 4, 60], [30, 24, 4, 42], [50, 10, 4, 36], [70, 34, 4, 36], [30, 24, 24, 4], [70, 34, 26, 4]].map(([x, y, w, h]) => rect(x, y, w, h, '#4a7a4a')).join('') + circ(98, 58, 4, '#ffd23f') + circ(20, 58, 3, '#3c6fd1'),
  chill: () => sky('#f4a261', '#fde4c0') + ground('#6aaa4a', 58) + tree(24, 62, 1.2) + animal('dog', 66, 64) + person(88, 64, { s: 1, hat: 'chef', shirt: '#f4f4f4' }) + sun(60, 40, 12, '#ffb347')
};
const MUSIC_COL = { calm: '#86efac', happy: '#fde047', tense: '#f87171', adventure: '#fb923c', phonk: '#ef4444', synthwave: '#f0abfc', chiptune: '#4ade80', epic: '#f59e0b', lofi: '#a5b4fc', techno: '#22d3ee', horror: '#a3a3a3', auto: '#60a5fa', none: '#64748b' };
function musicArt(id) {
  const c = MUSIC_COL[id] || '#60a5fa';
  let o = sky('#0b1220', id === 'synthwave' ? '#4c1d95' : '#1b2a44');
  if (id === 'none') return svg(o + txt(60, 46, '🔇', 24, '#fff6'));
  const n = 14, seed = id.length * 7;
  for (let i = 0; i < n; i++) { const h = 10 + ((i * 37 + seed * 13) % 34) * (id === 'phonk' || id === 'techno' ? 1.2 : id === 'calm' || id === 'lofi' ? 0.6 : 0.9); o += rect(10 + i * 7.4, 66 - h, 5, h, c, 1.5); }
  if (id === 'phonk') o += `<circle cx="96" cy="20" r="6" fill="none" stroke="${c}" stroke-width="2"/>` + txt(96, 23, '♪', 8, c);
  return svg(o);
}
function moreArt(key, option) {
  { const x = art2(key, option); if (x) return x; }
  if (key.startsWith('menu-')) return menuArt(key.slice(5));
  if (key.startsWith('load-')) return loadArt(key.slice(5));
  if (key.startsWith('helper-')) return helperArt(key.slice(7));
  if (key.startsWith('feel-')) return feelArt(key.slice(5));
  if (key.startsWith('cam-')) return camArt(key.slice(4));
  if (key.startsWith('espeed-')) return eSpeedArt(key.slice(7));
  if (key.startsWith('timeamt-')) return timeAmtArt(key.slice(8));
  if (key.startsWith('hud-')) return hudArt(key.slice(4));
  if (key.startsWith('scn-')) return scnArt(key.slice(4));
  if (key.startsWith('mus-')) return musicArt(key.slice(4));
  if (key.startsWith('idea-')) return svg(IDEA_SCENES[key.slice(5)]?.() || '');
  return '';
}

export function art(key, option = {}) { return animateArt(key, artBase(key, option)); }
function artBase(key, option = {}) {
  if (!key) return '';
  { const m = moreArt(key, option); if (m) return m; }
  if (key === 'color') return svg(person(60, 70, { s: 1.5, shirt: option.id }) + rect(0, 70, 120, 10, '#00000012'), sky('#f4f6fb', '#ffffff'));
  if (key.startsWith('hero-')) {
    const role = key.slice(5);
    const stage = role === 'zombie' || role === 'skeleton' ? sky('#4a4f6a', '#9aa0c0') + ground('#3d6a35', 70) : role === 'astronaut' ? sky('#0a1430', '#3a4a8a') + ground('#8a8a92', 70) : sky('#bfe4ff', '#eaf6ff') + ground('#5aa045', 70);
    return svg(person(60, 72, { s: 1.6, ...(ROLE[role] || {}) }), stage);
  }
  if (key.startsWith('veh-')) { const k = key.slice(4); const col = { car: '#d94a3a', sportcar: '#d62b2b', racecar: '#1f5fd6', suv: '#2f6f4f', jeep: '#6b7a3a', pickup: '#b5532f', taxi: '#f2c12e', police: '#f4f4f4', monstertruck: '#d62b2b', scooter: '#2dd4bf', icecreamtruck: '#ffd6e0', limo: '#15171b' }[k]; return svg(car(60, 62, col, k), sky('#bfe4ff', '#eaf6ff') + ground('#3a3c40', 52)); }
  if (key.startsWith('bonus-')) return bonusIcon(key.slice(6));
  if (key.startsWith('extra-')) return EXTRA[key.slice(6)]?.() || '';
  if (key.startsWith('lives-') && !SCENES[key]) {
    const n = Number(key.slice(6));
    return svg(Array.from({ length: n }, (_, i) => { const x = 60 - (n - 1) * 8 + i * 16; return circ(x - 3, 40, 4.6, '#ff4d6d') + circ(x + 3, 40, 4.6, '#ff4d6d') + poly(`${x - 7.6},42 ${x + 7.6},42 ${x},52`, '#ff4d6d'); }).join(''), sky('#f4f6fb', '#ffffff'));
  }
  return SCENES[key]?.(option) || '';
}
export const heroArt = (role) => art('hero-' + role);

// Podgląd na żywo w kreatorze: scena składana z odpowiedzi (pora dnia, motyw, pogoda, bohater, wróg, dekoracje).
export function previewArt(a) {
  const TIME = { morning: ['#ffb88a', '#ffe9c8'], noon: ['#6fb5f0', '#cfeaff'], sunset: ['#f08a5a', '#fde4c0'], night: ['#0b1230', '#2a3a6a'] }[a.time] || ['#6fb5f0', '#cfeaff'];
  const GR = { meadow: '#5aa045', forest: '#3f7a35', desert: '#d9b86a', winter: '#e8f0fa', city: '#6b7078' }[a.theme] || '#5aa045';
  let o = sky(TIME[0], TIME[1]) + (a.time === 'night' ? [[12, 10], [40, 18], [78, 8], [100, 22], [60, 14]].map(([x, y]) => circ(x, y, 0.9, '#fff')).join('') + circ(98, 14, 6, '#fff6c4') : a.time === 'sunset' ? sun(96, 40, 9, '#ffb347') : sun(100, 14, 7));
  o += mountain(-10, 70, 22, a.theme === 'desert' ? '#c4a060' : '#7a8a9a', a.theme !== 'desert') + mountain(50, 80, 28, a.theme === 'desert' ? '#b8944f' : '#6a7a8a', a.theme !== 'desert');
  o += ground(GR, 56);
  if (a.theme === 'city') o += rect(6, 30, 18, 30, '#59616d') + rect(28, 38, 14, 22, '#6b7380') + rect(96, 34, 16, 26, '#59616d') + [0, 1, 2].map(i => rect(10, 36 + i * 8, 4, 3, '#ffe39a') + rect(17, 36 + i * 8, 4, 3, '#ffe39a')).join('');
  else if (a.theme === 'desert') o += rect(12, 44, 3, 14, '#4f8a3c', 1) + rect(8, 48, 3, 6, '#4f8a3c', 1) + rect(15, 50, 3, 5, '#4f8a3c', 1) + rect(104, 46, 3, 12, '#4f8a3c', 1);
  else if (a.theme === 'winter') o += pine(12, 60, 1, '#2f6b3a') + pine(104, 58, 0.9, '#2f6b3a') + circ(30, 58, 3, '#fff');
  else o += tree(12, 60, 1) + tree(106, 58, 0.9) + (a.theme === 'forest' ? tree(30, 56, 0.8, '#2f6b3a') : '');
  const sc = (a.scenery || [])[0];
  if (sc && SCN[sc]) o += `<g transform="translate(70,22) scale(.34)">${SCN[sc]()}</g>`;
  if (a.kind === 'race') { o += `<rect y="62" width="120" height="18" fill="#2a2c32"/>` + [8, 40, 72, 104].map(x => rect(x, 70, 14, 2, '#f2c12e')).join('') + car(46, 72, a.heroColor || '#d62b2b', a.vehicle || 'car'); }
  else {
    o += person(44, 66, { s: 1.05, ...(ROLE[a.hero] || {}), ...(a.hero === 'person' || ROLE[a.hero]?.shirt === undefined ? { shirt: a.heroColor } : {}) });
    if (!['parkour', 'maze', 'race', 'collect'].includes(a.kind)) o += person(88, 66, { s: 0.95, ...(ROLE[a.enemy] || { hat: 'cap', hatC: '#1f2a3a', shirt: '#2c4a7a' }) });
    if (a.kind === 'collect' || a.kind === 'hunt') o += coin(78, 58) + coin(92, 54) + coin(104, 58);
  }
  if (a.animals && a.animals !== 'none') o += animal(a.animals === 'pets' ? 'dog' : a.animals === 'wild' ? 'rabbit' : 'sheep', 22, 70);
  if (a.weather === 'haze') o += `<rect width="${W}" height="${H}" fill="#fff" opacity=".22"/>`;
  if (a.weather === 'fog') o += `<rect width="${W}" height="${H}" fill="#e8eef4" opacity=".5"/>`;
  if (Array.isArray(a.hud) && a.hud.includes('vignette')) o += `<defs><radialGradient id="pv"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".7"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#pv)"/>`;
  if (!a.hud || a.hud.includes('score')) o += rect(4, 4, 24, 8, '#0b1220aa', 3) + txt(16, 10.4, '0 pkt', 5, '#fff', 700);
  if (!a.hud || a.hud.includes('timer')) o += rect(92, 4, 24, 8, '#0b1220aa', 3) + txt(104, 10.4, '02:30', 5, '#fff', 700);
  if (a.title) o += rect(14, 28, 92, 11, '#0b1220aa', 4) + txt(60, 36, String(a.title).replace(/[<>&]/g, '').slice(0, 24), 7, '#fff', 800);
  return svg(o);
}
