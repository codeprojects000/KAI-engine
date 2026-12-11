// Postacie i zwierzęta 1.06: kapsułowe ciało, głowa z włosami i oczami, ruchome kończyny (userData.rig).
// Animacja chodu, oddychania i machania ogonem jest w runtime (animateRigs w game.js), więc postacie żyją w grze.
import * as THREE from 'three';

const SKINS = ['#f3d5b5', '#e0b08a', '#c68642', '#8d5524', '#f1c27d'];
const HAIRS = ['#2b1d14', '#5a3a22', '#b8862b', '#1a1a1a', '#a83a1f', '#d8d0c0'];
const PANTS = ['#2d3e5c', '#3b3b46', '#5a4630', '#364d3a', '#4a3350'];

let _caps, _sph, _box, _cyl, _cone;
const caps = () => _caps || (_caps = (() => { const g = new THREE.CapsuleGeometry(0.5, 1, 4, 12); g.translate(0, 1, 0); return g; })());
const sph = () => _sph || (_sph = (() => { const g = new THREE.SphereGeometry(0.5, 20, 14); g.translate(0, 0.5, 0); return g; })());
const bx = () => _box || (_box = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; })());
const cy = () => _cyl || (_cyl = (() => { const g = new THREE.CylinderGeometry(0.5, 0.5, 1, 18); g.translate(0, 0.5, 0); return g; })());
const cn = () => _cone || (_cone = (() => { const g = new THREE.ConeGeometry(0.5, 1, 16); g.translate(0, 0.5, 0); return g; })());

function mk(kit, parent, geo, col, x, y, z, w, h, d, o = {}) {
  const m = new THREE.Mesh(geo, kit.material(col, o));
  m.position.set(x, y, z); m.scale.set(w, h, d);
  if (o.rot) m.rotation.set(...o.rot);
  m.castShadow = o.cast !== false; m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Role: wygląd każdej postaci. skin/hair/pants mogą być losowe (gdy undefined).
const ROLES = {
  person:    {},
  kid:       { scale: 0.7, pants: '#3d5a80', big: 1.15 },
  guard:     { hat: 'cap', hatC: '#1f2a3a', pants: '#1f2a3a', badge: true },
  farmer:    { hat: 'straw', pants: '#2d3e5c', overalls: '#3b5a8a' },
  wizard:    { robe: true, hat: 'wizard', hatC: '#4b2a7a', skin: '#f1d3b3', beard: '#e8e8e8' },
  robot:     { robot: true },
  doctor:    { shirt: '#f4f4f4', pants: '#4a90a4', coat: '#ffffff', mask: true, cross: true },
  chef:      { shirt: '#f4f4f4', pants: '#3b3b46', hat: 'chef', apron: '#ffffff' },
  policeman: { hat: 'cap', hatC: '#1f3a6a', pants: '#1f3a6a', badge: true, belt: true },
  knight:    { shirt: '#aeb4bd', pants: '#7d848e', helmet: true, cape: '#c0392b', sword: true, armor: true },
  pirate:    { hat: 'pirate', pants: '#2b2b33', eyepatch: true, bandana: '#c0392b', sash: '#c0392b', beard: '#2b1d14' },
  astronaut: { shirt: '#f2f2f2', pants: '#e0e0e6', astro: true },
  ninja:     { shirt: '#25252b', pants: '#25252b', ninja: true },
  zombie:    { skin: '#7a9a5a', pants: '#4a4a3a', zombie: true, hair: '#2a3a20' },
  skeleton:  { skeleton: true },
  king:      { hat: 'crown', cape: '#8b1a1a', beard: '#d8d0c0', robeColor: '#c0392b' },
  soldier:   { helmet: true, shirt: '#4b5a3a', pants: '#3d4a2e', belt: true, badge: true },
  firefighter: { helmet: true, shirt: '#d62b2b', pants: '#2b2b33', belt: true, cape: '#f2c12e' },
  scientist: { coat: '#ffffff', shirt: '#4a90a4', pants: '#3b3b46', mask: true },
  vampire:   { skin: '#e8e0e8', hair: '#111111', cape: '#5a0f1f', pants: '#1a1a22', shirt: '#2a0f1a' },
  princess:  { robe: true, hat: 'crown', robeColor: '#f2a7b0', hair: '#d8a73a' },
  cowboy:    { hat: 'straw', hatC: '#8a5a33', shirt: '#b5532f', pants: '#2d3e5c', belt: true, bandana: '#c0392b' },
  mechanic:  { hat: 'cap', hatC: '#2f6f9f', overalls: '#2f6f9f', shirt: '#d9d2c5', belt: true },
  viking:    { helmet: true, beard: '#b8862b', shirt: '#7a5a3a', pants: '#4a3a2a', cape: '#7a3a1f', sword: true }
};

export const CHARACTER_TYPES = new Set(['person', 'kid', 'guard', 'farmer', 'wizard', 'robot', 'doctor', 'chef', 'policeman', 'knight', 'pirate', 'astronaut', 'ninja', 'zombie', 'skeleton', 'king', 'soldier', 'firefighter', 'scientist', 'vampire', 'princess', 'cowboy', 'mechanic', 'viking']);

export function buildCharacter(kit, g, role, c, rng, params = {}) {
  // Edytor postaci: params.skin / hair / hairStyle / pants / shirt / hat / hatC nadpisują domyślny wygląd roli.
  const R = { ...(ROLES[role] || {}) };
  if (params) for (const k of ['skin', 'hair', 'hairStyle', 'pants', 'shirt', 'hat', 'hatC']) if (params[k]) R[k] = params[k] === 'none' ? undefined : params[k];
  if (params && params.hat === 'none') R.hat = undefined;
  if (R.hat && !R.hatC) R.hatC = '#2f6f9f';
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const s = R.scale ?? 1;
  const skinC = R.skeleton ? '#e8e4d8' : R.robot ? '#9aa4ad' : (R.skin ?? pick(SKINS));
  const hairC = R.hair ?? pick(HAIRS);
  const shirtC = R.shirt ?? c;
  const pantsC = R.pants ?? pick(PANTS);
  const root = new THREE.Group();
  root.scale.setScalar(s);
  g.add(root);
  const bigHead = R.big ?? 1;
  const bone = R.skeleton;
  const met = R.robot ? { metal: 0.7, rough: 0.35 } : {};

  // Nogi (pivot w biodrze).
  const rig = {};
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.12, 0.88, 0); root.add(hip);
    const legW = bone ? 0.1 : 0.2;
    mk(kit, hip, caps(), pantsC, 0, -0.86, 0, legW, 0.43, legW + 0.03, met);
    mk(kit, hip, bx(), R.robot ? '#444b55' : R.knight ? '#6a707a' : '#2a2522', 0, -0.9, 0.04, 0.2, 0.1, 0.34);
    rig[sx < 0 ? 'legL' : 'legR'] = hip;
    const sh = new THREE.Group(); sh.position.set(sx * 0.35, 1.42, 0); root.add(sh);
    const armC = R.coat ?? (R.ninja ? '#25252b' : (R.astro ? '#f2f2f2' : (R.zombie ? skinC : (R.robot ? '#7f8a94' : (bone ? '#e8e4d8' : shirtC)))));
    mk(kit, sh, caps(), armC, 0, -0.64, 0, bone ? 0.08 : 0.15, 0.33, bone ? 0.08 : 0.17, met);
    mk(kit, sh, sph(), R.ninja ? '#25252b' : R.astro ? '#d9dde3' : R.knight ? '#8d949e' : skinC, 0, -0.74, 0, 0.14, 0.14, 0.14);
    rig[sx < 0 ? 'armL' : 'armR'] = sh;
    if (R.zombie) sh.userData.zombieArms = true;
  }
  const torso = new THREE.Group(); root.add(torso);
  rig.torso = torso;
  const body = R.robe ? c : (R.coat ?? shirtC);
  if (bone) {
    mk(kit, torso, caps(), '#e8e4d8', 0, 0.62, 0, 0.32, 0.4, 0.2);
    for (let k = 0; k < 4; k++) mk(kit, torso, bx(), '#cfc9b8', 0, 0.85 + k * 0.1, 0.1, 0.36, 0.03, 0.04);
  } else if (R.robe) {
    mk(kit, torso, cn(), c, 0, 0.0, 0, 0.95, 1.5, 0.95);
    mk(kit, torso, caps(), c, 0, 0.8, 0, 0.5, 0.35, 0.3);
    mk(kit, torso, bx(), '#d9b34a', 0, 0.78, 0, 0.52, 0.06, 0.32);
  } else {
    mk(kit, torso, caps(), body, 0, 0.62, 0, 0.5, 0.42, 0.3, met);
    if (R.overalls) { mk(kit, torso, caps(), R.overalls, 0, 0.58, 0.01, 0.52, 0.28, 0.32); mk(kit, torso, bx(), R.overalls, -0.12, 1.15, 0.12, 0.06, 0.28, 0.04); mk(kit, torso, bx(), R.overalls, 0.12, 1.15, 0.12, 0.06, 0.28, 0.04); }
    if (R.apron) mk(kit, torso, bx(), R.apron, 0, 0.5, 0.16, 0.4, 0.7, 0.03);
    if (R.armor) { mk(kit, torso, caps(), '#8d949e', 0, 0.7, 0.02, 0.54, 0.3, 0.33, { metal: 0.7, rough: 0.3 }); mk(kit, torso, bx(), '#c9a227', 0, 0.5, 0.17, 0.2, 0.18, 0.02, { metal: 0.8 }); }
    if (R.cross) { mk(kit, torso, bx(), '#d62b2b', 0, 1.0, 0.16, 0.06, 0.2, 0.02); mk(kit, torso, bx(), '#d62b2b', 0, 1.08, 0.16, 0.2, 0.06, 0.02); }
    if (R.badge) mk(kit, torso, sph(), '#e8c15a', 0.12, 1.1, 0.16, 0.09, 0.09, 0.03, { metal: 0.8 });
    if (R.belt) mk(kit, torso, bx(), '#1b1b1f', 0, 0.82, 0.01, 0.52, 0.06, 0.32);
    if (R.sash) mk(kit, torso, bx(), R.sash, 0, 0.8, 0.0, 0.54, 0.08, 0.34);
    if (R.astro) { mk(kit, torso, bx(), '#cfd3da', 0, 0.75, -0.24, 0.42, 0.55, 0.2); mk(kit, torso, bx(), '#e63946', 0, 1.0, 0.16, 0.14, 0.1, 0.02, { emissive: '#e63946', ei: 0.5 }); }
    if (R.cape) rig.cape = mk(kit, torso, bx(), R.cape, 0, 0.45, -0.18, 0.5, 0.95, 0.05);
    if (R.robe === undefined && R.robeColor) mk(kit, torso, caps(), R.robeColor, 0, 0.55, 0.01, 0.54, 0.34, 0.33);
    if (R.king) { /* korona poniżej */ }
  }
  mk(kit, torso, cy(), R.ninja ? '#25252b' : skinC, 0, 1.4, 0, 0.14, 0.08, 0.14, { cast: false });

  // Głowa
  const head = new THREE.Group(); head.position.set(0, 1.42, 0); head.scale.setScalar(bigHead); root.add(head); rig.head = head;
  const hs = 0.36;
  const headC = R.ninja ? '#25252b' : (R.astro ? skinC : skinC);
  const faceM = mk(kit, head, sph(), headC, 0, 0, 0, hs, hs, hs, met);
  if (R.ninja) mk(kit, head, bx(), skinC, 0, 0.12, 0.12, 0.3, 0.1, 0.08);
  if (hairC && !R.helmet && !R.ninja && !R.skeleton && !R.robot && !R.astro && R.hat !== 'wizard') mk(kit, head, sph(), hairC, 0, 0.13, -0.02, hs * 1.07, 0.22, hs * 1.07);
  for (const sx of [-1, 1]) {
    if (R.ninja) continue;
    const eye = R.skeleton ? '#111' : R.robot ? '#4dd0ff' : (R.zombie ? '#c33' : '#1b1b22');
    mk(kit, head, sph(), eye, sx * 0.075, 0.14, 0.15, 0.055, 0.065, 0.04, { cast: false, emissive: R.robot ? '#4dd0ff' : undefined, ei: R.robot ? 1.2 : 0 });
  }
  if (!R.ninja && !R.skeleton && !R.robot && !R.zombie) mk(kit, head, bx(), '#a35a4a', 0, 0.06, 0.17, 0.09, 0.015, 0.02, { cast: false });
  if (R.skeleton) mk(kit, head, bx(), '#8a8678', 0, 0.02, 0.15, 0.16, 0.03, 0.04, { cast: false });
  // Szczegóły twarzy i fryzury (1.09): białka oczu, brwi, nos, uszy, policzki, uśmiech, fryzury.
  const human = !R.ninja && !R.skeleton && !R.robot;
  if (human) {
    for (const sx of [-1, 1]) {
      mk(kit, head, sph(), '#ffffff', sx * 0.075, 0.14, 0.145, 0.085, 0.09, 0.03, { cast: false });
      mk(kit, head, sph(), R.zombie ? '#c33' : '#1b1b22', sx * 0.075, 0.14, 0.165, 0.045, 0.055, 0.03, { cast: false });
      mk(kit, head, bx(), R.zombie ? '#2a3a20' : hairC, sx * 0.08, 0.2, 0.16, 0.1, 0.018, 0.02, { cast: false, rot: [0, 0, sx * -0.18] });
      mk(kit, head, sph(), skinC, sx * 0.175, 0.03, 0, 0.06, 0.1, 0.06, { cast: false });
      if (!R.zombie && !R.vampire) mk(kit, head, sph(), '#f2a08f', sx * 0.11, 0.05, 0.15, 0.07, 0.04, 0.02, { cast: false, opacity: 0.5 });
    }
    mk(kit, head, sph(), skinC, 0, 0.08, 0.18, 0.06, 0.07, 0.06, { cast: false });
    if (!R.zombie) mk(kit, head, bx(), '#a35a4a', 0, 0.05, 0.172, 0.09, 0.015, 0.02, { cast: false });
    if (!R.zombie) { mk(kit, head, bx(), '#a35a4a', -0.048, 0.062, 0.17, 0.025, 0.015, 0.02, { cast: false, rot: [0, 0, -0.5] }); mk(kit, head, bx(), '#a35a4a', 0.048, 0.062, 0.17, 0.025, 0.015, 0.02, { cast: false, rot: [0, 0, 0.5] }); }
  }
  if (human && hairC && !R.helmet && !R.astro && R.hat !== 'wizard' && !R.hat) {
    const style = R.hairStyle ?? ['short', 'long', 'spiky', 'bun', 'ponytail', 'short'][Math.floor(rng() * 6)];
    if (style === 'long') { mk(kit, head, bx(), hairC, 0, -0.12, -0.14, 0.36, 0.5, 0.1); for (const sx of [-1, 1]) mk(kit, head, bx(), hairC, sx * 0.17, -0.06, -0.02, 0.07, 0.4, 0.2); }
    if (style === 'spiky') for (let k = 0; k < 5; k++) { const a = (k - 2) * 0.5; mk(kit, head, cn(), hairC, Math.sin(a) * 0.16, 0.27, Math.cos(a) * 0.06 - 0.02, 0.1, 0.18, 0.1, { rot: [0, 0, -a * 0.7] }); }
    if (style === 'bun') mk(kit, head, sph(), hairC, 0, 0.32, -0.06, 0.16, 0.16, 0.16);
    if (style === 'ponytail') { mk(kit, head, sph(), hairC, 0, 0.12, -0.2, 0.1, 0.1, 0.1); mk(kit, head, caps(), hairC, 0, -0.08, -0.24, 0.08, 0.3, 0.08); }
  }
  if (R.beard) mk(kit, head, sph(), R.beard, 0, -0.06, 0.07, 0.3, 0.3, 0.2);
  if (R.mask) mk(kit, head, bx(), '#9fd8e8', 0, 0.04, 0.17, 0.2, 0.1, 0.03);
  if (R.eyepatch) { mk(kit, head, bx(), '#111', 0.075, 0.17, 0.17, 0.1, 0.07, 0.02); mk(kit, head, bx(), '#111', 0, 0.2, 0.0, 0.4, 0.02, 0.02); }
  if (R.bandana) mk(kit, head, bx(), R.bandana, 0, 0.18, 0, 0.4, 0.07, 0.38);
  if (R.robot) { mk(kit, head, cy(), '#5b6670', 0, 0.3, 0, 0.04, 0.2, 0.04); mk(kit, head, sph(), '#ff4d6d', 0, 0.5, 0, 0.11, 0.11, 0.11, { emissive: '#ff4d6d', ei: 1.3, cast: false }); }
  if (R.astro) mk(kit, head, sph(), '#cfe9ff', 0, -0.06, 0, 0.52, 0.5, 0.52, { opacity: 0.35, rough: 0.05, metal: 0.4, cast: false });
  if (R.helmet) { mk(kit, head, sph(), '#a8aeb8', 0, -0.02, 0, 0.42, 0.4, 0.42, { metal: 0.7, rough: 0.3 }); mk(kit, head, bx(), '#2a2d33', 0, 0.08, 0.17, 0.26, 0.05, 0.05); mk(kit, head, bx(), '#c0392b', 0, 0.3, -0.03, 0.05, 0.14, 0.34); }
  // Nakrycia głowy
  const hy = 0.2;
  switch (R.hat) {
    case 'cap': mk(kit, head, cy(), R.hatC, 0, hy, 0, 0.42, 0.14, 0.42); mk(kit, head, bx(), R.hatC, 0, hy + 0.02, 0.2, 0.34, 0.03, 0.16); break;
    case 'straw': mk(kit, head, cy(), '#e8c15a', 0, hy - 0.02, 0, 0.7, 0.04, 0.7); mk(kit, head, cy(), '#d8b04a', 0, hy, 0, 0.36, 0.16, 0.36); break;
    case 'chef': mk(kit, head, cy(), '#ffffff', 0, hy, 0, 0.36, 0.3, 0.36); mk(kit, head, sph(), '#ffffff', 0, hy + 0.2, 0, 0.5, 0.26, 0.5); break;
    case 'pirate': mk(kit, head, cy(), '#1b1b1f', 0, hy, 0, 0.7, 0.1, 0.5); mk(kit, head, sph(), '#1b1b1f', 0, hy + 0.04, 0, 0.5, 0.24, 0.42); mk(kit, head, sph(), '#f0f0f0', 0, hy + 0.1, 0.22, 0.1, 0.1, 0.03); break;
    case 'wizard': mk(kit, head, cy(), '#4b2a7a', 0, hy - 0.04, 0, 0.62, 0.05, 0.62); mk(kit, head, cn(), '#4b2a7a', 0, hy, 0, 0.42, 0.7, 0.42); mk(kit, head, sph(), '#ffd23f', 0.1, hy + 0.3, 0.14, 0.08, 0.08, 0.08, { emissive: '#ffd23f', ei: 1 }); break;
    case 'crown': {
      mk(kit, head, cy(), '#f2c12e', 0, hy, 0, 0.34, 0.12, 0.34, { metal: 0.8, rough: 0.3 });
      for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; mk(kit, head, cn(), '#f2c12e', Math.cos(a) * 0.15, hy + 0.1, Math.sin(a) * 0.15, 0.08, 0.14, 0.08, { metal: 0.8, rough: 0.3 }); }
      mk(kit, head, sph(), '#d62b2b', 0, hy + 0.04, 0.17, 0.06, 0.06, 0.03, { emissive: '#d62b2b', ei: 0.6 });
      break;
    }
    default: break;
  }
  if (R.sword) { const sw = new THREE.Group(); sw.position.set(0, -0.7, 0.1); rig.armR.add(sw); mk(kit, sw, bx(), '#d8dde5', 0, -0.05, 0.0, 0.05, 0.8, 0.02, { metal: 0.9, rough: 0.2, rot: [Math.PI / 2, 0, 0] }); mk(kit, sw, bx(), '#c9a227', 0, -0.05, 0.0, 0.22, 0.04, 0.04); }
  g.userData.rig = { kind: 'biped', ...rig, scale: s };
  g.userData.rigParts = rig;
}

// ---------- Zwierzęta ----------
const ANIMALS = {
  dog:     { len: 0.9, bodyH: 0.34, legH: 0.38, wid: 0.28, col: null, ears: 'floppy', tail: 'up', snout: true, scale: 1 },
  cat:     { len: 0.62, bodyH: 0.24, legH: 0.28, wid: 0.2, col: null, ears: 'point', tail: 'long', snout: false, scale: 1, stripes: true },
  cow:     { len: 1.9, bodyH: 0.85, legH: 0.8, wid: 0.8, col: null, ears: 'side', tail: 'thin', snout: true, spots: true, horns: true, scale: 1 },
  sheep:   { len: 1.1, bodyH: 0.62, legH: 0.45, wid: 0.62, col: null, ears: 'side', tail: 'none', snout: false, wool: true, scale: 1 },
  pig:     { len: 1.3, bodyH: 0.55, legH: 0.32, wid: 0.55, col: null, ears: 'floppy', tail: 'curl', snout: true, scale: 1, pigNose: true },
  rabbit:  { len: 0.42, bodyH: 0.24, legH: 0.12, wid: 0.2, col: null, ears: 'long', tail: 'puff', snout: false, scale: 1 },
  horse:   { len: 1.9, bodyH: 0.75, legH: 1.0, wid: 0.55, col: null, ears: 'point', tail: 'long', snout: true, mane: true, longHead: true, scale: 1 }
};
export const ANIMAL_TYPES = new Set([...Object.keys(ANIMALS), 'chicken', 'duck']);

export function buildAnimal(kit, g, id, c, rng) {
  const root = new THREE.Group();
  g.add(root);
  if (id === 'chicken' || id === 'duck') return buildBird(kit, g, root, id, c);
  const A = ANIMALS[id];
  const col = c;
  const dark = kit.shade(col, -0.25);
  const bodyY = A.legH + A.bodyH * 0.5;
  mk(kit, root, sph(), col, 0, A.legH, 0, A.wid, A.bodyH, A.len, A.wool ? { rough: 1 } : {});
  if (A.wool) for (let k = 0; k < 7; k++) mk(kit, root, sph(), '#f6f3ea', (rng() - 0.5) * 0.3, A.legH + 0.15 + rng() * 0.3, (rng() - 0.5) * 0.7, 0.36, 0.34, 0.36, { rough: 1 });
  if (A.spots) for (let k = 0; k < 4; k++) mk(kit, root, sph(), '#2a2a2e', (rng() - 0.5) * 0.7, A.legH + 0.3 + rng() * 0.35, (rng() - 0.5) * 1.2, 0.3, 0.26, 0.34, { cast: false });
  if (A.stripes) for (let k = 0; k < 4; k++) mk(kit, root, bx(), dark, 0, A.legH + A.bodyH * 0.8, -0.2 + k * 0.14, A.wid * 1.02, 0.02, 0.05, { cast: false });
  const hz = A.len * 0.5;
  const headSize = A.longHead ? 0.3 : (A.wool ? 0.3 : 0.28 + A.wid * 0.18);
  const head = new THREE.Group();
  head.position.set(0, A.legH + A.bodyH * (A.longHead ? 1.15 : 0.85), hz * 0.92);
  root.add(head);
  const hcol = A.wool ? '#2a2a2e' : col;
  if (A.longHead) {
    mk(kit, root, caps(), col, 0, A.legH + A.bodyH * 0.55, hz * 0.8, 0.28, 0.5, 0.3, { rot: [0.8, 0, 0] });
    mk(kit, head, sph(), hcol, 0, 0.05, 0.28, 0.24, 0.3, 0.5, { rot: [0.3, 0, 0] });
  } else mk(kit, head, sph(), hcol, 0, 0, 0.05, headSize, headSize * 0.95, headSize * 1.05);
  if (A.snout) mk(kit, head, sph(), A.pigNose ? '#f08a98' : kit.shade(col, 0.12), 0, -0.02, headSize * 0.62, headSize * 0.5, headSize * 0.4, headSize * 0.45);
  for (const sx of [-1, 1]) {
    mk(kit, head, sph(), '#111', sx * headSize * 0.26, headSize * 0.32, headSize * 0.42, 0.05, 0.06, 0.04, { cast: false });
    if (A.ears === 'floppy') mk(kit, head, sph(), dark, sx * headSize * 0.5, headSize * 0.32, 0, 0.12, 0.2, 0.1);
    else if (A.ears === 'point') mk(kit, head, cn(), col, sx * headSize * 0.28, headSize * 0.7, 0, 0.1, 0.18, 0.08);
    else if (A.ears === 'long') mk(kit, head, sph(), col, sx * 0.07, headSize * 0.6, -0.02, 0.07, 0.34, 0.06);
    else if (A.ears === 'side') mk(kit, head, sph(), dark, sx * headSize * 0.62, headSize * 0.3, -0.02, 0.2, 0.1, 0.14);
    if (A.horns) mk(kit, head, cn(), '#f0e8d0', sx * headSize * 0.35, headSize * 0.8, 0, 0.06, 0.18, 0.06, { rot: [0, 0, -sx * 0.4] });
  }
  if (A.mane) mk(kit, root, bx(), '#2a1d14', 0, A.legH + A.bodyH * 1.0, hz * 0.55, 0.08, 0.32, 0.5, { rot: [0.5, 0, 0] });
  // Ogon (pivot dla machania).
  const tail = new THREE.Group(); tail.position.set(0, A.legH + A.bodyH * 0.7, -hz * 0.95); root.add(tail);
  if (A.tail === 'long') mk(kit, tail, caps(), A.mane ? '#2a1d14' : col, 0, -0.3, -0.05, 0.08, 0.2, 0.08, { rot: [0.4, 0, 0] });
  else if (A.tail === 'up') mk(kit, tail, caps(), col, 0, 0, -0.02, 0.08, 0.16, 0.08, { rot: [-0.7, 0, 0] });
  else if (A.tail === 'thin') { mk(kit, tail, cy(), dark, 0, -0.6, 0, 0.04, 0.6, 0.04); mk(kit, tail, sph(), '#2a2a2e', 0, -0.7, 0, 0.12, 0.2, 0.12); }
  else if (A.tail === 'curl') mk(kit, tail, sph(), col, 0, 0, -0.05, 0.1, 0.1, 0.1);
  else if (A.tail === 'puff') mk(kit, tail, sph(), '#ffffff', 0, -0.05, -0.04, 0.14, 0.14, 0.14);
  // Nogi
  const legs = [];
  const lw = A.wid * 0.3 + 0.04;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = new THREE.Group(); hip.position.set(sx * A.wid * 0.32, A.legH + 0.05, sz * hz * 0.55); root.add(hip);
    mk(kit, hip, caps(), A.wool ? '#2a2a2e' : col, 0, -A.legH - 0.02, 0, lw, A.legH * 0.5, lw);
    mk(kit, hip, bx(), '#1f1f22', 0, -A.legH - 0.02, 0.01, lw * 1.05, 0.05, lw * 1.2, { cast: false });
    legs.push(hip);
  }
  g.userData.rig = { kind: 'quad', legs, tail, head, root };
}

function buildBird(kit, g, root, id, c) {
  const duck = id === 'duck';
  const col = c, beak = duck ? '#ff9f1c' : '#f2a31c';
  mk(kit, root, sph(), col, 0, 0.18, 0, 0.34, 0.36, 0.5);
  const head = new THREE.Group(); head.position.set(0, 0.48, 0.2); root.add(head);
  mk(kit, head, sph(), col, 0, 0, 0, 0.2, 0.22, 0.22);
  mk(kit, head, cn(), beak, 0, -0.01, 0.17, duck ? 0.12 : 0.08, duck ? 0.2 : 0.14, duck ? 0.12 : 0.08, { rot: [Math.PI / 2, 0, 0] });
  for (const sx of [-1, 1]) mk(kit, head, sph(), '#111', sx * 0.06, 0.05, 0.08, 0.04, 0.04, 0.03, { cast: false });
  if (!duck) { mk(kit, head, sph(), '#d62b2b', 0, 0.15, 0.03, 0.08, 0.1, 0.12); mk(kit, head, sph(), '#d62b2b', 0, -0.1, 0.14, 0.05, 0.08, 0.04); }
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.24); root.add(tail);
  mk(kit, tail, cn(), duck ? kit.shade(col, -0.1) : '#3a3f47', 0, 0, 0, 0.18, 0.28, 0.1, { rot: [-1.1, 0, 0] });
  for (const sx of [-1, 1]) mk(kit, root, sph(), kit.shade(col, -0.08), sx * 0.19, 0.16, -0.02, 0.1, 0.24, 0.34);
  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(sx * 0.07, 0.12, 0); root.add(hip);
    mk(kit, hip, cy(), beak, 0, -0.12, 0, 0.03, 0.12, 0.03);
    mk(kit, hip, bx(), beak, 0, -0.12, 0.03, 0.1, 0.02, 0.14);
    legs.push(hip);
  }
  g.userData.rig = { kind: 'bird', legs, tail, head, root };
}

// Animacja rigów. state: obiekt per instancja { phase, speed, lastX, lastZ, lastY }. Wywoływana co klatkę z dt i czasem.
export function animateRig(obj, st, dt, t) {
  const rig = obj.userData.rig;
  if (!rig) return;
  const p = obj.position;
  if (st.init) {
    const dx = p.x - st.x, dz = p.z - st.z, dy = p.y - st.y;
    const v = Math.hypot(dx, dz) / Math.max(dt, 1e-4);
    st.speed += (Math.min(v, 14) - st.speed) * Math.min(1, dt * 10);
    st.vy = dy / Math.max(dt, 1e-4);
  }
  st.init = true; st.x = p.x; st.y = p.y; st.z = p.z;
  const sp = st.speed;
  const moving = Math.min(1, sp / 1.2);
  st.phase += dt * (3 + Math.min(sp, 8) * 1.7);
  const swing = Math.sin(st.phase);
  const air = Math.abs(st.vy || 0) > 1.2;
  if (rig.kind === 'biped') {
    const amp = 0.85 * moving;
    rig.legL.rotation.x = swing * amp;
    rig.legR.rotation.x = -swing * amp;
    const armBase = rig.armL.userData.zombieArms ? -1.3 : 0;
    const idle = Math.sin(t * 1.6) * 0.04;
    rig.armL.rotation.x = armBase + (-swing * amp * 0.8) + idle;
    rig.armR.rotation.x = armBase + (swing * amp * 0.8) - idle;
    rig.armL.rotation.z = 0.06 + (air ? 0.9 : 0);
    rig.armR.rotation.z = -0.06 - (air ? 0.9 : 0);
    if (air) { rig.legL.rotation.x = 0.5; rig.legR.rotation.x = -0.3; }
    rig.torso.position.y = Math.abs(swing) * 0.04 * moving + Math.sin(t * 1.8) * 0.006;
    rig.torso.rotation.y = swing * 0.12 * moving;
    rig.head.position.y = 1.42 + Math.abs(swing) * 0.03 * moving + Math.sin(t * 1.8) * 0.006;
    rig.head.rotation.y = Math.sin(t * 0.7 + p.x) * 0.2 * (1 - moving);
    if (st.emote === 'dance') {
      const d = Math.sin(t * 9);
      rig.armL.rotation.z = 1.6 + d * 0.5; rig.armR.rotation.z = -1.6 + d * 0.5; rig.armL.rotation.x = rig.armR.rotation.x = Math.sin(t * 4.5) * 0.4;
      rig.legL.rotation.x = d * 0.6; rig.legR.rotation.x = -d * 0.6;
      rig.torso.rotation.y = Math.sin(t * 4.5) * 0.45; rig.torso.position.y = Math.abs(d) * 0.1;
      rig.head.rotation.y = -Math.sin(t * 4.5) * 0.3;
    } else if (st.emote === 'wave') {
      rig.armR.rotation.z = -2.7; rig.armR.rotation.x = 0; rig.armR.rotation.y = 0;
      rig.armR.rotation.z += Math.sin(t * 11) * 0.35;
    }
    if (st.crouch) { rig.torso.position.y = -0.3; rig.head.position.y = 1.12; rig.legL.rotation.x = -1.0; rig.legR.rotation.x = -1.0; rig.torso.rotation.x = 0.35; } else rig.torso.rotation.x = 0;
    if (st.climb) { rig.armL.rotation.x = -2.6 + Math.sin(t * 8) * 0.3; rig.armR.rotation.x = -2.6 - Math.sin(t * 8) * 0.3; rig.legL.rotation.x = Math.sin(t * 8) * 0.8; rig.legR.rotation.x = -Math.sin(t * 8) * 0.8; }
    if (rig.cape) { rig.cape.rotation.x = -Math.min(0.9, sp * 0.07) - (air ? 0.4 : 0) + Math.sin(t * 5 + p.x) * 0.05 * (0.3 + moving); rig.cape.rotation.z = Math.sin(t * 3.1 + p.z) * 0.06 * moving; rig.cape.position.z = -0.18 - Math.min(0.25, sp * 0.02); }
  } else if (rig.kind === 'quad') {
    const amp = 0.7 * moving;
    rig.legs[0].rotation.x = swing * amp; rig.legs[3].rotation.x = swing * amp;
    rig.legs[1].rotation.x = -swing * amp; rig.legs[2].rotation.x = -swing * amp;
    rig.tail.rotation.y = Math.sin(t * (moving > 0.2 ? 9 : 3.5)) * 0.5;
    rig.head.rotation.x = Math.sin(t * 1.3 + p.z) * 0.05 + (moving < 0.2 ? Math.max(0, Math.sin(t * 0.35 + p.x * 3)) * 0.5 : 0);
    rig.root.position.y = Math.abs(swing) * 0.03 * moving;
  } else if (rig.kind === 'bird') {
    const amp = 0.8 * moving;
    rig.legs[0].rotation.x = swing * amp; rig.legs[1].rotation.x = -swing * amp;
    rig.head.position.z = 0.2 + (moving > 0.2 ? Math.sin(st.phase * 2) * 0.03 : 0);
    rig.head.rotation.x = moving < 0.2 ? Math.max(0, Math.sin(t * 0.9 + p.x * 5)) * 0.9 : 0;
    rig.tail.rotation.x = Math.sin(t * 6) * 0.08;
    rig.root.position.y = Math.abs(swing) * 0.02 * moving;
  }
}
