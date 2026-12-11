// 1.14: animowane nakładki na ilustracje kart (SMIL w SVG): chmury, deszcz, śnieg, gwiazdy, prędkość, ogień, bąbelki, monety, serca, iskry.
// Każda karta ma „pokaz”: coś w obrazku się rusza, a po najechaniu kursorem animacja przyspiesza (CSS w editor.css).
const A = (tag, attrs, inner = '') => `<${tag} ${attrs}>${inner}</${tag}>`;
const h = (s) => { let x = 7; for (let i = 0; i < s.length; i++) x = (x * 31 + s.charCodeAt(i)) >>> 0; return x; };
const rnd = (seed, i, m) => ((seed * (i + 3) * 2654435761) >>> 0) % m;

const sparkles = (seed, n = 5, col = '#fff') => Array.from({ length: n }, (_, i) => {
  const x = 8 + rnd(seed, i, 104), y = 6 + rnd(seed, i + 9, 60), d = (1.4 + (i % 3) * 0.6).toFixed(1);
  return `<path d="M${x} ${y - 3} L${x + 0.9} ${y - 0.9} L${x + 3} ${y} L${x + 0.9} ${y + 0.9} L${x} ${y + 3} L${x - 0.9} ${y + 0.9} L${x - 3} ${y} L${x - 0.9} ${y - 0.9} Z" fill="${col}" opacity="0"><animate attributeName="opacity" values="0;0.95;0" dur="${d}s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite"/><animateTransform attributeName="transform" type="rotate" from="0 ${x} ${y}" to="90 ${x} ${y}" dur="${d}s" begin="${(i * 0.37).toFixed(2)}s" repeatCount="indefinite"/></path>`;
}).join('');
const clouds = (seed) => [0, 1].map(i => `<g opacity="0.8"><ellipse cx="0" cy="${10 + i * 12}" rx="${9 + i * 3}" ry="3.2" fill="#fff"/><ellipse cx="${5 + i * 2}" cy="${8.4 + i * 12}" rx="5.5" ry="3" fill="#fff"/><animateTransform attributeName="transform" type="translate" from="${-25 - i * 20} 0" to="${150 + i * 10} 0" dur="${24 + i * 11}s" begin="-${i * 9}s" repeatCount="indefinite"/></g>`).join('');
const drops = (seed, snow) => Array.from({ length: snow ? 22 : 24 }, (_, i) => {
  const x = rnd(seed, i, 118) + 1, d = snow ? 3 + (i % 4) * 0.7 : 0.7 + (i % 4) * 0.12;
  return snow ? `<circle cx="${x}" cy="-3" r="${(1 + (i % 3) * 0.4).toFixed(1)}" fill="#fff" opacity="0.9"><animateTransform attributeName="transform" type="translate" values="0 0;${(i % 2 ? 5 : -5)} 40;0 85" dur="${d}s" begin="-${(i * 0.43).toFixed(2)}s" repeatCount="indefinite"/></circle>`
    : `<line x1="${x}" y1="-6" x2="${x - 2}" y2="0" stroke="#cfe4ff" stroke-width="0.9" opacity="0.8"><animateTransform attributeName="transform" type="translate" from="0 -4" to="-6 88" dur="${d.toFixed(2)}s" begin="-${(i * 0.17).toFixed(2)}s" repeatCount="indefinite"/></line>`;
}).join('');
const stars = (seed) => Array.from({ length: 12 }, (_, i) => `<circle cx="${rnd(seed, i, 116) + 2}" cy="${rnd(seed, i + 5, 40) + 3}" r="${(0.7 + (i % 3) * 0.35).toFixed(1)}" fill="#fff" opacity="0.2"><animate attributeName="opacity" values="0.15;1;0.15" dur="${(1.2 + (i % 5) * 0.5).toFixed(1)}s" begin="-${(i * 0.3).toFixed(1)}s" repeatCount="indefinite"/></circle>`).join('');
const speed = () => Array.from({ length: 7 }, (_, i) => `<line x1="130" y1="${12 + i * 9}" x2="${112 + (i % 3) * 4}" y2="${12 + i * 9}" stroke="#fff" stroke-width="0.9" stroke-linecap="round" opacity="0.55"><animateTransform attributeName="transform" type="translate" from="0 0" to="-150 0" dur="${(0.7 + (i % 4) * 0.2).toFixed(2)}s" begin="-${(i * 0.21).toFixed(2)}s" repeatCount="indefinite"/></line>`).join('');
const fire = (seed) => Array.from({ length: 7 }, (_, i) => `<circle cx="${50 + rnd(seed, i, 20)}" cy="64" r="${(1.6 + (i % 3) * 0.6).toFixed(1)}" fill="${['#ffb703', '#ff7a1a', '#ffe27a'][i % 3]}" opacity="0.9"><animateTransform attributeName="transform" type="translate" from="0 0" to="${(i % 2 ? 3 : -3)} -22" dur="${(0.8 + (i % 4) * 0.2).toFixed(2)}s" begin="-${(i * 0.19).toFixed(2)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.95;0" dur="${(0.8 + (i % 4) * 0.2).toFixed(2)}s" begin="-${(i * 0.19).toFixed(2)}s" repeatCount="indefinite"/></circle>`).join('');
const bubbles = (seed) => Array.from({ length: 9 }, (_, i) => `<circle cx="${rnd(seed, i, 110) + 5}" cy="82" r="${(0.8 + (i % 3) * 0.7).toFixed(1)}" fill="none" stroke="#e6f6ff" stroke-width="0.6" opacity="0.8"><animateTransform attributeName="transform" type="translate" from="0 0" to="${(i % 2 ? 4 : -4)} -90" dur="${(3 + (i % 4) * 0.8).toFixed(1)}s" begin="-${(i * 0.7).toFixed(1)}s" repeatCount="indefinite"/></circle>`).join('');
const coins = () => [0, 1, 2].map(i => `<g><ellipse cx="${86 + i * 11}" cy="${56 - (i % 2) * 5}" rx="3.6" ry="3.6" fill="#f5c842" stroke="#b98a12" stroke-width="0.8"><animate attributeName="rx" values="3.6;0.8;3.6" dur="${(1.1 + i * 0.2).toFixed(1)}s" repeatCount="indefinite"/></ellipse><animateTransform attributeName="transform" type="translate" values="0 0;0 -4;0 0" dur="${(1.2 + i * 0.25).toFixed(2)}s" begin="-${i * 0.3}s" repeatCount="indefinite"/></g>`).join('');
const hearts = () => Array.from({ length: 5 }, (_, i) => `<text x="${14 + i * 22}" y="78" font-size="7" opacity="0"><animateTransform attributeName="transform" type="translate" from="0 0" to="0 -62" dur="${(2.6 + (i % 3) * 0.5).toFixed(1)}s" begin="${(i * 0.6).toFixed(1)}s" repeatCount="indefinite"/><animate attributeName="opacity" values="0;1;0" dur="${(2.6 + (i % 3) * 0.5).toFixed(1)}s" begin="${(i * 0.6).toFixed(1)}s" repeatCount="indefinite"/>❤</text>`).join('');
const sun = () => `<g><circle cx="100" cy="14" r="9" fill="#ffe27a" opacity="0.35"><animate attributeName="r" values="8;12;8" dur="3.4s" repeatCount="indefinite"/></circle></g>`;
const pulse = (seed) => `<circle cx="60" cy="40" r="6" fill="none" stroke="#fff" stroke-width="1.2" opacity="0"><animate attributeName="r" values="6;34" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="0.7;0" dur="2.4s" repeatCount="indefinite"/></circle>`;

// Dobiera zestaw animacji do klucza ilustracji.
export function animateArt(key, svg) {
  if (!svg || !svg.includes('</svg>') || !key) return svg;
  const k = String(key), seed = (h(k) % 997) + 3;
  let layer = '';
  if (/rain|storm/.test(k)) layer += drops(seed, false);
  else if (/snow|winter|cold|freeze/.test(k)) layer += drops(seed, true);
  else if (/night|synthwave|neon|arcade|space|scifi|horror|noir/.test(k)) layer += stars(seed);
  else if (/theme-(meadow|forest)|time-(morning|noon|sunset|cycle)|weather-clear|nature|village|farm|garden|spring|season|detail/.test(k)) layer += clouds(seed) + (/noon|morning|meadow|spring/.test(k) ? sun() : '');
  if (/race|car|veh-|drive|phonk|turbo|fast|speed|escape|hunt|jump|parkour/.test(k)) layer += speed();
  if (/fire|camp|torch|hazard|volcano|lava|boss|battle|wave|dino/.test(k)) layer += fire(seed);
  if (/beach|island|seabed|water|port|dock|pirate|fish|sea/.test(k)) layer += bubbles(seed);
  if (/coin|collect|treasure|chest|gem|bonus|shop|stars|market/.test(k)) layer += coins();
  if (/heart|life|lives|health/.test(k)) layer += hearts();
  if (/music|mus-|menu|loading|helper|hud/.test(k)) layer += pulse(seed);
  layer += sparkles(seed, /extra|rule|landmark|guide|challenge|idea|kind/.test(k) ? 6 : 3, /night|neon/.test(k) ? '#ffd1ff' : '#fff');
  return svg.replace('</svg>', `<g class="art-anim" pointer-events="none">${layer}</g></svg>`);
}
