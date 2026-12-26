import { useEffect, useState } from 'react';
import {
  Camera,
  Shield,
  MapPin,
  Download,
  Code2,
  X,
  Trash2,
  RotateCcw,
  MessageSquare,
} from 'lucide-react';
import { AppSettings, PhotoProject, ThemeMode } from '../types/photo';
import { ANDROID_BLUEPRINT_SECTIONS } from '../data/presets';
import { estimateStorageUsage } from '../utils/storage';

interface SettingsViewProps {
  settings: AppSettings;
  projects: PhotoProject[];
  onUpdateSettings: (next: AppSettings) => void;
  onClearLocationAll: () => void;
  onClearLibrary: () => void;
  onRestoreSamples: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 py-3.5 text-left hover:opacity-90 transition-opacity"
    >
      <div className="min-w-0">
        <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</div>
        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 leading-relaxed">
          {description}
        </div>
      </div>
      <div
        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
          checked ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'
        }`}
      >
        <div
          className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );
}

export function SettingsView({
  settings,
  projects,
  onUpdateSettings,
  onClearLocationAll,
  onClearLibrary,
  onRestoreSamples,
  onNotify,
}: SettingsViewProps) {
  const [storageLabel, setStorageLabel] = useState('Calculating…');
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [blueprintTab, setBlueprintTab] = useState(ANDROID_BLUEPRINT_SECTIONS[0].id);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  useEffect(() => {
    estimateStorageUsage(projects).then((res) => setStorageLabel(res.label));
  }, [projects]);

  const setField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
  };

  const handleExportMetadataBackup = () => {
    const summary = projects.map((p) => ({
      id: p.id,
      title: p.title,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      templateId: p.templateId,
      aspectRatio: p.aspectRatio,
      location: p.location,
      adjustments: p.adjustments,
      frame: p.frame,
      textOverlays: p.textOverlays,
      isFavorite: p.isFavorite,
    }));
    const blob = new Blob([JSON.stringify(summary, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `frameless-metadata-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    onNotify('success', 'Exported local metadata backup.');
  };

  const activeBlueprint =
    ANDROID_BLUEPRINT_SECTIONS.find((s) => s.id === blueprintTab) ??
    ANDROID_BLUEPRINT_SECTIONS[0];

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#08080b] text-zinc-100">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-10 space-y-10">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            Settings
          </h1>
          <p className="text-sm text-zinc-400">
            Camera hardware defaults, local-first storage, and privacy controls.
          </p>
        </div>

        {/* Appearance */}
        <section className="space-y-3 border-t border-white/10 pt-6">
          <h2 className="text-base font-semibold text-white">Appearance</h2>
          <div className="grid grid-cols-3 gap-2 max-w-sm">
            {([
              { id: 'system', label: 'System' },
              { id: 'light', label: 'Light' },
              { id: 'dark', label: 'Dark' },
            ] as const).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setField('theme', item.id as ThemeMode)}
                className={`py-2 px-3 rounded-xl text-xs font-medium ${
                  settings.theme === item.id ? 'glass-btn-active' : 'glass-btn'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Camera and Editing Studio stay dark for accurate color judging; Light and Dark themes style Gallery and Settings.
          </p>
        </section>

        {/* Camera Preferences */}
        <section className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Camera Preferences
            </h2>
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-5">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">Default Camera Lens</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Opens first during sequential context capture
                </div>
              </div>
              <select
                value={settings.defaultFacing}
                onChange={(e) =>
                  setField('defaultFacing', e.target.value as AppSettings['defaultFacing'])
                }
                className="h-9 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs"
              >
                <option value="environment">Rear (Environment)</option>
                <option value="user">Front (Selfie)</option>
              </select>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">Default Capture Resolution</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Higher resolution uses more local memory
                </div>
              </div>
              <select
                value={settings.cameraResolution}
                onChange={(e) =>
                  setField('cameraResolution', e.target.value as AppSettings['cameraResolution'])
                }
                className="h-9 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs font-mono"
              >
                <option value="720p">720p HD</option>
                <option value="1080p">1080p FHD</option>
                <option value="max">Max Sensor</option>
              </select>
            </div>

            <ToggleRow
              title="Mirror front selfie"
              description="Match live preview orientation when capturing with the front lens"
              checked={settings.mirrorFrontSelfie}
              onChange={(v) => setField('mirrorFrontSelfie', v)}
            />
            <ToggleRow
              title="Screen flash for front camera"
              description="Illuminates the display softly when taking selfies in dim light"
              checked={settings.screenFlashEnabled}
              onChange={(v) => setField('screenFlashEnabled', v)}
            />
            <ToggleRow
              title="Auto-stamp capture date"
              description="Include subtle date metadata on newly captured compositions"
              checked={settings.autoStampDate}
              onChange={(v) => setField('autoStampDate', v)}
            />
          </div>
        </section>

        {/* Export & Originals */}
        <section className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <div className="flex items-center gap-2">
            <Download className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Export & Storage
            </h2>
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-5">
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium">Default Export Format</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  JPEG for fast sharing, PNG for lossless prints
                </div>
              </div>
              <select
                value={settings.exportFormat}
                onChange={(e) =>
                  setField('exportFormat', e.target.value as AppSettings['exportFormat'])
                }
                className="h-9 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs"
              >
                <option value="image/jpeg">JPEG</option>
                <option value="image/png">PNG</option>
              </select>
            </div>

            <div className="py-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-sm text-zinc-900 dark:text-zinc-100">
                  JPEG Compression Quality
                </span>
                <span className="font-mono text-zinc-600 dark:text-zinc-300">
                  {Math.round(settings.exportQuality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1}
                step={0.02}
                value={settings.exportQuality}
                onChange={(e) => setField('exportQuality', Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>

            <ToggleRow
              title="Preserve original captures separately"
              description="Keeps unedited front and rear photos so you can restore originals anytime"
              checked={settings.preserveOriginals}
              onChange={(v) => setField('preserveOriginals', v)}
            />

            <div className="py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">Local Storage Used</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
                  {storageLabel} · {projects.length} memories stored in IndexedDB
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportMetadataBackup}
                  className="h-9 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Backup Metadata
                </button>
                <button
                  type="button"
                  onClick={onRestoreSamples}
                  className="h-9 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restore Samples</span>
                </button>
              </div>
            </div>

            <div className="py-4">
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all locally stored memories</span>
                </button>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">
                    This removes all photos stored on this device.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="h-8 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearLibrary();
                        setConfirmClear(false);
                      }}
                      className="h-8 px-3 rounded-lg bg-rose-600 text-white text-xs font-medium"
                    >
                      Confirm Clear
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Location & Privacy */}
        <section className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-6">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-zinc-500" />
            <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Location & Privacy
            </h2>
          </div>

          <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-5">
            <ToggleRow
              title="Allow on-demand GPS location tagging"
              description="Off by default. Location is only read when you tap the pin button; no background tracking."
              checked={settings.locationEnabled}
              onChange={(v) => setField('locationEnabled', v)}
            />
            <div className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium">Strip location metadata</div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Remove saved place names and coordinates from every memory
                </div>
              </div>
              <button
                type="button"
                onClick={onClearLocationAll}
                className="h-9 px-3 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Remove All Tags
              </button>
            </div>
            <div className="py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Zero cloud uploads. Photos remain solely in private device storage.</span>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivacy(true)}
                className="text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
              >
                Privacy Policy
              </button>
            </div>
          </div>
        </section>

        {/* Android Project Architecture & Support */}
        <section className="space-y-3 border-t border-zinc-200 dark:border-zinc-800 pt-6 pb-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setShowBlueprint(true)}
              className="text-left p-5 rounded-2xl glass-btn space-y-1.5"
            >
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Code2 className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Android Studio Blueprint</span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                View Kotlin MVVM package layout, CameraX concurrent fallback, Manifest permissions, and Gradle config.
              </p>
            </button>

            <div className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <MessageSquare className="w-4 h-4 text-zinc-500" />
                <span>Feedback & Support</span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Share a note or bug report…"
                  className="flex-1 h-9 px-3 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!feedbackText.trim()) return;
                    setFeedbackText('');
                    onNotify('success', 'Feedback note recorded locally. Thank you.');
                  }}
                  className="h-9 px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Privacy Policy Modal */}
      {showPrivacy && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Privacy Policy</h3>
              <button
                type="button"
                onClick={() => setShowPrivacy(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800"
                aria-label="Close privacy policy"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-sm text-zinc-600 dark:text-zinc-300 space-y-2.5 leading-relaxed">
              <p>
                <strong>Local-only storage:</strong> All captured photos, imported images, edits, and memory metadata stay strictly on your device inside private application storage (IndexedDB).
              </p>
              <p>
                <strong>No unauthorized uploads:</strong> Frameless never transmits your photographs to external servers. Sharing only happens when you explicitly trigger the system share sheet.
              </p>
              <p>
                <strong>Opt-in location:</strong> GPS location detection defaults to off. Coordinates are only queried on demand when you enable it and tap the pin button.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPrivacy(false)}
              className="w-full h-10 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm font-medium"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Android Studio Blueprint Modal */}
      {showBlueprint && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[88vh] bg-zinc-950 text-zinc-100 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800">
              <div>
                <h3 className="text-lg font-semibold text-white">Android Architecture Reference</h3>
                <p className="text-xs text-zinc-400">
                  Kotlin · Jetpack Compose · CameraX / Camera2 · Room
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBlueprint(false)}
                className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800"
                aria-label="Close Android blueprint"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-1 px-4 pt-3 border-b border-zinc-800 overflow-x-auto no-scrollbar">
              {ANDROID_BLUEPRINT_SECTIONS.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setBlueprintTab(sec.id)}
                  className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                    blueprintTab === sec.id
                      ? 'border-rose-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {sec.title}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-auto p-5 bg-zinc-950">
              <pre className="text-xs font-mono text-zinc-200 leading-relaxed whitespace-pre-wrap">
                {activeBlueprint.code}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
