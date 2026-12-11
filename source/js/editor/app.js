// Główna logika edytora KAI: panele, inspektor, hierarchia, zasoby, teren, reguły, tryb gry.
import { openHub } from './hub.js';
import { initInstall, canInstall, installApp, isInstalled, saveProjectFile, openProjectFile, snapshotVersion, openVersions, openReport, openExport } from './feat23.js';
import { isPhone, showPhoneHome } from './phone.js';
import { buildGalleryGame } from '../shared/gallery.js';
import { playtest } from '../shared/gen/bot.js';
import { autoBalance } from '../shared/auto-balance.js';
import * as THREE from 'three';
import { OBJECT_TYPES, COMPONENTS, TRIGGERS, ACTIONS, PALETTE, QUALITY, PATTERNS, ENGINE_NAME, ENGINE_VERSION } from '../shared/config.js';
import { createProject, createObject, getObject, childrenOf, deleteObjects, duplicateObjects, groupObjects, normalizeProject, uid, collectWithDescendants } from '../shared/project.js';
import { regenerate, sculpt, paint, sampleHeight } from '../shared/terrain.js';
import { TRIGGER_TYPES, ACTION_TYPES } from '../shared/rules.js';
import { createGame } from '../runtime/game.js';
import { Viewport } from './viewport.js';
import { History } from './history.js';
import { saveProject, loadProject, listProjects, deleteProject, exportProjectJson, readFileAsText, readFileAsDataURL, ensureProjectId, safeFilename } from './storage.js';
import { exportGame, exportPwa } from './exporter.js';
import { TEMPLATES } from './templates.js';
import { SOUND_CHOICES, makeAction, makeRule, setTrigger, describeRule, ruleWarnings, PRESETS, applyPreset, projectChecklist, makePlayer, lowerQuality, qualityVerdict, summarizeSession, PACKS, packSpecs, freeSlotOffset, assistantAdvice } from '../shared/guide.js';
import { showWelcome, startTour, overlayOpen } from './tour.js';
import { initAssistant, openAssistant, refreshAssistant, assistantSay } from './assistant.js';
import { editorLine } from '../shared/helper-texts.js';
import { initCreatorTools, celebrate } from './creator-tools.js';
import { snapY } from '../shared/helpers.js';
import { MUSIC_STYLES } from '../shared/music.js';
import { missionStatus } from '../shared/missions.js';
import { skyClock } from '../shared/sky.js';
import { GAME_KINDS, generateGame, addGameKit, bootLines, perfAdvice, EXPLAIN } from '../shared/generator.js';
import { playIntro, runBoot } from './intro.js';
import { PROP_IDS } from '../shared/props-list.js';
import { art as wizardArt } from './wizard-art.js';
import { openWizard } from './wizard.js';
import { KINDS as PLAN_KINDS, QUESTIONS, buildPlan, rebuildPlan, DIFFICULTY, LENGTHS, THEMES, TIMES, PLACES } from '../shared/planner.js';

const $ = (id) => document.getElementById(id);
const MODE_KEY = 'kai-engine.mode';
const WELCOME_KEY = 'kai-engine.welcome.v1';
const TOUR_KEY = 'kai-engine.tour.v1';
const THEME_KEY = 'kai-engine.theme';
// Proste ikony (SVG, obrys 24 px) dla przycisków paska narzędzi.
const ICONS = {
  move: '<path d="M12 3v18M3 12h18"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>',
  rotate: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/>',
  scale: '<rect x="4" y="12" width="8" height="8" rx="1"/><path d="M12 12l8-8M14 4h6v6"/>',
  select: '<path d="M5 3l14 8-6 2-2 6z"/>',
  terrain: '<path d="M2 19l6-9 4 5 3-4 7 8z"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
  save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v6h8V3M8 21v-6h8v6"/>',
  play: '<path d="M7 4l13 8-13 8z"/>',
  pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7M12 17h.01"/>',
  theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>',
  mode: '<path d="M4 6h16M4 12h10M4 18h7"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  export: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  assist: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2"/>'
};
const icon = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;
function decorateButtons() {
  document.querySelectorAll('[data-icon]').forEach(b => {
    if (!b.querySelector('.ico')) b.insertAdjacentHTML('afterbegin', icon(b.dataset.icon));
  });
}
// Zmiana podpisu przycisku z ikoną (innerHTML, bo textContent skasowałby ikonę).
function setLabel(btn, text) {
  if (!btn) return;
  btn.innerHTML = (btn.dataset.icon ? icon(btn.dataset.icon) : '') + esc(text);
}
const LIB_TYPES = ['box', 'sphere', 'cylinder', 'cone', 'plane', 'house', 'tower', 'road', 'bridge', 'lamp', 'fountain', 'statue', 'stairs', 'ramp', 'wall', 'well', 'palm', 'cactus', 'snowman', 'lighthouse', 'castle', 'gate', 'crystal', 'boat', 'hay', 'tree', 'pine', 'bush', 'rock', 'flower', 'mushroom', 'campfire', 'water', 'crate', 'barrel', 'chest', 'bench', 'fence', 'sign', 'tent', 'car', 'person', 'coin', 'goal', 'door', 'kid', 'guard', 'robot', 'wizard', 'farmer', 'sportcar', 'truck', 'taxi', 'police', 'bus', 'bike', 'windmill', 'hut', 'shop', 'school', 'farm', 'signpost', 'gazebo', 'pillar', 'bins', 'mailbox', 'balloon', 'hedge', 'flowerbed', 'oak', 'birch', 'sunflower', 'pumpkin', 'cloud', 'pond', ...PROP_IDS];
const NS_MIN_KEY = 'kai-engine.nsmin';
const LIB_GROUPS = ['Bryły', 'Miasto', 'Natura', 'Rekwizyty', 'Pojazdy', 'Postacie', 'Zwierzęta', 'Gra'];
let libCat = 'all';
const ASSIST_KEY = 'kai-engine.assist';
const LEARN_KEY = 'kai-engine.learn';
const LIB_KEY = 'kai-engine.library';
const SNAP_KEY = 'kai-engine.snap';
const FLY_KEY = 'kai-engine.flyspeed';
const VIEWS_KEY = 'kai-engine.views';
const BUILD_KEY = 'kai-engine.build';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const round = (v) => Math.round(v * 1000) / 1000;
const DEG = 180 / Math.PI;

const S = {
  project: null,
  selection: [],
  history: new History(80),
  game: null,
  paintIndex: 0,
  brushMode: 'raise',
  dirty: false,
  errors: 0,
  rebuildQueued: false,
  strokeOpen: false,
  mode: localStorage.getItem(MODE_KEY) || 'simple',
  sessionQuality: null,   // obniżona jakość tylko dla tej sesji edytora (auto-jakość)
  fpsSamples: [],
  autoQRestarts: 0,
  lastStats: null,
  playedOnce: false,
  collapsedSec: new Set(),
  assist: localStorage.getItem(ASSIST_KEY) !== '0',
  pendingFit: [],
  learn: localStorage.getItem(LEARN_KEY) === '1',
  labels: [],
  boot: null,
  flySpeed: Number(localStorage.getItem(FLY_KEY)) || 1,
  missionsDone: null,
  levelName: null,
  views: loadViews(),
  build: localStorage.getItem(BUILD_KEY) === '1',
  snapGround: localStorage.getItem(SNAP_KEY) !== '0'
};

let viewport = null;

// ---------- Komunikaty / konsola ----------
// Krótkie powiadomienia w rogu (wsuwają się i znikają same).
function toast(msg, kind = 'info') {
  let box = document.getElementById('toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    box.className = 'toasts';
    document.body.appendChild(box);
  }
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = msg;
  box.appendChild(el);
  while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 2600);
}

function log(level, msg) {
  (S.logBuf = S.logBuf || []).push(`[${new Date().toLocaleTimeString('pl-PL')}] ${level}: ${msg}`); if (S.logBuf.length > 120) S.logBuf.shift();
  if (level === 'warn' || level === 'error') toast(msg, level);
  const line = document.createElement('div');
  line.className = `log log-${level}`;
  const t = new Date().toLocaleTimeString('pl-PL');
  line.textContent = `[${t}] ${msg}`;
  const box = $('console-body');
  box.appendChild(line);
  box.scrollTop = box.scrollHeight;
  if (level === 'error') { S.errors++; $('diag-errors').textContent = S.errors; }
}
function status(msg) { $('status-text').textContent = msg; }

// ---------- Historia i zmiany ----------
function beginEdit(label = 'Zmiana') {
  S.history.push(JSON.stringify(S.project));
  S.labels.push(label);
  if (S.labels.length > 80) S.labels.shift();
}
function clearHistory() { S.history.clear(); S.labels = []; renderHistory(); }
function markDirty() { S.dirty = true; }

function applyProject(project, { rebuild = true } = {}) {
  S.missionsDone = null;
  S.levelName = null;
  S.project = project;
  $('project-name').value = project.name;
  fillSettings();
  S.selection = S.selection.filter(id => getObject(project, id));
  if (rebuild) scheduleRebuild();
  renderAll();
}

function scheduleRebuild() {
  if (S.rebuildQueued) return;
  S.rebuildQueued = true;
  requestAnimationFrame(() => {
    S.rebuildQueued = false;
    viewport.selection = S.selection.slice();
    viewport.rebuild(S.project);
    renderHierarchy();
    fitPending();
  });
}

function changed({ rebuild = true } = {}) {
  markDirty();
  if (rebuild) scheduleRebuild();
  renderInspector();
  renderHierarchy();
  renderRules();
  renderNextSteps();
  renderHistory();
  renderMissions();
}

function select(ids) {
  S.selection = ids;
  viewport.setSelection(ids, false);
  renderHierarchy();
  renderInspector();
}

function undo() {
  const prev = S.history.undo(JSON.stringify(S.project));
  if (!prev) return status('Brak kroków do cofnięcia.');
  const undone = S.labels.pop();
  const p = normalizeProject(JSON.parse(prev));
  p.projectId = S.project.projectId;
  markDirty();
  applyProject(p);
  status(`Cofnięto: ${undone || 'ostatnią zmianę'}`);
}
function redo() {
  const next = S.history.redo(JSON.stringify(S.project));
  if (!next) return status('Brak kroków do ponowienia.');
  S.labels.push('Ponowiono');
  const p = normalizeProject(JSON.parse(next));
  p.projectId = S.project.projectId;
  markDirty();
  applyProject(p);
  status('Ponowiono.');
}

// ---------- Zapis ----------
function save(silent = false) {
  const err = saveProject(S.project);
  if (err) { log('error', err); status('Błąd zapisu'); return false; }
  S.dirty = false;
  try { if (!silent || Date.now() - (S.lastSnap || 0) > 300000) { snapshotVersion(S.project, silent ? 'Autozapis' : 'Zapis'); S.lastSnap = Date.now(); } } catch (_) { /* wersje opcjonalne */ }
  if (!silent) { log('info', `Zapisano projekt „${S.project.name}”.`); toast('Projekt zapisany', 'ok'); assistantSay(editorLine('save')); }
  status(`Zapisano ${new Date().toLocaleTimeString('pl-PL')}`);
  refreshSavedList();
  return true;
}
function refreshSavedList() {
  const sel = $('open-select');
  sel.innerHTML = '<option value="">Otwórz zapisany…</option>' + listProjects()
    .map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
}

function newProject(template) {
  if (S.dirty && !confirm('Masz niezapisane zmiany. Utworzyć nowy projekt mimo to?')) return;
  const p = template ? template.make() : createProject('Nowy projekt');
  ensureProjectId(p);
  clearHistory();
  S.selection = [];
  applyProject(p);
  save(true);
  log('info', `Nowy projekt: ${p.name}`);
  if (template?.id === 'zero') {
    toast('Krok 1: podłoże · Krok 2: gracz · Krok 3: cel gry. Pomocnik pokaże każdy krok.', 'info');
    openAssistant();
  }
}

function openProject(id) {
  if (!id) return;
  if (S.dirty && !confirm('Masz niezapisane zmiany. Otworzyć inny projekt mimo to?')) return;
  try {
    const p = loadProject(id);
    clearHistory();
    S.selection = [];
    applyProject(p);
    S.dirty = false;
    log('info', `Otwarto „${p.name}”.`);
  } catch (err) { log('error', err.message); }
}

// ---------- Ustawienia projektu ----------
function fillSettings() {
  const s = S.project.settings;
  $('set-quality').value = s.quality;
  $('set-snap').checked = s.snap;
  $('set-grid').value = String(s.gridSize);
  $('set-fog').checked = s.fog.enabled;
  $('set-fog-density').value = s.fog.density;
  $('set-sky').value = s.sky?.time ?? 0.35;
  $('sky-clock').textContent = skyClock(s.sky?.time ?? 0.35);
  viewport?.setSky(s.sky?.time ?? 0.35);
  $('set-sky-time').value = s.sky.time;
  $('set-sky-cycle').checked = s.sky.cycle;
  $('set-master').value = s.masterVolume;
  $('set-gravity').value = s.gravity ?? -14;
  const musicSel = $('set-music');
  musicSel.innerHTML = '<option value="">(brak)</option>' + assetOptions('audio', s.music.assetId);
  $('set-music-vol').value = s.music.volume;
  $('set-music-style').value = s.music.style || 'none';
  $('set-music-seed').value = s.music.seed || 1;
  viewport.setSnap(s.snap, s.gridSize);
}

function bindSettings() {
  const upd = (fn) => () => { beginEdit(); fn(); markDirty(); status('Ustawienia zmienione.'); };
  $('set-quality').onchange = upd(() => { S.project.settings.quality = $('set-quality').value; S.sessionQuality = null; scheduleRebuild(); });
  $('set-snap').onchange = upd(() => { S.project.settings.snap = $('set-snap').checked; viewport.setSnap(S.project.settings.snap, S.project.settings.gridSize); });
  $('set-grid').onchange = upd(() => { S.project.settings.gridSize = Number($('set-grid').value); viewport.setSnap(S.project.settings.snap, S.project.settings.gridSize); });
  $('set-fog').onchange = upd(() => { S.project.settings.fog.enabled = $('set-fog').checked; });
  $('set-fog-density').onchange = upd(() => { S.project.settings.fog.density = Number($('set-fog-density').value); });
  $('set-sky-time').oninput = () => { S.project.settings.sky.time = Number($('set-sky-time').value); markDirty(); };
  $('set-sky-time').onchange = upd(() => { S.project.settings.sky.time = Number($('set-sky-time').value); });
  $('set-sky-cycle').onchange = upd(() => { S.project.settings.sky.cycle = $('set-sky-cycle').checked; });
  $('set-master').onchange = upd(() => { S.project.settings.masterVolume = Number($('set-master').value); });
  $('set-gravity').onchange = upd(() => { S.project.settings.gravity = Number($('set-gravity').value); });
  $('set-music').onchange = upd(() => { S.project.settings.music.assetId = $('set-music').value || null; });
  $('set-music-vol').onchange = upd(() => { S.project.settings.music.volume = Number($('set-music-vol').value); });
  $('project-name').onchange = () => { beginEdit(); S.project.name = $('project-name').value.trim() || 'Projekt'; markDirty(); };
}

// ---------- Hierarchia ----------
function renderHierarchy() {
  const box = $('hierarchy');
  const rows = [];
  const walk = (parent, depth) => {
    for (const o of S.project.objects.filter(x => x.parent === parent)) {
      const sel = S.selection.includes(o.id) ? ' selected' : '';
      const hidden = o.visible === false ? ' hidden-obj' : '';
      const comps = (o.components || []).length ? ` · ${o.components.length}⚙` : '';
      rows.push(`<div class="tree-row${sel}${hidden}" data-id="${esc(o.id)}" style="padding-left:${8 + depth * 14}px">
        <span class="tree-type">${esc(OBJECT_TYPES[o.type]?.label || o.type)}</span>
        <span class="tree-name">${esc(o.name)}</span><span class="tree-meta">${comps}</span></div>`);
      walk(o.id, depth + 1);
    }
  };
  walk(null, 0);
  box.innerHTML = rows.length ? rows.join('') : '<div class="empty">Brak obiektów. Dodaj coś przyciskiem „Dodaj”.</div>';
  $('obj-count').textContent = S.project.objects.length;
}

function bindHierarchy() {
  $('hierarchy').addEventListener('click', (e) => {
    const row = e.target.closest('.tree-row');
    if (!row) return;
    const id = row.dataset.id;
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      const set = new Set(S.selection);
      set.has(id) ? set.delete(id) : set.add(id);
      select([...set]);
    } else select([id]);
  });
}

// ---------- Inspektor ----------
function renderInspector() {
  const box = $('inspector');
  const ids = S.selection;
  if (!ids.length) {
    box.innerHTML = `<div class="empty">Zaznacz obiekt w widoku lub na liście.<br><span class="hint">Kamera: PPM/LPM przeciągnij, kółko – zoom, WASD + Q/E – lot (perspektywa), F – fokus.</span></div>`;
    return;
  }
  if (ids.length > 1) {
    box.innerHTML = `<div class="section"><h3>Zaznaczono: ${ids.length}</h3>
      <div class="row-btns"><button data-act="group">Grupuj (Ctrl+G)</button><button data-act="dup">Duplikuj (Ctrl+D)</button><button data-act="del" class="danger">Usuń (Del)</button></div>
      <p class="hint">Przesuwanie gizmo działa dla pojedynczego obiektu.</p></div>`;
    return;
  }
  const o = getObject(S.project, ids[0]);
  if (!o) return box.innerHTML = '';
  const f3 = (arr, key) => [0, 1, 2].map(i => `<input type="number" step="0.1" data-field="${key}${i}" value="${round(arr[i])}">`).join('');
  const parentOpts = ['<option value="">(brak)</option>'].concat(
    S.project.objects.filter(x => x.type === 'group' && !collectWithDescendants(S.project, [o.id]).includes(x.id))
      .map(g => `<option value="${esc(g.id)}" ${o.parent === g.id ? 'selected' : ''}>${esc(g.name)}</option>`)
  ).join('');
  const typeOptions = Object.entries(OBJECT_TYPES).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');
  const compOpts = Object.entries(COMPONENTS).filter(([k]) => !(o.components || []).some(c => c.type === k))
    .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('');

  let html = `
  <div class="section">
    <h3>Obiekt <span class="badge">${esc(OBJECT_TYPES[o.type]?.label || o.type)}</span></h3>
    <label class="field"><span>Nazwa</span><input type="text" data-field="name" value="${esc(o.name)}"></label>
    <label class="field adv"><span>Rodzic</span><select data-field="parent">${parentOpts}</select></label>
  </div>
  <div class="section">
    <h3>Transformacja</h3>
    <div class="grid3"><span>Pozycja</span>${f3(o.position, 'pos')}</div>
    <div class="grid3"><span>Obrót °</span>${f3(o.rotation, 'rot')}</div>
    <div class="grid3"><span>Skala</span>${f3(o.scale, 'scale')}</div>
    <div class="row-btns"><button data-act="ground" class="small" title="Postaw obiekt na terenie">Na ziemię</button><button data-act="beside" class="small" title="Kopia obok, na wolnym miejscu">Obok (wolne miejsce)</button></div>
  </div>
  <div class="section">
    <h3>Wygląd</h3>
    <label class="field"><span>Kolor</span><input type="color" data-field="color" value="${o.color}"></label>
    <label class="field check"><input type="checkbox" data-field="visible" ${o.visible !== false ? 'checked' : ''}><span>Widoczny w grze</span></label>
    <label class="field adv"><span>Tekstura</span><select data-field="textureAssetId"><option value="">(brak)</option>${assetOptions('image', o.textureAssetId)}</select></label>
    <label class="field"><span>Wzór</span><select data-field="param.pattern">${PATTERNS.map(pt => `<option value="${pt.id}" ${(o.params?.pattern || '') === pt.id ? 'selected' : ''}>${esc(pt.label)}</option>`).join('')}</select></label>
    <label class="field"><span>Dźwięk</span><select data-field="assetId"><option value="">(brak)</option>${assetOptions('audio', o.assetId)}</select></label>
    <label class="field check"><input type="checkbox" data-field="audioLoop" ${o.params?.audioLoop !== false ? 'checked' : ''}><span>Dźwięk w pętli</span></label>
  </div>
  <div class="section adv">
    <h3>Fizyka</h3>
    <label class="field check"><input type="checkbox" data-field="phys.enabled" ${o.physics.enabled ? 'checked' : ''}><span>Fizyka włączona</span></label>
    <label class="field check"><input type="checkbox" data-field="phys.dynamic" ${o.physics.dynamic ? 'checked' : ''} ${o.physics.enabled ? '' : 'disabled'}><span>Dynamiczny (spada)</span></label>
    <label class="field"><span>Masa</span><input type="number" step="0.1" min="0.1" data-field="phys.mass" value="${o.physics.mass}"></label>
    <label class="field"><span>Tarcie</span><input type="number" step="0.05" min="0" max="2" data-field="phys.friction" value="${o.physics.friction}"></label>
    <label class="field"><span>Sprężystość</span><input type="number" step="0.05" min="0" max="1" data-field="phys.restitution" value="${o.physics.restitution}"></label>
  </div>`;

  // Parametry typu
  const p = o.params || {};
  if (['house', 'tower'].includes(o.type)) {
    html += `<div class="section"><h3>Parametry</h3><label class="field"><span>Piętra</span><input type="number" min="1" max="40" data-field="param.floors" value="${p.floors || 1}"></label></div>`;
  }
  if (o.type === 'forest') {
    html += `<div class="section"><h3>Las (instancing)</h3>
      <label class="field"><span>Liczba drzew</span><input type="number" min="1" max="2000" data-field="param.count" value="${p.count}"></label>
      <label class="field"><span>Promień</span><input type="number" min="1" max="200" data-field="param.radius" value="${p.radius}"></label>
      <label class="field"><span>Ziarno</span><input type="number" data-field="param.seed" value="${p.seed}"></label>
      <p class="hint">Jeden obiekt używa InstancedMesh – tysiące drzew z dwóch wywołań rysowania.</p></div>`;
  }
  if (o.type === 'route') {
    const txt = (p.points || []).map(pt => pt.map(round).join(' ')).join('\n');
    html += `<div class="section"><h3>Trasa</h3>
      <label class="field"><span>Szerokość</span><input type="number" min="2" max="40" step="0.5" data-field="param.width" value="${p.width || 7}"></label>
      <label class="field check"><input type="checkbox" data-field="param.loop" ${p.loop ? 'checked' : ''}><span>Pętla (zamknięta)</span></label>
      <label class="field"><span>Punkty (x y z, jeden w linii)</span><textarea rows="5" data-field="route.points">${esc(txt)}</textarea></label></div>`;
  }
  if (o.type === 'glb') {
    html += `<div class="section"><h3>Model GLB</h3><label class="field"><span>Zasób</span><select data-field="assetId">${assetOptions('model', o.assetId, true)}</select></label></div>`;
  }

  // Komponenty
  html += `<div class="section"><h3>Komponenty (zachowania)</h3>`;
  (o.components || []).forEach((c, idx) => {
    const def = COMPONENTS[c.type];
    html += `<div class="comp"><div class="comp-head"><strong>${esc(def?.label || c.type)}</strong>
      <button data-act="comp-remove" data-idx="${idx}" class="danger small">Usuń</button></div>`;
    for (const [key, val] of Object.entries(c.props || {})) {
      if (key === 'points') {
        const txt = (val || []).map(pt => pt.map(round).join(' ')).join('\n');
        html += `<label class="field"><span>Punkty trasy NPC</span><textarea rows="3" data-field="comp.${idx}.points">${esc(txt)}</textarea></label>
          <div class="row-btns"><button data-act="npc-addpos" data-idx="${idx}" class="small">+ Dodaj bieżącą pozycję</button></div>`;
      } else if (key === 'target') {
        const opts = S.project.objects.filter(x => x.id !== o.id)
          .map(x => `<option value="${esc(x.id)}" ${val === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
        html += `<label class="field"><span>Cel</span><select data-field="comp.${idx}.target"><option value="">(brak)</option>${opts}</select></label>`;
      } else if (typeof val === 'boolean') {
        html += `<label class="field check"><input type="checkbox" data-field="comp.${idx}.${key}" ${val ? 'checked' : ''}><span>${esc(key)}</span></label>`;
      } else if (typeof val === 'number') {
        html += `<label class="field"><span>${esc(key)}</span><input type="number" step="0.1" data-field="comp.${idx}.${key}" value="${val}"></label>`;
      } else {
        html += `<label class="field"><span>${esc(key)}</span><input type="text" data-field="comp.${idx}.${key}" value="${esc(val)}"></label>`;
      }
    }
    html += `</div>`;
  });
  html += `<div class="row-btns"><select id="comp-add"><option value="">+ Dodaj komponent…</option>${compOpts}</select><button data-act="comp-add" class="small">Dodaj</button></div></div>`;

  html += `<div class="section"><div class="row-btns">
    <button data-act="dup">Duplikuj</button><button data-act="ungroup" class="adv" ${o.type === 'group' ? '' : 'disabled'}>Rozgrupuj</button>
    <button data-act="del" class="danger">Usuń</button></div></div>`;
  box.innerHTML = html;
  box.querySelectorAll('.section').forEach(sec => {
    const key = sec.querySelector(':scope > h3')?.textContent.trim();
    if (key && S.collapsedSec.has(key)) sec.classList.add('collapsed');
  });
  box.dataset.id = o.id;
}

function bindInspector() {
  const box = $('inspector');
  box.addEventListener('change', (e) => {
    const el = e.target;
    const field = el.dataset.field;
    if (!field) return;
    const o = getObject(S.project, box.dataset.id);
    if (!o) return;
    beginEdit();
    applyField(o, field, el);
    changed();
    status('Zmieniono właściwości.');
  });
  box.addEventListener('click', (e) => {
    const h = e.target.closest('.section > h3');
    if (h) {
      const sec = h.parentElement;
      const key = h.textContent.trim();
      sec.classList.toggle('collapsed');
      if (sec.classList.contains('collapsed')) S.collapsedSec.add(key); else S.collapsedSec.delete(key);
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const o = getObject(S.project, box.dataset.id);
    if (act === 'del') return removeSelected();
    if (act === 'beside') return duplicateSelected(), S.pendingFit.push(...S.selection);
    if (act === 'dup') return duplicateSelected();
    if (act === 'group') return groupSelected();
    if (act === 'ungroup' && o) return ungroup(o.id);
    if (act === 'ground' && o) { if (groundSnap(o.id)) changed(); else status('Ten obiekt nie ma terenu pod sobą.'); return; }
    if (!o) return;
    if (act === 'comp-add') {
      const type = $('comp-add')?.value;
      if (!type) return;
      beginEdit();
      o.components = o.components || [];
      o.components.push({ type, props: { ...COMPONENTS[type].defaults, points: [...(COMPONENTS[type].defaults.points || [])] } });
      changed();
    } else if (act === 'comp-remove') {
      beginEdit();
      o.components.splice(Number(btn.dataset.idx), 1);
      changed();
    } else if (act === 'npc-addpos') {
      beginEdit();
      const c = o.components[Number(btn.dataset.idx)];
      const e2 = viewport.world?.entries.get(o.id);
      const p = e2 ? e2.obj.getWorldPosition(new THREE.Vector3()) : { x: 0, y: 0, z: 0 };
      c.props.points = [...(c.props.points || []), [round(p.x), round(p.y), round(p.z)]];
      changed();
    }
  });
}

function applyField(o, field, el) {
  if (field === 'param.pattern') { o.params = o.params || {}; o.params.pattern = el.value || ''; return; }
  const val = el.type === 'checkbox' ? el.checked : el.value;
  const num = Number(val);
  if (field === 'name') o.name = el.value;
  else if (field === 'parent') reparent(o, el.value || null);
  else if (field.startsWith('pos')) o.position[Number(field.slice(3))] = num || 0;
  else if (field.startsWith('rot')) o.rotation[Number(field.slice(3))] = num || 0;
  else if (field.startsWith('scale')) o.scale[Number(field.slice(5))] = num || 0.001;
  else if (field === 'color') o.color = el.value;
  else if (field === 'visible') o.visible = el.checked;
  else if (field === 'textureAssetId') o.textureAssetId = el.value || null;
  else if (field === 'assetId') o.assetId = el.value || null;
  else if (field === 'audioLoop') { o.params = o.params || {}; o.params.audioLoop = el.checked; }
  else if (field.startsWith('phys.')) {
    const k = field.slice(5);
    if (k === 'enabled') o.physics.enabled = el.checked;
    else if (k === 'dynamic') o.physics.dynamic = el.checked;
    else o.physics[k] = num;
  } else if (field.startsWith('param.')) {
    const k = field.slice(6);
    o.params = o.params || {};
    o.params[k] = el.type === 'checkbox' ? el.checked : num;
  } else if (field === 'route.points') {
    o.params.points = el.value.split('\n').map(l => l.trim().split(/[\s,]+/).map(Number)).filter(a => a.length === 3 && a.every(Number.isFinite));
  } else if (field.startsWith('comp.')) {
    const [, idxS, key] = field.split('.');
    const c = o.components[Number(idxS)];
    if (!c) return;
    if (key === 'points') {
      c.props.points = el.value.split('\n').map(l => l.trim().split(/[\s,]+/).map(Number)).filter(a => a.length === 3 && a.every(Number.isFinite));
    } else if (typeof c.props[key] === 'boolean') c.props[key] = el.checked;
    else if (typeof c.props[key] === 'number') c.props[key] = num;
    else c.props[key] = val;
  }
}

// Zmiana rodzica zachowuje pozycję w świecie (przeliczenie przez macierze).
function reparent(o, newParentId) {
  const entries = viewport.world?.entries;
  const e = entries?.get(o.id);
  const parentObj = newParentId ? entries?.get(newParentId)?.obj : null;
  if (e && (newParentId === null || parentObj)) {
    viewport.world.root.updateMatrixWorld(true);
    const world = e.obj.matrixWorld.clone();
    const inv = parentObj ? new THREE.Matrix4().copy(parentObj.matrixWorld).invert() : new THREE.Matrix4();
    const local = inv.multiply(world);
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    local.decompose(pos, q, sc);
    const eu = new THREE.Euler().setFromQuaternion(q);
    o.position = [pos.x, pos.y, pos.z].map(round);
    o.rotation = [eu.x * DEG, eu.y * DEG, eu.z * DEG].map(round);
    o.scale = [sc.x, sc.y, sc.z].map(round);
  }
  o.parent = newParentId;
}

// ---------- Operacje na zaznaczeniu ----------
// Punkt postawienia obiektu: środek widoku, przyciągnięty do siatki i na wysokości terenu.
const snapV = (v) => (S.project.settings.snap ? Math.round(v / S.project.settings.gridSize) * S.project.settings.gridSize : v);
function spawnPoint() {
  const t = viewport.controls.target.clone();
  const pos = [snapV(t.x), 0, snapV(t.z)];
  if (S.project.terrain.enabled) pos[1] = sampleHeight(S.project.terrain, pos[0], pos[2]) ?? 0;
  return pos;
}

function pushObject(o) {
  beginEdit();
  S.project.objects.push(o);
  if (S.assist) S.pendingFit.push(o.id);
  S.selection = [o.id];
  changed();
  log('info', `Dodano: ${o.name}`);
  toast(`Dodano: ${o.name}`, 'ok');
  teach('add', '');
  { const t = OBJECT_TYPES[o.type] || {}; const kind = t.group === 'Postacie' ? 'addCharacter' : t.group === 'Pojazdy' ? 'addVehicle' : t.group === 'Zwierzęta' ? 'addAnimal' : 'add'; assistantSay(editorLine(kind, { label: t.label || o.name })); }
  return o;
}

function addObjectAt(type, pos, overrides = {}) {
  return pushObject(createObject(type, { position: pos, ...overrides }));
}

function addObject(type) {
  return addObjectAt(type, spawnPoint());
}

// Przeciągnięcie z biblioteki: punkt na terenie albo na płaszczyźnie y = 0.
function dropPoint(e) {
  const hit = viewport.pickTerrain(e);
  if (hit) {
    const x = snapV(hit.point.x), z = snapV(hit.point.z);
    return [x, S.project.terrain.enabled ? sampleHeight(S.project.terrain, x, z) ?? 0 : 0, z];
  }
  viewport.setNdc(e);
  viewport.raycaster.setFromCamera(viewport.ndc, viewport.camera);
  const out = new THREE.Vector3();
  if (viewport.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), out)) {
    return [snapV(out.x), 0, snapV(out.z)];
  }
  return spawnPoint();
}

// Biblioteka: kafelki pogrupowane po kategoriach, z filtrem u góry.
function renderLibrary() {
  const groups = LIB_GROUPS.filter(g => LIB_TYPES.some(t => OBJECT_TYPES[t].group === g));
  if (libCat !== 'all' && !groups.includes(libCat)) libCat = 'all';
  $('lib-cats').innerHTML = ['all', ...groups].map(c =>
    `<button class="lib-cat${c === libCat ? ' on' : ''}" data-cat="${c}">${c === 'all' ? 'Wszystko' : esc(c)}</button>`).join('');
  const shown = groups.filter(g => libCat === 'all' || g === libCat);
  $('lib-grid').innerHTML = shown.map(g => `
    <div class="lib-group">
      <div class="lib-gtitle">${esc(g)}</div>
      <div class="lib-items">${LIB_TYPES.filter(t => OBJECT_TYPES[t].group === g).map(t =>
        `<button class="lib-chip" draggable="true" data-lib="${t}" title="${esc(OBJECT_TYPES[t].label)} – przeciągnij na scenę">${esc(OBJECT_TYPES[t].label)}</button>`).join('')}</div>
    </div>`).join('');
}

function bindLibrary() {
  const grid = $('lib-grid');
  renderLibrary();
  $('lib-cats').addEventListener('click', (e) => {
    const c = e.target.closest('[data-cat]')?.dataset.cat;
    if (!c) return;
    libCat = c;
    renderLibrary();
  });
  grid.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lib]')?.dataset.lib;
    if (t) addObject(t);
  });
  grid.addEventListener('dragstart', (e) => {
    const t = e.target.closest('[data-lib]')?.dataset.lib;
    if (!t) return;
    e.dataTransfer.setData('text/kai-type', t);
    e.dataTransfer.effectAllowed = 'copy';
  });
  const wrap = $('viewport-wrap');
  wrap.addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('text/kai-type')) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    wrap.classList.add('drop-target');
    viewport.showGhost(e);
  });
  wrap.addEventListener('dragleave', () => { wrap.classList.remove('drop-target'); viewport.hideGhost(); });
  wrap.addEventListener('drop', (e) => {
    wrap.classList.remove('drop-target');
    viewport.hideGhost();
    const t = e.dataTransfer?.getData('text/kai-type');
    if (!t) return;
    e.preventDefault();
    addObjectAt(t, dropPoint(e));
  });
}

// ---------- Co dalej? ----------
function renderNextSteps() {
  if (!S.project) return;
  refreshAssistant();
  updateStartCta();
}

function doNextStep(id) {
  if (id === 'play') return play();
  if (id === 'objects') {
    const floor = createObject('plane', { name: 'Podłoga', position: [0, 0, 0] });
    floor.scale = [40, 1, 40];
    pushObject(floor);
  } else if (id === 'player') {
    pushObject(makePlayer(spawnPoint()));
  } else if (id === 'goal') {
    beginEdit();
    const base = spawnPoint();
    for (let k = 0; k < 5; k++) S.project.objects.push(createObject('coin', { name: `Moneta ${k + 1}`, position: [base[0] + k * 2, base[1] + 1.5, base[2]] }));
    S.selection = [];
    changed();
    log('info', 'Dodano 5 monet. Zakładka „Logika” ma gotowe „Zbieraj monety”.');
    return;
  }
}

function removeSelected() {
  if (!S.selection.length) return;
  beginEdit();
  const removed = deleteObjects(S.project, S.selection);
  log('info', `Usunięto ${removed.length} obiekt(ów).`);
  assistantSay(editorLine('delete'));
  S.selection = [];
  changed();
}

function duplicateSelected() {
  if (!S.selection.length) return;
  beginEdit();
  const ids = duplicateObjects(S.project, S.selection);
  S.selection = ids;
  changed();
  assistantSay(editorLine('duplicate'));
}

function groupSelected() {
  if (S.selection.length < 2) return status('Zaznacz co najmniej dwa obiekty o wspólnym rodzicu.');
  beginEdit();
  const gid = groupObjects(S.project, S.selection);
  if (!gid) { S.history.past.pop(); return status('Obiekty muszą mieć wspólnego rodzica, aby je zgrupować.'); }
  S.selection = [gid];
  changed();
}

// Rozgrupowanie zachowuje świat: przeliczamy pozycje dzieci z macierzy świata.
function ungroup(gid) {
  const g = getObject(S.project, gid);
  if (!g) return;
  beginEdit();
  viewport.world.root.updateMatrixWorld(true);
  const kids = childrenOf(S.project, gid);
  for (const c of kids) {
    const e = viewport.world.entries.get(c.id);
    if (!e) continue;
    const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    e.obj.matrixWorld.decompose(pos, q, sc);
    const eu = new THREE.Euler().setFromQuaternion(q);
    c.position = [pos.x, pos.y, pos.z].map(round);
    c.rotation = [eu.x * DEG, eu.y * DEG, eu.z * DEG].map(round);
    c.scale = [sc.x, sc.y, sc.z].map(round);
    c.parent = g.parent;
  }
  S.project.objects = S.project.objects.filter(o => o.id !== gid);
  S.selection = kids.map(k => k.id);
  changed();
}

// Przepisanie transformacji z gizmo do projektu (podczas przeciągania).
function syncFromScene(id) {
  const e = viewport.world?.entries.get(id);
  const o = getObject(S.project, id);
  if (!e || !o) return;
  o.position = e.obj.position.toArray().map(round);
  o.rotation = [e.obj.rotation.x, e.obj.rotation.y, e.obj.rotation.z].map(v => round(v * DEG));
  o.scale = e.obj.scale.toArray().map(round);
}

// ---------- Tryb ułatwienia: dopasowanie i postawienie na ziemi ----------
function boxOf(obj) {
  const b = new THREE.Box3().setFromObject(obj);
  if (b.isEmpty()) return { minX: obj.position.x - 0.5, maxX: obj.position.x + 0.5, minY: obj.position.y, maxY: obj.position.y + 1, minZ: obj.position.z - 0.5, maxZ: obj.position.z + 0.5 };
  return { minX: b.min.x, maxX: b.max.x, minY: b.min.y, maxY: b.max.y, minZ: b.min.z, maxZ: b.max.z };
}

// Stawia obiekt na terenie: dolna krawędź bryły ląduje na wysokości terenu w jego środku.
function groundSnap(id) {
  const o = getObject(S.project, id);
  const e = viewport.world?.entries.get(id);
  if (!o || !e) return false;
  if (!S.project.terrain.enabled) { o.position[1] = 0; return true; }
  viewport.world.root.updateMatrixWorld(true);
  const b = boxOf(e.obj);
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const gy = sampleHeight(S.project.terrain, cx, cz) ?? 0;
  o.position[1] = round(o.position[1] + gy - b.minY);
  return true;
}

// Po zbudowaniu sceny: nowy obiekt przesuwa się w prawo, aż nie będzie na nikim, i staje na ziemi.
function fitPending() {
  const ids = S.pendingFit;
  S.pendingFit = [];
  if (!ids.length || !viewport.world) return;
  viewport.world.root.updateMatrixWorld(true);
  let changedAny = false;
  for (const id of ids) {
    const o = getObject(S.project, id);
    const e = viewport.world.entries.get(id);
    if (!o || !e || o.parent) continue;
    const others = [];
    for (const [oid, other] of viewport.world.entries) {
      if (oid === id || !other.obj.visible) continue;
      others.push(boxOf(other.obj));
    }
    const mine = boxOf(e.obj);
    const dx = freeSlotOffset(mine, others, { gap: 0.5 });
    if (dx === null) continue;
    o.position[0] = round(o.position[0] + dx);
    if (S.project.terrain.enabled) {
      const gy = sampleHeight(S.project.terrain, (mine.minX + mine.maxX) / 2 + dx, (mine.minZ + mine.maxZ) / 2) ?? 0;
      o.position[1] = round(o.position[1] + gy - mine.minY);
    }
    changedAny = true;
  }
  if (changedAny) changed();
}

// Pakiet: kilka obiektów naraz, ustawionych względem punktu startu i postawionych na terenie.
function spawnPack(id) {
  const specs = packSpecs(id);
  if (!specs.length) return;
  const base = spawnPoint();
  beginEdit();
  const ids = [];
  for (const sp of specs) {
    const x = base[0] + sp.dx, z = base[2] + sp.dz;
    const y = S.project.terrain.enabled ? sampleHeight(S.project.terrain, x, z) ?? 0 : 0;
    const o = createObject(sp.type, { name: sp.name, position: [round(x), round(y), round(z)], rotation: [0, sp.rot, 0] });
    S.project.objects.push(o);
    ids.push(o.id);
  }
  S.selection = ids.slice(-1);
  changed();
  const label = PACKS.find(p => p.id === id)?.label || id;
  log('info', `Dodano pakiet: ${label} (${ids.length} obiektów).`);
  toast(`Dodano pakiet: ${label}`, 'ok');
}

function renderPacks() {
  $('packs').innerHTML = `<div class="packs-head hint">Pakiety (gotowe zestawy):</div>` + PACKS.map(p =>
    `<button class="small" data-pack="${p.id}" title="${esc(p.hint)}">${esc(p.label)}</button>`).join('');
}

// Wykonuje akcję podpowiedzi pomocnika.
function runAdvice(a) {
  if (!a) return;
  if (a.type === 'wizard') return openWizard({ onBuild: buildFromWizard });
  if (a.type === 'step') return doNextStep(a.id);
  if (a.type === 'play') return play();
  if (a.type === 'kit') return addKit(a.kind);
  if (a.type === 'generate') return newGeneratedGame();
  if (a.type === 'tab') return document.querySelector(`[data-tab="${a.tab}"]`)?.click();
  if (a.type === 'preset') {
    document.querySelector('[data-tab="rules"]')?.click();
    return applyPresetUI(a.id);
  }
}

function applyAssist(on) {
  S.assist = on;
  localStorage.setItem(ASSIST_KEY, on ? '1' : '0');
  setLabel($('btn-assist'), on ? 'Ułatwienia: wł.' : 'Ułatwienia: wył.');
  status(on ? 'Ułatwienia włączone: nowe obiekty same znajdują wolne miejsce i stają na ziemi.' : 'Ułatwienia wyłączone.');
  toast(on ? 'Ułatwienia włączone' : 'Ułatwienia wyłączone', 'ok');
}

// ---------- Zasoby ----------
function assetOptions(kind, selectedId, onlyKind = false) {
  return (S.project.assets || []).filter(a => a.kind === kind)
    .map(a => `<option value="${esc(a.id)}" ${a.id === selectedId ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
}

function renderAssets() {
  const box = $('assets-list');
  const list = S.project.assets || [];
  box.innerHTML = list.length ? list.map(a => `
    <div class="asset-row">
      <span class="asset-kind">${a.kind === 'audio' ? '♪' : a.kind === 'image' ? '▣' : '◆'}</span>
      <span class="asset-name">${esc(a.name)}</span>
      <span class="hint">${a.kind}</span>
      <button data-asset-del="${esc(a.id)}" class="danger small">Usuń</button>
    </div>`).join('') : '<div class="empty">Brak zasobów. Dodaj pliki MP3, WAV, OGG, PNG/JPG lub GLB.</div>';
}

async function importAssets(files) {
  for (const file of files) {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let kind = null;
    if (file.type.startsWith('audio/') || ['mp3', 'wav', 'ogg'].includes(ext)) kind = 'audio';
    else if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp'].includes(ext)) kind = 'image';
    else if (ext === 'glb') kind = 'model';
    else if (ext === 'gltf') { log('warn', `${file.name}: pliki .gltf z zewnętrznymi buforami nie są obsługiwane – użyj GLB.`); continue; }
    if (!kind) { log('warn', `Pominięto ${file.name}: nieobsługiwany format.`); continue; }
    if (file.size > 12 * 1024 * 1024) log('warn', `${file.name} jest duży (${Math.round(file.size / 1048576)} MB) – może nie zmieścić się w pamięci lokalnej.`);
    const dataUrl = await readFileAsDataURL(file);
    beginEdit();
    S.project.assets = S.project.assets || [];
    S.project.assets.push({ id: uid('a'), name: file.name, kind, mime: file.type, dataUrl });
    log('info', `Dodano zasób: ${file.name} (${kind})`);
  }
  markDirty();
  renderAssets();
  renderInspector();
  fillSettings();
}

// ---------- Teren ----------
function terrainBrush(point) {
  const t = S.project.terrain;
  const r = Number($('brush-radius').value);
  const strength = Number($('brush-strength').value);
  if (S.brushMode === 'paint') paint(t, point.x, point.z, r, S.paintIndex);
  else sculpt(t, point.x, point.z, r, strength, S.brushMode, 1 / 60);
  scheduleRebuild();
  markDirty();
}

function bindTerrain() {
  $('terrain-generate').onclick = () => {
    beginEdit();
    regenerate(S.project.terrain, { type: $('terrain-type').value, seed: Number($('terrain-seed').value) || 1 });
    S.project.terrain.enabled = true;
    changed();
    log('info', `Wygenerowano teren: ${$('terrain-type').value}, ziarno ${$('terrain-seed').value}.`);
  };
  $('terrain-flat').onclick = () => {
    beginEdit();
    S.project.terrain.heights = S.project.terrain.heights.map(() => 0);
    S.project.terrain.colors = S.project.terrain.colors.map(() => 255);
    changed();
  };
  $('terrain-enabled').onchange = () => { beginEdit(); S.project.terrain.enabled = $('terrain-enabled').checked; changed(); };
  $('brush-mode').onchange = () => { S.brushMode = $('brush-mode').value; };
  $('brush-radius').oninput = () => { viewport.brushRadius = Number($('brush-radius').value); $('brush-radius-val').textContent = $('brush-radius').value; };
  $('paint-palette').addEventListener('click', (e) => {
    const sw = e.target.closest('[data-pal]');
    if (!sw) return;
    S.paintIndex = Number(sw.dataset.pal);
    S.brushMode = 'paint';
    $('brush-mode').value = 'paint';
    renderPalette();
    status(`Malowanie: ${PALETTE[S.paintIndex].name}`);
  });
}

function renderPalette() {
  $('paint-palette').innerHTML = PALETTE.map((p, i) =>
    `<button class="swatch${i === S.paintIndex ? ' active' : ''}" data-pal="${i}" style="background:${p.color}" title="${esc(p.name)}"></button>`
  ).join('') + `<button class="swatch auto${S.paintIndex === 255 ? ' active' : ''}" data-pal="255" title="Auto">A</button>`;
}

// ---------- Reguły (wizualna logika) ----------
// Każda reguła pokazuje się jako zdanie „Gdy … → Wtedy …” z ostrzeżeniami, jeśli czegoś brakuje.
const TARGET_ACTIONS = ['hide', 'show', 'door', 'teleport'];

function objectSelect(sel, filter = () => true) {
  return `<option value="">(wybierz)</option>` + S.project.objects.filter(filter)
    .map(o => `<option value="${esc(o.id)}" ${o.id === sel ? 'selected' : ''}>${esc(o.name)}</option>`).join('');
}

function soundOptions(current) {
  const assets = (S.project.assets || []).filter(a => a.kind === 'audio').map(a => ({ id: a.name, label: `♪ ${a.name}` }));
  const all = [...SOUND_CHOICES, ...assets];
  if (current && !all.some(o => o.id === current)) all.push({ id: current, label: current });
  return all.map(o => `<option value="${esc(o.id)}" ${o.id === current ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
}

const objName = (id) => getObject(S.project, id)?.name || null;
const singleSelectedId = () => (S.selection.length === 1 ? S.selection[0] : '');

function renderRules() {
  const box = $('rules-list');
  const rules = S.project.rules || [];
  const ids = new Set(S.project.objects.map(o => o.id));
  box.innerHTML = rules.map((r, i) => {
    const w = r.when || { type: 'start' };
    const trig = `<select data-rule="${i}" data-k="when.type">${TRIGGER_TYPES.map(t => `<option value="${t}" ${w.type === t ? 'selected' : ''}>${TRIGGERS[t].label}</option>`).join('')}</select>`;
    const extra = ['touch', 'collect', 'defeat'].includes(w.type) ? `<select data-rule="${i}" data-k="when.target" title="Obiekt, którego dotknięcie uruchamia regułę">${objectSelect(w.target)}</select>`
      : w.type === 'timeout' ? `<input type="number" min="0" step="1" data-rule="${i}" data-k="when.seconds" value="${w.seconds || 0}"><span class="unit">s</span>` : '';
    const acts = (r.actions || []).map((a, j) => {
      const typeSel = `<select data-rule="${i}" data-act="${j}" data-k="type">${ACTION_TYPES.map(t => `<option value="${t}" ${a.type === t ? 'selected' : ''}>${ACTIONS[t].label}</option>`).join('')}</select>`;
      let arg = '';
      if (TARGET_ACTIONS.includes(a.type)) arg = `<select data-rule="${i}" data-act="${j}" data-k="target">${objectSelect(a.target)}</select>`;
      else if (a.type === 'score') arg = `<input type="number" data-rule="${i}" data-act="${j}" data-k="value" value="${a.value ?? 0}"><span class="unit">pkt</span>`;
      else if (a.type === 'message') arg = `<input type="text" data-rule="${i}" data-act="${j}" data-k="text" value="${esc(a.text || '')}" placeholder="Treść komunikatu"><input type="number" class="narrow" data-rule="${i}" data-act="${j}" data-k="seconds" value="${a.seconds ?? 2.5}" title="czas wyświetlania (s)"><span class="unit">s</span>`;
      else if (a.type === 'lose') arg = `<input type="text" data-rule="${i}" data-act="${j}" data-k="text" value="${esc(a.text || '')}" placeholder="Napis przy przegranej">`;
      else if (a.type === 'sound') arg = `<select data-rule="${i}" data-act="${j}" data-k="target">${soundOptions(a.target || 'coin')}</select>`;
      return `<div class="rule-act">${typeSel} ${arg} <button class="danger small" data-rule-act-del="${i}:${j}" title="Usuń akcję">×</button></div>`;
    }).join('');
    const warnList = ruleWarnings(r, ids);
    const badge = warnList.length ? '<span class="rule-badge warn">⚠ popraw</span>' : '<span class="rule-badge ok">✓ działa</span>';
    const sentence = `<div class="rule-sentence">▸ ${esc(describeRule(r, (id) => objName(id)))} ${badge}</div>`;
    const warns = warnList.map(msg => `<div class="rule-warn">⚠ ${esc(msg)}</div>`).join('');
    return `<div class="rule">
      <div class="rule-head"><strong>Gdy</strong> ${trig} ${extra} <button class="danger small" data-rule-del="${i}">Usuń regułę</button></div>
      <div class="rule-body"><strong>Wtedy</strong>${acts || '<span class="hint">brak akcji</span>'}
        <button class="small" data-rule-add-act="${i}">+ akcja</button></div>
      ${sentence}${warns}</div>`;
  }).join('') || '<div class="empty">Brak reguł. Kliknij „+ Nowa reguła” albo wybierz gotowe zachowanie powyżej.</div>';
}

function applyPresetUI(id) {
  beginEdit();
  const res = applyPreset(S.project, id, singleSelectedId() || null);
  if (!res.ok) { S.history.past.pop(); return status(res.message); }
  changed();
  log('info', res.message);
  status(res.message);
  toast(res.message, 'ok');
  teach('preset', '');
}

function bindRules() {
  const box = $('rules-list');
  box.addEventListener('change', (e) => {
    const el = e.target;
    const i = el.dataset.rule;
    if (i === undefined) return;
    const r = S.project.rules[Number(i)];
    if (!r) return;
    beginEdit();
    const k = el.dataset.k;
    if (el.dataset.act !== undefined) {
      const j = Number(el.dataset.act);
      if (k === 'type') r.actions[j] = makeAction(el.value, r);   // nowa akcja z sensownymi domyślnymi wartościami
      else if (k === 'value' || k === 'seconds') r.actions[j][k] = Number(el.value) || 0;
      else r.actions[j][k] = el.value;
    } else if (k === 'when.type') setTrigger(r, el.value, singleSelectedId());
    else if (k === 'when.target') r.when.target = el.value;
    else if (k === 'when.seconds') r.when.seconds = Number(el.value) || 0;
    changed({ rebuild: false });
  });
  box.addEventListener('click', (e) => {
    const t = e.target;
    if (t.dataset.ruleDel !== undefined) {
      beginEdit(); S.project.rules.splice(Number(t.dataset.ruleDel), 1); changed({ rebuild: false });
    } else if (t.dataset.ruleAddAct !== undefined) {
      beginEdit(); S.project.rules[Number(t.dataset.ruleAddAct)].actions.push(makeAction('score', S.project.rules[Number(t.dataset.ruleAddAct)])); changed({ rebuild: false });
    } else if (t.dataset.ruleActDel !== undefined) {
      const [i, j] = t.dataset.ruleActDel.split(':').map(Number);
      beginEdit(); S.project.rules[i].actions.splice(j, 1); changed({ rebuild: false });
    }
  });
  $('rule-add').onclick = () => {
    beginEdit();
    S.project.rules.push(makeRule({ type: 'start' }));
    changed({ rebuild: false });
    teach('rule', 'Dodano regułę');
  };
  $('rule-touch-add').onclick = () => {
    const o = S.selection.length === 1 ? getObject(S.project, S.selection[0]) : null;
    if (!o) return status('Zaznacz obiekt, który ma być wyzwalaczem dotknięcia.');
    beginEdit();
    S.project.rules.push(makeRule({ type: 'touch', target: o.id }, [
      makeAction('score'), makeAction('hide', { when: { type: 'touch', target: o.id } }), makeAction('sound')
    ]));
    S.project.rules[S.project.rules.length - 1].actions[0].value = 10;
    changed({ rebuild: false });
  };
  $('presets').innerHTML = PRESETS.map(p => `<button data-preset="${p.id}" title="${esc(p.hint)}">${esc(p.label)}</button>`).join('');
  $('presets').addEventListener('click', (e) => {
    const id = e.target.closest('[data-preset]')?.dataset.preset;
    if (id) applyPresetUI(id);
  });
}

// ---------- Diagnostyka ----------
function renderDiag(stats) {
  const s = stats || viewport.frameStats;
  $('diag-fps').textContent = s.fps ?? '–';
  $('diag-frame').textContent = (s.frameMs ?? 0).toFixed(2);
  $('diag-calls').textContent = s.calls ?? '–';
  $('diag-tris').textContent = s.triangles ?? '–';
  $('diag-objects').textContent = S.project.objects.length;
  $('diag-mode').textContent = stats ? (stats.mode || 'gra') : 'edytor';
}

// ---------- Tryb gry ----------
// Automatyczna jakość: po kilku sekundach słabego FPS obniża jakość na tę sesję (najwyżej dwa razy).
function judgeQuality(fps) {
  if (!Array.isArray(S.fpsSamples) || !Number.isFinite(fps)) return;
  S.fpsSamples.push(fps);
  if (S.fpsSamples.length < 8) return;
  const verdict = qualityVerdict(S.fpsSamples);
  S.fpsSamples = null; // ocena zrobiona
  const current = S.sessionQuality || S.project.settings.quality;
  const lower = lowerQuality(current);
  if (!verdict.downgrade || !lower || S.autoQRestarts >= 2) return;
  S.autoQRestarts++;
  S.sessionQuality = lower;
  const label = QUALITY[lower].label;
  log('warn', `Za mało klatek (ok. ${Math.round(verdict.median)} FPS). Jakość obniżona do „${label}” na tę sesję.`);
  status(`Jakość obniżona do „${label}”, żeby gra była płynniejsza.`);
  S.qResume = true; // zmiana jakości wznawia grę z autozapisu, bez menu
  setTimeout(() => { if (S.game) { stop(); play(); } }, 0);
}

function pauseToggle() {
  if (!S.game) return;
  if (S.game.isPaused) S.game.resume(); else S.game.pause();
}

function stop() {
  if (!S.game) return;
  document.body.classList.remove('is-playing');
  if (S.boot) { S.boot.cancel(); S.boot = null; }
  S.game.stop();
  S.game = null;
  if (S.phoneMode) setTimeout(openPhoneHome, 250);
  const pv = $('play-view');
  pv.classList.add('leaving');
  setTimeout(() => {
    if (S.game) return; // w międzyczasie uruchomiono grę ponownie
    pv.classList.remove('leaving');
    pv.hidden = true;
    pv.innerHTML = '';
  }, 260);
  $('btn-play').disabled = false;
  $('btn-pause').disabled = true;
  $('btn-stop').disabled = true;
  renderDiag(null);
  if (S.lastStats) {
    const summary = summarizeSession(S.lastStats);
    log('info', `Sesja zakończona. ${summary}`);
    status(summary);
    toast(`Sesja zakończona. ${summary}`, 'ok');
  } else {
    status('Edytor');
  }
  S.lastStats = null;
  $('play-speed').hidden = true;
  renderNextSteps();
  renderMissions();
}

// ---------- Eksport ----------
function doExportGame() {
  openExport(S.project, { onExport: (o) => {
    try {
      if (o.pwa) { exportPwa(S.project, o); toast('Pobrano pakiet: index.html, manifest.json, sw.js, icon.svg. Wgraj je razem na hosting.', 'ok'); return; }
      exportGame(S.project, o);
      log('info', 'Wyeksportowano grę jako jeden plik HTML.'); toast('Gra wyeksportowana (jeden plik HTML)', 'ok');
    } catch (err) { log('error', `Eksport: ${err.message}`); }
  } });
}
function doExportGameLegacy() {
  try {
    exportGame(S.project);
    log('info', 'Wyeksportowano grę jako jeden plik HTML.');
    toast('Gra wyeksportowana (jeden plik HTML)', 'ok');
    status('Gotowe: eksport gry');
  } catch (err) {
    log('error', `Eksport: ${err.message}`);
  }
}

// ---------- 1.23: galeria, pliki projektów, telefon ----------
function playGallery(id) {
  let project;
  try { project = buildGalleryGame(id); } catch (err) { log('error', err.message); return; }
  if (S.game) stop();
  try { snapshotVersion(S.project, 'Przed grą z galerii'); } catch (_) { /* opcjonalne */ }
  ensureProjectId(project);
  clearHistory();
  S.selection = [];
  applyProject(project);
  save(true);
  log('info', `Galeria: uruchomiono grę „${project.name}”.`);
  setTimeout(() => { if (!S.game) play(); }, 350);
}
async function openProjectFromFile(file) {
  const p = await openProjectFile(file);
  if (S.dirty && !S.phoneMode && !confirm('Masz niezapisane zmiany. Otworzyć plik mimo to?')) return false;
  try { snapshotVersion(S.project, 'Przed otwarciem pliku'); } catch (_) { /* opcjonalne */ }
  delete p.projectId; ensureProjectId(p);
  clearHistory(); S.selection = [];
  applyProject(p); save(true);
  log('info', `Otwarto plik „${file.name}” jako projekt „${p.name}”.`);
  toast(`Otwarto: ${p.name}`, 'ok');
  return true;
}
function openPhoneHome() {
  S.phoneMode = true;
  showPhoneHome({
    onPlay: (id) => playGallery(id),
    onOpenFile: async (f) => { if (await openProjectFromFile(f)) setTimeout(() => { if (!S.game) play(); }, 350); else throw new Error('Anulowano.'); },
    onEditor: () => { S.phoneMode = false; try { sessionStorage.setItem('kai-phone-edit', '1'); } catch (_) { /* ok */ } }
  });
}
function bindFeat23() {
  $('btn-save-file').onclick = () => { try { saveProjectFile(S.project); toast('Projekt zapisany do pliku .kai', 'ok'); } catch (err) { log('error', err.message); } };
  $('open-file').onchange = async (e) => { const f = e.target.files[0]; if (f) { try { await openProjectFromFile(f); } catch (err) { log('error', `Otwieranie pliku: ${err.message}`); } } e.target.value = ''; };
  $('btn-versions').onclick = () => openVersions(S.project, { onRestore: (p) => { clearHistory(); S.selection = []; applyProject(p); markDirty(); toast('Przywrócono wcześniejszą wersję', 'ok'); } });
  $('btn-report').onclick = () => openReport({ project: S.project, logs: S.logBuf || [] });
  $('btn-phone').onclick = () => openPhoneHome();
  const inst = $('btn-install');
  const sync = () => { inst.hidden = isInstalled(); };
  inst.onclick = () => installApp(); sync();
  initInstall({ onChange: sync });
  window.addEventListener('dragover', (e) => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  window.addEventListener('drop', async (e) => {
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f || !/\.(kai|json|html)$/i.test(f.name)) return;
    e.preventDefault();
    try { await openProjectFromFile(f); } catch (err) { log('error', `Otwieranie pliku: ${err.message}`); }
  });
}

// ---------- Skróty klawiszowe ----------
function bindKeys() {
  window.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA')) return;
    if (overlayOpen() || document.querySelector('.intro')) return; // ekran powitalny, samouczek i intro przejmują klawisze
    const ctrl = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (k === 'escape' && S.game) { e.preventDefault(); stop(); return; }
    if (k === 'enter' && !S.game && !ctrl && t?.tagName !== 'BUTTON') { e.preventDefault(); play(); return; }
    if (S.game) return; // w trybie gry klawisze należą do gry
    if (ctrl && k === 'z' && !e.shiftKey) { e.preventDefault(); undo(); }
    else if (ctrl && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); redo(); }
    else if (ctrl && k === 's') { e.preventDefault(); save(); }
    else if (ctrl && k === 'c') { e.preventDefault(); copySelection(); }
    else if (ctrl && k === 'v') { e.preventDefault(); pasteAtCursor(); }
    else if (ctrl && k === 'd') { e.preventDefault(); duplicateSelected(); }
    else if (ctrl && k === 'g' && !e.shiftKey) { e.preventDefault(); groupSelected(); }
    else if (ctrl && k === 'g' && e.shiftKey) { e.preventDefault(); const o = getObject(S.project, S.selection[0]); if (o?.type === 'group') ungroup(o.id); }
    else if (k === 'delete' || k === 'backspace') { e.preventDefault(); removeSelected(); }
    else if (k === '1' && !ctrl) setMode('translate');
    else if (k === '2' && !ctrl) setMode('rotate');
    else if (k === '3' && !ctrl) setMode('scale');
    else if (/^[456]$/.test(k) && !ctrl && e.shiftKey === false) recallView(Number(k) - 4);
    else if (/^Digit[456]$/.test(e.code) && e.shiftKey && !ctrl) { e.preventDefault(); saveView(Number(e.code.slice(-1)) - 4); }
    else if (k === 'b' && !ctrl) applyBuild(!S.build);
    else if (k === 'r' && !ctrl && !e.repeat) openRadial();
  });
}

function setMode(mode) {
  viewport.setMode(mode);
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));
}

// ---------- Układ paneli (zmiana rozmiaru) ----------
function bindResizers() {
  const root = document.documentElement;
  const drag = (handle, cssVar, axis, sign) => {
    handle.addEventListener('pointerdown', (e) => {
      handle.setPointerCapture(e.pointerId);
      const start = axis === 'x' ? e.clientX : e.clientY;
      const cur = parseFloat(getComputedStyle(root).getPropertyValue(cssVar));
      const move = (ev) => {
        const d = (axis === 'x' ? ev.clientX : ev.clientY) - start;
        const v = Math.max(120, cur + d * sign);
        root.style.setProperty(cssVar, `${v}px`);
        viewport.resize();
      };
      const up = () => { handle.removeEventListener('pointermove', move); handle.removeEventListener('pointerup', up); };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', up);
    });
  };
  drag($('rz-left'), '--left-w', 'x', 1);
  drag($('rz-right'), '--right-w', 'x', -1);
  drag($('rz-bottom'), '--bottom-h', 'y', -1);
  $('rz-bottom').style.touchAction = 'none';
}

function bindTabs() {
  const app = document.querySelector('.app');
  app.classList.add('bottom-min');
  document.querySelectorAll('[data-tab]').forEach(btn => btn.addEventListener('click', (e) => {
    const same = btn.classList.contains('active');
    if (e.isTrusted && same && !app.classList.contains('bottom-min')) { app.classList.add('bottom-min'); viewport.resize(); return; }
    app.classList.remove('bottom-min');
    setTimeout(() => viewport.resize(), 320);
    document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('[data-tab-body]').forEach(b => b.hidden = b.dataset.tabBody !== btn.dataset.tab);
  }));
}

// ---------- Renderowanie zbiorcze ----------
// ---------- Schowek (Ctrl+C / Ctrl+V pod kursorem) ----------
let clip = null;
let lastPointer = null;
function copySelection() {
  if (!S.selection.length) return status('Zaznacz obiekty, żeby je skopiować.');
  const ids = collectWithDescendants(S.project, S.selection);
  const objs = S.project.objects.filter(o => ids.includes(o.id)).map(o => JSON.parse(JSON.stringify(o)));
  const bx = Math.min(...objs.map(o => o.position[0])), by = Math.min(...objs.map(o => o.position[1])), bz = Math.min(...objs.map(o => o.position[2]));
  objs.forEach(o => { o.position = [round(o.position[0] - bx), round(o.position[1] - by), round(o.position[2] - bz)]; });
  clip = objs;
  status(`Skopiowano ${objs.length} obiektów. Ctrl+V wstawi je pod kursorem.`);
}
function pasteAtCursor() {
  if (!clip?.length) return status('Schowek jest pusty. Najpierw zaznacz obiekty i naciśnij Ctrl+C.');
  const inside = lastPointer && viewport.canvas.getBoundingClientRect();
  const base = lastPointer && inside && lastPointer.clientX >= inside.left && lastPointer.clientX <= inside.right && lastPointer.clientY >= inside.top && lastPointer.clientY <= inside.bottom
    ? dropPoint(lastPointer) : spawnPoint();
  beginEdit('Wklejenie');
  const map = new Map(clip.map(o => [o.id, uid()]));
  const ids = [];
  for (const o of clip) {
    const c = JSON.parse(JSON.stringify(o));
    c.id = map.get(o.id);
    c.parent = o.parent && map.has(o.parent) ? map.get(o.parent) : null;
    c.position = [round(base[0] + o.position[0]), round(base[1] + o.position[1]), round(base[2] + o.position[2])];
    S.project.objects.push(c);
    ids.push(c.id);
  }
  S.selection = ids;
  changed();
  toast(`Wklejono ${ids.length} obiektów`, 'ok');
}

// ---------- Koło wyboru obiektu (przytrzymaj R, puść na wybranym) ----------
const RADIAL = ['box', 'tree', 'house', 'lamp', 'coin', 'chest', 'bench', 'fountain'];
let radialEl = null, radialOrigin = null, radialPick = -1;
function openRadial() {
  if (radialEl || !lastPointer || S.game || overlayOpen()) return;
  radialOrigin = { x: lastPointer.clientX, y: lastPointer.clientY };
  radialEl = document.createElement('div');
  radialEl.className = 'radial';
  radialEl.style.left = radialOrigin.x + 'px';
  radialEl.style.top = radialOrigin.y + 'px';
  radialEl.innerHTML = RADIAL.map((t, i) => {
    const a = (i / RADIAL.length) * Math.PI * 2 - Math.PI / 2;
    return `<div class="radial-item" style="--x:${Math.round(Math.cos(a) * 96)}px;--y:${Math.round(Math.sin(a) * 96)}px">${esc(OBJECT_TYPES[t].label)}</div>`;
  }).join('') + '<div class="radial-hub">puść R</div>';
  document.body.appendChild(radialEl);
  radialPick = -1;
}
function updateRadial(e) {
  if (!radialEl) return;
  const dx = e.clientX - radialOrigin.x, dy = e.clientY - radialOrigin.y;
  const far = Math.hypot(dx, dy) > 30;
  const n = RADIAL.length;
  const angle = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 4) % (Math.PI * 2);
  radialPick = far ? Math.round(angle / (Math.PI * 2 / n)) % n : -1;
  radialEl.querySelectorAll('.radial-item').forEach((el, i) => el.classList.toggle('on', i === radialPick));
}
function closeRadial() {
  if (!radialEl) return;
  const pick = radialPick;
  radialEl.remove();
  radialEl = null;
  if (pick >= 0 && lastPointer) addObjectAt(RADIAL[pick], dropPoint(lastPointer));
}
function bindPointerRadial() {
  window.addEventListener('pointermove', (e) => { lastPointer = { clientX: e.clientX, clientY: e.clientY }; updateRadial(e); });
  window.addEventListener('keyup', (e) => { if (e.key.toLowerCase() === 'r') closeRadial(); });
}

// Misje budowania: pasek poziomu, lista zadań i powiadomienia o zaliczeniu albo awansie.
function renderMissions() {
  const box = $('missions');
  if (!box || !S.project) return;
  const st = missionStatus(S.project, { played: S.playedOnce });
  const doneNow = new Set(st.missions.filter(m => m.done).map(m => m.id));
  if (S.missionsDone) {
    for (const m of st.missions) if (m.done && !S.missionsDone.has(m.id)) toast(`✓ Misja: ${m.title} · +${m.xp} XP`, 'ok');
  }
  if (S.levelName && S.levelName !== st.level) toast(`Nowy poziom budowniczego: ${st.level}!`, 'ok');
  S.missionsDone = doneNow;
  S.levelName = st.level;
  const pct = Math.round((st.xp / st.maxXp) * 100);
  const sub = st.next ? `Do poziomu „${esc(st.next.name)}” brakuje ${st.next.xp - st.xp} XP` : 'Najwyższy poziom osiągnięty!';
  box.innerHTML = `
    <div class="quest-hero">
      <div class="quest-level"><span class="quest-badge">${esc(st.level)}</span><span class="quest-xp">${st.xp} / ${st.maxXp} XP</span></div>
      <div class="quest-bar" title="Postęp budowania"><span style="width:${pct}%"></span></div>
      <div class="quest-sub">${sub} · misje: ${st.done}/${st.total}</div>
    </div>
    <ol class="quest-list">
      ${st.missions.map((m, i) => `
        <li class="quest${m.done ? ' done' : ''}">
          <span class="q-num">${m.done ? '✓' : i + 1}</span>
          <div class="q-body">
            <div class="q-title">${esc(m.title)} <span class="q-xp">+${m.xp} XP</span></div>
            <div class="q-text">${esc(m.text)}</div>
          </div>
        </li>`).join('')}
    </ol>
    <p class="hint quest-foot">Misje zaliczają się same, gdy zrobisz daną rzecz. Zdobyte XP to Twój poziom budowniczego.</p>`;
}

function renderAll() {
  renderGenPanel();
  renderHierarchy();
  renderInspector();
  renderRules();
  renderNextSteps();
  renderHistory();
  renderMissions();
  renderScenes();
  renderAssets();
  renderPalette();
  renderDiag(null);
}

// ---------- Tryb prosty / zaawansowany, samouczek ----------
function applyMode(mode) {
  S.mode = mode;
  localStorage.setItem(MODE_KEY, mode);
  document.body.classList.toggle('simple', mode === 'simple');
  setLabel($('btn-mode'), mode === 'simple' ? 'Tryb: Prosty' : 'Tryb: Zaawansowany');
  const active = document.querySelector('[data-tab].active');
  if (mode === 'simple' && active?.classList.contains('adv')) document.querySelector('[data-tab="assets"]').click();
  status(mode === 'simple' ? 'Tryb prosty: widzisz tylko podstawowe przyciski.' : 'Tryb zaawansowany: wszystkie panele.');
}

const TOUR_STEPS = [
  { sel: '#btn-wizard', title: 'Kreator gry', text: 'Tu zaczynasz. Odpowiadasz na pytania z obrazkami, a program układa całą grę. Szablony znajdziesz w menu „Plik”.' },
  { sel: '#hierarchy', title: 'Lista obiektów', text: 'Tu są wszystkie rzeczy w scenie. Kliknij nazwę, żeby zaznaczyć obiekt.' },
  { sel: '#viewport-wrap', title: 'Widok świata', text: 'Przeciągnij strzałkę zaznaczonego obiektu, żeby go przesunąć. Prawym przyciskiem obracasz kamerę, kółkiem przybliżasz.' },
  { sel: '#lib-grid', title: 'Biblioteka', text: 'Przeciągnij element, np. Drzewo albo Monetę, na scenę. Kliknięcie dodaje go w środku widoku.' },
  { sel: '#inspector', title: 'Inspektor', text: 'Po prawej zmieniasz zaznaczony obiekt: nazwę, pozycję i zachowania, np. „Zbieranie przedmiotu”.' },
  { sel: '[data-tab="rules"]', title: 'Zasady gry', text: 'Zakładka „Logika” ma zdania w stylu „Gdy… → Wtedy…”. Gotowe zachowania, np. „Zbieraj monety”, dodasz jednym kliknięciem.' },
  { sel: '#ai-fab', title: 'Pomocnik „Co dalej?”', text: 'Pokazuje, czego brakuje w grze, daje wskazówki i potrafi zrobić krok za Ciebie. „Później” przechodzi do następnej podpowiedzi.' },
  { sel: '#btn-play', title: 'Sprawdź grę', text: 'Kliknij ▶ Play albo naciśnij Enter. Esc zatrzymuje grę, a na dole zobaczysz wynik sesji.' }
];

function runTour() {
  startTour(TOUR_STEPS, () => localStorage.setItem(TOUR_KEY, '1'));
}

// Motyw jasny / ciemny (zapamiętywany). Scena dostaje gradient i mgłę dopasowane do motywu.
function applyTheme(light) {
  document.body.classList.toggle('light', light);
  localStorage.setItem(THEME_KEY, light ? 'light' : 'dark');
  viewport?.setTheme(!light);
  setLabel($('btn-theme'), light ? 'Motyw: jasny' : 'Motyw: ciemny');
}

// Zwijanie paneli: klasa na .app z animacją grid-template (włączana tylko na czas przejścia).
function togglePanel(which) {
  const app = document.querySelector('.app');
  app.classList.add('anim');
  const closed = app.classList.toggle(`${which}-closed`);
  document.querySelector(`[data-toggle="${which}"]`)?.setAttribute('aria-pressed', closed ? 'false' : 'true');
  setTimeout(() => app.classList.remove('anim'), 340);
}

function bindChrome() {
  $('btn-theme').onclick = () => applyTheme(!document.body.classList.contains('light'));
  $('btn-assist').onclick = () => applyAssist(!S.assist);
  $('packs').addEventListener('click', (e) => {
    const id = e.target.closest('[data-pack]')?.dataset.pack;
    if (id) spawnPack(id);
  });
  document.querySelectorAll('[data-toggle]').forEach(b => b.setAttribute('aria-pressed', 'true'));
  document.querySelector('.panel-toggles').addEventListener('click', (e) => {
    const w = e.target.closest('[data-toggle]')?.dataset.toggle;
    if (w) togglePanel(w);
  });
  // Fala po kliknięciu przycisku (ripple).
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const r = b.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const el = document.createElement('span');
    el.className = 'ripple';
    el.style.width = el.style.height = `${size}px`;
    el.style.left = `${e.clientX - r.left - size / 2}px`;
    el.style.top = `${e.clientY - r.top - size / 2}px`;
    b.appendChild(el);
    setTimeout(() => el.remove(), 600);
  });
}

function bindModeHelp() {
  $('btn-mode').onclick = () => applyMode(S.mode === 'simple' ? 'advanced' : 'simple');
  $('btn-help').onclick = runTour;
}

// ---------- Wskazówki pomocnika ----------
function assistantTip() {
  const p = S.project;
  if (!p) return '';
  const n = p.objects.length;
  if (S.selection.length === 1) {
    const o = getObject(p, S.selection[0]);
    if (o) return `Zaznaczono „${o.name}”. Klawisze: 1 przesuń, 2 obróć, 3 skaluj, Ctrl+D duplikuj, Del usuń.`;
  }
  if (S.selection.length > 1) return `Zaznaczono ${S.selection.length} obiekty. Ctrl+G grupuje je w jedną całość.`;
  if (p.generated) return 'To gra z Kreatora. Zmienisz jej parametry w zakładce „Kreator” po lewej i przebudujesz jednym kliknięciem.';
  if (n > 600) return `W scenie jest ${n} obiektów. Jeśli gra zwalnia, zmniejsz jakość w „Ustawieniach”.`;
  if (!S.playedOnce && n > 3) return 'Naciśnij Enter, żeby od razu wypróbować grę. Esc ją zatrzymuje.';
  return 'Kliknij obiekt na scenie, żeby go zaznaczyć. Przeciągnij element z „Biblioteki” na scenę, żeby go dodać.';
}

// ---------- Menu górne ----------
function bindMenus() {
  const menus = [...document.querySelectorAll('[data-menu]')];
  const closeAll = (except) => menus.forEach(m => { if (m !== except) m.classList.remove('open'); });
  menus.forEach(m => {
    m.querySelector('.menu-btn').addEventListener('click', (e) => { e.stopPropagation(); closeAll(m); m.classList.toggle('open'); });
    m.querySelector('.menu-pop').addEventListener('click', (e) => {
      const b = e.target.closest('button, label.file-btn');
      if (b && !e.target.closest('select')) setTimeout(() => m.classList.remove('open'), 60);
    });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-menu]')) closeAll(null); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(null); });
  $('btn-open-helper').onclick = () => openAssistant();
}

// ---------- Narzędzia Kreatora 1.08: poprawki z doradcy ----------
const groundAt = (x, z) => (S.project.terrain.enabled ? sampleHeight(S.project.terrain, x, z) ?? 0 : 0);
let creatorApi = null;
function applyFix(id) {
  if (id === 'undo') { undo(); return; }
  if (id === 'selftest') {
    try {
      const r = playtest(S.project);
      const txt = (r.ok ? `Bot przeszedł grę w ${Math.round(r.time || 0)} s. Da się wygrać. ` : 'Bot nie dał rady przejść gry. ') + (r.lines || []).slice(0, 3).join(' ');
      if (creatorApi && creatorApi.kaiSay) creatorApi.kaiSay(txt); else toast(txt, r.ok ? 'ok' : 'warn');
    } catch (err) { toast('Test niedostępny: ' + err.message, 'warn'); }
    return;
  }
  if (id === 'balance') {
    try {
      const r = autoBalance(S.project);
      if (!r.changes.length) { const t = `Balans wygląda dobrze: bot przechodzi grę w ${r.before.botTime} s, ${r.before.enemies} wrogów, ${r.before.coins} monet. Nic nie zmieniam.`; if (creatorApi && creatorApi.kaiSay) creatorApi.kaiSay(t); else toast(t, 'ok'); return; }
      beginEdit('Automatyczny balans'); r.apply(S.project); changed();
      const t = `Zbalansowane (bot: ${r.before.botTime} s): ${r.changes.join('; ')}. Możesz to cofnąć.`;
      if (creatorApi && creatorApi.kaiSay) creatorApi.kaiSay(t, [{ label: 'Cofnij', fix: 'undo' }]); else toast(t, 'ok');
    } catch (err) { toast('Balans niedostępny: ' + err.message, 'warn'); }
    return;
  }
  if (id === 'wizard') return openWizard({ onBuild: buildFromWizard });
  if (id === 'export') return $('btn-export-game').click();
  if (id === 'exportpwa') { try { exportPwa(S.project); toast('Pobrano pakiet PWA: index.html, manifest.json, sw.js, icon.svg. Wgraj je razem na hosting.', 'ok'); } catch (err) { log('error', 'Eksport PWA: ' + err.message); } return; }
  if (id === 'paint') return creatorApi && creatorApi.setPaint(true);
  if (id === 'advisor') return creatorApi && creatorApi.openAdvisor();
  const p = S.project, st = p.settings;
  const spawn = p.objects.find(o => o.type === 'spawn');
  const sx = spawn ? spawn.position[0] : 0, sz = spawn ? spawn.position[2] : 0;
  beginEdit('Poprawka doradcy');
  const scatter = (types, n, rmin, rmax) => {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.283, d = rmin + Math.random() * (rmax - rmin), x = sx + Math.cos(a) * d, z = sz + Math.sin(a) * d;
      const t = types[k % types.length];
      if (!OBJECT_TYPES[t]) continue;
      const sc = 0.8 + Math.random() * 0.6;
      p.objects.push(createObject(t, { name: 'Dodane', position: [Math.round(x * 10) / 10, groundAt(x, z), Math.round(z * 10) / 10], rotation: [0, Math.round(Math.random() * 360), 0], scale: [sc, sc, sc] }));
    }
  };
  const [cmd, a1, a2] = String(id).split(':');
  if (cmd === 'music' && a1) st.music = { ...st.music, style: a1, seed: Math.floor(Math.random() * 9999) };
  if (cmd === 'look' && a1) st.look = { style: a1 };
  if (cmd === 'time' && a1) st.sky = { ...st.sky, time: +a1 };
  if (cmd === 'weather' && a1) { if (a1 === 'fog') st.fog = { ...st.fog, enabled: true, density: Math.max(0.012, (st.fog?.density || 0.004) * 3) }; else st.weather = { type: a1 }; }
  if (cmd === 'add' && a1 && OBJECT_TYPES[a1]) scatter([a1], Math.min(60, +a2 || 3), 5, 38);
  if (cmd === 'multi' && a1) for (const part of String(id).slice(6).split(',')) { const [t, n] = part.split('='); if (OBJECT_TYPES[t]) scatter([t], Math.min(40, +n || 3), 6, 42); }
  if (id === 'easier') { st.game = { ...st.game, enemySpeedMul: Math.max(0.4, (st.game.enemySpeedMul || 1) * 0.8), timeMul: (st.game.timeMul || 1) * 1.25 }; if (st.lives > 0) st.lives += 1; }
  if (id === 'harder') { st.game = { ...st.game, enemySpeedMul: Math.min(2, (st.game.enemySpeedMul || 1) * 1.2), timeMul: Math.max(0.5, (st.game.timeMul || 1) * 0.85) }; }
  if (id === 'more') { scatter(['chest'], 3, 8, 45); scatter(['star'], 5, 6, 45); }
  if (id === 'music') st.music = { ...st.music, style: 'adventure', seed: Math.floor(Math.random() * 9999) };
  if (id === 'menu') st.menu = { ...st.menu, style: 'classic', title: st.menu?.title || p.name };
  if (id === 'helper') st.helper = { ...st.helper, on: true, name: st.helper?.name || 'Kai', tone: 'friendly' };
  if (id === 'loading') st.loading = { ...st.loading, style: 'bars' };
  if (id === 'look') st.look = { style: 'cinematic' };
  if (id === 'detail') scatter(['rock', 'flower', 'bush', 'stump', 'log', 'mushroom', 'tree', 'oak', 'fern'], 36, 6, 45);
  if (id === 'lamps') scatter(['lamp'], 10, 6, 30);
  if (id === 'time') { const t = p.objects.flatMap(o => o.components || []).find(c => c.type === 'timer'); if (t) t.props.limit = Math.ceil(t.props.limit * 1.3 / 5) * 5; }
  if (id === 'spawnEnemy') p.objects.forEach(o => {
    if (['guard', 'zombie', 'robot', 'skeleton', 'vampire'].includes(o.type) && Math.hypot(o.position[0] - sx, o.position[2] - sz) < 10) {
      const a = Math.atan2(o.position[2] - sz, o.position[0] - sx);
      o.position = [sx + Math.cos(a) * 16, groundAt(sx + Math.cos(a) * 16, sz + Math.sin(a) * 16), sz + Math.sin(a) * 16];
    }
  });
  changed();
}

// ---------- Tryb główny: Kreator (domyślny) albo Zaawansowane dodatki ----------
const ADDONS_KEY = 'kai-engine.addons';
function applyUiMode(addons, { silent = false } = {}) {
  S.addons = !!addons;
  document.body.classList.toggle('creator', !addons);
  const app = document.querySelector('.app');
  app.classList.toggle('right-closed', !addons);
  if (addons) { app.classList.remove('right-closed'); }
  else { app.classList.add('right-closed', 'bottom-closed'); }
  if (addons) app.classList.remove('bottom-closed');
  try { localStorage.setItem(ADDONS_KEY, addons ? '1' : '0'); } catch { /* bez zapisu */ }
  const b = $('btn-addons');
  b.textContent = addons ? '← Wróć do Kreatora' : '⚙ Zaawansowane dodatki';
  b.classList.toggle('on', addons);
  if (addons) { document.querySelector('.lp-tabs [data-lp="lib"]')?.click(); }
  else { document.querySelector('.lp-tabs [data-lp="gen"]')?.click(); }
  setTimeout(() => viewport?.resize(), 340);
  updateStartCta();
  if (!silent) assistantSay(editorLine(addons ? 'addons' : 'creator'), { minGap: 0 });
}

// ---------- Duży przycisk „Zacznij od Kreatora” na scenie ----------
let ctaHidden = false;
function showHub() { return openHub({ openWizard, onBuild: buildFromWizard, creatorApi, applyFix, hasProject: !!S.project?.generated, onGallery: playGallery }); }
function updateStartCta() {
  const el = $('start-cta');
  if (!el) return;
  el.hidden = ctaHidden || !!S.project?.generated;
}
function bindStartCta() {
  $('cta-art').innerHTML = wizardArt('collect');
  $('cta-go').onclick = () => showHub();
  $('btn-addons').onclick = () => applyUiMode(!S.addons);
  creatorApi = initCreatorTools({ S, $, getViewport: () => viewport, dropPoint, beginEdit, changed, toast, log, say: assistantSay, duplicateSelected, removeSelected, groundAt, openWizard, buildFromWizard, applyFix, openHub: showHub });
  $('cta-x').onclick = () => { ctaHidden = true; updateStartCta(); };
}

// ---------- Widoki kamery (4–6 wraca, Shift+4–6 zapisuje) ----------
function loadViews() {
  try { const v = JSON.parse(localStorage.getItem(VIEWS_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; }
}
function recallView(i) {
  const v = S.views[i];
  if (!v) return status(`Brak zapisanego widoku ${i + 4}. Naciśnij Shift+${i + 4}, żeby zapisać obecny.`);
  viewport.recallView(v);
  status(`Widok ${i + 4}`);
}
function saveView(i) {
  S.views[i] = viewport.getView();
  localStorage.setItem(VIEWS_KEY, JSON.stringify(S.views));
  status(`Zapisano widok ${i + 4}. Naciśnij ${i + 4}, żeby do niego wrócić.`);
}

// Tryb budowania: zwija prawy i dolny panel, zostaje plansza i biblioteka.
function applyBuild(on, notify = true) {
  S.build = on;
  localStorage.setItem(BUILD_KEY, on ? '1' : '0');
  const app = document.querySelector('.app');
  app.classList.add('anim');
  app.classList.toggle('build-mode', on);
  for (const w of ['right', 'bottom']) app.classList.toggle(`${w}-closed`, on);
  if (document.getElementById('set-build')) document.getElementById('set-build').checked = on;
  if (notify) status(on ? 'Tryb budowania: plansza i biblioteka. Naciśnij B, żeby wrócić.' : 'Pełny edytor.');
}

// ---------- Historia zmian, sceny, generator, zestawy, wydajność, tryb nauki ----------
const randomSeed = () => Math.floor(Math.random() * 99998) + 1;
const genSeedValue = (v) => Math.max(1, Math.min(99999, Math.floor(Number(v) || 1)));
const genSeed = () => Math.max(1, Math.min(99999, Math.floor(Number($('gen-seed').value) || 1)));
const kindLabel = (id) => PLAN_KINDS.find(k => k.id === id)?.label || GAME_KINDS.find(k => k.id === id)?.label || id;
const kindGoal = (id) => PLAN_KINDS.find(k => k.id === id)?.goal || GAME_KINDS.find(k => k.id === id)?.goal || '';

function teach(key, msg) {
  if (!S.learn) return;
  toast(`${msg ? msg + '. ' : ''}${EXPLAIN[key] || ''}`, 'info');
}

// Historia: lista nazwanych kroków. Kliknięcie cofa wszystko do wybranego kroku.
function renderHistory() {
  const box = $('history-list');
  if (!box) return;
  const labels = S.labels.slice(-S.history.past.length);
  box.innerHTML = labels.length
    ? labels.map((l, i) => `<button class="hist-item${i === labels.length - 1 ? ' current' : ''}" data-hist="${i}"><span class="hist-num">${i + 1}.</span>${esc(l)}</button>`).join('')
    : '<div class="empty">Brak zmian. Lista pojawi się po pierwszej edycji.</div>';
}

function jumpHistory(i) {
  const steps = S.labels.length - i;
  for (let k = 0; k < steps; k++) undo();
  status(`Cofnięto do kroku: ${S.labels[i] ?? 'początek'}`);
}

// Sceny (poziomy): aktywna scena trzyma dane na żywo w projekcie, pozostałe mają kopie w project.scenes.
function ensureScenes() {
  if (!Array.isArray(S.project.scenes)) { S.project.scenes = [{ name: 'Scena 1' }]; S.project.activeScene = 0; }
}
function sceneStash() {
  const cur = S.project.scenes[S.project.activeScene ?? 0];
  Object.assign(cur, { objects: S.project.objects, rules: S.project.rules, terrain: S.project.terrain });
}
function sceneLoad(i) {
  const sc = S.project.scenes[i];
  S.project.objects = sc.objects || [];
  S.project.rules = sc.rules || [];
  if (sc.terrain) S.project.terrain = sc.terrain;
  S.project.scenes[i] = { name: sc.name };
  S.project.activeScene = i;
}
function switchScene(i) {
  ensureScenes();
  if (i === S.project.activeScene || i < 0 || i >= S.project.scenes.length) return renderScenes();
  beginEdit('Zmiana sceny');
  sceneStash();
  sceneLoad(i);
  S.selection = [];
  changed();
  renderScenes();
  status(`Scena: ${S.project.scenes[i].name}`);
}
function addScene() {
  ensureScenes();
  beginEdit('Nowa scena');
  sceneStash();
  const n = S.project.scenes.length + 1;
  S.project.scenes.push({ name: `Scena ${n}`, objects: [], rules: [], terrain: createProject().terrain });
  sceneLoad(n - 1);
  S.selection = [];
  changed();
  renderScenes();
  toast(`Dodano scenę: Scena ${n}`, 'ok');
}
function deleteScene() {
  ensureScenes();
  if (S.project.scenes.length <= 1) return status('Projekt musi mieć co najmniej jedną scenę.');
  beginEdit('Usunięcie sceny');
  const idx = S.project.activeScene ?? 0;
  S.project.scenes.splice(idx, 1);
  sceneLoad(Math.min(idx, S.project.scenes.length - 1));
  S.selection = [];
  changed();
  renderScenes();
}
function renderScenes() {
  const sel = $('scene-select');
  if (!sel || !S.project) return;
  ensureScenes();
  sel.innerHTML = S.project.scenes.map((sc, i) => `<option value="${i}" ${i === (S.project.activeScene ?? 0) ? 'selected' : ''}>${esc(sc.name)}</option>`).join('');
}

// Generator: losowa gra (nowy projekt) albo dołożenie zestawu do sceny.
function fillGenerator() {
  $('gen-kind').innerHTML = PLAN_KINDS.map(k => `<option value="${k.id}" title="${esc(k.goal)}">${esc(k.label)}</option>`).join('');
  $('gen-seed').value = randomSeed();
}
// Projekt z kreatora zastępuje bieżącą scenę (po potwierdzeniu, gdy są niezapisane zmiany).
function buildFromWizard(project) {
  if (S.dirty && !confirm('Masz niezapisane zmiany. Zastąpić je grą z kreatora?')) return;
  try { snapshotVersion(S.project, 'Przed nową grą'); } catch (_) { /* opcjonalne */ }
  ensureProjectId(project);
  clearHistory();
  S.selection = [];
  applyProject(project);
  save(true);
  log('info', `Kreator: zbudowano grę "${project.name}".`);
  assistantSay(editorLine('built'), { minGap: 0, ms: 9000 });
  celebrate();
  toast(`Zbudowano: ${project.name}`, 'ok');
}

function newGeneratedGame() {
  if (S.dirty && !confirm('Masz niezapisane zmiany. Zastąpić je nową losową grą?')) return;
  const seed = genSeed(), kind = $('gen-kind').value;
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const answers = { kind, difficulty: pick(['easy', 'normal', 'hard']), length: 'medium', levels: 1, theme: pick(Object.keys(THEMES)), place: pick(Object.keys(PLACES)), time: pick(Object.keys(TIMES)), music: 'auto', extras: [] };
  const plan = buildPlan(answers, seed);
  ensureProjectId(plan.project);
  clearHistory();
  S.selection = [];
  applyProject(plan.project);
  save(true);
  $('gen-seed').value = randomSeed();
  log('info', `Wylosowano grę: ${kindLabel(kind)}, ${plan.summary.difficulty}, motyw ${plan.summary.theme}, ziarno ${seed}. Cel: ${kindGoal(kind)}`);
  plan.summary.checks.forEach(c => log(c.ok ? 'info' : 'warn', c.text));
  toast(`Wylosowano: ${kindLabel(kind)} (ziarno ${seed})`, 'ok');
  teach('generate', '');
}

// Panel „Parametry gry”: widoczny tylko dla gry z generatora. Zawiera wszystkie pytania kreatora jako listy i pola wyboru.
// Przebudowa zachowuje obiekty dodane ręcznie (generator znakuje własne obiekty `gen`).
function renderGenPanel() {
  const box = $('gen-panel');
  if (!box) return;
  const g = S.project?.generated;
  box.hidden = !g;
  if (!g) return;
  const a = g.answers;
  const open = box.querySelector('details[open]')?.dataset.sec;
  const qs = QUESTIONS.filter(q => q.id !== 'kind' && !(q.skipFor || []).includes(a.kind));
  const sections = [...new Set(qs.map(q => q.section))];
  const field = (q) => {
    if (q.type === 'text') return `<label>${q.id === 'title' ? 'Tytuł' : 'Imię pomocnika'} <input type="text" data-gp="${q.id}" maxlength="60" value="${esc(a[q.id] || '')}"></label>`;
    if (q.multi) return `<div class="gp-multi"><div class="gp-mt">${esc(q.text.replace(/\?.*$/, ''))}</div>${q.options.map(o => `<label class="gp-check"><input type="checkbox" data-gp-multi="${q.id}" value="${esc(o.id)}" ${(a[q.id] || []).includes(o.id) ? 'checked' : ''}> ${esc(o.label)}</label>`).join('')}</div>`;
    return `<label>${esc(q.text.replace(/\?.*$/, '').replace(/^Jak(i|a|ie)? /, '').slice(0, 30))} <select data-gp="${q.id}">${q.options.map(o => `<option value="${esc(o.id)}" ${String(o.id) === String(a[q.id]) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select></label>`;
  };
  const manual = S.project.objects.filter(o => !o.gen).length;
  box.innerHTML = `<div class="gp-title">Parametry gry: ${esc(kindLabel(a.kind))}</div>
    ${sections.map(sec => `<details data-sec="${esc(sec)}" ${open === sec ? 'open' : ''}><summary>${esc(sec)}</summary>${qs.filter(q => q.section === sec).map(field).join('')}</details>`).join('')}
    <label>Ziarno <input type="number" min="1" max="99999" data-gp="seed" value="${g.seed}"></label>
    <div class="gp-btns"><button id="gp-rebuild" class="small primary" title="Układa grę od nowa z tymi parametrami">Przebuduj grę</button><button id="gp-wizard" class="small" title="Otwórz kreator z obecnymi odpowiedziami">Otwórz w kreatorze</button></div>
    <div class="hint">Twoje obiekty (${manual}) zostają. Generator wymienia tylko to, co sam postawił.</div>`;
}
function readPanelAnswers() {
  const answers = {};
  document.querySelectorAll('#gen-panel [data-gp]').forEach(el => {
    const k = el.dataset.gp;
    if (k === 'seed') return;
    const q = QUESTIONS.find(x => x.id === k);
    const raw = el.value;
    answers[k] = q?.options?.length && typeof q.options[0].id === 'number' ? Number(raw) : raw;
  });
  const multi = {};
  document.querySelectorAll('#gen-panel [data-gp-multi]').forEach(el => {
    (multi[el.dataset.gpMulti] = multi[el.dataset.gpMulti] || []);
    if (el.checked) multi[el.dataset.gpMulti].push(el.value);
  });
  return { ...answers, ...multi };
}
function rebuildFromPanel() {
  const g = S.project?.generated;
  if (!g) return;
  const answers = readPanelAnswers();
  const seed = Math.max(1, Math.min(99999, Math.floor(Number(document.querySelector('#gen-panel [data-gp="seed"]').value)) || 1));
  const plan = rebuildPlan(S.project, { answers, seed });
  if (!plan) return;
  clearHistory();
  S.selection = [];
  applyProject(plan.project);
  save(true);
  log('info', `Przebudowano grę (${plan.summary.difficulty}, ${plan.summary.theme}, ziarno ${seed}); zachowano obiektów: ${plan.summary.kept}.`);
  toast(`Przebudowano grę. Zachowano obiektów: ${plan.summary.kept}`, 'ok');
}

function addKit(kind, seed = genSeed()) {
  if (!GAME_KINDS.some(k => k.id === kind)) return toast('Ten rodzaj gry składa się w całości przez Kreator gry (nie jako dodatek do sceny).', 'warn');
  const pos = spawnPoint();
  beginEdit('Dodanie zestawu');
  const n = addGameKit(S.project, kind, seed, [pos[0], pos[2]]);
  S.selection = [];
  changed();
  log('info', `Dodano zestaw: ${kindLabel(kind)} (${n} obiektów).`);
  toast(`Dodano zestaw: ${kindLabel(kind)}`, 'ok');
}

// Własne zestawy: zapisane zaznaczenie trafia do localStorage i można je wstawić ponownie.
function loadLib() {
  try { return JSON.parse(localStorage.getItem(LIB_KEY) || '[]'); } catch (_) { return []; }
}
function renderMyLib() {
  const list = loadLib();
  $('mylib-list').innerHTML = list.length
    ? list.map((z, i) => `<button class="mylib-chip" data-lib-i="${i}" title="Wstaw zestaw w środku widoku">${esc(z.name)} (${z.objects.length})</button><button class="small danger" data-lib-del="${i}" title="Usuń zestaw">×</button>`).join('')
    : '<span class="hint">brak – zaznacz obiekty i kliknij „Zapisz zaznaczenie”</span>';
}
function saveSelectionToLib() {
  if (!S.selection.length) return status('Zaznacz obiekty, które mają trafić do zestawu.');
  const name = prompt('Nazwa zestawu:', `Mój zestaw ${loadLib().length + 1}`);
  if (!name || !name.trim()) return;
  const ids = collectWithDescendants(S.project, S.selection);
  const objs = S.project.objects.filter(o => ids.includes(o.id)).map(o => JSON.parse(JSON.stringify(o)));
  if (!objs.length) return;
  const bx = Math.min(...objs.map(o => o.position[0])), by = Math.min(...objs.map(o => o.position[1])), bz = Math.min(...objs.map(o => o.position[2]));
  objs.forEach(o => { o.position = [round(o.position[0] - bx), round(o.position[1] - by), round(o.position[2] - bz)]; });
  const list = loadLib();
  list.push({ id: uid('L'), name: name.trim().slice(0, 40), objects: objs, createdAt: new Date().toISOString() });
  try { localStorage.setItem(LIB_KEY, JSON.stringify(list)); } catch (_) { return log('error', 'Nie udało się zapisać zestawu (brak miejsca w przeglądarce).'); }
  renderMyLib();
  toast(`Zapisano zestaw: ${name.trim()}`, 'ok');
}
function insertLibSet(i) {
  const z = loadLib()[i];
  if (!z) return;
  const base = spawnPoint();
  beginEdit('Wstawienie zestawu');
  const map = new Map(z.objects.map(o => [o.id, uid()]));
  const ids = [];
  for (const o of z.objects) {
    const c = JSON.parse(JSON.stringify(o));
    c.id = map.get(o.id);
    c.parent = o.parent && map.has(o.parent) ? map.get(o.parent) : null;
    c.position = [round(base[0] + o.position[0]), round(base[1] + o.position[1]), round(base[2] + o.position[2])];
    S.project.objects.push(c);
    ids.push(c.id);
  }
  S.selection = ids;
  changed();
  toast(`Wstawiono zestaw: ${z.name}`, 'ok');
}

// Test wydajności przed eksportem: liczy obiekty, trójkąty i wywołania rysowania.
function runPerf() {
  let tris = 0, calls = 0;
  viewport.world?.root.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    const idx = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count;
    tris += (idx / 3) * (o.isInstancedMesh ? o.count : 1);
    calls += 1;
  });
  const fps = viewport.frameStats?.fps ?? null;
  const objects = S.project.objects.length;
  const advice = perfAdvice({ objects, triangles: Math.round(tris), fps });
  $('perf-out').innerHTML = `<div>Obiekty: <b>${objects}</b></div>
    <div>Trójkąty (szacunek): <b>${Math.round(tris).toLocaleString('pl-PL')}</b></div>
    <div>Wywołania rysowania (szacunek): <b>${calls}</b></div>
    <div>FPS edytora: <b>${fps ?? '–'}</b></div>
    ${advice.map(a => `<div>• ${esc(a)}</div>`).join('')}`;
  log('info', `Test wydajności: ${advice[0]}`);
  toast(advice[0], advice[0].startsWith('Wszystko') ? 'ok' : 'warn');
}

function bindGenerator() {
  fillGenerator();
  $('gen-new').onclick = newGeneratedGame;
  $('gen-add').onclick = () => addKit($('gen-kind').value);
  $('gen-wizard').onclick = () => openWizard({ onBuild: buildFromWizard });
  $('btn-wizard').onclick = () => openWizard({ onBuild: buildFromWizard });
  $('gen-hero-art').innerHTML = wizardArt('parkour');
  $('gen-panel').addEventListener('click', (e) => { if (e.target.id === 'gp-rebuild') rebuildFromPanel(); if (e.target.id === 'gp-wizard') openWizard({ onBuild: buildFromWizard, initial: S.project.generated.answers, seed: S.project.generated.seed }); });
  $('lib-save').onclick = saveSelectionToLib;
  $('mylib-list').addEventListener('click', (e) => {
    const i = e.target.closest('[data-lib-i]')?.dataset.libI;
    const d = e.target.closest('[data-lib-del]')?.dataset.libDel;
    if (i !== undefined) insertLibSet(Number(i));
    if (d !== undefined) { const list = loadLib(); list.splice(Number(d), 1); localStorage.setItem(LIB_KEY, JSON.stringify(list)); renderMyLib(); }
  });
  $('history-list').addEventListener('click', (e) => {
    const i = e.target.closest('[data-hist]')?.dataset.hist;
    if (i !== undefined) jumpHistory(Number(i));
  });
  $('scene-select').onchange = (e) => switchScene(Number(e.target.value));
  $('scene-add').onclick = addScene;
  $('scene-del').onclick = deleteScene;
  $('perf-run').onclick = runPerf;
  if (viewport) viewport.flySpeed = S.flySpeed;
  $('set-speed').value = String(S.flySpeed);
  $('set-speed').oninput = () => {
    S.flySpeed = Number($('set-speed').value) || 1;
    viewport.flySpeed = S.flySpeed;
    localStorage.setItem(FLY_KEY, String(S.flySpeed));
  };
  $('set-music-style').innerHTML = MUSIC_STYLES.map(m => `<option value="${m.id}">${esc(m.label)}</option>`).join('');
  const setMusic = (patch, label) => {
    beginEdit('Muzyka');
    Object.assign(S.project.settings.music, patch);
    changed({ rebuild: false });
    if (label) status(label);
  };
  $('set-music-style').onchange = () => {
    const st = MUSIC_STYLES.find(m => m.id === $('set-music-style').value);
    setMusic({ style: st.id }, `Muzyka generowana: ${st.label}. Działa podczas testu gry.`);
  };
  $('set-music-seed').onchange = () => setMusic({ seed: genSeedValue($('set-music-seed').value) }, 'Zmieniono melodię.');
  $('set-music-roll').onclick = () => {
    const v = randomSeed();
    $('set-music-seed').value = v;
    setMusic({ seed: v }, `Nowa melodia (ziarno ${v}).`);
  };
  document.querySelectorAll('[data-lp]').forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.lp;
    document.querySelectorAll('[data-lp]').forEach(x => x.classList.toggle('on', x === b));
    document.querySelectorAll('[data-lps]').forEach(x => x.classList.toggle('on', x.dataset.lps === id));
  }));
  $('set-sky').oninput = () => {
    const t = Number($('set-sky').value);
    $('sky-clock').textContent = skyClock(t);
    viewport.setSky(t);
  };
  $('set-sky').onchange = () => {
    beginEdit('Pora dnia');
    S.project.settings.sky.time = Number($('set-sky').value);
    markDirty();
  };
  $('btn-pretty').onclick = () => {
    beginEdit('Ładna grafika');
    const s = S.project.settings;
    s.quality = 'ultra';
    s.fog = { ...s.fog, enabled: true, density: 0.004 };
    s.sky = { ...s.sky, time: 0.72 };
    S.sessionQuality = null;
    markDirty();
    fillSettings();
    scheduleRebuild();
    status('Ładna grafika: Ultra, łagodna mgła i zachód słońca. Na słabszej karcie wybierz Wysoka.');
  };
  $('set-build').checked = S.build;
  $('set-build').onchange = () => applyBuild($('set-build').checked);
  $('play-speed').onchange = () => { if (S.game) S.game.setTimeScale(Number($('play-speed').value)); };
  applyBuild(S.build, false);
  $('set-snap').checked = S.snapGround;
  $('set-snap').onchange = () => {
    S.snapGround = $('set-snap').checked;
    localStorage.setItem(SNAP_KEY, S.snapGround ? '1' : '0');
    status(S.snapGround ? 'Przyciąganie do ziemi włączone.' : 'Przyciąganie do ziemi wyłączone.');
  };
  $('set-learn').checked = S.learn;
  $('set-learn').onchange = () => {
    S.learn = $('set-learn').checked;
    localStorage.setItem(LEARN_KEY, S.learn ? '1' : '0');
    status(S.learn ? 'Tryb nauki włączony: po czynnościach pojawią się wyjaśnienia.' : 'Tryb nauki wyłączony.');
  };
  renderMyLib();
}

// Play: kopia projektu startuje za sekwencją ładowania z prawdziwymi liczbami.
function play() {
  if (S.game) { if (S.game.isPaused) S.game.resume(); return; }
  save(true);
  const container = $('play-view');
  document.body.classList.add('is-playing');
  container.hidden = false;
  container.classList.remove('leaving');
  const snapshot = JSON.parse(JSON.stringify(S.project));
  const quality = S.sessionQuality || S.project.settings.quality;
  S.fpsSamples = [];
  S.lastStats = null;
  S.playedOnce = true;
  try {
    S.game = createGame({
      project: snapshot,
      container,
      quality,
      autoResume: !!S.qResume,
      onLog: (level, msg) => log(level, msg),
      onStats: (st) => { S.lastStats = st; renderDiag(st); judgeQuality(st.fps); },
      onEvent: (name, data) => { if (name === 'win') { status(`Wygrana! ${data.score} pkt`); assistantSay(editorLine('win'), { minGap: 0 }); } },
      onExit: () => stop(),
      onRestart: () => { stop(); play(); }
    });
    S.qResume = false;
    $('btn-pause').disabled = true;
    $('btn-stop').disabled = false;
    $('btn-play').disabled = true;
    $('play-speed').hidden = false;
    $('play-speed').value = '1';
    status('Ładowanie gry… Esc zatrzymuje');
    assistantSay(editorLine('play'), { minGap: 20000 });
    const lines = bootLines(snapshot, { qualityLabel: QUALITY[quality].label });
    const ownLoading = (snapshot.settings.loading?.style || 'engine') !== 'engine';
    if (ownLoading) { S.game.start(); $('btn-pause').disabled = false; status('Tryb gry · Esc zatrzymuje'); renderNextSteps(); teach('play', ''); return; }
    S.boot = runBoot(container, lines, () => {
      S.boot = null;
      if (!S.game) return;
      S.game.start();
      $('btn-pause').disabled = false;
      status('Tryb gry · Esc zatrzymuje');
      renderNextSteps();
    });
    teach('play', '');
  } catch (err) {
    log('error', `Nie udało się uruchomić gry: ${err.message}`);
    container.hidden = true;
    document.body.classList.remove('is-playing');
    S.game = null;
  }
}

// ---------- Start ----------
function init() {
  viewport = new Viewport($('viewport'), {
    onSelect: (ids) => { S.selection = ids; renderHierarchy(); renderInspector(); },
    onGizmoStart: () => { beginEdit(); },
    onGizmoChange: () => {
      const id = S.selection[0];
      if (!id) return;
      const e = viewport.world?.entries.get(id);
      if (e && S.snapGround && S.project.terrain.enabled && viewport.transform.mode === 'translate') {
        const b = boxOf(e.obj);
        const gy = sampleHeight(S.project.terrain, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2);
        e.obj.position.y = snapY(gy, e.obj.position.y, b.minY);
      }
      syncFromScene(id);
      renderInspector();
    },
    onGizmoEnd: () => { if (S.selection[0]) syncFromScene(S.selection[0]); markDirty(); },
    onBrush: (p) => terrainBrush(p),
    onStrokeStart: () => { beginEdit(); S.strokeOpen = true; },
    onStrokeEnd: () => { S.strokeOpen = false; markDirty(); },
    onError: (m) => log('error', m)
  });
  viewport.setSnap(true, 1);

  // Listy wyboru: typy obiektów pogrupowane i szablony.
  const groups = {};
  for (const [k, v] of Object.entries(OBJECT_TYPES)) (groups[v.group] ||= []).push(`<option value="${k}">${esc(v.label)}</option>`);
  $('add-type').innerHTML = Object.entries(groups).map(([g, opts]) => `<optgroup label="${esc(g)}">${opts.join('')}</optgroup>`).join('');
  $('template-select').innerHTML = TEMPLATES.map(t => `<option value="${t.id}">${esc(t.name)}</option>`).join('');

  $('view-buttons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    viewport.setView(b.dataset.view);
    document.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === b));
  });
  $('tool-buttons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tool]');
    if (!b) return;
    viewport.setTool(b.dataset.tool);
    document.querySelectorAll('[data-tool]').forEach(x => x.classList.toggle('active', x === b));
    if (b.dataset.tool === 'terrain') document.querySelector('[data-tab="terrain"]').click();
    status(b.dataset.tool === 'terrain' ? 'Narzędzie terenu: LPM maluje/rzeźbi' : 'Zaznaczanie');
  });
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('btn-undo').onclick = undo;
  $('btn-redo').onclick = redo;
  $('btn-save').onclick = () => save();
  $('btn-play').onclick = play;
  $('btn-pause').onclick = pauseToggle;
  $('btn-stop').onclick = stop;
  $('btn-add').onclick = () => addObject($('add-type').value);
  $('btn-del').onclick = removeSelected;
  $('btn-dup').onclick = duplicateSelected;
  $('btn-group').onclick = groupSelected;
  $('btn-new').onclick = () => newProject(null);
  $('btn-new-template').onclick = () => {
    const id = $('template-select').value;
    newProject(TEMPLATES.find(t => t.id === id) || null);
  };
  $('open-select').onchange = (e) => openProject(e.target.value);
  $('btn-export-json').onclick = () => exportProjectJson(S.project);
  $('btn-export-game').onclick = doExportGame;
  $('import-json').onchange = async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const p = normalizeProject(JSON.parse(await readFileAsText(f)));
      clearHistory();
      S.selection = [];
      applyProject(p);
      markDirty();
      log('info', `Zaimportowano projekt „${p.name}”.`);
    } catch (err) { log('error', `Import: ${err.message}`); }
    e.target.value = '';
  };
  $('asset-input').onchange = (e) => { importAssets([...e.target.files]).catch(err => log('error', err.message)); e.target.value = ''; };
  $('assets-list').addEventListener('click', (e) => {
    const id = e.target.dataset.assetDel;
    if (!id) return;
    beginEdit();
    S.project.assets = S.project.assets.filter(a => a.id !== id);
    if (S.project.settings.music.assetId === id) S.project.settings.music.assetId = null;
    S.project.objects.forEach(o => { if (o.assetId === id) o.assetId = null; if (o.textureAssetId === id) o.textureAssetId = null; });
    changed({ rebuild: true });
    renderAssets();
    fillSettings();
  });
  $('console-clear').onclick = () => { $('console-body').innerHTML = ''; S.errors = 0; $('diag-errors').textContent = 0; };
  $('project-name').value = '';
  $('brush-radius').value = 12;
  viewport.brushRadius = 12;
  $('brush-mode').value = 'raise';
  $('terrain-type').value = 'mountains';

  bindHierarchy();
  bindInspector();
  bindSettings();
  bindTerrain();
  bindRules();
  bindKeys();
  bindResizers();
  bindTabs();
  bindLibrary();
  bindModeHelp();
  bindChrome();
  bindMenus();
  bindStartCta();
  renderPacks();
  bindGenerator();
  bindPointerRadial();
  setLabel($('btn-assist'), S.assist ? 'Ułatwienia: wł.' : 'Ułatwienia: wył.');
  initAssistant({
    askOnLoad: S.assist,
    advise: (skip) => assistantAdvice(S.project, { played: S.playedOnce, skip }),
    checklist: () => (S.project ? projectChecklist(S.project, { played: S.playedOnce }) : []),
    tip: () => assistantTip(),
    run: (a) => runAdvice(a)
  });
  decorateButtons();
  applyTheme(localStorage.getItem(THEME_KEY) === 'light');
  refreshSavedList();

  // Start: ostatnio edytowany projekt albo szablon "Małe miasto".
  const last = listProjects()[0];
  const firstRun = !localStorage.getItem(WELCOME_KEY) && !last;
  let project = null;
  if (last) { try { project = loadProject(last.id); } catch (_) { project = null; } }
  if (!project) project = TEMPLATES[1].make();
  ensureProjectId(project);
  applyProject(project);
  S.dirty = false;
  applyUiMode(localStorage.getItem(ADDONS_KEY) === '1', { silent: true });
  applyMode(S.mode);
  document.querySelector('[data-tool="select"]').classList.add('active');
  setMode('translate');
  document.querySelector('[data-view="persp"]').classList.add('active');
  $('engine-title').textContent = `${ENGINE_NAME} ${ENGINE_VERSION}`;
  log('info', `${ENGINE_NAME} ${ENGINE_VERSION} uruchomiony. Jakość: ${QUALITY[project.settings.quality].label}.`);

  // Intro przy każdym starcie (pominąć można kliknięciem albo Enter). Potem ekran startowy przy pierwszym uruchomieniu.
  playIntro(() => {
    let phone = false; try { phone = isPhone() && !sessionStorage.getItem('kai-phone-edit'); } catch (_) { /* ok */ }
    if (phone) { openPhoneHome(); return; }
    if (!firstRun) return;
    localStorage.setItem(WELCOME_KEY, '1');
    showWelcome(TEMPLATES, (id) => {
      if (id === '__wizard__') { openWizard({ onBuild: buildFromWizard }); return; }
      if (id !== undefined) newProject(id === null ? null : TEMPLATES.find(t => t.id === id) || null);
      if (!localStorage.getItem(TOUR_KEY)) runTour();
    });
  });

  bindFeat23();
  // Autozapis co 4 s, jeśli są zmiany.
  setInterval(() => { if (S.dirty && !S.game) save(true); }, 4000);
  setInterval(() => { if (!S.game) renderDiag(null); }, 500);
  window.addEventListener('beforeunload', (e) => { if (S.dirty) { save(true); e.preventDefault(); e.returnValue = ''; } });
}

init();
