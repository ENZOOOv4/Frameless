import { AppSettings, PhotoProject } from '../types/photo';
import { createSampleProjects } from '../data/presets';

const DB_NAME = 'frameback_local_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const SETTINGS_KEY = 'frameback_settings_v1';
const SEEDED_KEY = 'frameback_seeded_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  defaultFacing: 'environment',
  mirrorFrontSelfie: true,
  defaultGrid: 'thirds',
  defaultTimer: 0,
  screenFlashEnabled: true,
  cameraResolution: '1080p',
  defaultTemplate: 'pip-top-left',
  exportFormat: 'image/jpeg',
  exportQuality: 0.92,
  exportResolution: '1080p',
  preserveOriginals: true,
  locationEnabled: false, // Privacy-first: OFF by default
  autoStampDate: true,
  autoStampLocation: true,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const store = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadProjects(): Promise<PhotoProject[]> {
  try {
    const db = await openDatabase();
    const existing = await new Promise<PhotoProject[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readonly');
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as PhotoProject[]) || []);
      req.onerror = () => reject(req.error);
    });

    if (existing.length === 0 && !localStorage.getItem(SEEDED_KEY)) {
      const samples = createSampleProjects();
      await Promise.all(samples.map((p) => saveProject(p)));
      localStorage.setItem(SEEDED_KEY, '1');
      return samples.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return existing.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return createSampleProjects();
  }
}

export async function saveProject(project: PhotoProject): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      store.put(project);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not persist project locally:', err);
  }
}

export async function deleteProject(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch (err) {
    console.warn('Could not delete project locally:', err);
  }
}

export async function clearAllProjects(reseed = true): Promise<PhotoProject[]> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      tx.objectStore(STORE_PROJECTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  if (reseed) {
    const samples = createSampleProjects();
    await Promise.all(samples.map((p) => saveProject(p)));
    localStorage.setItem(SEEDED_KEY, '1');
    return samples;
  }
  localStorage.setItem(SEEDED_KEY, '1');
  return [];
}

export async function restoreSampleProjects(): Promise<PhotoProject[]> {
  const samples = createSampleProjects();
  await Promise.all(samples.map((p) => saveProject(p)));
  return loadProjects();
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export async function estimateStorageUsage(projects: PhotoProject[]): Promise<{
  bytes: number;
  label: string;
}> {
  const approx = projects.reduce((sum, p) => {
    return (
      sum +
      (p.rearImage?.length || 0) +
      (p.frontImage?.length || 0) +
      (p.rearOriginal?.length || 0) +
      (p.frontOriginal?.length || 0) +
      (p.thumbnail?.length || 0) +
      1024
    );
  }, 0);

  let bytes = approx;
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (est.usage && est.usage > 0) {
        bytes = Math.max(est.usage, approx * 0.75);
      }
    } catch {
      // fallback to approximate
    }
  }

  if (bytes < 1024) return { bytes, label: `${bytes} B` };
  if (bytes < 1024 * 1024) return { bytes, label: `${(bytes / 1024).toFixed(1)} KB` };
  return { bytes, label: `${(bytes / (1024 * 1024)).toFixed(2)} MB` };
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}
