// Runtime gry KAI: pętla, sterowanie, fizyka, komponenty, reguły, dźwięk, HUD i diagnostyka.
// Używany w edytorze (tryb Play) i w wyeksportowanej grze (bez edytora).
import { reverbIR, bell } from './synth.js';
import * as THREE from 'three';
import { LOOK_OPTIONS } from '../shared/gen/settings-opts.js';
import { buildScene, disposeCaches, QUALITY, tickWater } from './builders.js';
import { sampleHeight, mulberry32 } from '../shared/terrain.js';
import { stepBody, steerBody, aabbOf, overlaps } from '../shared/physics.js';
import { RuleEngine, validateRules } from '../shared/rules.js';
import { progressLabel } from '../shared/helpers.js';
import { startGeneratedMusic, startCustomMusic } from './music.js';
import { Smoke, TireSmoke } from './fx.js';
import { createWeather, createNightSky, addGlows, wetRoads } from './effects.js';
import { createSfx } from './sfx.js';
import { solidMode, shrinkBox } from './solids.js';
import { createGameplay } from './gameplay.js';
import { createLife } from './life.js';
import { createSystems } from './systems.js';
import { createVisuals } from './visuals.js';
import { createAmbient } from './ambient.js';
import { createExtra15 } from './extra15.js';
import { mountShare } from './share.js';
import { createEnemies17 } from './enemies17.js';
import { createFeat17 } from './feat17.js';
import { createWorld16 } from './world16.js';
import { createLife16, factionOf, endingFor, reviewRun, FACTIONS, GOODS16, townPrice } from './life16.js';
import { createWorldplay } from './worldplay.js';
import { createTouch } from './touch.js';
import { createPostFx, wantsPostFx } from './postfx.js';
import { animateRig } from './characters.js';
import { showMenu, showLoading, createGameHelper } from './screens.js';
import { GRAVITY, COMPONENTS, CULLABLE_TYPES } from '../shared/config.js';

const DEG = Math.PI / 180;
const STEP = 1 / 120;
const PLAYER_BOX = { minX: -0.3, maxX: 0.3, minY: 0, maxY: 1.8, minZ: -0.3, maxZ: 0.3 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function mkBody(p, box, phys, extra = {}) {
  return {
    x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0,
    box, dynamic: !!phys.dynamic, mass: phys.mass ?? 1,
    friction: phys.friction ?? 0.6, restitution: phys.restitution ?? 0.1,
    grounded: false, ...extra
  };
}

// createGame(opts) → { start, pause, resume, stop, isPaused }
// opts: { project, container, quality?, onLog(level,msg), onStats(obj), onEvent(name,data), onRestart?, onExit? }
function createLevelGame(opts) {
  const { project, container } = opts;
  const log = opts.onLog || (() => {});
  const onStats = opts.onStats || (() => {});
  let feat17 = null;
  const onEvent = (t, d) => { try { if (feat17) feat17.event(t, d); } catch (_) { /* osiągnięcia opcjonalne */ } (opts.onEvent || (() => {}))(t, d); };
  const settings = project.settings;
  const qKey = opts.quality || settings.quality || 'high';
  const q = QUALITY[qKey];
  const gravity = settings.gravity ?? GRAVITY;
  const master = clamp(settings.masterVolume ?? 1, 0, 1);
  // Ustawienia „Gra” z kreatora: mnożniki prędkości, skoku, czasu, wrogów, kamera i widoczność elementów HUD.
  const gs = { speedMul: 1, jumpMul: 1, fov: 65, camDist: 1, mouseSens: 1, enemySpeedMul: 1, timeMul: 1, showScore: true, showTimer: true, showControls: true, vignette: false, invertSteer: false, driveStyle: 'arcade', nitro: true, showMinimap: true, ...(settings.game || {}) };

  // ---------- Renderer, scena, oświetlenie ----------
  const width = Math.max(1, container.clientWidth), height = Math.max(1, container.clientHeight);
  const renderer = new THREE.WebGLRenderer({ antialias: q.antialias, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio));
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = q.shadowMap > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'kai-canvas';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8ccaf0);
  if (settings.fog?.enabled) scene.fog = new THREE.FogExp2(settings.fog.color, settings.fog.density);
  const camera = new THREE.PerspectiveCamera(clamp(Number(gs.fov) || 65, 40, 110), width / height, 0.1, 1200);
  const listener = new THREE.AudioListener();
  camera.add(listener);
  scene.add(camera);

  // Kopuła nieba z gradientem: zenit ciemniejszy i bardziej niebieski, przy horyzoncie kolor mgły.
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x5aa0e0) }, bottom: { value: new THREE.Color(0xbfe0f5) } },
    vertexShader: 'varying float vY; void main(){ vY = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying float vY; void main(){ float t = smoothstep(-0.05, 0.75, vY); gl_FragColor = vec4(mix(bottom, top, t), 1.0); }'
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(600, 24, 12), skyMat);
  skyDome.renderOrder = -10;
  skyDome.frustumCulled = false;
  scene.add(skyDome);
  const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x3a3328, 0.9);
  scene.add(hemi);
  applyLook(renderer, (settings.look && settings.look.style) || 'natural');
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.castShadow = q.shadowMap > 0;
  if (sun.castShadow) {
    sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
  }
  scene.add(sun, sun.target);
  const sunDir = new THREE.Vector3();
  const colDay = new THREE.Color(0x8ccaf0), colNight = new THREE.Color(0x0a1224), colTmp = new THREE.Color();
  const colSun = new THREE.Color(0xffffff), colWarm = new THREE.Color(0xffa860);

  // ---------- Świat ----------
  const world = buildScene(project, { quality: qKey, onError: m => log('error', m) });
  const smoke = new Smoke(world.root);
  const tireSmoke = new TireSmoke(scene);
  let weatherFx = createWeather(scene, settings.weather && settings.weather.type, q.pixelRatio >= 1.5 ? 1 : 0.6);
  const nightSky = createNightSky(scene);
  const glowFx = addGlows(world.entries);
  let curWeather = (settings.weather && settings.weather.type) || 'none';
  if (curWeather === 'rain' || curWeather === 'storm') wetRoads(world.entries, true);
  scene.add(world.root);
  const entries = world.entries;
  const terrain = world.ctx.terrain;
  // Brak terenu = brak podłogi (podłogę tworzą obiekty z fizyką). Poza terenem wysokość to null.
  const ground = terrain ? (x, z) => sampleHeight(terrain, x, z) : () => null;

  const env = { colliders: [], ground, gravity };
  const colliders = env.colliders;
  const bodies = [];
  const waterMeshes = [];
  const tmpBox = new THREE.Box3();
  const tmpV = new THREE.Vector3();
  const tmpV2 = new THREE.Vector3();
  let meshCount = 0;
  let triangleEstimate = 0;

  world.root.traverse(o => {
    if (o.userData.water) waterMeshes.push(o);
    if (o.isMesh || o.isInstancedMesh) meshCount++;
  });
  const worldBox = (obj) => {
    tmpBox.setFromObject(obj);
    // Obiekt bez geometrii (np. pusta grupa) dostaje małą domyślną bryłę, by fizyka nie dostała NaN.
    if (tmpBox.isEmpty()) {
      obj.getWorldPosition(tmpV2);
      return { minX: tmpV2.x - 0.5, maxX: tmpV2.x + 0.5, minY: tmpV2.y, maxY: tmpV2.y + 1, minZ: tmpV2.z - 0.5, maxZ: tmpV2.z + 0.5 };
    }
    return { minX: tmpBox.min.x, maxX: tmpBox.max.x, minY: tmpBox.min.y, maxY: tmpBox.max.y, minZ: tmpBox.min.z, maxZ: tmpBox.max.z };
  };
  const offsetsOf = (obj) => {
    obj.getWorldPosition(tmpV2);
    const b = worldBox(obj);
    return { minX: b.minX - tmpV2.x, maxX: b.maxX - tmpV2.x, minY: b.minY - tmpV2.y, maxY: b.maxY - tmpV2.y, minZ: b.minZ - tmpV2.z, maxZ: b.maxZ - tmpV2.z };
  };
  const setWorldPos = (obj, x, y, z) => {
    tmpV.set(x, y, z);
    if (obj.parent) obj.parent.worldToLocal(tmpV);
    obj.position.copy(tmpV);
  };

  // Komponenty z domyślnymi wartościami.
  const compsOf = (data) => {
    const out = {};
    for (const c of data.components || []) {
      out[c.type] = { ...(COMPONENTS[c.type]?.defaults || {}), ...(c.props || {}) };
    }
    return out;
  };

  const ruleTouchTargets = new Set((project.rules || []).filter(r => r.when?.type === 'touch').map(r => r.when.target));
  const touchables = [];
  const npcs = [];
  const rivals = [], chasers = [], hazards = [], spinners = [], movers = [];
  let enemies17 = null;
  const doors = [];
  const rigEntries = [], wheelEntries = [], rotorEntries = [], brains = [];
  let vehicle = null;
  let playerEntry = null;

  for (const e of entries.values()) {
    const d = e.data;
    e.comps = compsOf(d);
    e.logical = d.visible !== false;
    e.consumed = false;
    e.culled = false;
    e.baseY = e.obj.position.y;
    e.doorOffset = 0;
    e.doorTarget = 0;
    e.npcIdx = 0;
    if (e.comps['fp-player'] || e.comps['tp-player']) playerEntry = playerEntry || e;

    if (e.comps.vehicle && !vehicle) {
      vehicle = e;
      e.obj.getWorldPosition(tmpV);
      const body = mkBody(tmpV, offsetsOf(e.obj), { dynamic: true, mass: 1000, friction: 0.4, restitution: 0 }, { entry: e });
      e.body = body;
      colliders.push({ body });
    } else if (d.physics?.enabled) {
      e.obj.getWorldPosition(tmpV);
      if (d.physics.dynamic) {
        const body = mkBody(tmpV, offsetsOf(e.obj), d.physics, { entry: e });
        e.body = body;
        bodies.push(body);
        colliders.push({ body });
      } else {
        e.collider = { box: worldBox(e.obj) };
        colliders.push(e.collider);
      }
    } else if (!e.comps.collectible && !e.comps.goal && !e.comps.powerup && !e.comps.npc && !e.comps.brain && !e.comps['npc-path'] && !e.comps['fp-player'] && !e.comps['tp-player'] && d.visible !== false) {
      const sm = solidMode(d.type);
      if (sm) {
        e.collider = { box: shrinkBox(worldBox(e.obj), sm.shrink) };
        if (sm.mode === 'knock') e.knock = true;
        colliders.push(e.collider);
      }
    }
    if (e.comps.collectible || e.comps.goal || e.comps.checkpoint || e.comps.teleport || e.comps.powerup || e.comps.bouncer || e.comps.boost || ruleTouchTargets.has(d.id)) {
      const b = worldBox(e.obj);
      const m = e.data.params?.touchMargin ?? 0.4;
      e.touchBox = { minX: b.minX - m, maxX: b.maxX + m, minY: b.minY - m, maxY: b.maxY + m, minZ: b.minZ - m, maxZ: b.maxZ + m };
      touchables.push(e);
    }
    if (e.comps['npc-path']) npcs.push(e);
    if (e.comps.rival) rivals.push(e);
    if (e.comps.chaser) chasers.push(e);
    if (e.comps.hazard || e.comps.chaser || e.comps.stompable) { e.hzOff = offsetsOf(e.obj); e.stompCd = 0; hazards.push(e); }
    if (e.comps.spinner) spinners.push(e);
    if (e.obj.userData.rig) { e.rigSt = { phase: Math.random() * 6, speed: 0, init: false, x: 0, y: 0, z: 0, vy: 0 }; rigEntries.push(e); }
    if (e.obj.userData.wheels) { e.whSt = { x: e.obj.position.x, z: e.obj.position.z }; wheelEntries.push(e); }
    if (e.obj.userData.rotors) rotorEntries.push(e);
    if (e.comps.brain) {
      let hs = 2166136261; for (const ch of String(d.id)) { hs ^= ch.charCodeAt(0); hs = Math.imul(hs, 16777619); }
      e.brain = { home: { x: e.obj.position.x, z: e.obj.position.z }, target: null, wait: 0.5 + (hs % 100) / 40, rng: mulberry32(hs >>> 0), say: String(e.comps.brain.say || '').split('|').map(t => t.trim()).filter(Boolean) };
      brains.push(e);
    }
    if (e.comps.mover && e.collider) { e.mvBox0 = { ...e.collider.box }; e.mvOff = [0, 0, 0]; e.mvBase = e.obj.position.clone(); movers.push(e); }
    if (e.comps.door || d.type === 'door') doors.push(e);
  }

  // ---------- Start, pozycja gracza ----------
  const spawnEntry = [...entries.values()].find(e => e.data.type === 'spawn') || null;
  const startPoint = new THREE.Vector3();
  if (spawnEntry) spawnEntry.obj.getWorldPosition(startPoint);
  else if (playerEntry) playerEntry.obj.getWorldPosition(startPoint);
  else if (vehicle) vehicle.obj.getWorldPosition(startPoint);
  const groundAt = (x, z) => { const g = ground(x, z); return g === null ? 0 : g; };
  startPoint.y = Math.max(startPoint.y, groundAt(startPoint.x, startPoint.z)) + 0.05;

  const pc = playerEntry ? (playerEntry.comps['tp-player'] || playerEntry.comps['fp-player']) : COMPONENTS['fp-player'].defaults;
  const isTP = !!(playerEntry && playerEntry.comps['tp-player']);
  const player = mkBody(startPoint, PLAYER_BOX, { dynamic: true, mass: 80, friction: 0.7, restitution: 0 });
  const playerCollider = { body: player };
  colliders.push(playerCollider);
  let respawn = { x: startPoint.x, y: startPoint.y, z: startPoint.z };
  let yaw = spawnEntry ? spawnEntry.data.rotation[1] * DEG : 0;
  let pitch = 0;
  let tpDistance = (pc.distance || 6) * (Number(gs.camDist) || 1);
  let mode = (!playerEntry && vehicle) ? 'drive' : 'walk';
  let inVehicle = mode === 'drive';
  if (inVehicle) {
    colliders.splice(colliders.indexOf(playerCollider), 1);
    if (vehicle) {
      player.x = vehicle.body.x; player.y = vehicle.body.y + 1; player.z = vehicle.body.z;
    }
  }
  const vehicleState = vehicle ? { heading: (vehicle.data.rotation[1]) * DEG, speed: 0, crashed: false } : null;
  if (vehicle) {
    // Kierunek pojazdu z danych obiektu.
    vehicleState.heading = vehicle.data.rotation[1] * DEG;
  }

  // ---------- Stan rozgrywki ----------
  let score = 0, elapsed = 0, won = false, lost = false, paused = false, running = false;
  let teleportCooldown = 0;
  const livesMax = Math.max(0, Math.floor(Number(settings.lives) || 0));
  let lives = livesMax, deaths = 0, hitCooldown = 0, simTime = 0, routeIdx = 0;
  const buffs = { speed: 0, speedMul: 1.5, jump: 0, shield: 0 };
  let dayNow = 1, stepAcc = 0, sfxObj = null, shadowTick = 0;
  let keysHeld = 0, assist = 1, assistNote = false;
  score = Number(opts.startScore) || 0;
  const totalCollectibles = [...entries.values()].filter(e => e.comps.collectible).length;
  let collected = 0;
  const hasTimer = [...entries.values()].some(e => e.comps.timer);
  let timerLimit = hasTimer ? Math.max(...[...entries.values()].filter(e => e.comps.timer).map(e => e.comps.timer.limit || 0)) * (Number(gs.timeMul) || 1) : 0;

  // ---------- HUD ----------
  const hud = document.createElement('div');
  hud.className = 'kai-hud';
  hud.innerHTML = `
    <div class="kai-hud-top"><div class="kai-score">Punkty: 0</div><div class="kai-progress" ${totalCollectibles ? '' : 'hidden'}>${progressLabel(0, totalCollectibles)}</div><div class="kai-timer" ${hasTimer ? '' : 'hidden'}>00:00</div></div>
    <div class="kai-sub"><div class="kai-level" ${opts.levelLabel ? '' : 'hidden'}>${opts.levelLabel || ''}</div><div class="kai-lives" hidden></div><div class="kai-place" hidden></div></div>
    <div class="kai-compass" hidden><div class="kai-arrow">➤</div><div class="kai-dist"></div></div>
    <div class="kai-boss" hidden><span></span><div><i></i></div></div>
    <div class="kai-msg" hidden></div>
    <div class="kai-buffs"></div>
    <div class="kai-bubble" hidden></div>
    <div class="kai-help">${isTP || playerEntry || vehicle ? 'WASD – ruch · Spacja – skok · Mysz – kamera · E – wsiądź/wysiądź · Esc – pauza' : 'Mysz – kamera · WASD – ruch · Esc – pauza'}</div>
    <div class="kai-overlay" hidden>
      <h2 class="kai-overlay-title">Pauza</h2>
      <p class="kai-overlay-text"></p>
      <div class="kai-overlay-buttons">
        <button type="button" data-act="next" hidden>Następny poziom</button>
        <button type="button" data-act="resume">Wznów</button>
        <button type="button" data-act="restart">Jeszcze raz</button>
        <button type="button" data-act="exit">Zakończ</button>
      </div>
    </div>`;
  container.appendChild(hud);
  if (settings.hudStyle && settings.hudStyle !== 'classic') hud.classList.add('hud-' + settings.hudStyle);
  hud.classList.toggle('no-score', gs.showScore === false);
  hud.classList.toggle('no-timer', gs.showTimer === false);
  hud.classList.toggle('no-help', gs.showControls === false);
  hud.classList.toggle('vignette', !!gs.vignette || !!(LOOK_OPTIONS.find(l => l.id === (settings.look && settings.look.style)) || {}).vignette);
  const helper = createGameHelper(hud, settings.helper || {});
  const getSfx = () => { if (!soundOnFlag()) return null; if (!sfxObj) { try { sfxObj = createSfx(listener.context, master); } catch (_) { sfxObj = null; } } return sfxObj; };
  const soundOnFlag = () => true;
  const goalText = (settings.helper && settings.helper.goal) || (project.generated && project.generated.goal) || 'Dotrzyj do celu.';
  const elScore = hud.querySelector('.kai-score');
  elScore.textContent = `Punkty: ${score}`;
  const elProgress = hud.querySelector('.kai-progress');
  const elTimer = hud.querySelector('.kai-timer');
  const elMsg = hud.querySelector('.kai-msg');
  const elBuffs = hud.querySelector('.kai-buffs');
  const elBubble = hud.querySelector('.kai-bubble');
  const elOverlay = hud.querySelector('.kai-overlay');
  const elOverlayTitle = hud.querySelector('.kai-overlay-title');
  const elOverlayText = hud.querySelector('.kai-overlay-text');
  const btnResume = hud.querySelector('[data-act="resume"]');
  const btnRestart = hud.querySelector('[data-act="restart"]');
  const btnExit = hud.querySelector('[data-act="exit"]');
  const btnNext = hud.querySelector('[data-act="next"]');
  const elLives = hud.querySelector('.kai-lives');
  const elPlace = hud.querySelector('.kai-place');
  const elCompass = hud.querySelector('.kai-compass');
  const elArrow = hud.querySelector('.kai-arrow');
  const elDist = hud.querySelector('.kai-dist');
  const elBoss = hud.querySelector('.kai-boss');
  const renderLives = () => { elLives.hidden = !livesMax; elLives.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, livesMax - lives)); };
  renderLives();
  elCompass.hidden = !settings.compass;
  elPlace.hidden = !rivals.length;
  if (!opts.onExit) btnExit.hidden = true;
  if (!opts.onRestart && !opts.allowReload) btnRestart.hidden = false;

  let msgTimer = 0;
  function showMessage(text, seconds = 2.5) {
    try { if (feat17) feat17.msg(String(text)); } catch (_) { /* opcjonalne */ }
    elMsg.textContent = text;
    elMsg.hidden = false;
    msgTimer = seconds;
    log('info', `Komunikat: ${text}`);
  }
  function showOverlay(title, text, showResume, showNext = false) {
    btnNext.hidden = !showNext;
    elOverlayTitle.textContent = title;
    elOverlayText.textContent = text;
    elOverlayText.style.whiteSpace = 'pre-line';
    btnResume.hidden = !showResume;
    elOverlay.hidden = false;
  }
  function hideOverlay() { elOverlay.hidden = true; }

  function addScore(v) {
    score += v;
    if (extras) extras.onScore(v);
    elScore.textContent = `Punkty: ${score}`;
    onEvent('score', { score });
  }

  // ---------- Dźwięk ----------
  const bufferCache = new Map();
  const sfx = [];
  let music = null;
  let genMusicStop = null;
  const ctxAudio = () => listener.context;
  function loadBuffer(asset) {
    if (!bufferCache.has(asset.id)) {
      bufferCache.set(asset.id, fetch(asset.dataUrl)
        .then(r => r.arrayBuffer())
        .then(b => ctxAudio().decodeAudioData(b)));
    }
    return bufferCache.get(asset.id);
  }
  // 1.19: dźwięki wbudowane (moneta, wygrana, drzwi, trafienie) jako dzwonki FM i miękkie uderzenia z krótkim pogłosem.
  let synthBus = null;
  function synth(name) {
    const ac = ctxAudio();
    if (ac.state !== 'running') return;
    if (!synthBus) {
      synthBus = ac.createGain(); synthBus.connect(ac.destination);
      const cv = ac.createConvolver(); cv.buffer = reverbIR(ac, 1.2, 3); const wg = ac.createGain(); wg.gain.value = 0.3; synthBus.connect(cv); cv.connect(wg); wg.connect(ac.destination);
    }
    synthBus.gain.value = master;
    const t = ac.currentTime + 0.005;
    if (name === 'win') { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => bell(ac, synthBus, t + i * 0.09, f, 0.2, 1.8)); return; }
    if (name === 'door') {
      const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(95, t); o.frequency.linearRampToValueAtTime(130, t + 0.4); f.type = 'lowpass'; f.frequency.value = 320; f.Q.value = 3;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(f).connect(g).connect(synthBus); o.start(t); o.stop(t + 0.6); return;
    }
    if (name === 'lose' || name === 'hit' || name === 'hurt') {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(330, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g).connect(synthBus); o.start(t); o.stop(t + 0.45); return;
    }
    bell(ac, synthBus, t, 987.77, 0.2, 0.8); bell(ac, synthBus, t + 0.075, 1479.98, 0.16, 1.0);
  }
  function playSound(name) {
    const asset = (project.assets || []).find(a => a.kind === 'audio' && (a.id === name || a.name === name));
    if (!asset) return synth(name);
    loadBuffer(asset).then(buf => {
      const s = new THREE.Audio(listener);
      s.setBuffer(buf);
      s.setVolume(master);
      s.play();
      sfx.push(s);
    }).catch(err => log('error', `Dźwięk "${asset.name}": ${err.message}`));
  }

  // ---------- Reguły ----------
  const engine = new RuleEngine(project.rules, {
    score: v => addScore(v),
    message: (t, s) => showMessage(t, s),
    sound: name => playSound(name),
    hide: id => setVisible(id, false),
    show: id => setVisible(id, true),
    door: id => openDoor(id),
    teleport: id => teleportTo(id),
    win: () => win(),
    lose: (t) => lose(t || 'Przegrałeś!')
  }, m => log('warn', m));

  const ruleProblems = validateRules(project.rules, new Set(project.objects.map(o => o.id)));
  ruleProblems.forEach(p => log('warn', p));

  function applyVisible(e) {
    e.obj.visible = e.logical && !e.culled;
  }
  function setVisible(id, v) {
    const e = entries.get(id);
    if (!e) return log('warn', `Nie znaleziono obiektu ${id}`);
    e.logical = v;
    applyVisible(e);
  }
  function openDoor(id) {
    const e = entries.get(id);
    if (!e) return log('warn', 'Drzwi: nie znaleziono obiektu.');
    const comp = e.comps.door || { openHeight: 3 };
    e.doorTarget = comp.openHeight ?? 3;
    if (e.collider) {
      const i = colliders.indexOf(e.collider);
      if (i >= 0) colliders.splice(i, 1);
    }
    playSound('door');
  }
  function teleportTo(id) {
    const e = entries.get(id);
    if (!e) return log('warn', 'Teleport: nie znaleziono celu.');
    e.obj.getWorldPosition(tmpV);
    player.x = tmpV.x + 1.5; player.y = tmpV.y + 0.2; player.z = tmpV.z;
    player.vx = player.vz = player.vy = 0;
    teleportCooldown = 1.5;
  }
  // Wyzwania z medalami (settings.game.medals): wyniki liczymy przy wygranej.
  const landmarkEntries = [...entries.values()].filter(e => /^Punkt orientacyjny/.test(e.data.name || ''));
  const visitedLm = new Set(); let lmT = 0;
  const lmTick = (dt) => {
    if (!landmarkEntries.length) return; lmT -= dt; if (lmT > 0) return; lmT = 0.6;
    for (const e of landmarkEntries) { if (visitedLm.has(e.data.id)) continue; if (Math.hypot(e.obj.position.x - player.x, e.obj.position.z - player.z) < 14) { visitedLm.add(e.data.id); try { getSfx()?.motif(e.data.id, 'bell'); } catch (_) { /* dźwięk opcjonalny */ } showMessage(`Odkryto: ${(e.data.name || '').replace('Punkt orientacyjny: ', '')} (${visitedLm.size}/${landmarkEntries.length})`, 2.4); } }
  };
  const medalLines = (stars, par) => {
    const want = (settings.game && settings.game.medals) || [];
    if (!want.length) return '';
    const coins = [...entries.values()].filter(e => e.data.type === 'coin');
    const got = [];
    const row = (id, label, ok) => { if (want.includes(id)) got.push(`${ok ? '🏅' : '▫️'} ${label}`); };
    row('speedrun', 'Szybki bieg', par > 0 && elapsed <= par * 1.1);
    row('nohit', 'Bez draśnięcia', deaths === 0);
    row('allcoins', 'Wszystkie monety', coins.length > 0 && coins.every(e => e.consumed));
    row('explorer', 'Odkrywca', landmarkEntries.length > 0 && visitedLm.size >= landmarkEntries.length);
    row('combo', 'Mistrz combo', extras && extras.maxCombo && extras.maxCombo() >= 5);
    return `\nMedale: ${got.join('  ')}`;
  };
  // ---------- Zapis gry (1.22): autozapis co kilkanaście sekund i „Kontynuuj” w menu ----------
  let saveT = 4;
  function writeSaveObj(o) { if (!opts.saveKey) return; try { if (o) localStorage.setItem(opts.saveKey, JSON.stringify(o)); else localStorage.removeItem(opts.saveKey); } catch (_) { /* brak pamięci */ } }
  function autoSave() {
    if (!opts.saveKey || won || lost || frozen || inVehicle || !player.grounded) return;
    writeSaveObj({ lvl: opts.levelIdx || 0, carried: Number(opts.startScore) || 0, score, lives, pos: [Math.round(player.x * 100) / 100, Math.round(player.y * 100) / 100, Math.round(player.z * 100) / 100], at: Date.now() });
  }
  function restoreSave(sv) {
    if (!sv || !sv.pos) return;
    player.x = sv.pos[0]; player.y = sv.pos[1] + 0.3; player.z = sv.pos[2]; player.vx = player.vy = player.vz = 0;
    score = Number(sv.score) || score; elScore.textContent = `Punkty: ${score}`;
    if (livesMax > 0 && sv.lives > 0) { lives = Math.min(livesMax + 2, sv.lives); renderLives(); }
    showMessage('Wczytano zapis gry', 2);
  }
  function win() {
    if (won) return;
    writeSaveObj(opts.hasNext ? { lvl: (opts.levelIdx || 0) + 1, carried: score } : null);
    won = true; try { rivalLearn(); } catch (_) {}
    const msg = [...entries.values()].map(e => e.comps.goal?.message).find(Boolean) || 'Wygrałeś!';
    playSound('win');
    // Gwiazdki: czas względem idealnego (settings.par), minus gwiazdka za 3 i więcej trafień.
    const par = Number(settings.par) || 0;
    let stars = 0;
    if (par > 0) {
      const r = elapsed / par;
      stars = r <= 1.35 ? 3 : r <= 2.1 ? 2 : 1;
      if (deaths >= 3 && stars > 1) stars--;
    }
    // Rekord zapisany lokalnie (przy braku localStorage po prostu pomijany).
    let recordLine = '', record = false;
    try {
      const key = `kai-record:${project.id || project.name || 'gra'}:${project.levelName || ''}`;
      const prev = JSON.parse(localStorage.getItem(key) || 'null');
      if (!prev || elapsed < prev.time) {
        localStorage.setItem(key, JSON.stringify({ time: elapsed, stars: Math.max(stars, prev ? prev.stars : 0) }));
        record = true;
      }
      const best = record ? elapsed : prev.time;
      recordLine = `\nRekord: ${fmtTime(best)}${record && prev ? ' (nowy rekord!)' : ''}`;
    } catch (_) { /* brak pamięci przeglądarki */ }
    let boardLine = '';
    try {
      const bk = `kai-board:${project.id || project.name || 'gra'}`;
      const list = JSON.parse(localStorage.getItem(bk) || '[]');
      list.push({ score, time: Math.round(elapsed), d: new Date().toLocaleDateString('pl-PL') });
      list.sort((x, y) => y.score - x.score || x.time - y.time);
      const top = list.slice(0, 5); localStorage.setItem(bk, JSON.stringify(top));
      boardLine = '\n\nNajlepsze wyniki:\n' + top.map((r, i) => `${i + 1}. ${r.score} pkt · ${fmtTime(r.time)} · ${r.d}`).join('\n');
    } catch (_) { /* brak pamięci */ }
    const starLine = stars ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}\n` : '';
    const hasNext = !!opts.hasNext;
    let end16 = '';
    try { const en = endingFor(life16.fac, life16.kills(), stars), st = extra15.stats(); end16 = `\n\nZakończenie: ${en.title}\n${en.text}\n\nKai o Twojej grze: ${reviewRun({ deaths, time: elapsed, par, combo: extras.maxCombo ? extras.maxCombo() : 0, kills: life16.kills(), built: st.built, collect: extras.counters().collect })}`; } catch (_) { /* zakończenia opcjonalne */ }
    showOverlay(hasNext ? `${opts.levelLabel || 'Poziom'} ukończony!` : msg, `${starLine}Punkty: ${score} · Czas: ${fmtTime(elapsed)}${medalLines(stars, par)}${recordLine}${boardLine}${end16}`, false, hasNext);
    try { extra15.onWin(elapsed); const ob = elOverlay.querySelector('.kai-share'); if (ob) ob.remove(); mountShare(elOverlay.querySelector('.kai-overlay-in') || elOverlay, { game: String(project.name || 'Gra').split(' – ')[0], id: project.id || project.name || 'gra', score, time: elapsed, stars }); } catch (_) { /* udostępnianie opcjonalne */ }
    helper.say('win', {}, { minGap: 0 });
    onEvent('win', { score, time: elapsed, stars });
    log('info', `Wygrana: ${score} pkt, ${fmtTime(elapsed)}, gwiazdki: ${stars}`);
  }
  function lose(title = 'Przegrałeś!') {
    if (won || lost) return;
    lost = true; try { rivalLearn(); } catch (_) {}
    showOverlay(title, `Punkty: ${score} · Czas: ${fmtTime(elapsed)}`, false);
    helper.say('lose', {}, { minGap: 0 });
    onEvent('lose', { score, time: elapsed });
    log('warn', title);
  }
  // Trafienie gracza: traci życie (gdy są limity) i wraca do ostatniego punktu kontrolnego.
  function hurt(msg) {
    if (won || lost || hitCooldown > 0) return;
    if (buffs.shield > 0) { hitCooldown = 0.8; showMessage('Tarcza ochroniła cię!', 1.4); return; }
    hitCooldown = 1.2;
    if (extras) extras.damageFlash();
    worldplay.noteHurt();
    deaths++;
    helper.say(deaths >= 3 ? 'manyDeaths' : 'hurt', {}, { minGap: deaths >= 3 ? 20 : 6 });
    if (settings.adaptive !== false && deaths >= 2) {
      assist = deaths >= 4 ? 0.72 : 0.85;
      if (!assistNote) { assistNote = true; setTimeout(() => showMessage('Pomoc: przeciwnicy zwolnili, spróbuj jeszcze raz', 2.6), 1900); }
    }
    if (livesMax > 0) {
      lives--;
      renderLives();
      if (lives <= 0) return lose('Koniec żyć');
    }
    player.x = respawn.x; player.y = respawn.y; player.z = respawn.z;
    player.vx = player.vy = player.vz = 0;
    showMessage(msg, 1.8);
    playSound('door');
    onEvent('hurt', { lives });
  }
  function fmtTime(s) {
    const m = Math.floor(s / 60), r = Math.floor(s % 60);
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  // ---------- Dotknięcia ----------
  function checkTouches() {
    if (won || lost || teleportCooldown > 0) return;
    const pb = aabbOf(player);
    for (const e of touchables) {
      if (!e.logical || e.consumed || e.culled) continue;
      if (!overlaps(pb, e.touchBox)) continue;
      const d = e.data;
      if (e.comps.bouncer) {
        if ((e.bounceCd || 0) <= 0 && player.vy <= 3) { player.vy = Number(e.comps.bouncer.power) || 15; player.grounded = false; e.bounceCd = 0.5; playSound('coin'); }
        continue;
      }
      if (e.comps.boost) {
        buffs.speed = Math.max(buffs.speed, Number(e.comps.boost.seconds) || 2.5); buffs.speedMul = Number(e.comps.boost.factor) || 1.8;
        continue;
      }
      if (e.comps.powerup) {
        const pu = e.comps.powerup;
        helper.say('power', {}, { minGap: 8 });
        e.consumed = true; e.logical = false; applyVisible(e);
        const amt = Number(pu.amount) || 25, sec = Number(pu.seconds) || 8;
        if (pu.kind === 'life') { if (livesMax > 0) { lives = Math.min(livesMax + 2, lives + 1); renderLives(); showMessage('+1 życie!', 1.6); } else { addScore(25); showMessage('+25 punktów!', 1.4); } }
        else if (pu.kind === 'speed') { buffs.speed = sec; buffs.speedMul = 1.5; showMessage(`Szybkość na ${sec} s!`, 1.6); }
        else if (pu.kind === 'jump') { buffs.jump = sec; showMessage(`Wyższy skok na ${sec} s!`, 1.6); }
        else if (pu.kind === 'shield') { buffs.shield = sec; showMessage(`Tarcza na ${sec} s!`, 1.6); }
        else if (pu.kind === 'time') { timerLimit += amt; showMessage(`+${amt} sekund!`, 1.6); }
        else if (pu.kind === 'key') { keysHeld++; showMessage('Masz klucz!', 1.6); }
        else { addScore(amt); showMessage(`+${amt} punktów!`, 1.2); }
        playSound('coin');
        engine.emit({ type: 'collect', target: d.id });
        continue;
      }
      if (e.comps.collectible) {
        e.consumed = true;
        e.logical = false;
        applyVisible(e);
        addScore(e.comps.collectible.value ?? 10);
        playSound(e.comps.collectible.sound || 'coin');
        collected++;
        engine.emit({ type: 'collect', target: d.id });
        elProgress.textContent = progressLabel(collected, totalCollectibles);
        if (collected === totalCollectibles) engine.emit({ type: 'collectAll' });
        if (totalCollectibles >= 4) {
          if (collected === Math.floor(totalCollectibles / 2)) helper.say('half', {}, { once: true, minGap: 1 });
          else if (collected === totalCollectibles - 1) helper.say('last', {}, { once: true, minGap: 1 });
        }
      }
      if (e.comps.checkpoint) {
        e.consumed = true;
        e.obj.getWorldPosition(tmpV);
        respawn = { x: tmpV.x, y: tmpV.y + 0.2, z: tmpV.z };
        showMessage('Punkt kontrolny zapisany', 1.8);
      }
      if (e.comps.teleport && e.comps.teleport.target) {
        teleportTo(e.comps.teleport.target);
        return;
      }
      if (e.comps.goal) { win(); return; }
      engine.emit({ type: 'touch', target: d.id });
    }
  }

  // ---------- Sterowanie ----------
  const keys = new Set();
  const pressed = new Set();
  let emoteT = 0;
  const consumeEmote = (k) => { if (pressed.has(k)) { pressed.delete(k); return true; } return false; };
  const consume = (k) => { if (pressed.has(k)) { pressed.delete(k); return true; } return false; };
  const arrowKeys = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];
  let dragging = false;
  let locked = false;

  const onKeyDown = (e) => {
    const k = e.key.toLowerCase();
    if (arrowKeys.includes(k)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
    if (k === 'escape') { paused ? resume() : pause(); }
  };
  const onKeyUp = (e) => keys.delete(e.key.toLowerCase());
  let lastMouseT = -1e9;
  const onMouseMove = (e) => {
    if (!(locked || dragging) || paused) return;
    if (e.movementX || e.movementY) lastMouseT = performance.now();
    yaw -= (e.movementX || 0) * 0.0024 * (Number(gs.mouseSens) || 1);
    pitch = clamp(pitch - (e.movementY || 0) * 0.0024 * (Number(gs.mouseSens) || 1), -1.1, 1.2);
  };
  const onMouseDown = (e) => {
    if (e.target !== renderer.domElement) return;
    dragging = true;
    if (!locked && mode === 'walk' && !isTP) renderer.domElement.requestPointerLock?.();
  };
  const onMouseUp = () => { dragging = false; };
  const onWheel = (e) => {
    if (isTP) tpDistance = clamp(tpDistance + Math.sign(e.deltaY) * 0.6, 2, 18);
  };
  const onPointerLock = () => { locked = document.pointerLockElement === renderer.domElement; };
  const onResize = () => {
    const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
    renderer.setSize(w, h);
    if (postfx) postfx.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const onError = (e) => log('error', `${e.message || e.error || 'Błąd'} ${e.filename ? `(${e.filename.split('/').pop()}:${e.lineno})` : ''}`);
  const onCanvasClick = () => {
    if (!paused && mode === 'walk' && !isTP) renderer.domElement.requestPointerLock?.();
  };

  hud.addEventListener('click', (e) => {
    const act = e.target?.dataset?.act;
    if (act === 'resume') resume();
    if (act === 'next') opts.onNext?.();
    if (act === 'restart') (opts.onRestart ? opts.onRestart() : window.location.reload());
    if (act === 'exit') opts.onExit?.();
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  renderer.domElement.addEventListener('mousedown', onMouseDown);
  renderer.domElement.addEventListener('wheel', onWheel, { passive: true });
  renderer.domElement.addEventListener('click', onCanvasClick);
  document.addEventListener('pointerlockchange', onPointerLock);
  window.addEventListener('resize', onResize);
  window.addEventListener('error', onError);

  // ---------- Logika kontrolerów ----------
  let jumpBuf = 0, coyote = 0, jumpHeld = false, cutDone = true, wasGrounded = true, landVy = 0, showLand = 0;
  function walkUpdate(h) {
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw), rightZ = -Math.sin(yaw);
    let ix = 0, iz = 0;
    if (keys.has('w') || keys.has('arrowup')) { ix += fwdX; iz += fwdZ; }
    if (keys.has('s') || keys.has('arrowdown')) { ix -= fwdX; iz -= fwdZ; }
    if (keys.has('d') || keys.has('arrowright')) { ix += rightX; iz += rightZ; }
    if (keys.has('a') || keys.has('arrowleft')) { ix -= rightX; iz -= rightZ; }
    const len = Math.hypot(ix, iz);
    if (len > 0) { ix /= len; iz /= len; }
    steerBody(player, ix, iz, len > 0 ? pc.speed * (Number(gs.speedMul) || 1) * (buffs.speed > 0 ? buffs.speedMul : 1) * (keys.has('control') ? 0.5 : 1) : 0, player.grounded ? 16 : 4, h);
    // Skok 1.16: „coyote time” (0,12 s po zejściu z krawędzi), bufor wciśnięcia (0,15 s przed lądowaniem),
    // zmienna wysokość (puszczenie spacji przycina lot) i delikatne zamortyzowanie lądowania.
    if (consume(' ')) jumpBuf = 0.15; else jumpBuf = Math.max(0, jumpBuf - h);
    if (player.grounded) { coyote = 0.12; if (!wasGrounded && landVy < -5) { showLand = 0.18; try { getSfx()?.land(Math.min(1, -landVy / 18)); } catch (_) { /* ok */ } } } else coyote = Math.max(0, coyote - h);
    if (jumpBuf > 0 && coyote > 0 && !jumpHeld) {
      player.vy = pc.jump * (Number(gs.jumpMul) || 1) * (buffs.jump > 0 ? 1.3 : 1); player.grounded = false;
      jumpBuf = 0; coyote = 0; jumpHeld = true; cutDone = false; try { getSfx()?.jump(); } catch (_) { /* dźwięk opcjonalny */ } helper.say('jump', {}, { once: true, minGap: 0 });
    }
    if (!keys.has(' ')) { jumpHeld = false; if (!cutDone && player.vy > 3.2 && !player.grounded) { player.vy *= 0.5; cutDone = true; } }
    landVy = player.vy; wasGrounded = player.grounded;
    stepBody(player, h, env);
    if (len > 0 && player.grounded) { stepAcc += pc.speed * (Number(gs.speedMul) || 1) * h; if (stepAcc > 1.9) { stepAcc = 0; const sx = getSfx(); if (sx) sx.step(visuals.surfaceAt(player.x, player.z), keys.has('shift'), false); } }
    if (playerEntry && isTP && len > 0) playerEntry.obj.rotation.y = Math.atan2(ix, iz);
    // 1.16: kamera 3. osoby podąża za bohaterem – obraca się za kierunkiem marszu, o ile gracz nie steruje myszką.
    if (isTP && len > 0 && gs.camFollow !== false && !dragging && performance.now() - lastMouseT > 900 && !((keys.has('s') || keys.has('arrowdown')) && !(keys.has('w') || keys.has('arrowup')))) {
      const target = Math.atan2(ix, iz) + Math.PI;
      let d = target - yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      const fwd = (keys.has('w') || keys.has('arrowup')) ? 1 : 0.5;
      yaw += d * Math.min(1, h * 2.2 * fwd) * (Math.abs(d) < 2.6 ? 1 : 0.3);
    }
  }

  function driveUpdate(h) {
    const vc = vehicle.comps.vehicle;
    const handbrake = keys.has(' ') && !(vehicle.data.type === 'helicopter' || vehicle.data.type === 'airplane');
    pressed.delete(' ');
    const vs = vehicleState;
    const throttle = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
    const steer = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const nitroOn = gs.nitro !== false && keys.has('shift') && throttle > 0 && (vs.nitro == null ? (vs.nitro = 1) : vs.nitro) > 0.02;
    if (vs.nitro == null) vs.nitro = 1;
    vs.nitro = clamp(vs.nitro + (nitroOn ? -0.35 : 0.12) * h, 0, 1);
    vs.nitroOn = nitroOn;
    const maxV = vc.maxSpeed * (nitroOn ? 1.35 : 1);
    if (throttle > 0) vs.speed += vc.accel * (nitroOn ? 1.8 : 1) * h;
    else if (throttle < 0) vs.speed = vs.speed > 0.5 ? vs.speed - vc.brake * h : vs.speed - vc.accel * 0.5 * h;
    else vs.speed *= Math.max(0, 1 - 0.8 * h);
    if (handbrake) vs.speed *= Math.max(0, 1 - 2.6 * h);
    vs.speed = clamp(vs.speed, -vc.maxSpeed * 0.4, maxV * life.speedCap());
    // D = w prawo. Kierunek jazdy to (sin h, cos h), więc skręt w prawo zmniejsza kąt.
    const dir = gs.invertSteer ? 1 : -1;
    const real = gs.driveStyle === 'real';
    const grip = real ? Math.max(0.45, 1 - Math.abs(vs.speed) / (vc.maxSpeed * 1.6)) : 1;
    const turnFactor = Math.min(1, Math.abs(vs.speed) / 6) * (vs.speed < 0 ? -1 : 1) * grip * (handbrake ? 1.6 : 1);
    { const sx = getSfx(); if (sx) sx.engineUpdate(Math.min(1.3, Math.abs(vs.speed) / vc.maxSpeed), nitroOn, vehicle.data.type); }
    vs.heading += dir * steer * vc.turnRate * h * turnFactor;
    vs.steerVis = (vs.steerVis || 0) + (dir * steer * 0.5 - (vs.steerVis || 0)) * Math.min(1, h * 10);
    vs.roll = (vs.roll || 0) + (-dir * steer * Math.min(1, Math.abs(vs.speed) / 20) * 0.07 - (vs.roll || 0)) * Math.min(1, h * 6);
    if ((handbrake || (Math.abs(steer) && Math.abs(vs.speed) > 14)) && Math.abs(vs.speed) > 6) {
      const hd = vs.heading;
      for (const sx of [-0.8, 0.8]) tireSmoke.emit(vehicle.body.x - Math.sin(hd) * 1.6 + Math.cos(hd) * sx, vehicle.body.y + 0.2, vehicle.body.z - Math.cos(hd) * 1.6 - Math.sin(hd) * sx, -Math.sin(hd) * vs.speed, -Math.cos(hd) * vs.speed);
    }

    const body = vehicle.body;
    body.vx = Math.sin(vs.heading) * vs.speed;
    body.vz = Math.cos(vs.heading) * vs.speed;
    const px = body.x, pz = body.z;
    const vt = vehicle.data.type, isAir = vt === 'helicopter' || vt === 'airplane', isBoat = vt === 'sailboat' || vt === 'boat' || vt === 'motorboat' || vt === 'submarine', isSub = vt === 'submarine';
    const y0 = body.y;
    if (isBoat) { const wt = visuals.waterTop(body.x, body.z); vs.onWater = wt !== null; vs.speed *= wt !== null ? 1 : Math.max(0, 1 - 2.5 * h); }
    stepBody(body, h, env);
    if (isAir) {
      const climb = (keys.has(' ') ? 1 : 0) - (keys.has('c') ? 1 : 0);
      vs.alt = clamp((vs.alt ?? 0) + climb * 9 * h, 0, 80);
      body.vy = 0; body.y = Math.max(y0 + (groundAt(body.x, body.z) + 0.1 + vs.alt - y0) * Math.min(1, h * 6), groundAt(body.x, body.z) + 0.1);
      if (vs.alt > 0.5) vs.speed *= 1 + 0.15 * h;
    }
    if (isSub && vs.onWater) {
      // łódź podwodna: Spacja wynurza, C zanurza; na dnie zbiera skarby (G / dotyk)
      const wt = visuals.waterTop(body.x, body.z), floor = groundAt(body.x, body.z);
      const dive = (keys.has('c') ? 1 : 0) - (keys.has(' ') ? 1 : 0);
      vs.depth = clamp((vs.depth || 0) + dive * 4 * h, 0, Math.max(0, wt - floor - 1.2));
      body.vy = 0; body.y = wt - vs.depth + (vs.depth < 0.1 ? Math.sin(performance.now() / 500) * 0.05 : 0);
      subDepth = vs.depth;
    } else if (isBoat && vs.onWater) { body.y = visuals.waterTop(body.x, body.z) + Math.sin(performance.now() / 500) * 0.05; subDepth = 0; }
    const moved = Math.hypot(body.x - px, body.z - pz) / h;
    if (Math.abs(vs.speed) > 4 && moved < Math.abs(vs.speed) * 0.4) {
      vs.speed *= 0.35;
      if (!vs.crashed) {
        vs.crashed = true; showMessage('Zderzenie!', 1); setTimeout(() => { vs.crashed = false; }, 800);
        const hitSpeed = Math.abs(vs.speed);
        life.onCrash(hitSpeed);
        worldplay.smash(body, hitSpeed, vs.heading); worldplay.commentOn('crash');
        visuals.burst(body.x + Math.sin(vs.heading) * 2, body.y + 0.8, body.z + Math.cos(vs.heading) * 2, 0xffc34d, Math.min(14, 4 + hitSpeed * 0.5), 5, 0.6, 9, 0.22);
        const fx = Math.sin(vs.heading), fz = Math.cos(vs.heading);
        for (const e of entries.values()) {
          if (!e.knock || !e.collider) continue;
          const bx = (e.collider.box.minX + e.collider.box.maxX) / 2, bz = (e.collider.box.minZ + e.collider.box.maxZ) / 2;
          const dx = bx - body.x, dz = bz - body.z;
          if (Math.hypot(dx, dz) < 4.2 && dx * fx + dz * fz > -1) topple(e, fx, fz, hitSpeed);
        }
        vs.speed = -Math.sign(vs.speed || 1) * Math.min(6, hitSpeed * 0.3);
        if (extras) extras.shake(Math.min(1, hitSpeed / 22));
        const sx = getSfx(); if (sx) sx.hit();
      }
    }
    if (inVehicle) { player.x = body.x; player.y = body.y + 1; player.z = body.z; }
  }

  // Przewracane rekwizyty: lecą w kierunku uderzenia, obracają się i zostają na ziemi.
  const toppled = [];
  function topple(e, fx, fz, spd) {
    e.knock = false; if (e.blob) e.blob.visible = false;
    const i = colliders.indexOf(e.collider);
    if (i >= 0) colliders.splice(i, 1);
    e.collider = null;
    toppled.push({ e, vx: fx * (3 + spd * 0.35), vz: fz * (3 + spd * 0.35), vy: 3 + spd * 0.15, t: 0, sx: (Math.random() - 0.5) * 8, sz: (Math.random() - 0.5) * 8 });
    addScore(5);
  }
  const ROUND = new Set(['barrel', 'beachball', 'tires']);
  function toppleUpdate(h) {
    for (let k = toppled.length - 1; k >= 0; k--) {
      const t = toppled[k], o = t.e.obj, p = o.position;
      t.t += h;
      const round = ROUND.has(t.e.data.type);
      if (t.t < 1.1) {
        t.vy -= 14 * h;
        p.x += t.vx * h; p.z += t.vz * h; p.y = Math.max(groundAt(p.x, p.z), p.y + t.vy * h);
        o.rotation.x += t.sx * h; o.rotation.z += t.sz * h;
        t.vx *= 0.98; t.vz *= 0.98;
      } else {
        // po wylądowaniu: okrągłe rzeczy turlają się ze zbocza, reszta się ślizga i staje
        const g = 0.7, gx = (groundAt(p.x + g, p.z) - groundAt(p.x - g, p.z)) / (2 * g), gz = (groundAt(p.x, p.z + g) - groundAt(p.x, p.z - g)) / (2 * g);
        const acc = round ? 7 : 3, fr = round ? 0.4 : 3.2;
        t.vx += -gx * acc * h; t.vz += -gz * acc * h;
        const damp = Math.max(0, 1 - fr * h); t.vx *= damp; t.vz *= damp;
        const sp = Math.hypot(t.vx, t.vz);
        p.x += t.vx * h; p.z += t.vz * h; p.y = groundAt(p.x, p.z) + (round ? 0.35 : 0);
        if (round && sp > 0.05) { o.rotation.z -= t.vx * h / 0.45; o.rotation.x += t.vz * h / 0.45; }
        if (sp < 0.12 && Math.abs(gx) + Math.abs(gz) < 0.5 || t.t > 14) {
          if (!round) { o.rotation.x = Math.round(o.rotation.x / 1.5708) * 1.5708; o.rotation.z = Math.round(o.rotation.z / 1.5708) * 1.5708; }
          toppled.splice(k, 1);
        }
      }
    }
  }

  function enterVehicle() {
    inVehicle = true;
    mode = 'drive';
    if (colliders.includes(playerCollider)) colliders.splice(colliders.indexOf(playerCollider), 1);
    if (playerEntry) { playerEntry.logical = false; applyVisible(playerEntry); }
  }
  function exitVehicle() {
    inVehicle = false;
    mode = 'walk';
    if (sfxObj) sfxObj.engineOff();
    const b = vehicle.body;
    const side = vehicleState.heading;
    player.x = b.x + Math.cos(side) * 2.2;
    player.z = b.z - Math.sin(side) * 2.2;
    player.y = b.y + 0.2;
    player.vx = player.vz = player.vy = 0;
    colliders.push(playerCollider);
    if (playerEntry) { playerEntry.logical = true; applyVisible(playerEntry); }
    vehicleState.speed = 0;
  }

  let subDepth = 0;
  function npcUpdate(h) {
    for (const e of npcs) {
      const c = e.comps['npc-path'];
      const pts = c.points || [];
      if (!pts.length) continue;
      let idx = e.npcIdx;
      if (idx >= pts.length) { if (c.loop) idx = e.npcIdx = 0; else continue; }
      const t = pts[idx];
      const dx = t[0] - e.obj.position.x, dz = t[2] - e.obj.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.15) { e.npcIdx = idx + 1; continue; }
      const step = Math.min(dist, c.speed * (e.speedMul || 1) * h);
      e.obj.position.x += dx / dist * step;
      e.obj.position.z += dz / dist * step;
      e.obj.position.y = groundAt(e.obj.position.x, e.obj.position.z);
      e.obj.rotation.y = Math.atan2(dx, dz);
    }
  }

  // ---------- Ruchome platformy, wrogowie, pułapki, rywale ----------
  function moverUpdate() {
    for (const e of movers) {
      const c = e.comps.mover, period = Math.max(0.5, Number(c.period) || 4);
      const k = 0.5 - 0.5 * Math.cos((simTime / period + (Number(c.phase) || 0)) * Math.PI * 2);
      const n = [(c.dx || 0) * k, (c.dy || 0) * k, (c.dz || 0) * k];
      const d = [n[0] - e.mvOff[0], n[1] - e.mvOff[1], n[2] - e.mvOff[2]];
      const b = e.collider.box;
      const onTop = !inVehicle && player.x > b.minX - 0.2 && player.x < b.maxX + 0.2 && player.z > b.minZ - 0.2 && player.z < b.maxZ + 0.2 &&
        Math.abs(player.y - b.maxY) < 0.25 && player.vy <= 0.5;
      if (onTop) { player.x += d[0]; player.y += d[1]; player.z += d[2]; }
      e.mvOff = n;
      e.obj.position.set(e.mvBase.x + n[0], e.mvBase.y + n[1], e.mvBase.z + n[2]);
      const b0 = e.mvBox0;
      e.collider.box = { minX: b0.minX + n[0], maxX: b0.maxX + n[0], minY: b0.minY + n[1], maxY: b0.maxY + n[1], minZ: b0.minZ + n[2], maxZ: b0.maxZ + n[2] };
    }
  }
  // Inteligencja postaci i zwierząt: błądzenie, ucieczka, podążanie, wartowanie. Omija przeszkody i zmienia cel.
  function blockedAt(x, z, gy) {
    for (const col of colliders) {
      const b = col.box; if (!b) continue;
      if (x > b.minX - 0.3 && x < b.maxX + 0.3 && z > b.minZ - 0.3 && z < b.maxZ + 0.3 && b.maxY > gy + 0.6 && b.minY < gy + 1.2) return true;
    }
    return false;
  }
  const FLEE_ANIMALS = new Set(['cow', 'sheep', 'chicken', 'pig', 'duck', 'rabbit', 'horse']);
  const CURIOUS_ANIMALS = new Set(['dog', 'cat']);
  function brainUpdate(h) {
    for (const e of brains) {
      if (!e.logical) continue;
      const b = e.comps.brain, S = e.brain, p = e.obj.position;
      const dx = player.x - p.x, dz = player.z - p.z, dist = Math.hypot(dx, dz);
      const hx = S.home.x - p.x, hz = S.home.z - p.z, homeDist = Math.hypot(hx, hz);
      const range = Number(b.range) || 9, radius = Number(b.radius) || 8, sp = (Number(b.speed) || 1.3) * assist;
      let mx = 0, mz = 0, v = 0;
      const wander = () => {
        if (S.wait > 0) { S.wait -= h; return; }
        if (!S.target) { const a = S.rng() * 6.283, r = 1 + S.rng() * radius; S.target = [S.home.x + Math.cos(a) * r, S.home.z + Math.sin(a) * r]; }
        const tx = S.target[0] - p.x, tz = S.target[1] - p.z, td = Math.hypot(tx, tz);
        if (td < 0.35) { S.target = null; S.wait = 1.2 + S.rng() * 3; return; }
        mx = tx / td; mz = tz / td; v = sp;
      };
      switch (b.mode) {
        case 'flee':
          if (dist < range) { mx = -dx / (dist || 1); mz = -dz / (dist || 1); v = sp * 2.6; if (homeDist > radius * 2.5) { mx = hx / homeDist; mz = hz / homeDist; } S.target = null; }
          else wander();
          break;
        case 'follow':
          if (dist > 45) { p.x = player.x - 2; p.z = player.z - 2; }
          else if (dist > 3.2) { mx = dx / dist; mz = dz / dist; v = Math.min(sp * 3.5, 1.5 + dist * 0.9); }
          else if (dist < 1.6) { mx = -dx / (dist || 1); mz = -dz / (dist || 1); v = sp; }
          break;
        case 'guard':
          if (dist < range && homeDist < range * 1.6) { mx = dx / dist; mz = dz / dist; v = sp * 1.5; }
          else if (homeDist > 0.7) { mx = hx / homeDist; mz = hz / homeDist; v = sp * 1.2; }
          break;
        default: {
          const ty = e.data.type;
          if (FLEE_ANIMALS.has(ty) && dist < 7 && homeDist < radius * 2.5) { mx = -dx / (dist || 1); mz = -dz / (dist || 1); v = sp * (dist < 3.5 ? 2.4 : 1.4); S.target = null; }
          else if (CURIOUS_ANIMALS.has(ty) && dist < 12 && dist > 2.4 && homeDist < radius * 2) { mx = dx / dist; mz = dz / dist; v = sp * 1.3; S.target = null; }
          else wander();
        }
      }
      if (v > 0) {
        const nx = p.x + mx * v * h, nz = p.z + mz * v * h, gy = groundAt(nx, nz);
        if (b.mode !== 'follow' && blockedAt(nx, nz, gy)) { S.target = null; S.wait = 0.4; continue; }
        p.x = nx; p.z = nz; p.y = gy;
        const want = Math.atan2(mx, mz);
        let da = want - e.obj.rotation.y;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        e.obj.rotation.y += da * Math.min(1, h * 8);
      }
    }
  }
  let bubbleIdx = 0, bubbleT = 0, bubbleFor = null;
  const bubbleV = new THREE.Vector3();
  function bubbleUpdate(dt) {
    let best = null, bd = 5.5;
    for (const e of brains) {
      if (!e.logical || !e.brain.say.length) continue;
      const d = Math.hypot(player.x - e.obj.position.x, player.z - e.obj.position.z);
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { elBubble.hidden = true; bubbleFor = null; return; }
    if (bubbleFor !== best) { bubbleFor = best; bubbleIdx = 0; bubbleT = 0; }
    bubbleT += dt;
    if (bubbleT > 3.4) { bubbleT = 0; bubbleIdx = (bubbleIdx + 1) % best.brain.say.length; }
    bubbleV.set(best.obj.position.x, best.obj.position.y + 2.4 * (best.obj.scale.y || 1), best.obj.position.z).project(camera);
    if (bubbleV.z > 1) { elBubble.hidden = true; return; }
    elBubble.textContent = best.brain.say[bubbleIdx];
    elBubble.style.left = `${(bubbleV.x * 0.5 + 0.5) * container.clientWidth}px`;
    elBubble.style.top = `${(-bubbleV.y * 0.5 + 0.5) * container.clientHeight}px`;
    elBubble.hidden = false;
  }
  let buffText = '';
  function buffUpdate(h) {
    for (const k of ['speed', 'jump', 'shield']) if (buffs[k] > 0) buffs[k] = Math.max(0, buffs[k] - h);
    for (const e of touchables) if (e.bounceCd > 0) e.bounceCd -= h;
    const t = [buffs.speed > 0 ? `⚡ ${Math.ceil(buffs.speed)} s` : '', buffs.jump > 0 ? `⤒ ${Math.ceil(buffs.jump)} s` : '', buffs.shield > 0 ? `🛡 ${Math.ceil(buffs.shield)} s` : '', keysHeld ? `🔑 ${keysHeld}` : ''].filter(Boolean).join('  ');
    if (t !== buffText) { buffText = t; elBuffs.textContent = t; }
  }

  function chaserUpdate(h) {
    for (const e of chasers) {
      if (!e.logical) continue;
      const c = e.comps.chaser;
      e.obj.getWorldPosition(tmpV);
      const dx = player.x - tmpV.x, dz = player.z - tmpV.z, dist = Math.hypot(dx, dz);
      const lim = (c.range || 30) * (1 + (1 - dayNow) * 0.4) * life16.stealthMul();
      const seen = dist < lim && (e.data.type !== 'guard' || life16.canSee(e, dist));
      if (seen) { if (!(e.alert > 0) && dist > 6 && e.data.type === 'guard') showMessage('👁 Zauważono Cię!', 1.2); e.alert = 4; } else if (e.alert > 0) e.alert -= h;
      if (!(e.alert > 0) || dist < 0.3) continue;
      if (enemies17 && enemies17.control(e, dist, dx, dz, h)) continue;
      const boost = e.hpMax ? 1 + 0.4 * (e.hpMax - e.hp) / e.hpMax : 1;
      const step = Math.min(dist, (c.speed || 2.5) * boost * assist * (Number(gs.enemySpeedMul) || 1) * h);
      e.obj.position.x += dx / dist * step;
      e.obj.position.z += dz / dist * step;
      e.obj.position.y = groundAt(e.obj.position.x, e.obj.position.z);
      e.obj.rotation.y = Math.atan2(dx, dz);
    }
  }
  function stomp(e) {
    const c = e.comps.stompable;
    if (!e.hpMax) { e.hpMax = Math.max(1, Number(c.hp) || 3); e.hp = e.hpMax; }
    e.hp--;
    e.stompCd = 0.9;
    player.vy = 9;
    playSound('coin');
    if (e.hp <= 0) {
      e.logical = false;
      applyVisible(e);
      showMessage(`Pokonano: ${c.name || 'wroga'}!`, 2.2);
      engine.emit({ type: 'defeat', target: e.data.id });
      onEvent('defeat', { id: e.data.id });
    } else showMessage(`${c.name || 'Wróg'}: jeszcze ${e.hp} skok${e.hp === 1 ? '' : e.hp < 5 ? 'i' : 'ów'}`, 1.4);
    updateBossBar();
  }
  function updateBossBar() {
    const boss = hazards.find(e => e.comps.stompable);
    if (!boss) { elBoss.hidden = true; return; }
    if (!boss.hpMax) { boss.hpMax = Math.max(1, Number(boss.comps.stompable.hp) || 3); boss.hp = boss.hpMax; }
    elBoss.hidden = !boss.logical;
    elBoss.querySelector('span').textContent = boss.comps.stompable.name || 'Wróg';
    elBoss.querySelector('i').style.width = `${Math.max(0, boss.hp / boss.hpMax) * 100}%`;
  }
  function hazardUpdate(h) {
    for (const e of spinners) {
      const c = e.comps.spinner;
      e.obj.rotation.y = (Number(c.phase) || 0) + simTime * (Number(c.speed) || 1.6);
    }
    for (const e of hazards) if (e.stompCd > 0) e.stompCd -= h;
    if (inVehicle || won || lost) return;
    const pb = aabbOf(player);
    for (const e of hazards) {
      if (!e.logical) continue;
      e.obj.getWorldPosition(tmpV);
      const o = e.hzOff;
      const hb = { minX: tmpV.x + o.minX, maxX: tmpV.x + o.maxX, minY: tmpV.y + o.minY, maxY: tmpV.y + o.maxY, minZ: tmpV.z + o.minZ, maxZ: tmpV.z + o.maxZ };
      if (!overlaps(pb, hb)) continue;
      if (e.comps.stompable) {
        if (e.stompCd > 0) continue;
        if (player.vy < -1 && player.y >= hb.maxY - 1.1) { stomp(e); continue; }
      }
      hurt(e.comps.stompable || e.comps.chaser ? 'Złapał cię!' : 'Auć!');
      break;
    }
    for (const e of spinners) {
      const c = e.comps.spinner;
      e.obj.getWorldPosition(tmpV);
      const ang = e.obj.rotation.y, hl = (Number(c.length) || 6) / 2;
      const ax = Math.cos(ang) * hl, az = -Math.sin(ang) * hl;
      const px = player.x - tmpV.x, pz = player.z - tmpV.z;
      const len2 = 4 * (ax * ax + az * az) || 1;
      const t = clamp(((px + ax) * 2 * ax + (pz + az) * 2 * az) / len2, 0, 1);
      const qx = -ax + t * 2 * ax, qz = -az + t * 2 * az;
      if (Math.hypot(px - qx, pz - qz) < 0.55 && player.y < tmpV.y + 0.9 && player.y + 1.8 > tmpV.y) { hurt('Belka cię trafiła!'); break; }
    }
  }
  // Osobowości rywali: agresywny (szybki, taranuje), ostrożny (zwalnia gdy jesteś blisko), figlarz (losowe zrywy).
  const PERSONAS = ['aggressive', 'cautious', 'trickster'];
  const PERSONA_PL = { aggressive: 'Agresor', cautious: 'Ostrożny', trickster: 'Figlarz' };
  const learnKey = 'kai-rival:' + (project.name || 'gra');
  let learned = null; try { learned = JSON.parse(localStorage.getItem(learnKey) || 'null'); } catch (_) {}
  let raceClock = 0, trickT = 6, ramT = 0;
  rivals.forEach((e, i) => { e.persona = PERSONAS[i % PERSONAS.length]; e.speedMul = 1; });
  function rivalAI(h) {
    raceClock += h;
    const base = learned && learned.pace ? Math.min(1.25, Math.max(0.85, 0.95 + (learned.pace - 1) * 0.35)) : 1; // uczy się: im szybciej jechałeś, tym szybsi
    for (const e of rivals) {
      const d = vehicle ? Math.hypot(e.obj.position.x - vehicle.body.x, e.obj.position.z - vehicle.body.z) : 99;
      let m = base;
      if (e.persona === 'aggressive') { m = base * 1.08; if (d < 3 && inVehicle) { ramT -= h; if (ramT <= 0) { ramT = 2; life.onCrash && life.onCrash(9); showMessage(PERSONA_PL.aggressive + ' cię taranuje!', 1.4); } } }
      else if (e.persona === 'cautious') { m = base * (d < 14 ? 0.8 : 1.04); }
      else { trickT -= h; if (trickT <= 0) { trickT = 7 + Math.random() * 6; e.boostT = 1.6; if (d < 40) showMessage(PERSONA_PL.trickster + ' robi sztuczkę!', 1.2); } if (e.boostT > 0) { e.boostT -= h; m = base * 1.45; } else m = base * 0.97; }
      e.speedMul = m * (1 + (gs.rivalMul ? gs.rivalMul - 1 : 0));
    }
  }
  function rivalLearn() {
    if (!vehicle || !rivals.length) return;
    const pts = rivals[0].comps['npc-path'].points || [];
    if (!pts.length || raceClock < 5) return;
    const pace = (routeIdx / Math.max(1, pts.length)) / (raceClock / 60 + 0.01); // postęp trasy na minutę
    const ref = (rivals[0].comps['npc-path'].speed || 8) * 60 / Math.max(10, pts.length * 12);
    const rel = Math.min(2, Math.max(0.3, pace / ref));
    learned = { pace: learned ? (learned.pace * 0.6 + rel * 0.4) : rel };
    try { localStorage.setItem(learnKey, JSON.stringify(learned)); } catch (_) {}
  }
  function rivalUpdate() {
    if (!rivals.length || won || lost) return;
    rivalAI(1 / 30);
    for (const e of rivals) {
      if (e.npcIdx - 1 >= (e.comps.rival.goalIndex || 1)) { lose('Rywal dojechał pierwszy!'); return; }
    }
    const pts = rivals[0].comps['npc-path'].points || [];
    if (pts.length && vehicle) {
      let bestK = routeIdx, bestD = Infinity;
      for (let k = 0; k < 10; k++) {
        const i = Math.min(pts.length - 1, routeIdx + k);
        const dd = Math.hypot(pts[i][0] - vehicle.body.x, pts[i][2] - vehicle.body.z);
        if (dd < bestD) { bestD = dd; bestK = i; }
      }
      routeIdx = bestK;
    }
    const ahead = rivals.filter(e => e.npcIdx - 1 > routeIdx).length;
    elPlace.textContent = `Pozycja ${ahead + 1}/${rivals.length + 1}`;
  }
  function hudUpdate() {
    if (!settings.compass || elCompass.hidden) return;
    let best = null, bd = Infinity;
    for (const e of entries.values()) {
      if (!e.comps.collectible || !e.logical || e.consumed) continue;
      e.obj.getWorldPosition(tmpV);
      const d = Math.hypot(tmpV.x - player.x, tmpV.z - player.z);
      if (d < bd) { bd = d; best = { x: tmpV.x, z: tmpV.z }; }
    }
    if (!best) { elCompass.hidden = true; return; }
    camera.getWorldDirection(tmpV2);
    const fl = Math.hypot(tmpV2.x, tmpV2.z) || 1, fx = tmpV2.x / fl, fz = tmpV2.z / fl;
    const dx = best.x - player.x, dz = best.z - player.z;
    const ang = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz);
    elArrow.style.transform = `rotate(${(ang * 180 / Math.PI - 90).toFixed(1)}deg)`;
    elDist.textContent = `${Math.round(bd)} m`;
  }

  function fixedUpdate(h) {
    if (won || lost) return;
    if (teleportCooldown > 0) teleportCooldown -= h;
    if (consume('e')) {
      if (inVehicle) exitVehicle();
      else if (extra15.tryMount()) { /* koń */ }
      else if (vehicle && mode === 'walk' && Math.hypot(vehicle.body.x - player.x, vehicle.body.z - player.z) < 3.5) enterVehicle();
    }
    simTime += h;
    if (hitCooldown > 0) hitCooldown -= h;
    moverUpdate(h);
    if (inVehicle && vehicle) driveUpdate(h);
    else walkUpdate(h);
    npcUpdate(h);
    brainUpdate(h);
    buffUpdate(h);
    chaserUpdate(h);
    if (enemies17) enemies17.update(h);
    if (consume('j') && feat17) feat17.toggle();
    saveT -= h; if (saveT <= 0) { saveT = 12; autoSave(); }
    hazardUpdate(h);
    rivalUpdate();
    for (const b of bodies) stepBody(b, h, env);
    if (player.y < -25) {
      if (livesMax > 0) { hitCooldown = 0; hurt('Upadek!'); }
      else {
        player.x = respawn.x; player.y = respawn.y; player.z = respawn.z;
        player.vx = player.vy = player.vz = 0;
        showMessage('Upadek! Wracasz do punktu startu.', 2);
      }
    }
    checkTouches();
  }

  // ---------- Pętla ----------
  let rafId = 0;
  let lastTime = 0;
  let acc = 0;
  let frames = 0, fpsTimer = 0, frameMsSum = 0, lastStats = 0;
  const tpTarget = new THREE.Vector3();
  const desired = new THREE.Vector3();

  function updateSky(dt) {
    const sky = settings.sky || {};
    if (sky.cycle) sky.time = (sky.time + dt * (sky.speed || 0.01)) % 1;
    const t = sky.time ?? 0.35;
    const a = (t - 0.25) * Math.PI * 2;
    const sy = Math.sin(a), cy = Math.cos(a);
    sunDir.set(cy, sy, 0.35).normalize();
    const target = player ? tmpV.set(player.x, 0, player.z) : tmpV.set(0, 0, 0);
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(sunDir, 120);
    const day = THREE.MathUtils.smoothstep(sy, -0.15, 0.25);
    sun.intensity = 0.05 + day * 2.4;
    // 1.16: niskie słońce = dłuższe cienie (większy zasięg mapy cieni), cieplejszy kolor i miękkie krawędzie.
    if (sun.castShadow && (shadowTick++ % 45) === 0) {
      const ext = Math.min(110, 60 / Math.max(0.4, sy)); const c = sun.shadow.camera;
      if (Math.abs(c.right - ext) > 4) { Object.assign(c, { left: -ext, right: ext, top: ext, bottom: -ext }); c.updateProjectionMatrix(); }
      sun.shadow.radius = 2 + (1 - Math.min(1, sy * 2)) * 3; sun.shadow.normalBias = 0.05;
      sun.color.setRGB(1, 0.78 + 0.22 * Math.min(1, sy * 2.2), 0.55 + 0.45 * Math.min(1, sy * 2.2));
    }
    hemi.intensity = 0.15 + day * 0.9;
    dayNow = day;
    nightSky.update(day, camera.position);
    glowFx.update(performance.now() / 1000, day);
    if (weatherFx) weatherFx.update(dt, camera.position);
    const warm = Math.max(0, 1 - Math.abs(sy) * 4) * (cy > -0.2 ? 1 : 0);
    sun.color.copy(colSun).lerp(colWarm, warm);
    colTmp.copy(colNight).lerp(colDay, day);
    scene.background.copy(colTmp);
    if (scene.fog) scene.fog.color.copy(colTmp);
    skyMat.uniforms.bottom.value.copy(colTmp).lerp(colSun, 0.12 * day);
    skyMat.uniforms.top.value.copy(colTmp).multiplyScalar(0.62).lerp(colNight, 0.2).offsetHSL(0, 0.12, -0.02);
    skyDome.position.copy(camera.position);
  }

  function updateVisuals(dt, now) {
    smoke.update(dt);
    tireSmoke.update(dt);
    toppleUpdate(dt);
    life.update(dt, inVehicle);
    systems.update(dt, inVehicle);
    worldplay.update(dt, { day: dayNow, driving: inVehicle });
    weatherTick(dt); lmTick(dt);
    visuals.update(dt, { day: dayNow, driving: inVehicle, frame: visFrame++ });
    if (!ambient) ambient = createAmbient({ scene, player, entries, settings, quality: qKey === 'low' ? 0.4 : qKey === 'medium' ? 0.8 : 1, groundAt });
    ambient.update(dt, dayNow);
    { const sx = getSfx(); if (sx) { const wt = curWeather || (settings.weather && settings.weather.type) || 'none', zone = visuals.zoneAt(player.x, player.z); sx.bed(dt, { day: dayNow, water: visuals.nearWater(player.x, player.z), zone, cave: zone === 'cave' || zone === 'tunnel', indoors: zone === 'house', wind: wt === 'storm' ? 1 : wt === 'rain' ? 0.5 : wt === 'snow' ? 0.4 : 0.15, weather: wt }); } }
    extra15.update(dt, { driving: inVehicle, frozen });
    life16.update(dt, dayNow, { driving: inVehicle, speed: vehicleState ? vehicleState.speed : 0, heading: vehicleState ? vehicleState.heading : 0 });
    world16.update(dt, dayNow, { driving: inVehicle, frozen, speed: vehicleState ? vehicleState.speed : 0, heading: vehicleState ? vehicleState.heading : 0 });
    systems.dodgeOrBlock(dt, inVehicle);
    life.ambient(dt);
    if (extras) { extras.applyCamera(camera, clamp(Number(gs.fov) || 65, 40, 110), dt, !!(inVehicle && vehicleState && vehicleState.nitroOn)); if (vehicle) extras.headlights(vehicle.obj, 1 - dayNow); }
    if (extras) extras.update(dt, { driving: inVehicle, frozen, speedK: vehicleState && vehicle ? vehicleState.speed / ((vehicle.comps.vehicle && vehicle.comps.vehicle.maxSpeed) || 24) : 0 });
    tickWater(dt);
    // Wodа
    for (const w of waterMeshes) {
      const p = w.geometry.attributes.position;
      const base = w.userData.base;
      for (let k = 0; k < p.count; k++) {
        const x = base[k * 3], z = base[k * 3 + 2];
        p.setY(k, base[k * 3 + 1] + 0.06 * Math.sin(x * 0.7 + now * 0.0016) * Math.cos(z * 0.6 + now * 0.0012));
      }
      p.needsUpdate = true;
    }
    // Animacje postaci (chód, oddychanie), kół i śmigieł.
    const tsec = now / 1000;
    // Emotki gracza (X taniec, Z machanie), kucanie (Ctrl), wspinaczka przy ścianie, NPC machają do gracza.
    if (playerEntry && playerEntry.rigSt && !inVehicle) {
      const st = playerEntry.rigSt;
      if (emoteT > 0) { emoteT -= dt; if (emoteT <= 0) st.emote = null; }
      if (consumeEmote('x')) { st.emote = st.emote === 'dance' ? null : 'dance'; emoteT = st.emote ? 6 : 0; }
      if (consumeEmote('z')) { st.emote = 'wave'; emoteT = 2.4; }
      if (st.emote && (keys.has('w') || keys.has('a') || keys.has('s') || keys.has('d') || keys.has('arrowup'))) st.emote = null;
      st.crouch = keys.has('control');
      const [cfx, cfz] = [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)];
      st.climb = !player.grounded && player.vy > 1 && blockedAt(player.x + cfx * 0.9, player.z + cfz * 0.9, player.y + 0.4);
    }
    for (const e of rigEntries) {
      if (!e.obj.visible) continue;
      if (e.comps.npc && e.rigSt) { const d = Math.hypot(e.obj.position.x - player.x, e.obj.position.z - player.z); e.rigSt.emote = d < 6 && d > 1 ? 'wave' : null; }
      animateRig(e.obj, e.rigSt, dt, tsec);
    }
    for (const e of wheelEntries) {
      if (!e.obj.visible) continue;
      const p = e.obj.position, ry = e.obj.rotation.y;
      const fwd = (p.x - e.whSt.x) * Math.sin(ry) + (p.z - e.whSt.z) * Math.cos(ry);
      e.whSt.x = p.x; e.whSt.z = p.z;
      const r = e.obj.userData.wheelR || 0.4;
      for (const w of e.obj.userData.wheels) { w.rotation.x += Math.max(-1, Math.min(1, fwd / r)); if (e === vehicle && vehicleState && w.userData.front) w.rotation.y = vehicleState.steerVis || 0; }
    }
    for (const e of rotorEntries) for (const r of e.obj.userData.rotors) { if (e.obj.userData.rotorAxis === 'z') r.rotation.z += dt * 30; else r.rotation.y += dt * 22; }
    // Monety i obrót
    for (const e of entries.values()) {
      if (e.data.type === 'coin' && e.obj.visible) e.obj.rotation.y += dt * 2.5;
    }
    // Drzwi
    for (const e of doors) {
      if (e.doorOffset === e.doorTarget) continue;
      const speed = (e.comps.door?.speed || 2) * dt;
      e.doorOffset = e.doorOffset < e.doorTarget ? Math.min(e.doorTarget, e.doorOffset + speed) : Math.max(e.doorTarget, e.doorOffset - speed);
      e.obj.position.y = e.baseY + e.doorOffset;
    }
    // Dynamiczne ciała → obiekty
    for (const b of bodies) setWorldPos(b.entry.obj, b.x, b.y, b.z);
    if (vehicle) setWorldPos(vehicle.obj, vehicle.body.x, vehicle.body.y, vehicle.body.z);
    if (vehicle && vehicleState) { vehicle.obj.rotation.order = 'YXZ'; vehicle.obj.rotation.y = vehicleState.heading; vehicle.obj.rotation.z = vehicleState.roll || 0; }
    if (playerEntry && isTP && !inVehicle) setWorldPos(playerEntry.obj, player.x, player.y, player.z);
  }

  function updateCamera(dt) {
    const k = 1 - Math.exp(-dt * 10);
    if (inVehicle && vehicle) {
      const fc = vehicle.comps['follow-camera'] || { distance: 7, height: 3 };
      const h = vehicleState.heading;
      const tx = vehicle.body.x, ty = vehicle.body.y + 1, tz = vehicle.body.z;
      desired.set(tx - Math.sin(h) * fc.distance, ty + fc.height, tz - Math.cos(h) * fc.distance);
      camera.position.lerp(desired, k);
      camera.lookAt(tx, ty, tz);
      return;
    }
    if (isTP && playerEntry) {
      tpTarget.set(player.x, player.y + 1.6, player.z);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      desired.set(tpTarget.x + Math.sin(yaw) * cp * tpDistance, tpTarget.y + sp * tpDistance + 0.5, tpTarget.z + Math.cos(yaw) * cp * tpDistance);
      camera.position.lerp(desired, Math.min(1, dt * 14));
      camera.lookAt(tpTarget);
      return;
    }
    // Pierwsza osoba (lub kamera wolna przy braku gracza).
    const eye = pc.eyeHeight ?? 1.6;
    camera.position.set(player.x, player.y + eye, player.z);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  function cullUpdate() {
    const cam = camera.position;
    const limit = q.cullDistance;
    for (const e of entries.values()) {
      if (!CULLABLE_TYPES.has(e.data.type)) continue;
      e.obj.getWorldPosition(tmpV);
      const far = tmpV.distanceTo(cam) > limit;
      if (far !== e.culled) { e.culled = far; applyVisible(e); }
    }
  }

  // Tempo gry w edytorze (100%, 50%, 25%). Zwalnia też licznik czasu i fizykę.
  let timeScale = 1;
  function setTimeScale(v) { timeScale = Math.max(0.1, Math.min(1, Number(v) || 1)); }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const frameStart = performance.now();
    const dt = Math.min(0.1, (now - lastTime) / 1000 || 0) * timeScale;
    lastTime = now;
    if (frozen) {
      // Menu startowe: kamera powoli krąży wokół bohatera, gra stoi.
      const a = now / 4000, r = 9;
      camera.position.set(player.x + Math.cos(a) * r, player.y + 3.2, player.z + Math.sin(a) * r);
      camera.lookAt(player.x, player.y + 1.2, player.z);
      updateSky(dt * 0.2);
      updateVisuals(dt, now);
      renderFrame(dt);
      return;
    }
    helper.tick(dt);
    if (!won && !lost) {
      if (Math.hypot(player.x - lastPx, player.z - lastPz) > 0.4) { idleT = 0; lastPx = player.x; lastPz = player.z; } else if ((idleT += dt) > 25) { helper.say('idle', {}, { minGap: 30 }); idleT = 0; }
      if (hasTimer && timerLimit > 0 && !timeWarned && timerLimit - elapsed < Math.min(20, timerLimit * 0.2)) { timeWarned = true; helper.say('time', {}, { minGap: 2 }); }
    }

    if (!won && !lost) {
      elapsed += dt;
      engine.emit({ type: 'time', elapsed });
      if (hasTimer && timerLimit > 0 && elapsed >= timerLimit && !lost) {
        lost = true;
        showOverlay('Koniec czasu', `Punkty: ${score}`, false);
        log('warn', 'Koniec czasu.');
      }
    }
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 8) { fixedUpdate(STEP); acc -= STEP; steps++; }
    if (steps === 8) acc = 0;
    if (won || lost) { pressed.clear(); }
    if (elapsed > 0 && hasTimer) elTimer.textContent = timerLimit > 0 ? fmtTime(Math.max(0, timerLimit - elapsed)) : fmtTime(elapsed);

    if (elapsed > 0 || dt > 0) { updateSky(dt); }
    updateVisuals(dt, now);
    if (frames % 3 === 0) cullUpdate();
    updateCamera(dt);
    worldplay.camera(camera, dt);
    hudUpdate();
    bubbleUpdate(dt);
    if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) elMsg.hidden = true; }

    renderFrame(dt);

    frames++;
    fpsTimer += dt;
    frameMsSum += performance.now() - frameStart;
    if (now - lastStats > 500) {
      const secs = Math.max(0.001, (now - lastStats) / 1000);
      const fps = frames / secs;
      onStats({
        fps: Math.round(fps),
        frameMs: frameMsSum / Math.max(1, frames),
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        objects: meshCount,
        score,
        elapsed,
        mode: inVehicle ? 'pojazd' : isTP ? 'trzecia osoba' : 'pierwsza osoba'
      });
      frames = 0; frameMsSum = 0; lastStats = now;
    }
  }

  // ---------- Publiczne API ----------
  // start(): ładowanie (opcjonalnie) -> scena z menu startowym (opcjonalnie) -> gra.
  let frozen = false, stoppedFlag = false, loadHandle = null, menuHandle = null, idleT = 0, lastPx = 0, lastPz = 0, timeWarned = false, soundOn = true;
  function start() {
    if (running) return;
    running = true;
    const ls = (settings.loading && settings.loading.style) || 'engine';
    const useLoading = opts.loading !== false && ls !== 'none' && (ls !== 'engine' || opts.exported);
    if (useLoading) {
      loadHandle = showLoading(container, { style: ls === 'engine' ? 'bars' : ls, title: project.name || 'Gra', tips: settings.loading && settings.loading.tips, seconds: (settings.loading && settings.loading.seconds) || 1.6 }, () => { loadHandle = null; if (!stoppedFlag) realStart(); });
    } else realStart();
  }
  function realStart() {
    updateBossBar();
    if (listener.context.state !== 'running') listener.context.resume().catch(() => {});
    // Dźwięk tła i dźwięki przypisane do obiektów.
    const musicAsset = (project.assets || []).find(a => a.id === settings.music?.assetId);
    if (!musicAsset && settings.music?.style && settings.music.style !== 'none') {
      try {
        genMusicStop = settings.music.custom ? startCustomMusic(ctxAudio(), ctxAudio().destination, settings.music.custom, (settings.music.volume ?? 0.4) * master) : startGeneratedMusic(ctxAudio(), ctxAudio().destination, settings.music.style, settings.music.seed ?? 1, (settings.music.volume ?? 0.4) * master);
      } catch (err) { log('warn', `Muzyka generowana: ${err.message}`); }
    }
    if (musicAsset) {
      loadBuffer(musicAsset).then(buf => {
        music = new THREE.Audio(listener);
        music.setBuffer(buf);
        music.setLoop(true);
        music.setVolume((settings.music.volume ?? 0.4) * master);
        music.play();
      }).catch(err => log('error', `Muzyka: ${err.message}`));
    }
    for (const e of entries.values()) {
      const asset = e.data.assetId && (project.assets || []).find(a => a.id === e.data.assetId && a.kind === 'audio');
      if (!asset) continue;
      loadBuffer(asset).then(buf => {
        const ps = new THREE.PositionalAudio(listener);
        ps.setBuffer(buf);
        ps.setRefDistance(5);
        ps.setLoop(e.data.params?.audioLoop !== false);
        ps.setVolume(master);
        e.obj.add(ps);
        ps.play();
      }).catch(err => log('error', `Dźwięk obiektu: ${err.message}`));
    }
    // W trybie pierwszej osoby obiekt gracza nie jest widoczny (gracz to kamera).
    if (playerEntry && !isTP) { playerEntry.logical = false; applyVisible(playerEntry); }
    lastTime = performance.now();
    lastStats = lastTime;
    rafId = requestAnimationFrame(frame);
    const ms = (settings.menu && settings.menu.style) || 'none';
    const sv = opts.saved, saveLine = sv && ((sv.lvl || 0) > 0 || sv.pos) ? ((sv.lvl || 0) > 0 ? `poziom ${sv.lvl + 1}` : `${Math.round(sv.score || 0)} pkt`) : '';
    const record = (() => { try { const r = JSON.parse(localStorage.getItem(`kai-record:${project.id || project.name || 'gra'}:${project.levelName || ''}`) || 'null'); return r ? `Rekord: ${fmtTime(r.time)}` : ''; } catch (_) { return ''; } })();
    const unfreeze = () => {
      frozen = false; menuHandle = null; pressed.clear(); lastTime = performance.now();
      engine.emit({ type: 'start' });
      helper.say('start', { goal: goalText }, { minGap: 0 });
      { const sx = getSfx(); if (sx && settings.weather) sx.ambience(settings.weather.type); }
      if (opts.exported && !document.pointerLockElement && mode === 'walk' && !isTP) renderer.domElement.requestPointerLock?.();
    };
    if (ms !== 'none' && opts.menu !== false) {
      frozen = true;
      menuHandle = showMenu(container, {
        style: ms, title: (settings.menu && settings.menu.title) || String(project.name || 'Gra').split(' – ')[0], subtitle: (settings.menu && settings.menu.subtitle) || '', goal: goalText, record, soundOn, custom: settings.menu && settings.menu.custom,
        onPlay: () => { if (opts.saveKey) { try { localStorage.removeItem(opts.saveKey); } catch (_) {} } unfreeze(); },
        saved: saveLine,
        onContinue: () => { if ((opts.saved.lvl || 0) > 0 && opts.onContinue) { opts.onContinue(opts.saved); return; } unfreeze(); restoreSave(opts.saved); },
        onSound: (on) => { soundOn = on; if (genMusicStop && !on) { genMusicStop(); genMusicStop = null; } else if (on && !genMusicStop && settings.music?.style && settings.music.style !== 'none') { try { genMusicStop = settings.music.custom ? startCustomMusic(ctxAudio(), ctxAudio().destination, settings.music.custom, (settings.music.volume ?? 0.4) * master) : startGeneratedMusic(ctxAudio(), ctxAudio().destination, settings.music.style, settings.music.seed ?? 1, (settings.music.volume ?? 0.4) * master); } catch (_) { /* brak */ } } }
      });
    } else { unfreeze(); if (opts.resume) restoreSave(opts.resume); }
    log('info', `Start gry (${mode === 'drive' ? 'pojazd' : isTP ? 'trzecia osoba' : 'pierwsza osoba'}), jakość: ${q.label}.`);
    log('info', `Obiekty: ${entries.size}, siatki: ${meshCount}, ciała fizyczne: ${bodies.length + (vehicle ? 1 : 0) + 1}.`);
  }

  const extras = createGameplay({ onSwing: (x, z, fx, fz, big) => { life16.swing(x, z, fx, fz, big); world16.hitArea(x + fx * 1.6, z + fz * 1.6, big ? 3.6 : 2.4, fx, fz, big ? 1.8 : 1); }, onShot: (x, z) => { life16.strikeAt(x, z, 1.8, 1); world16.hitArea(x, z, 1.6, 0, 0, 1.2); }, fx: () => visuals, takeItem: (id) => systems.take(id), groundAt,
    hud, settings, gs, scene, entries, hazards, chasers, buffs, player, engine, consume, applyVisible, onEvent,
    tmp: new THREE.Vector3(), hurt: (m) => hurt(m), groundAt,
    getScore: () => score, addScore, showMessage, playSound, updateBossBar,
    elapsed: () => elapsed,
    timeLeft: () => (hasTimer ? Math.max(0, timerLimit - elapsed) : null),
    facing: () => (isTP && playerEntry ? [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)] : [-Math.sin(yaw), -Math.cos(yaw)]),
    addLife: () => { if (livesMax > 0) { lives = Math.min(livesMax + 2, lives + 1); renderLives(); } else addScore(25); },
    refillNitro: () => { if (vehicleState) vehicleState.nitro = 1; },
    sfx: () => getSfx(),
    setMusicIntensity: (k) => { if (genMusicStop && genMusicStop.setIntensity) genMusicStop.setIntensity(k); }
  });
  const life = createLife({
    scene, hud, player, settings, entries, ctx: world.ctx, tmp: new THREE.Vector3(), vehicleState,
    groundAt, elapsed: () => elapsed, heading: () => (vehicleState ? vehicleState.heading : 0), speed: () => (vehicleState ? vehicleState.speed : 0),
    blocked: (x, z, y) => blockedAt(x, z, y), hurt: (m) => hurt(m), addScore, showMessage, sfx: () => getSfx(), shake: (k) => extras.shake(k)
  });
  let visFrame = 0;
  let ambient = null;
  const visuals = createVisuals({
    scene, player, entries, settings, ctx: world.ctx, renderer, vehicleObj: () => (vehicle ? vehicle.obj : null), quality: q.shadowMap >= 1024 ? 1 : 0.5, groundAt, elapsed: () => elapsed, vehicle: !!vehicle,
    handbrake: () => keys.has(' '), steerVis: () => (vehicleState ? vehicleState.steerVis || 0 : 0), speed: () => (vehicleState ? vehicleState.speed : 0),
    heading: () => (vehicleState ? vehicleState.heading : 0), nitro: () => !!(vehicleState && vehicleState.nitroOn), showMessage,
    addCollider: (box) => colliders.push({ box })
  });
  const systems = createSystems({
    onDodge: () => { try { feat17 && feat17.unlock('dodge'); } catch (_) { /* opcjonalne */ } },
    addFac: (id, v) => life16.addFac(id, v),
    visuals, getVehicle: () => vehicle,
    hud, settings, player, entries, scene, ctx: world.ctx, tmp: new THREE.Vector3(), keys, consume, buffs, groundAt,
    blocked: (x, z, y) => blockedAt(x, z, y), getScore: () => score, addScore, showMessage, hurt: (m) => hurt(m), sfx: () => getSfx(),
    facing: () => (isTP && playerEntry ? [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)] : [-Math.sin(yaw), -Math.cos(yaw)]),
    driving: () => inVehicle, counters: () => extras.counters(), repairCar: (n) => life.repair(n),
    animate: (o, st, dt) => animateRig(o, st, dt, elapsed),
    coopTouch: (x, y, z) => { const s = { x: player.x, y: player.y, z: player.z, vy: player.vy, g: player.grounded }; player.x = x; player.y = y; player.z = z; checkTouches(); player.x = s.x; player.y = s.y; player.z = s.z; player.vy = s.vy; player.grounded = s.g; }
  });
  const extra15 = createExtra15({
    life16: () => life16, factions: FACTIONS, goods16: GOODS16, price: (i, id) => townPrice(i, id, life16.tradeRound()),
    projectName: project.id || project.name, scene, player, entries, hud, settings, buffs, groundAt, consume, showMessage, addScore, canvas: renderer.domElement, chasers, tmp: new THREE.Vector3(),
    sfx: () => getSfx(), fx: () => visuals, addCollider: (bx) => colliders.push({ box: bx }),
    facing: () => (isTP && playerEntry ? [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)] : [-Math.sin(yaw), -Math.cos(yaw)]),
    hurtEnemy: (e, d, t) => extras.hurtEnemy(e, d, t),
    addItem: (id, n) => { const it = systems.inventory.items; it[id] = (it[id] || 0) + n; }, countItem: (id) => systems.inventory.items[id] || 0,
    addGold: (n) => { systems.inventory.gold += n; },
    healLife: () => { if (lives > 0 && lives < livesMax) { lives++; renderLives(); return true; } return false; }
  });
  const world16 = createWorld16({
    scene, player, entries, settings, quality: qKey === 'low' ? 0.4 : qKey === 'medium' ? 0.8 : 1, projectName: project.id || project.name, hemi, chasers,
    removeCollider: (e) => { if (e.collider) { const i = colliders.indexOf(e.collider); if (i >= 0) colliders.splice(i, 1); } },
    sfx: () => getSfx(), groundAt, weather: () => curWeather, showMessage, hurt: (m) => hurt(m), fx: () => visuals, consume,
    hurtEnemy: (e, d, t) => extras.hurtEnemy(e, d, t),
    facing: () => (isTP && playerEntry ? [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)] : [-Math.sin(yaw), -Math.cos(yaw)]),
    playerEntry: () => (isTP ? playerEntry : null)
  });
  const life16 = createLife16({
    scene, player, entries, settings, groundAt, projectName: project.id || project.name, chasers, showMessage, addScore, sfx: () => getSfx(), fx: () => visuals, consume,
    inventory: () => systems.inventory, addItem: (id, n) => { const it = systems.inventory.items; it[id] = (it[id] || 0) + n; }, addGold: (n) => { systems.inventory.gold = Math.max(0, systems.inventory.gold + n); }, getGold: () => systems.inventory.gold,
    hurt: (m) => hurt(m), hurtEnemy: (e, d, t) => extras.hurtEnemy(e, d, t), hitArea: (x, z, r, dx, dz, p) => world16.hitArea(x, z, r, dx, dz, p), igniteNear: (x, z, r) => world16.igniteNear(x, z, r),
    crouching: () => keys.has('control'), day: () => dayNow, addCollider: (bx) => colliders.push({ box: bx }), res: extra15.res,
    teleport: (x, z) => { player.x = x; player.z = z; player.y = groundAt(x, z) + 1; player.vx = player.vy = player.vz = 0; }
  });
  try { feat17 = createFeat17({ hud, sfx: () => getSfx(), state: () => ({ score, deaths, elapsed }) }); } catch (err) { log('error', 'Osiągnięcia: ' + err.message); }
  try { enemies17 = createEnemies17({ scene, player, chasers, groundAt, hurt: (m) => hurt(m), fx: () => visuals, showMessage, sfx: () => getSfx(), shake: (k) => extras.shake(k) }); } catch (err) { log('error', 'Style wrogów: ' + err.message); }

  // Zmienna pogoda: co 100–170 s przechodzimy do następnego stanu (włącz w „Zasady i misje”).
  let wxT = 100 + Math.random() * 70, wxI = 0;
  const setWeather = (t) => {
    if (t === curWeather) return;
    if (weatherFx) weatherFx.dispose();
    weatherFx = createWeather(scene, t, q.pixelRatio >= 1.5 ? 1 : 0.6);
    wetRoads(world.entries, t === 'rain' || t === 'storm');
    visuals.setWeather(t); life.setStorm(t === 'storm'); curWeather = t;
    showMessage({ none: 'Rozpogodziło się', rain: 'Zaczyna padać deszcz', storm: 'Nadchodzi burza!', snow: 'Zaczyna padać śnieg' }[t] || 'Zmiana pogody', 2.4);
  };
  const weatherTick = (dt) => {
    if (!(settings.weather && settings.weather.dynamic)) return;
    wxT -= dt; if (wxT > 0) return;
    wxT = 100 + Math.random() * 70;
    const seq = settings.look && settings.look.style === 'cold' ? ['none', 'snow', 'none', 'snow'] : ['none', 'rain', 'storm', 'none', 'rain'];
    wxI = (wxI + 1) % seq.length; setWeather(seq[wxI]);
  };
  const worldplay = createWorldplay({
    hud, scene, player, entries, settings, gs, ctx: world.ctx, vehicleState, vehicle, tmp: new THREE.Vector3(), groundAt, elapsed: () => elapsed,
    getScore: () => score, addScore, showMessage, sfx: () => getSfx(), consume, projectName: project.id || project.name,
    facing: () => (isTP && playerEntry ? [Math.sin(playerEntry.obj.rotation.y), Math.cos(playerEntry.obj.rotation.y)] : [-Math.sin(yaw), -Math.cos(yaw)]),
    heading: () => (vehicleState ? vehicleState.heading : 0), speed: () => (vehicleState ? vehicleState.speed : 0),
    crash: (spd, msg) => { life.onCrash(spd); extras.shake(Math.min(1, spd / 20)); if (vehicleState) vehicleState.speed *= -0.3; showMessage(msg, 1.2); getSfx()?.hit(); },
    inventory: systems.inventory, carHp: () => life.hp(), wanted: () => life.wanted(), swimming: () => visuals.swimming(), inside: () => visuals.inside(),
    burst: (...a) => visuals.burst(...a), removeCollider: (c) => { const i = colliders.indexOf(c); if (i >= 0) colliders.splice(i, 1); },
    teleport: (x, z) => { player.x = x; player.z = z; player.y = groundAt(x, z) + 1; player.vx = player.vy = player.vz = 0; if (vehicle && inVehicle) { vehicle.body.x = x; vehicle.body.z = z; vehicle.body.y = groundAt(x, z) + 0.5; } }
  });
  let postfx = null;
  try { const fxs = settings.look && settings.look.fx; if (wantsPostFx(fxs)) postfx = createPostFx(renderer, scene, camera, fxs, renderer.domElement.clientWidth || width, renderer.domElement.clientHeight || height); } catch (err) { log('warn', 'Efekty filmowe niedostępne: ' + err.message); postfx = null; }
  let uwFog = false, dryFog = null;
  const renderFrame = (dt) => {
    const uw = subDepth > 0.7 && inVehicle;
    if (uw !== uwFog) { uwFog = uw; if (uw) { dryFog = scene.fog; scene.fog = new THREE.FogExp2(0x0b5a7a, 0.045); } else scene.fog = dryFog; }
    else if (uw && scene.fog) scene.fog.color.set(0x0b5a7a);
    if (postfx) { const f = Math.hypot(camera.position.x - player.x, camera.position.y - (player.y + 1), camera.position.z - player.z); postfx.render(dt, f); } else renderer.render(scene, camera);
  };
  const touch = createTouch({ hud, settings, press: (k) => { keys.add(k); pressed.add(k); }, release: (k) => keys.delete(k) });
  { const rawEmit = engine.emit.bind(engine); engine.emit = (ev) => { extras.event(ev); systems.event(ev); return rawEmit(ev); }; }

  function pause() {
    if (paused || !running || frozen) return;
    if (sfxObj) sfxObj.engineOff();
    paused = true;
    cancelAnimationFrame(rafId);
    if (document.pointerLockElement) document.exitPointerLock();
    showOverlay('Pauza', '', true);
    log('info', 'Pauza.');
  }
  function resume() {
    if (!paused) return;
    paused = false;
    hideOverlay();
    lastTime = performance.now();
    lastStats = lastTime;
    rafId = requestAnimationFrame(frame);
    log('info', 'Wznowienie.');
  }

  function stop() {
    if (!running && !paused) return;
    running = false;
    stoppedFlag = true;
    if (loadHandle) { loadHandle.cancel(); loadHandle = null; }
    if (menuHandle) { menuHandle.close(); menuHandle = null; }
    helper.dispose();
    cancelAnimationFrame(rafId);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('mousemove', onMouseMove);
    window.removeEventListener('mouseup', onMouseUp);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('error', onError);
    document.removeEventListener('pointerlockchange', onPointerLock);
    if (document.pointerLockElement) document.exitPointerLock();
    sfx.forEach(s => { try { s.stop(); } catch (_) { /* już zatrzymany */ } });
    if (music) { try { music.stop(); } catch (_) { /* brak */ } }
    if (genMusicStop) { genMusicStop(); genMusicStop = null; }
    if (extras) extras.dispose();
    extra15.dispose(); world16.dispose(); life16.dispose(); ambient && ambient.dispose();
    if (sfxObj) { sfxObj.dispose(); sfxObj = null; }
    scene.traverse(o => { if (o.isAudio) { try { o.stop(); } catch (_) { /* brak */ } } });
    renderer.dispose();
    renderer.domElement.remove();
    hud.remove();
    disposeCaches();
    log('info', 'Zatrzymano grę.');
  }

  return {
    start,
    setTimeScale,
    pause,
    resume,
    stop,
    get isPaused() { return paused; },
    get score() { return score; }
  };
}

// Gra z serią poziomów: poziom 1 to projekt główny, kolejne leżą w project.series.levels.
// Bez serii działa dokładnie jak pojedynczy poziom. Wynik punktowy przechodzi między poziomami.
// Styl obrazu: ekspozycja renderera i filtr barw na płótnie.
function applyLook(renderer, id) {
  const L = LOOK_OPTIONS.find(l => l.id === id) || LOOK_OPTIONS[0];
  renderer.toneMappingExposure = L.exposure;
  const f = L.saturate === 1 && L.contrast === 1 && !L.sepia && !L.hue ? '' : `saturate(${L.saturate}) contrast(${L.contrast}) sepia(${L.sepia}) hue-rotate(${L.hue}deg)`;
  renderer.domElement.style.filter = f;
}

export function createGame(opts) {
  const main = opts.project;
  const extra = (main.series && main.series.levels) || [];
  if (!extra.length) {
    const k1 = `kai-save:${main.id || main.name}:${(main.objects || []).length}`;
    let sv = null; try { sv = JSON.parse(localStorage.getItem(k1) || 'null'); } catch (_) { /* brak */ }
    return createLevelGame({ ...opts, saveKey: k1, saved: sv, levelIdx: 0, resume: opts.autoResume ? sv : null, menu: opts.autoResume ? false : opts.menu });
  }
  const base = { ...main };
  delete base.series;
  const total = extra.length + 1;
  const levelProject = (i) => (i === 0 ? base
    : { ...base, ...extra[i - 1], settings: { ...base.settings, ...(extra[i - 1].settings || {}) }, assets: base.assets, levelName: extra[i - 1].name || `Poziom ${i + 1}` });
  const saveKey = `kai-save:${main.id || main.name}:${(main.objects || []).length}`;
  let idx = 0, cur = null, carried = 0, resume = null;
  const readSave = () => { try { return JSON.parse(localStorage.getItem(saveKey) || 'null'); } catch (_) { return null; } };
  if (opts.autoResume) { const sv0 = readSave(); if (sv0) { idx = Math.min(total - 1, Number(sv0.lvl) || 0); carried = Number(sv0.carried) || 0; } resume = sv0 || { pos: null }; }
  const launch = () => {
    const rs = resume; resume = null;
    cur = createLevelGame({
      ...opts,
      project: levelProject(idx),
      startScore: carried,
      levelLabel: `Poziom ${idx + 1}/${total}`,
      hasNext: idx < total - 1,
      levelIdx: idx, saveKey,
      saved: idx === 0 && !rs ? readSave() : null,
      resume: rs, menu: rs ? false : opts.menu,
      onContinue: (sv) => { carried = Number(sv.carried) || 0; idx = Number(sv.lvl) || 0; resume = { ...sv, pos: null }; cur.stop(); launch(); cur.start(); },
      onNext: () => { carried = cur.score; cur.stop(); idx++; launch(); cur.start(); },
      onRestart: () => { cur.stop(); launch(); cur.start(); }
    });
  };
  launch();
  return {
    start: () => cur.start(),
    pause: () => cur.pause(),
    resume: () => cur.resume(),
    stop: () => cur.stop(),
    setTimeScale: (v) => cur.setTimeScale(v),
    get isPaused() { return cur.isPaused; },
    get score() { return cur.score; }
  };
}
