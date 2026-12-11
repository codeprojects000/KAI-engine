// Zapis lokalny (localStorage): lista projektów, automatyczny zapis, import i eksport JSON.
import { normalizeProject, touchProject, uid } from '../shared/project.js';

const INDEX_KEY = 'kai-engine.index';
const PROJECT_PREFIX = 'kai-engine.project.';

function readIndex() {
  try { return JSON.parse(localStorage.getItem(INDEX_KEY) || '[]'); } catch (_) { return []; }
}
function writeIndex(list) {
  localStorage.setItem(INDEX_KEY, JSON.stringify(list));
}

export function listProjects() {
  return readIndex().sort((a, b) => (b.updated || '').localeCompare(a.updated || ''));
}

export function ensureProjectId(project) {
  if (!project.projectId) project.projectId = uid('p');
  return project.projectId;
}

// Zwraca null przy sukcesie, albo komunikat błędu.
export function saveProject(project) {
  const id = ensureProjectId(project);
  touchProject(project);
  try {
    localStorage.setItem(PROJECT_PREFIX + id, JSON.stringify(project));
    const index = readIndex().filter(p => p.id !== id);
    index.push({ id, name: project.name, updated: project.updated });
    writeIndex(index);
    return null;
  } catch (err) {
    return `Nie udało się zapisać lokalnie (${err.name}). Projekt może być zbyt duży – usuń zasoby audio lub użyj eksportu JSON.`;
  }
}

export function loadProject(id) {
  const raw = localStorage.getItem(PROJECT_PREFIX + id);
  if (!raw) throw new Error('Brak zapisanego projektu o tym identyfikatorze.');
  return normalizeProject(JSON.parse(raw));
}

export function deleteProject(id) {
  localStorage.removeItem(PROJECT_PREFIX + id);
  writeIndex(readIndex().filter(p => p.id !== id));
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function safeFilename(name) {
  return (name || 'projekt').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().replace(/\s+/g, '_') || 'projekt';
}

export function exportProjectJson(project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
  downloadBlob(blob, `${safeFilename(project.name)}.kai.json`);
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsText(file);
  });
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}
