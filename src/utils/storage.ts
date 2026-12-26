import {
  AppSettings,
  ColorPresetId,
  CompositionTemplateId,
  ExportFormat,
  GridOverlayType,
  PhotoProject,
  ThemeMode,
} from '../types/photo';
import {
  COMPOSITION_TEMPLATES,
  createSampleProjects,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  DEFAULT_TRANSFORM,
} from '../data/presets';

const DB_NAME = 'frameback_local_db';
const DB_VERSION = 1;
const STORE_PROJECTS = 'projects';
const SETTINGS_KEY = 'frameback_settings_v1';
const SEEDED_KEY = 'frameback_seeded_v1';

const VALID_PRESETS = new Set<ColorPresetId>([
  'teal-orange',
  'moody-dark',
  'golden-hour',
  'vintage-film',
  'clean-natural',
  'arctic-blue',
]);

const VALID_TEMPLATES = new Set<CompositionTemplateId>(
  COMPOSITION_TEMPLATES.map((t) => t.id)
);

const LEGACY_PRESET_MAP: Record<string, ColorPresetId> = {
  natural: 'clean-natural',
  'warm-film': 'vintage-film',
  'fuji-cool': 'arctic-blue',
  monochrome: 'moody-dark',
  'cinema-fade': 'vintage-film',
  'noir-contrast': 'moody-dark',
  vivid: 'teal-orange',
};

function finiteOr(val: unknown, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function normalizeProject(raw: PhotoProject): PhotoProject {
  const rawAdj = raw.adjustments ?? ({} as Partial<PhotoProject['adjustments']>);
  const rawPreset = String(rawAdj.preset ?? 'clean-natural');
  const preset: ColorPresetId = VALID_PRESETS.has(rawPreset as ColorPresetId)
    ? (rawPreset as ColorPresetId)
    : LEGACY_PRESET_MAP[rawPreset] ?? 'clean-natural';

  const rawFrame = raw.frame ?? ({} as Partial<PhotoProject['frame']>);
  const rawRearT = raw.rearTransform ?? ({} as Partial<PhotoProject['rearTransform']>);
  const rawFrontT = raw.frontTransform ?? ({} as Partial<PhotoProject['frontTransform']>);

  const nowIso = new Date().toISOString();
  const createdAt =
    raw.createdAt && !Number.isNaN(Date.parse(raw.createdAt)) ? raw.createdAt : nowIso;
  const updatedAt =
    raw.updatedAt && !Number.isNaN(Date.parse(raw.updatedAt)) ? raw.updatedAt : createdAt;

  const templateId: CompositionTemplateId = VALID_TEMPLATES.has(raw.templateId)
    ? raw.templateId
    : 'pip-top-left';

  return {
    ...raw,
    id: String(raw.id || `proj-${Date.now()}`),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Context Moment',
    templateId,
    createdAt,
    updatedAt,
    rearTransform: {
      x: clamp(finiteOr(rawRearT.x, DEFAULT_TRANSFORM.x), -0.5, 0.5),
      y: clamp(finiteOr(rawRearT.y, DEFAULT_TRANSFORM.y), -0.5, 0.5),
      scale: clamp(finiteOr(rawRearT.scale, DEFAULT_TRANSFORM.scale), 0.6, 3.0),
      rotation: clamp(finiteOr(rawRearT.rotation, DEFAULT_TRANSFORM.rotation), -180, 180),
      flipX: Boolean(rawRearT.flipX),
      flipY: Boolean(rawRearT.flipY),
    },
    frontTransform: {
      x: clamp(finiteOr(rawFrontT.x, DEFAULT_TRANSFORM.x), -0.5, 0.5),
      y: clamp(finiteOr(rawFrontT.y, DEFAULT_TRANSFORM.y), -0.5, 0.5),
      scale: clamp(finiteOr(rawFrontT.scale, DEFAULT_TRANSFORM.scale), 0.6, 3.0),
      rotation: clamp(finiteOr(rawFrontT.rotation, DEFAULT_TRANSFORM.rotation), -180, 180),
      flipX: Boolean(rawFrontT.flipX),
      flipY: Boolean(rawFrontT.flipY),
    },
    adjustments: {
      exposure: clamp(finiteOr(rawAdj.exposure, DEFAULT_ADJUSTMENTS.exposure), -100, 100),
      brightness: clamp(finiteOr(rawAdj.brightness, DEFAULT_ADJUSTMENTS.brightness), -100, 100),
      contrast: clamp(finiteOr(rawAdj.contrast, DEFAULT_ADJUSTMENTS.contrast), -100, 100),
      highlights: clamp(finiteOr(rawAdj.highlights, DEFAULT_ADJUSTMENTS.highlights), -100, 100),
      shadows: clamp(finiteOr(rawAdj.shadows, DEFAULT_ADJUSTMENTS.shadows), -100, 100),
      saturation: clamp(finiteOr(rawAdj.saturation, DEFAULT_ADJUSTMENTS.saturation), -100, 100),
      temperature: clamp(finiteOr(rawAdj.temperature, DEFAULT_ADJUSTMENTS.temperature), -100, 100),
      tint: clamp(finiteOr(rawAdj.tint, DEFAULT_ADJUSTMENTS.tint), -100, 100),
      sharpness: clamp(finiteOr(rawAdj.sharpness, DEFAULT_ADJUSTMENTS.sharpness), 0, 100),
      blur: clamp(finiteOr(rawAdj.blur, DEFAULT_ADJUSTMENTS.blur), 0, 20),
      grain: clamp(finiteOr(rawAdj.grain, DEFAULT_ADJUSTMENTS.grain), 0, 100),
      preset,
      presetIntensity: clamp(finiteOr(rawAdj.presetIntensity, DEFAULT_ADJUSTMENTS.presetIntensity), 0, 100),
    },
    frame: {
      ...DEFAULT_FRAME,
      ...rawFrame,
      thickness: clamp(finiteOr(rawFrame.thickness, DEFAULT_FRAME.thickness), 0, 64),
      radius: clamp(finiteOr(rawFrame.radius, DEFAULT_FRAME.radius), 0, 64),
      bgBlur: clamp(finiteOr(rawFrame.bgBlur, DEFAULT_FRAME.bgBlur), 0, 32),
      pipSize: clamp(finiteOr(rawFrame.pipSize, DEFAULT_FRAME.pipSize), 0.18, 0.65),
      pipX: clamp(finiteOr(rawFrame.pipX, DEFAULT_FRAME.pipX), 0.08, 0.92),
      pipY: clamp(finiteOr(rawFrame.pipY, DEFAULT_FRAME.pipY), 0.08, 0.92),
    },
    textOverlays: Array.isArray(raw.textOverlays) ? raw.textOverlays : [],
  };
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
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
  locationEnabled: false,
  autoStampDate: true,
  autoStampLocation: true,
};

// Singleton IndexedDB connection to prevent connection leaks & versionchange locks
let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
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
    req.onblocked = () => {
      dbPromise = null;
      reject(new Error('Database upgrade blocked by another open tab.'));
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        try {
          db.close();
        } catch {
          // ignore
        }
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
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

    if (existing.length === 0 && !safeGetLocalStorage(SEEDED_KEY)) {
      const samples = createSampleProjects();
      await Promise.all(samples.map((p) => saveProject(p)));
      safeSetLocalStorage(SEEDED_KEY, '1');
      return samples.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }

    return existing
      .map(normalizeProject)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return createSampleProjects();
  }
}

export async function saveProject(project: PhotoProject): Promise<void> {
  try {
    const db = await openDatabase();
    const normalized = normalizeProject(project);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, 'readwrite');
      const store = tx.objectStore(STORE_PROJECTS);
      store.put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
  } catch {
    // Gracefully degrade when storage quota is reached or blocked in private mode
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
  } catch {
    // ignore storage errors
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
    safeSetLocalStorage(SEEDED_KEY, '1');
    return samples;
  }
  safeSetLocalStorage(SEEDED_KEY, '1');
  return [];
}

export async function restoreSampleProjects(): Promise<PhotoProject[]> {
  const samples = createSampleProjects();
  await Promise.all(samples.map((p) => saveProject(p)));
  return loadProjects();
}

function safeGetLocalStorage(key: string): string | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetLocalStorage(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore quota / sandboxed storage errors
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = safeGetLocalStorage(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_SETTINGS;
    }
    const obj = parsed as Partial<AppSettings>;
    const validThemes: ThemeMode[] = ['system', 'light', 'dark'];
    const validGrids: GridOverlayType[] = ['off', 'thirds', 'crosshair', 'golden'];
    const validTimers: (0 | 3 | 5 | 10)[] = [0, 3, 5, 10];
    const validFormats: ExportFormat[] = ['image/jpeg', 'image/png'];
    const validCamRes: ('720p' | '1080p' | 'max')[] = ['720p', '1080p', 'max'];
    const validExpRes: ('1080p' | '1440p' | 'max')[] = ['1080p', '1440p', 'max'];

    return {
      theme: validThemes.includes(obj.theme as ThemeMode)
        ? (obj.theme as ThemeMode)
        : DEFAULT_SETTINGS.theme,
      defaultFacing: obj.defaultFacing === 'user' ? 'user' : 'environment',
      mirrorFrontSelfie:
        typeof obj.mirrorFrontSelfie === 'boolean'
          ? obj.mirrorFrontSelfie
          : DEFAULT_SETTINGS.mirrorFrontSelfie,
      defaultGrid: validGrids.includes(obj.defaultGrid as GridOverlayType)
        ? (obj.defaultGrid as GridOverlayType)
        : DEFAULT_SETTINGS.defaultGrid,
      defaultTimer: validTimers.includes(obj.defaultTimer as 0 | 3 | 5 | 10)
        ? (obj.defaultTimer as 0 | 3 | 5 | 10)
        : DEFAULT_SETTINGS.defaultTimer,
      screenFlashEnabled:
        typeof obj.screenFlashEnabled === 'boolean'
          ? obj.screenFlashEnabled
          : DEFAULT_SETTINGS.screenFlashEnabled,
      cameraResolution: validCamRes.includes(obj.cameraResolution as '720p' | '1080p' | 'max')
        ? (obj.cameraResolution as '720p' | '1080p' | 'max')
        : DEFAULT_SETTINGS.cameraResolution,
      defaultTemplate: VALID_TEMPLATES.has(obj.defaultTemplate as CompositionTemplateId)
        ? (obj.defaultTemplate as CompositionTemplateId)
        : DEFAULT_SETTINGS.defaultTemplate,
      exportFormat: validFormats.includes(obj.exportFormat as ExportFormat)
        ? (obj.exportFormat as ExportFormat)
        : DEFAULT_SETTINGS.exportFormat,
      exportQuality: clamp(finiteOr(obj.exportQuality, DEFAULT_SETTINGS.exportQuality), 0.5, 1),
      exportResolution: validExpRes.includes(obj.exportResolution as '1080p' | '1440p' | 'max')
        ? (obj.exportResolution as '1080p' | '1440p' | 'max')
        : DEFAULT_SETTINGS.exportResolution,
      preserveOriginals:
        typeof obj.preserveOriginals === 'boolean'
          ? obj.preserveOriginals
          : DEFAULT_SETTINGS.preserveOriginals,
      locationEnabled:
        typeof obj.locationEnabled === 'boolean'
          ? obj.locationEnabled
          : DEFAULT_SETTINGS.locationEnabled,
      autoStampDate:
        typeof obj.autoStampDate === 'boolean'
          ? obj.autoStampDate
          : DEFAULT_SETTINGS.autoStampDate,
      autoStampLocation:
        typeof obj.autoStampLocation === 'boolean'
          ? obj.autoStampLocation
          : DEFAULT_SETTINGS.autoStampLocation,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    safeSetLocalStorage(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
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
      if (typeof est.usage === 'number' && est.usage > 0) {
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
    if (!file || file.size === 0) {
      reject(new Error('Selected file is empty.'));
      return;
    }
    if (file.type && !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPEG, PNG, WebP, etc.).'));
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      reject(new Error('Image is larger than 25 MB. Please choose a smaller file.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read selected image file.'));
    reader.readAsDataURL(file);
  });
}
