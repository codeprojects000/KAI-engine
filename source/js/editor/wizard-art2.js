// Obrazki 1.08 do kart kreatora: style obrazu (ta sama scena z różnym filtrem), jazda, detale, klocki zasad, nowe pomysły.
import { LOOK_OPTIONS } from '../shared/gen/settings-opts.js';

const svg = (inner) => `<svg viewBox="0 0 120 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${inner}</svg>`;
const r = (x, y, w, h, c, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${c}"/>`;
const c = (x, y, rad, col) => `<circle cx="${x}" cy="${y}" r="${rad}" fill="${col}"/>`;
const grad = (id, a, b) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="120" height="80" fill="url(#${id})"/>`;
const tree = (x, y, s = 1, col = '#2f7a3a') => r(x - 1.5 * s, y - 8 * s, 3 * s, 8 * s, '#6b4a2b') + c(x, y - 11 * s, 7 * s, col) + c(x - 4 * s, y - 8 * s, 4.5 * s, col);
const house = (x, y, s = 1, wall = '#e8d9b8', roof = '#b8453a') => r(x, y - 12 * s, 16 * s, 12 * s, wall) + `<polygon points="${x - 2 * s},${y - 12 * s} ${x + 8 * s},${y - 21 * s} ${x + 18 * s},${y - 12 * s}" fill="${roof}"/>` + r(x + 6 * s, y - 7 * s, 4 * s, 7 * s, '#6b4a2b') + r(x + 11.5 * s, y - 9 * s, 3 * s, 3 * s, '#9fd3ff');
const car = (x, y, col = '#d94a3a', s = 1) => r(x, y - 5 * s, 22 * s, 6 * s, col, 2) + r(x + 5 * s, y - 9 * s, 11 * s, 5 * s, col, 2) + r(x + 6.5 * s, y - 8 * s, 8 * s, 3.2 * s, '#bfe3ff') + c(x + 5 * s, y + 1.5 * s, 2.6 * s, '#222') + c(x + 17 * s, y + 1.5 * s, 2.6 * s, '#222');
const scene = (day = true) => grad('s' + (day ? 'd' : 'n'), day ? '#7ec8ff' : '#141a44', day ? '#d9f1ff' : '#4a4f8a') + (day ? c(96, 16, 8, '#ffe27a') : c(96, 16, 6, '#f3f0d0')) + r(0, 52, 120, 28, day ? '#58a04a' : '#264a35') + tree(14, 58, 1.1) + house(40, 62, 1) + tree(76, 60, 0.9) + car(84, 70, '#d94a3a', 0.9);

const SCENES = {
  cycle: () => svg(`<defs><linearGradient id="cy" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffb36b"/><stop offset=".35" stop-color="#7ec8ff"/><stop offset=".7" stop-color="#6a4a8a"/><stop offset="1" stop-color="#141a44"/></linearGradient></defs><rect width="120" height="80" fill="url(#cy)"/>` + c(22, 30, 7, '#ffe27a') + c(98, 22, 6, '#f3f0d0') + r(0, 56, 120, 24, '#2f5a3a') + `<path d="M10 50 Q60 0 110 50" stroke="#fff" stroke-width="1.4" fill="none" stroke-dasharray="3 3"/>`),
  rule2: (kind) => svg(grad('r2', '#3a2a6a', '#7a4ab8') + `<text x="60" y="52" font-size="38" text-anchor="middle">${kind === 'shop' ? '🛒' : '🎯'}</text>`),
  weather: (k) => {
    const dark = k === 'storm';
    const drops = Array.from({ length: k === 'snow' ? 30 : 34 }, (_, i) => k === 'snow' ? `<circle cx="${(i * 41) % 118 + 2}" cy="${(i * 19) % 70 + 4}" r="1.6" fill="#fff"/>` : `<line x1="${(i * 37) % 120}" y1="${(i * 17) % 60}" x2="${(i * 37) % 120 - 3}" y2="${(i * 17) % 60 + 9}" stroke="#d8e4ff" stroke-width=".9"/>`).join('');
    return svg(grad('w' + k, dark ? '#242a3c' : k === 'snow' ? '#aebccf' : '#5a6a86', dark ? '#59607a' : k === 'snow' ? '#e8eef6' : '#9aa8c0') + r(0, 56, 120, 24, k === 'snow' ? '#f2f6fb' : '#3f6a45') + tree(22, 60, 1.1, k === 'snow' ? '#e8f0f0' : '#2f6a3a') + house(66, 64, 1) + drops + (dark ? '<polygon points="82,8 74,26 82,26 76,42 92,20 84,20 90,8" fill="#ffe27a"/>' : ''));
  },
  gardens: () => svg(grad('gg', '#8fd3ff', '#e6f6ff') + r(0, 50, 120, 30, '#5fae4f') + house(20, 62, 1.3) + r(48, 62, 28, 2, '#e9e2cf') + r(48, 58, 2, 8, '#e9e2cf') + r(56, 58, 2, 8, '#e9e2cf') + r(64, 58, 2, 8, '#e9e2cf') + c(86, 62, 5, '#e85d8f') + c(94, 63, 4, '#f5c842') + c(102, 62, 5, '#c44fd8') + c(78, 70, 5, '#2f7a3a') + r(100, 54, 2, 12, '#444') + c(101, 52, 3, '#ffe27a')),
  streetlife: () => svg(grad('sl', '#ffb27a', '#2a2a55') + r(0, 52, 120, 28, '#3a3c40') + r(0, 64, 120, 2, '#d8c25a') + [10, 40, 70, 100].map(x => r(x, 28, 2, 26, '#555') + c(x + 1, 27, 4, '#ffe27a') + `<ellipse cx="${x + 1}" cy="56" rx="9" ry="3" fill="#ffe27a" opacity=".25"/>`).join('') + r(52, 54, 14, 3, '#8a5a2b') + r(52, 50, 14, 2, '#8a5a2b')),
  cityblocks: () => svg(grad('cb', '#9ad0ff', '#e8f4ff') + r(0, 40, 120, 40, '#a7a7a2') + r(0, 52, 120, 8, '#3a3c40') + r(50, 30, 8, 50, '#3a3c40') + r(10, 24, 18, 22, '#c97a5a', 1) + r(78, 20, 22, 28, '#6a8fc9', 1) + r(30, 30, 14, 16, '#e0c070', 1) + r(60, 55, 3, 2, '#fff') + r(64, 55, 3, 2, '#fff')),
  roadtype: (k) => svg(grad('rt', '#9ad0ff', '#e8f4ff') + r(0, 40, 120, 40, { dirt: '#8a6a45', cobble: '#7d7468', highway: '#2c2e33' }[k] || '#3a3c40') + (k === 'cobble' ? Array.from({ length: 30 }, (_, i) => r((i * 13) % 116, 42 + (i * 7) % 34, 8, 5, '#9a9184', 1)).join('') : r(0, 60, 120, 2, k === 'highway' ? '#fff' : '#e9d65a')) + car(60, 56, '#d6502b', 1.2)),
  season: (k) => svg(grad('se', k === 'winter' ? '#cfe3f2' : '#9ad0ff', k === 'autumn' ? '#ffd9a8' : '#eaf6ff') + r(0, 52, 120, 28, k === 'winter' ? '#f1f5f9' : k === 'autumn' ? '#9a6a3a' : '#5db04a') + [20, 60, 96].map(x => r(x, 34, 4, 20, '#6b4a2b') + c(x + 2, 30, 13, { spring: '#7fd16b', autumn: '#d9822b', winter: '#e8f1f8' }[k])).join('')),
  rain: () => svg(grad('ra', '#2b2f55', '#7a5a8a') + r(0, 54, 120, 26, '#25262c') + r(0, 66, 120, 2, '#556') + car(40, 66, '#1f5fd6', 1.3) + Array.from({ length: 26 }, (_, k) => `<line x1="${(k * 17) % 120}" y1="${(k * 23) % 50}" x2="${(k * 17) % 120 - 3}" y2="${(k * 23) % 50 + 9}" stroke="#c8d8ff" stroke-width=".8" opacity=".7"/>`).join('')),
  island: () => svg(grad('is', '#8fd8ff', '#e8f8ff') + r(0, 52, 120, 28, '#2f86c0') + `<ellipse cx="60" cy="56" rx="44" ry="10" fill="#f0d98a"/>` + `<path d="M58 56 q-1 -18 -3 -26" stroke="#7a5a2b" stroke-width="2.4" fill="none"/>` + c(55, 28, 7, '#2f9a4a') + r(78, 50, 12, 7, '#8a5a2b', 1) + r(78, 50, 12, 2, '#f5c842') + c(98, 14, 8, '#ffe27a')),
  village: () => svg(grad('vi', '#ffd9a8', '#f0f8ff') + r(0, 54, 120, 26, '#7fbf5a') + house(8, 64, 1.1, '#f1e0c0', '#a84432') + house(48, 66, 1.3, '#d9e8f0', '#6a4a8a') + tree(100, 64, 1.2, '#4a9a3a') + c(30, 70, 3, '#e85d8f') + c(36, 71, 3, '#f5c842') + r(80, 70, 8, 5, '#fff', 2) + c(84, 70, 3, '#111')),
  snow: () => svg(grad('sn', '#9fb8d8', '#e8eef8') + r(0, 54, 120, 26, '#f4f8ff') + [20, 50, 90].map(x => `<polygon points="${x},${58} ${x + 8},${58} ${x + 4},${34}" fill="#2f5a4a"/><polygon points="${x + 1},${46} ${x + 7},${46} ${x + 4},${36}" fill="#fff"/>`).join('') + [14, 40, 70, 104].map((x, k) => c(x, 12 + (k * 13) % 30, 1.5, '#fff')).join('')),
  arcade: () => svg(grad('ar', '#1a0a3a', '#6a1a7a') + r(10, 24, 30, 50, '#2a1a5a', 2) + r(14, 30, 22, 16, '#22d3ee') + c(22, 56, 3, '#f5c842') + c(30, 56, 3, '#ef4444') + r(52, 24, 30, 50, '#2a1a5a', 2) + r(56, 30, 22, 16, '#f0abfc') + c(64, 56, 3, '#4ade80') + r(92, 20, 20, 8, '#22d3ee', 3)),
  jungle: () => svg(grad('ju', '#2a5a3a', '#bfe8a0') + [8, 30, 56, 84, 106].map((x, k) => tree(x, 76, 1.6 + (k % 2) * .5, k % 2 ? '#1f6a3a' : '#2f8a3a')).join('') + c(100, 14, 6, '#ffe27a')),
  detail: (n) => svg(scene(true) + Array.from({ length: n }, (_, k) => k % 3 === 0 ? c((k * 37) % 116 + 4, 60 + (k * 11) % 16, 2, '#e85d8f') : k % 3 === 1 ? r((k * 29) % 112 + 4, 62 + (k * 7) % 14, 4, 3, '#8a8a90', 1.5) : c((k * 23) % 116 + 4, 64 + (k * 13) % 12, 2.4, '#2f7a3a')).join('')),
  drive: (kind) => svg(scene(kind !== 'real') + (kind === 'arcade' ? '<path d="M6 76 q30 -10 60 0 t50 -4" stroke="#fff" stroke-width="1.5" fill="none" stroke-dasharray="4 3"/>' : '') + (kind === 'mirror' ? '<text x="30" y="30" font-size="22" fill="#fff" stroke="#000" stroke-width=".6">⇆</text>' : kind === 'chill' ? '<text x="30" y="30" font-size="20" fill="#fff">🌿</text>' : kind === 'real' ? '<text x="30" y="30" font-size="20" fill="#fff">🛞</text>' : '<text x="30" y="30" font-size="20" fill="#ffd54a">⚡</text>')),
  rule: (kind) => {
    const icon = { checkpoints: '🚩', chests: '🧰', waves: '👾', story: '📜', hearts: '💗', bonusTime: '⭐' }[kind] || '✨';
    return svg(grad('ru', '#3a2a6a', '#7a4ab8') + `<text x="60" y="52" font-size="38" text-anchor="middle">${icon}</text>` + r(10, 62, 100, 3, '#ffffff33', 1.5) + r(10, 62, 100 * ({ checkpoints: .6, chests: .4, waves: .8, story: .3, hearts: .5, bonusTime: .7 }[kind] || .5), 3, '#f5c842', 1.5));
  }
};

// 1.14: karty punktów orientacyjnych, prowadzenia, wyzwań i scenek (duży symbol na tle w kolorze kategorii).
const EMO = {
  'landmark-lighthouse': ['🗼', '#7ec8ff', '#e8f6ff'], 'landmark-windmill': ['🌬️', '#9ad0ff', '#f6efd8'], 'landmark-clocktower': ['🕰️', '#ffd9a8', '#fff4e0'], 'landmark-obelisk': ['🗿', '#bcd', '#f1e8d0'],
  'landmark-statue': ['🐎', '#cfd6e6', '#f2f4f8'], 'landmark-baobab': ['🌳', '#ffcf8a', '#fff1d6'], 'landmark-waterfall': ['💦', '#3a7ab8', '#bfe6ff'], 'landmark-volcano': ['🌋', '#7a2a1a', '#ff9a4a'],
  'landmark-crystals': ['💎', '#3a1a6a', '#a78bfa'], 'landmark-crane': ['🏗️', '#ffe27a', '#fff6c8'], 'landmark-castle': ['🏰', '#9ab0ff', '#e8eeff'], 'landmark-radar': ['📡', '#1a2a4a', '#5a7ab0'],
  'guide-none': ['🧭', '#3a3f55', '#6a7090'], 'guide-signs': ['🪧', '#a8d8ff', '#f4ead0'], 'guide-trail': ['🏮', '#2a2050', '#ff9a4a'],
  'challenge-speedrun': ['⏱️', '#1a3a6a', '#5ab0ff'], 'challenge-nohit': ['🛡️', '#1a4a3a', '#5ad08a'], 'challenge-allcoins': ['🪙', '#5a4a10', '#f5c842'], 'challenge-explorer': ['🗺️', '#3a5a2a', '#e8d9a0'], 'challenge-combo': ['🔥', '#5a1a1a', '#ff8a4a']
};
const VIG_EMO = { picnic: '🧺', camp: '⛺', market: '🛒', farm: '🚜', dock: '⚓', playground: '🛝', workshop: '🔨', ruins: '🏛️', park: '⛲', roadside: '🌭', graveyard: '🪦', lab: '🔭' };
export function art2(key, option = {}) {
  if (EMO[key]) { const [e, a, b] = EMO[key]; return svg(grad('em' + key.length, a, b) + `<ellipse cx="60" cy="68" rx="34" ry="5" fill="#00000030"/><text x="60" y="56" font-size="40" text-anchor="middle">${e}</text>`); }
  if (key.startsWith('extra-vig-')) { const e = VIG_EMO[key.slice(10)] || '✨'; return svg(grad('vg' + key.length, '#9ad0ff', '#d8f0c8') + r(0, 52, 120, 28, '#6fb35a') + `<text x="60" y="62" font-size="36" text-anchor="middle">${e}</text>` + tree(14, 66, 0.9) + tree(106, 64, 0.8)); }
  if (['weather-rain', 'weather-snow', 'weather-storm'].includes(key)) return SCENES.weather(key.slice(8));
  if (key === 'time-cycle') return SCENES.cycle();
  if (key.startsWith('look-')) {
    const L = LOOK_OPTIONS.find(l => l.id === key.slice(5)) || LOOK_OPTIONS[0];
    const f = `saturate(${L.saturate}) contrast(${L.contrast}) sepia(${L.sepia}) hue-rotate(${L.hue}deg)`;
    return svg(`<g style="filter:${f}">${scene(true)}</g>` + (L.vignette ? '<defs><radialGradient id="vg"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".55"/></radialGradient></defs><rect width="120" height="80" fill="url(#vg)"/>' : ''));
  }
  if (key.startsWith('drive-')) return SCENES.drive(key.slice(6));
  if (key.startsWith('detail-')) return SCENES.detail({ sparse: 0, normal: 10, rich: 26, lush: 50 }[key.slice(7)] ?? 10);
  if (key === 'rule-shop' || key === 'rule-missions') return SCENES.rule2(key.slice(5));
  if (key.startsWith('rule-')) return SCENES.rule(key.slice(5));
  if (key === 'extra-gardens') return SCENES.gardens();
  if (key === 'extra-streetlife') return SCENES.streetlife();
  if (key === 'extra-cityblocks' || key === 'extra-citybig' || key.startsWith('extra-district-')) return SCENES.cityblocks();
  if (key === 'extra-seabed') return SCENES.season('winter').replace(/#f1f5f9/g, '#1d6fa5');
  if (key === 'rule-dynweather') return SCENES.rain();
  if (key === 'extra-regions') return SCENES.season('autumn');
  if (key.startsWith('extra-road-')) return SCENES.roadtype(key.slice(11));
  if (key.startsWith('extra-season-')) return SCENES.season(key.slice(13));
  if (key === 'idea2-rain') return SCENES.rain();
  if (key === 'idea2-island') return SCENES.island();
  if (key === 'idea2-village') return SCENES.village();
  if (key === 'idea2-snow') return SCENES.snow();
  if (key === 'idea2-arcade') return SCENES.arcade();
  if (key === 'idea2-jungle') return SCENES.jungle();
  return '';
}
