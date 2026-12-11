// Generator kodów QR (tryb bajtowy, korekcja L, wersje 1–10, do ~270 znaków). Bez zależności.
const EXP = new Array(512), LOG = new Array(256);
(() => { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
const gmul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
const rsGen = (n) => { let g = [1]; for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gmul(g[j], EXP[i]); } g = ng; } return g; };
const rsEc = (data, n) => { const g = rsGen(n), r = new Array(n).fill(0); for (const d of data) { const f = d ^ r.shift(); r.push(0); if (f) for (let i = 0; i < n; i++) r[i] ^= gmul(g[i + 1], f); } return r; };
// [dane łącznie, ec na blok, bloki g1, długość g1, bloki g2, długość g2]
const VER = [null, [19, 7, 1, 19, 0, 0], [34, 10, 1, 34, 0, 0], [55, 15, 1, 55, 0, 0], [80, 20, 1, 80, 0, 0], [108, 26, 1, 108, 0, 0], [136, 18, 2, 68, 0, 0], [156, 20, 2, 78, 0, 0], [194, 24, 2, 97, 0, 0], [232, 30, 2, 116, 0, 0], [274, 18, 2, 68, 2, 69]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
const bch = (v, poly, bits) => { let r = v << bits; const db = Math.floor(Math.log2(poly)); for (let i = Math.floor(Math.log2(r || 1)); i >= db; i--) if (r >> i & 1) r ^= poly << (i - db); return r; };
export function qrMatrix(text) {
  const bytes = [...new TextEncoder().encode(text)];
  let ver = 0; for (let v = 1; v <= 10; v++) if (bytes.length <= VER[v][0] - (v < 10 ? 2 : 3)) { ver = v; break; }
  if (!ver) throw new Error('Za dużo danych do kodu QR');
  const [total, ecn, b1, l1, b2, l2] = VER[ver], bits = [];
  const push = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push(v >> i & 1); };
  push(4, 4); push(bytes.length, ver < 10 ? 8 : 16); bytes.forEach(b => push(b, 8));
  push(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let p = 0; data.length < total; p++) data.push(p % 2 ? 0x11 : 0xec);
  const blocks = []; let o = 0;
  for (let i = 0; i < b1; i++) { blocks.push(data.slice(o, o + l1)); o += l1; }
  for (let i = 0; i < b2; i++) { blocks.push(data.slice(o, o + l2)); o += l2; }
  const ecs = blocks.map(b => rsEc(b, ecn)), out = [], maxL = Math.max(l1, l2 || 0);
  for (let i = 0; i < maxL; i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ecn; i++) for (const e of ecs) out.push(e[i]);
  const N = 17 + ver * 4, M = Array.from({ length: N }, () => new Array(N).fill(null)), fn = Array.from({ length: N }, () => new Array(N).fill(false));
  const set = (r, c, v) => { if (r >= 0 && c >= 0 && r < N && c < N) { M[r][c] = v; fn[r][c] = true; } };
  const finder = (r, c) => { for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) set(r + i, c + j, (i >= 0 && i <= 6 && (j === 0 || j === 6)) || (j >= 0 && j <= 6 && (i === 0 || i === 6)) || (i >= 2 && i <= 4 && j >= 2 && j <= 4)); };
  finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
  for (let i = 8; i < N - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const al = ALIGN[ver];
  for (const r of al) for (const c of al) { if ((r === 6 && c === 6) || (r === 6 && c === al[al.length - 1]) || (c === 6 && r === al[al.length - 1])) continue; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) set(r + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1); }
  set(N - 8, 8, true);
  for (let i = 0; i < 9; i++) { if (!fn[8][i]) set(8, i, false); if (!fn[i][8]) set(i, 8, false); }
  for (let i = 0; i < 8; i++) { if (!fn[8][N - 1 - i]) set(8, N - 1 - i, false); if (!fn[N - 1 - i][8]) set(N - 1 - i, 8, false); }
  if (ver >= 7) { const vi = (ver << 12) | bch(ver, 0x1f25, 12); for (let i = 0; i < 18; i++) { const v = !!(vi >> i & 1), a = Math.floor(i / 3), b = i % 3 + N - 11; set(a, b, v); set(b, a, v); } }
  const dbits = []; for (const b of out) for (let i = 7; i >= 0; i--) dbits.push(b >> i & 1);
  const fill = (mask) => {
    const G = M.map(r => r.slice()); let k = 0, up = true;
    for (let c = N - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let i = 0; i < N; i++) { const r = up ? N - 1 - i : i; for (let d = 0; d < 2; d++) { const cc = c - d; if (fn[r][cc]) continue; let v = k < dbits.length ? !!dbits[k++] : false; if (MASKS[mask](r, cc)) v = !v; G[r][cc] = v; } }
      up = !up;
    }
    const fi = ((1 << 3 | mask) << 10 | bch((1 << 3 | mask), 0x537, 10)) ^ 0x5412; // L = 01
    const f = (i) => !!(fi >> i & 1);
    for (let i = 0; i < 6; i++) G[i][8] = f(i); G[7][8] = f(6); G[8][8] = f(7); G[8][7] = f(8); for (let i = 9; i < 15; i++) G[8][14 - i] = f(i);
    for (let i = 0; i < 8; i++) G[8][N - 1 - i] = f(i); for (let i = 8; i < 15; i++) G[N - 15 + i][8] = f(i);
    G[N - 8][8] = true; return G;
  };
  const MASKS = [(r, c) => (r + c) % 2 === 0, (r) => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0, (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2 + (r * c) % 3) === 0, (r, c) => (((r * c) % 2 + (r * c) % 3) % 2) === 0, (r, c) => (((r + c) % 2 + (r * c) % 3) % 2) === 0];
  const penalty = (G) => {
    let p = 0;
    for (let r = 0; r < N; r++) for (const line of [G[r], G.map(x => x[r])]) { let run = 1; for (let i = 1; i < N; i++) { if (line[i] === line[i - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
    for (let r = 0; r < N - 1; r++) for (let c = 0; c < N - 1; c++) if (G[r][c] === G[r][c + 1] && G[r][c] === G[r + 1][c] && G[r][c] === G[r + 1][c + 1]) p += 3;
    let dark = 0; for (const r of G) for (const v of r) if (v) dark++; p += Math.floor(Math.abs(dark * 100 / (N * N) - 50) / 5) * 10;
    return p;
  };
  let best = null, bp = 1e9; for (let m = 0; m < 8; m++) { const G = fill(m), s = penalty(G); if (s < bp) { bp = s; best = G; } }
  return best;
}
export function qrSvg(text, px = 4, margin = 4) {
  const G = qrMatrix(text), N = G.length, S = (N + margin * 2) * px; let d = '';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (G[r][c]) d += `M${(c + margin) * px} ${(r + margin) * px}h${px}v${px}h-${px}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges"><rect width="${S}" height="${S}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
