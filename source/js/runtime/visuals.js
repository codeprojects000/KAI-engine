// Grafika 1.12: odbicia, smugi światła, woda i pływanie, wnętrza domów, reakcja roślin, ślady, cząsteczki, niebo (chmury, tęcza, zorza).
import * as THREE from 'three';
import { buildObject } from './builders.js';
import { createObject } from '../shared/project.js';
import { OBJECT_TYPES } from '../shared/config.js';

const rnd = (a, b) => a + Math.random() * (b - a);
const HOUSES = new Set(['house', 'hut', 'farm', 'shop', 'school', 'cafe', 'apartment', 'church', 'garage', 'warehouse']);
const PLANTS = new Set(['tree', 'pine', 'bush', 'palm', 'oak', 'birch', 'willow', 'cypress', 'flower', 'fern', 'rosebush', 'sunflower2', 'sunflower']);
const LAMPS = new Set(['lamp', 'lamppost2', 'lantern2', 'streetlight']);
const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };

export function createVisuals(api) {
  const lampTmp = new THREE.Vector3();
  const { scene, player, entries, settings } = api;
  let wtype = settings.weather?.type || 'none';
  let rainbowT = 0;
  const T = settings.look?.style;
  const quality = api.quality || 1;
  // ---------- Szlif 1.14: miękkie cienie kontaktowe pod obiektami i naturalne zróżnicowanie kolorów ----------
  const NATURAL = /^(tree|oak|birch|pine|bush|flower|fern|rock|boulder|mushroom|cactus|palm|willow|cypress|hay|stump|log|rosebush|sunflower|pinesnow|[a-z0-9]*(oak|birch|willow|cypress|palm|bamboo|berrybush|hedge|tulips|lavender|daisypatch|mushroom|haystack|haybale|boulder|cliff|dune)[a-z0-9]*)$/;
  const FLAT = new Set(['plane', 'road', 'route', 'bridge', 'water', 'pond', 'lake', 'cloud', 'spawn', 'lava', 'speedbump', 'crossingstrips', 'manholecover', 'manholecover2', 'rug', 'startgrid', 'icefloor', 'pressureplate', 'rainbow', 'light', 'sun']);
  const blobTex = tex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  let blobs = 0;
  if (quality >= 1) {
    const tmpB = new THREE.Box3(), tmpS = new THREE.Vector3();
    for (const e of api.entries.values()) {
      const t = e.data.type, grp = (OBJECT_TYPES[t] || {}).group;
      if (!e.obj || FLAT.has(t) || e.comps.npc || e.comps.vehicle || e.comps.mover || e.comps.collectible || e.comps['npc-path']) continue;
      // naturalne zróżnicowanie kolorów roślin i skał (±), stałe dla danego obiektu
      if (NATURAL.test(t)) {
        const k = hash(String(e.data.id || t)) - 0.5;
        e.obj.traverse(m => { if (!m.isMesh || !m.material || !m.material.color || m.material.transparent || (m.material.emissiveIntensity || 0) > 0.05) return; m.material = m.material.clone(); m.material.color.offsetHSL(k * 0.03, k * 0.12, k * 0.1); });
      }
      if (blobs >= 700 || !['Natura', 'Miasto', 'Rekwizyty', 'Gra'].includes(grp)) continue;
      e.obj.updateWorldMatrix(true, true); tmpB.setFromObject(e.obj); tmpB.getSize(tmpS);
      if (tmpS.y < 0.3 || tmpS.x > 14 || tmpS.z > 14 || (tmpS.x < 0.2 && tmpS.z < 0.2)) continue;
      if (Math.abs(e.obj.rotation.x) + Math.abs(e.obj.rotation.z) > 0.05) continue;
      const sc = e.obj.scale, base = Math.max(tmpS.x, tmpS.z) * 1.35;
      const cx = (tmpB.min.x + tmpB.max.x) / 2 - e.obj.position.x, cz = (tmpB.min.z + tmpB.max.z) / 2 - e.obj.position.z;
      const m = new THREE.Mesh(blobGeo, blobMat);
      m.scale.set(base / (sc.x || 1), 1, Math.max(tmpS.z, tmpS.x * 0.7) * 1.35 / (sc.z || 1));
      m.position.set(cx / (sc.x || 1), 0.05 / (sc.y || 1), cz / (sc.z || 1)); m.renderOrder = -1; m.userData.blob = true; m.castShadow = false; m.receiveShadow = false;
      e.obj.add(m); e.blob = m; blobs++;
    }
  }

  // ---------- Odbicia: mapa otoczenia z gradientu nieba ----------
  let envTex = null;
  try {
    const sky = tex(256, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8ec5ff'); gr.addColorStop(0.5, '#e8f4ff'); gr.addColorStop(0.52, '#4a4f55'); gr.addColorStop(1, '#22262c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
    sky.mapping = THREE.EquirectangularReflectionMapping;
    envTex = sky;
  } catch (_) {}
  const reflective = [];
  let cube = null, cubeT = 0;
  try {
    if (api.renderer && quality >= 1) {
      const rt = new THREE.WebGLCubeRenderTarget(128, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      cube = { rt, cam: new THREE.CubeCamera(0.5, 300, rt), ready: false };
      scene.add(cube.cam);
    }
  } catch (_) { cube = null; }
  const wet = wtype === 'rain' || wtype === 'storm';
  if (envTex) {
    for (const e of entries.values()) {
      const t = e.data.type;
      const isVeh = e.comps.vehicle || ['car', 'sportcar', 'racecar', 'police', 'taxi', 'suv', 'limo', 'bus'].includes(t);
      const isRoad = wet && ['road', 'route', 'bridge'].includes(t);
      const isWater = t === 'water' || t === 'pond' || t === 'lake';
      const isGlass = /glass|mirror|window|greenhouse|aquarium|showcase/.test(t);
      if (!(isVeh || isRoad || isWater || isGlass)) continue;
      e.obj.traverse(m => {
        if (!m.isMesh || !m.material || !('envMapIntensity' in m.material)) return;
        const mat = m.material;
        mat.envMap = envTex; mat.envMapIntensity = isRoad ? 0.9 : isWater ? 1.1 : isGlass ? 1.3 : 0.55; mat.needsUpdate = true;
        reflective.push(mat);
      });
    }
  }

  // ---------- Cząsteczki (iskry, pył, liście) ----------
  const dotTex = tex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
  const parts = [];
  for (let i = 0; i < Math.round(90 * quality); i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, transparent: true, depthWrite: false, opacity: 0 }));
    s.visible = false; scene.add(s); parts.push({ s, life: 0, max: 1, v: new THREE.Vector3(), g: 0 });
  }
  let pi = 0;
  const burst = (x, y, z, color, n, speed, life = 0.7, gravity = 9, size = 0.25) => {
    for (let k = 0; k < n; k++) {
      const p = parts[pi++ % parts.length];
      p.s.position.set(x, y, z); p.s.material.color.set(color); p.s.scale.setScalar(size * rnd(0.6, 1.4)); p.s.visible = true;
      p.v.set(rnd(-1, 1) * speed, rnd(0.2, 1) * speed, rnd(-1, 1) * speed); p.life = p.max = life * rnd(0.7, 1.2); p.g = gravity;
    }
  };

  // ---------- Nawierzchnia pod kołami (1.15) ----------
  let dustT = 0, dirt = 0, dirtT = 0;
  const desertish = /desert|sand|beach|pustyn/i.test(String(T || '')) || /desert|sand|beach/i.test(String(settings.terrain?.type || ''));
  const roadBoxes = [];
  for (const e of entries.values()) if (['road', 'route', 'bridge', 'runway', 'parkinglot'].includes(e.data.type)) { const bx = new THREE.Box3().setFromObject(e.obj); bx.min.y -= 3; bx.max.y += 3; roadBoxes.push(bx); }
  const onRoad = (x, z) => { for (const b of roadBoxes) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) return true; return false; };
  // ---------- Dźwięk 1.16: nawierzchnia, strefa pogłosu, bliskość wody ----------
  const WATERS = new Set(['water', 'pond', 'lake', 'river', 'seabed']), CAVES = new Set(['cave', 'tunnel', 'crypt', 'mine', 'dungeon', 'tomb']), CHURCH = new Set(['church', 'temple', 'cathedral']);
  const zoneBoxes = [];
  for (const e of entries.values()) { const t = e.data.type; if (WATERS.has(t) || CAVES.has(t) || CHURCH.has(t)) { const bx = new THREE.Box3().setFromObject(e.obj); zoneBoxes.push({ t, bx: bx.expandByScalar(WATERS.has(t) ? 4 : 3) }); } }
  const inBox = (b, x, z) => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z;
  const surfaceAt = (x, z) => {
    if (!!returnPos) return interiorKind === 'workshop' ? 'metal' : 'wood';
    if (onRoad(x, z)) return 'road';
    if (wtype === 'snow') return 'snow';
    if ((wtype === 'rain' || wtype === 'storm') && Math.random() < 0.35) return 'puddle';
    if (desertish) return 'sand';
    return /mountain|rock|canyon|volcan/.test(String(settings.terrain?.type || '')) ? 'gravel' : 'grass';
  };
  const zoneAt = (x, z) => { if (!!returnPos) return 'house'; for (const z2 of zoneBoxes) if (!WATERS.has(z2.t) && inBox(z2.bx, x, z)) return CHURCH.has(z2.t) ? 'church' : z2.t === 'tunnel' ? 'tunnel' : 'cave'; return 'outdoor'; };
  const nearWater = (x, z) => zoneBoxes.some(z2 => WATERS.has(z2.t) && inBox(z2.bx, x, z));
  // ---------- Pierścienie uderzeniowe 1.15 ----------
  const rings = [];
  const ring = (x, y, z, color = 0xffffff, size = 3) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    m.position.set(x, y, z); m.scale.setScalar(0.3); scene.add(m); rings.push({ m, t: 0, size });
  };
  const ringsUpdate = (dt) => {
    for (let k = rings.length - 1; k >= 0; k--) {
      const r = rings[k]; r.t += dt * 3.2; r.m.scale.setScalar(0.3 + r.t * r.size); r.m.material.opacity = Math.max(0, 0.9 - r.t);
      if (r.t >= 0.9) { scene.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); rings.splice(k, 1); }
    }
  };

  // ---------- Ślady: opony, buty w śniegu ----------
  const markTex = tex(32, 32, (g) => { g.fillStyle = 'rgba(0,0,0,0.9)'; g.fillRect(4, 0, 24, 32); });
  const marks = [];
  const MARKS = Math.round(120 * quality);
  const markGeo = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < MARKS; i++) {
    const m = new THREE.Mesh(markGeo, new THREE.MeshBasicMaterial({ map: markTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); marks.push({ m, life: 0 });
  }
  let mi = 0, markT = 0, stepT = 0;
  const putMark = (x, z, rot, w, l, col, life) => {
    const k = marks[mi++ % marks.length];
    k.m.position.set(x, api.groundAt(x, z) + 0.04, z); k.m.rotation.set(-Math.PI / 2, 0, -rot); k.m.scale.set(w, l, 1);
    k.m.material.color.set(col); k.life = k.max = life; k.m.visible = true;
  };

  // ---------- Niebo: chmury, tęcza, zorza ----------
  const cloudTex = tex(128, 64, (g, w, h) => { for (let i = 0; i < 9; i++) { const r = g.createRadialGradient(0, 0, 0, 0, 0, 1); const x = 20 + i * 11, y = 30 + Math.sin(i * 1.7) * 10, rad = 16 + (i % 3) * 5; const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
  const clouds = [];
  const cloudN = Math.round(9 * quality);
  for (let i = 0; i < cloudN; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: wtype === 'storm' ? 0.9 : wtype === 'rain' ? 0.7 : 0.55, fog: false }));
    if (wtype === 'storm' || wtype === 'rain') s.material.color.setHex(0x8a93a3);
    s.scale.set(rnd(90, 160), rnd(30, 50), 1); s.userData.a = Math.random() * 6.283; s.userData.d = rnd(120, 300); s.userData.h = rnd(70, 120); s.userData.sp = rnd(0.004, 0.012);
    scene.add(s); clouds.push(s);
  }
  const rainbow = new THREE.Mesh(new THREE.RingGeometry(110, 126, 48, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ map: tex(8, 64, (g, w, h) => { const cols = ['#ff4d4d', '#ff9a3d', '#ffe14d', '#5fe05f', '#4db8ff', '#6a5cff', '#b45cff']; cols.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * h / 7, w, h / 7 + 1); }); }), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  rainbow.visible = true; rainbow.material.opacity = 0;
  scene.add(rainbow);
  const polar = (settings.look?.style === 'cold' || wtype === 'snow' || (settings.sky && settings.sky.aurora === true));
  const auroraTex = tex(256, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(80,255,170,0)'); gr.addColorStop(0.5, 'rgba(80,255,170,0.8)'); gr.addColorStop(1, 'rgba(120,120,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(380, 70, 32, 1), new THREE.MeshBasicMaterial({ map: auroraTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  aurora.visible = polar; scene.add(aurora);

  // ---------- Smugi światła latarni w nocy ----------
  const shafts = [];
  const shaftGeo = new THREE.ConeGeometry(2.6, 5.2, 14, 1, true);
  for (const e of entries.values()) if (LAMPS.has(e.data.type) && shafts.length < 40) {
    const m = new THREE.Mesh(shaftGeo, new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    m.position.set(0, 2.2, 0); e.obj.add(m); shafts.push(m);
  }

  let wetNow = wtype === 'rain' || wtype === 'storm';
  // ---------- Kałuże w deszczu ----------
  const puddles = [];
  const pudMat = new THREE.MeshStandardMaterial({ color: 0x20262f, roughness: 0.04, metalness: 0.65, transparent: true, opacity: 0.0, envMap: envTex || null });
  const pudGeo = new THREE.CircleGeometry(1, 20);
  for (let i = 0; i < Math.round(14 * quality); i++) { const m = new THREE.Mesh(pudGeo, pudMat.clone()); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData.s = 0; scene.add(m); puddles.push(m); reflective.push(m.material); }
  // ---------- Cienie z latarni (3 najbliższe reflektory) ----------
  const lampList = [...entries.values()].filter(e => LAMPS.has(e.data.type));
  const lampSpots = [];
  if (quality >= 1) for (let i = 0; i < 3; i++) { const s = new THREE.SpotLight(0xffe3a0, 0, 30, 1.15, 0.6, 1.4); s.castShadow = true; s.shadow.mapSize.set(512, 512); s.shadow.bias = -0.0008; s.target.position.set(0, 0, 0); scene.add(s, s.target); lampSpots.push(s); }
  let lampT = 0;
  // ---------- Woda i pływanie ----------
  const waters = [...entries.values()].filter(e => ['water', 'pond', 'lake'].includes(e.data.type));
  let swimming = false, splashT = 0;
  const waterBox = (e) => { e.obj.updateWorldMatrix(true, false); const b = new THREE.Box3().setFromObject(e.obj); return b; };
  const wBoxes = waters.map(waterBox);

  // ---------- Wnętrza domów ----------
  let interior = null, returnPos = null, interiorKind = 'home';
  const IX = 3000, IZ = 3000;
  let curG = null;
  const buildInterior = () => {
    const g = new THREE.Group();
    const mk = (type, x, z, ry = 0, color) => { try { const o = buildObject(createObject(type, color ? { color } : {}), api.ctx); o.position.set(IX + x, 0, IZ + z); o.rotation.y = ry; (curG || g).add(o); return o; } catch (_) { return null; } };
    const floor = new THREE.Mesh(new THREE.BoxGeometry(14, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x9a7a55, roughness: 0.8 })); floor.position.set(IX, -0.15, IZ); floor.receiveShadow = true; g.add(floor);
    const wallM = new THREE.MeshStandardMaterial({ color: 0xe8dcc8, roughness: 0.95 });
    for (const [x, z, w, d] of [[0, -6, 14, 0.3], [0, 6, 14, 0.3], [-7, 0, 0.3, 12], [7, 0, 0.3, 12]]) { const wm = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, d), wallM); wm.position.set(IX + x, 1.7, IZ + z); g.add(wm); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 12), wallM); roof.position.set(IX, 3.5, IZ); g.add(roof);
    const homeG = new THREE.Group(); g.add(homeG); curG = homeG;
    mk('sofa', -4, -4.5); mk('table', 0, -1); mk('bookshelf', 5.5, -4.5, Math.PI); mk('bed', 4.5, 3.5, Math.PI / 2); mk('lamp', -6, 4);
    curG = null;
    // sklep: regały z towarem i lada
    const shopG = new THREE.Group(); g.add(shopG); curG = shopG; shopG.visible = false;
    for (const x of [-5, -2.5, 0, 2.5, 5]) { mk('bookshelf', x, -5, 0); }
    mk('table', 0, -2.4, 0, '#c9a36a'); mk('crate', -5.5, 1, 0); mk('crate', 5.5, 1, 0); mk('barrel', 5.5, -2, 0);
    // bank: lada z kasą i sejf
    const bankG = new THREE.Group(); g.add(bankG); curG = bankG; bankG.visible = false;
    mk('table', 0, -3.5, 0, '#4a4f58'); mk('atm', -4.5, -5, 0); mk('atm', -2.5, -5, 0); mk('bench', 4, 2, 0); mk('lamp', 6, -5);
    const safe = new THREE.Mesh(new THREE.BoxGeometry(1.8, 2.2, 1.4), new THREE.MeshStandardMaterial({ color: 0x59606b, metalness: 0.8, roughness: 0.35 })); safe.position.set(IX + 5, 1.1, IZ - 5); bankG.add(safe);
    // warsztat: podnośnik, skrzynie z narzędziami, opony
    const wsG = new THREE.Group(); g.add(wsG); curG = wsG; wsG.visible = false;
    mk('tires', -5, -4.5); mk('tires', -4, -4.8); mk('crate', 5.5, -4.5); mk('barrel', 6, -3); mk('barrel', 5.2, -2.6);
    const lift = new THREE.Mesh(new THREE.BoxGeometry(3, 0.3, 5), new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.6 })); lift.position.set(IX, 0.15, IZ - 1); wsG.add(lift);
    curG = null; g.userData.kinds = { home: homeG, store: shopG, bank: bankG, workshop: wsG };
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20), new THREE.MeshBasicMaterial({ color: 0x69e08a, transparent: true, opacity: 0.55 })); st.position.set(IX, 0.04, IZ - 3.2); g.add(st); g.userData.station = st; st.visible = false;
    const light = new THREE.PointLight(0xffe2b0, 40, 24, 1.6); light.position.set(IX, 3, IZ); g.add(light);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x6b4a2b })); door.position.set(IX, 1.3, IZ + 5.8); g.add(door);
    g.userData.door = new THREE.Vector3(IX, 0, IZ + 4.6);
    scene.add(g);
    api.addCollider({ minX: IX - 7.5, maxX: IX + 7.5, minY: -2, maxY: 0, minZ: IZ - 6.5, maxZ: IZ + 6.5 });
    for (const [x, z, w, d] of [[0, -6, 14, 0.4], [0, 6, 14, 0.4], [-7, 0, 0.4, 12], [7, 0, 0.4, 12]]) api.addCollider({ minX: IX + x - w / 2, maxX: IX + x + w / 2, minY: 0, maxY: 3.5, minZ: IZ + z - d / 2, maxZ: IZ + z + d / 2 });
    return g;
  };

  return {
    burst, ring, surfaceAt, zoneAt, nearWater,
    isHouse: (type) => HOUSES.has(type),
    kindOf: (type) => (type === 'shop' || type === 'cafe') ? 'store' : type === 'garage' ? 'workshop' : (type === 'apartment' || type === 'warehouse') ? 'bank' : 'home',
    interiorKind: () => interiorKind,
    nearStation: () => !!(returnPos && interior && interiorKind !== 'home' && Math.hypot(player.x - IX, player.z - (IZ - 3.2)) < 2.4),
    inside: () => !!returnPos,
    enter(e) {
      if (returnPos) return;
      if (!interior) interior = buildInterior();
      interiorKind = this.kindOf(e && e.data ? e.data.type : 'house');
      for (const [k, gr] of Object.entries(interior.userData.kinds)) gr.visible = k === interiorKind;
      interior.userData.station.visible = interiorKind !== 'home';
      returnPos = { x: player.x, y: player.y, z: player.z };
      player.x = IX; player.y = 0.2; player.z = IZ + 3; player.vx = player.vy = player.vz = 0;
      api.showMessage({ home: 'Wnętrze domu. Przy drzwiach naciśnij G, by wyjść.', store: 'Sklep: stań na zielonym kole (G), by kupować', bank: 'Bank: stań na zielonym kole (G), by wpłacać i wypłacać złoto', workshop: 'Warsztat: stań na zielonym kole (G), by naprawić i ulepszyć auto' }[interiorKind], 3);
    },
    exit() {
      if (!returnPos) return;
      player.x = returnPos.x + 1.5; player.y = returnPos.y + 0.3; player.z = returnPos.z + 1.5; player.vx = player.vy = player.vz = 0; returnPos = null;
    },
    nearDoor: () => !!(returnPos && interior && Math.hypot(player.x - interior.userData.door.x, player.z - interior.userData.door.z) < 2.8),
    update(dt, st) {
      ringsUpdate(dt);
      const t = api.elapsed(), night = 1 - st.day;
      if (reflective.length && Math.floor(t * 2) % 2 === 0) { for (const m of reflective) m.envMapIntensity = Math.max(0.2, m.envMapIntensity); }
      // odbicia w czasie rzeczywistym: co ~0,5 s odświeżamy mapę otoczenia z pozycji gracza
      if (cube && reflective.length) {
        cubeT -= dt;
        if (cubeT <= 0) {
          cubeT = 0.55;
          const hide = api.vehicleObj ? api.vehicleObj() : null;
          if (hide) hide.visible = false;
          cube.cam.position.set(player.x, player.y + 2, player.z);
          try { cube.cam.update(api.renderer, scene); } catch (_) { cube = null; }
          if (hide) hide.visible = true;
          if (cube && !cube.ready) { cube.ready = true; for (const m of reflective) { m.envMap = cube.rt.texture; m.needsUpdate = true; } }
        }
      }
      // cząsteczki
      for (const p of parts) {
        if (p.life <= 0) { if (p.s.visible) { p.s.visible = false; } continue; }
        p.life -= dt; p.v.y -= p.g * dt;
        p.s.position.addScaledVector(p.v, dt); p.s.material.opacity = Math.max(0, p.life / p.max);
      }
      // ślady opon przy driftcie, śnieg i błoto = ślady stóp
      for (const k of marks) { if (k.life > 0) { k.life -= dt; k.m.material.opacity = Math.min(0.55, k.life / k.max); if (k.life <= 0) k.m.visible = false; } }
      markT -= dt; stepT -= dt;
      if (st.driving && api.vehicle) {
        const slip = api.handbrake() || Math.abs(api.steerVis()) > 0.35 && Math.abs(api.speed()) > 14;
        if (slip && markT <= 0 && Math.abs(api.speed()) > 6) {
          markT = 0.06; const h = api.heading(), sx = Math.cos(h), sz = -Math.sin(h);
          for (const s of [-0.85, 0.85]) putMark(player.x - Math.sin(h) * 1.2 + sx * s, player.z - Math.cos(h) * 1.2 + sz * s, h, 0.28, 0.9, 0x111111, 9);
        }
        // 1.15: kurz, iskry i błoto spod kół zależnie od nawierzchni; auto brudzi się w błocie.
        const sp = Math.abs(api.speed());
        if (sp > 5) {
          dustT -= dt;
          if (dustT <= 0) {
            dustT = 0.07; const h = api.heading(), bx = player.x - Math.sin(h) * 1.6, bz = player.z - Math.cos(h) * 1.6;
            const road = onRoad(player.x, player.z), wet = wtype === 'rain' || wtype === 'storm', snow = wtype === 'snow';
            if (snow) burst(bx, player.y + 0.2, bz, 0xf2f6ff, 2, 2.2, 0.6, 1.5, 0.35);
            else if (road && wet) burst(bx, player.y + 0.15, bz, 0xbcd6ef, 2, 2.5, 0.5, 3, 0.18);
            else if (road) { if (slip && sp > 14) burst(bx, player.y + 0.2, bz, 0xffc060, 3, 4, 0.3, 9, 0.08); else if (sp > 18) burst(bx, player.y + 0.1, bz, 0xb8b8b8, 1, 1.4, 0.5, 0.5, 0.2); }
            else if (wet) { burst(bx, player.y + 0.3, bz, 0x5a4632, 3, 3.4, 0.55, 8, 0.2); dirt = Math.min(1, dirt + dt * 0.5 * 4); }
            else burst(bx, player.y + 0.2, bz, desertish ? 0xe2c48a : 0x9b8663, 2, 2.4, 0.7, 0.8, 0.32);
          }
          dirtT -= dt; if (dirtT <= 0) { dirtT = 1; const col = new THREE.Color(0x5a4632); (api.vehicleObj && api.vehicleObj() || { traverse() {} }).traverse(m => { if (m.isMesh && m.material && m.material.color && !Array.isArray(m.material) && m.material.opacity >= 1 && !m.material.transparent && m.material.color.getHSL({}).l > 0.15) { if (!m.userData.c0) m.userData.c0 = m.material.color.clone(); m.material.color.copy(m.userData.c0).lerp(col, Math.min(0.4, dirt * 0.4)); } }); }
        }
        if (api.nitro() && Math.random() < 0.5) burst(player.x - Math.sin(api.heading()) * 2.2, player.y + 0.5, player.z - Math.cos(api.heading()) * 2.2, 0xffb84d, 2, 3, 0.4, 0);
      } else if (!st.driving && (wtype === 'snow' || desertish) && stepT <= 0 && Math.hypot(player.vx || 0, player.vz || 0) > 1.2 && player.grounded) {
        stepT = 0.28; const side = Math.floor(t * 4) % 2 ? 0.2 : -0.2, r = Math.atan2(player.vx, player.vz);
        putMark(player.x + Math.cos(r) * side, player.z - Math.sin(r) * side, r, 0.22, 0.4, wtype === 'snow' ? 0x8da0b3 : 0x9b8456, 14);
      }
      // niebo
      for (const c of clouds) { c.userData.a += c.userData.sp * dt; c.position.set(player.x + Math.cos(c.userData.a) * c.userData.d, c.userData.h, player.z + Math.sin(c.userData.a) * c.userData.d); c.material.opacity = (wtype === 'storm' ? 0.9 : wtype === 'rain' ? 0.7 : 0.55) * (0.4 + st.day * 0.6); }
      if (aurora.visible) {
        aurora.position.set(player.x, 70, player.z - 190); aurora.material.opacity = Math.max(0, night - 0.2) * 0.6;
        const pos = aurora.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { const x = pos.getX(i); pos.setZ(i, Math.sin(x * 0.04 + t * 0.7) * 10); }
        pos.needsUpdate = true;
      }
      // kałuże
      for (const m of puddles) {
        const want = wetNow;
        m.material.opacity += ((want ? 0.7 : 0) - m.material.opacity) * Math.min(1, dt * 0.6);
        m.visible = m.material.opacity > 0.03;
        if (want && (m.userData.s === 0 || Math.hypot(m.position.x - player.x, m.position.z - player.z) > 45)) {
          const a = Math.random() * 6.283, d = 6 + Math.random() * 34, x = player.x + Math.cos(a) * d, z = player.z + Math.sin(a) * d;
          const s = 1 + Math.random() * 2; m.userData.s = s; m.scale.set(s, s * (0.6 + Math.random() * 0.5), 1); m.position.set(x, api.groundAt(x, z) + 0.05, z);
        }
      }
      // tęcza po deszczu
      if (rainbowT > 0) { rainbowT -= dt; rainbow.position.set(player.x, 0, player.z - 150); rainbow.material.opacity = Math.min(0.32, rainbowT / 20 * 0.32, (70 - rainbowT) * 0.1) * st.day; } else if (!wetNow) rainbow.material.opacity = 0;
      // cienie z latarni
      lampT -= dt;
      if (lampSpots.length && lampT <= 0) {
        lampT = 0.5;
        const on = night > 0.4;
        const near = on ? lampList.filter(e => e.obj.visible).map(e => { e.obj.getWorldPosition(lampTmp); return { e, d: Math.hypot(lampTmp.x - player.x, lampTmp.z - player.z), x: lampTmp.x, y: lampTmp.y, z: lampTmp.z }; }).filter(o => o.d < 45).sort((a, b) => a.d - b.d).slice(0, 3) : [];
        lampSpots.forEach((s, i) => { const o = near[i]; if (!o) { s.intensity = 0; return; } s.position.set(o.x, o.y + 3.2, o.z); s.target.position.set(o.x, o.y, o.z); s.intensity = (night - 0.3) * 90; });
      }
      // smugi lamp
      for (const m of shafts) m.material.opacity = night > 0.4 ? (night - 0.4) * 0.22 : 0;
      // roślinność odsuwa się od gracza
      if (st.frame % 3 === 0) for (const e of entries.values()) {
        if (!PLANTS.has(e.data.type) || !e.obj.visible) continue;
        const dx = e.obj.position.x - player.x, dz = e.obj.position.z - player.z, d = Math.hypot(dx, dz);
        if (d < 3.2) { const k = (1 - d / 3.2) * 0.35; e.obj.rotation.x += (dz / (d || 1) * k - e.obj.rotation.x) * 0.3; e.userData = e.userData || {}; e.leaning = true; }
        else if (e.leaning) { e.obj.rotation.x *= 0.8; if (Math.abs(e.obj.rotation.x) < 0.01) { e.obj.rotation.x = 0; e.leaning = false; } }
      }
      // pływanie
      swimming = false;
      if (!st.driving && !returnPos) for (const b of wBoxes) {
        if (player.x > b.min.x && player.x < b.max.x && player.z > b.min.z && player.z < b.max.z && player.y < b.max.y + 0.2 && player.y > b.max.y - 2.2) {
          swimming = true;
          player.vx *= 0.94; player.vz *= 0.94;
          const target = b.max.y - 0.55;
          player.vy += (target - player.y) * 8 * dt - player.vy * 2.5 * dt;
          if (player.vy < -2) player.vy = -2;
          splashT -= dt; if (splashT <= 0 && Math.hypot(player.vx, player.vz) > 0.8) { splashT = 0.18; burst(player.x, b.max.y, player.z, 0xbfe4ff, 4, 1.8, 0.5, 6, 0.2); }
          break;
        }
      }
    },
    setWeather(t) {
      if ((wtype === 'rain' || wtype === 'storm') && t === 'none') { rainbowT = 70; }
      wtype = t; wetNow = t === 'rain' || t === 'storm';
      for (const c of clouds) { c.material.color.setHex(wetNow ? 0x8a93a3 : 0xffffff); }
      aurora.visible = polar || t === 'snow';
    },
    overWater: (x, z) => wBoxes.some(b => x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z),
    waterTop: (x, z) => { for (const b of wBoxes) if (x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z) return b.max.y; return null; },
    swimming: () => swimming
  };
}
