/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { Home, Camera, Images, SlidersHorizontal, Settings as SettingsIcon } from 'lucide-react';
import { AppSettings, AppTab, ColorPresetId, PhotoProject, ToastMessage } from './types/photo';
import {
  createSampleProjects,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  DEFAULT_TRANSFORM,
} from './data/presets';
import {
  clearAllProjects,
  deleteProject,
  loadProjects,
  loadSettings,
  readFileAsDataUrl,
  restoreSampleProjects,
  saveProject,
  saveSettings,
} from './utils/storage';
import { HomeView } from './components/HomeView';
import { CameraView } from './components/CameraView';
import { GalleryView } from './components/GalleryView';
import { CreateStudio } from './components/CreateStudio';
import { SettingsView } from './components/SettingsView';
import { ToastStack } from './components/Toast';
import { AsciiFlowerBackdrop } from './components/AsciiFlowers';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [projects, setProjects] = useState<PhotoProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [studioProjectId, setStudioProjectId] = useState<string | null>(null);
  const [studioInitialPreset, setStudioInitialPreset] = useState<ColorPresetId | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: ToastMessage['type'], text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    let active = true;
    loadProjects()
      .then((items) => {
        if (!active) return;
        setProjects(items);
        if (items.length > 0) setStudioProjectId(items[0].id);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const apply = () => {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldBeDark =
        settings.theme === 'dark' || (settings.theme === 'system' ? true : prefersDark && false);
      document.documentElement.classList.toggle('dark', shouldBeDark);
    };
    apply();
    if (settings.theme !== 'system') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [settings.theme]);

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleSaveProject = async (project: PhotoProject) => {
    await saveProject(project);
    setProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      const next = exists
        ? prev.map((p) => (p.id === project.id ? project : p))
        : [project, ...prev];
      return next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
    setStudioProjectId(project.id);
  };

  const handleCaptureSaved = async (project: PhotoProject, openInStudio: boolean) => {
    await handleSaveProject(project);
    setStudioInitialPreset(null);
    notify('success', openInStudio ? 'Capture saved. Opening studio.' : 'Saved to gallery.');
    setActiveTab(openInStudio ? 'create' : 'gallery');
  };

  const handleImportFilesFromHome = async (files: File[]) => {
    try {
      const rear = await readFileAsDataUrl(files[0]);
      const front = files[1] ? await readFileAsDataUrl(files[1]) : rear;
      const now = new Date().toISOString();
      const proj: PhotoProject = {
        id: `imp-${Date.now()}`,
        title: files[0].name.replace(/\.[^.]+$/, '') || 'Imported Memory',
        rearImage: rear,
        frontImage: front,
        rearOriginal: rear,
        frontOriginal: front,
        thumbnail: '',
        templateId: settings.defaultTemplate,
        aspectRatio: '3:4',
        swapLayers: false,
        rearTransform: { ...DEFAULT_TRANSFORM },
        frontTransform: { ...DEFAULT_TRANSFORM },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        frame: { ...DEFAULT_FRAME, showDateStamp: settings.autoStampDate, showLocationStamp: false },
        textOverlays: [],
        location: null,
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        isEdited: false,
        preserveOriginals: settings.preserveOriginals,
        cameraInfo: { captureMode: 'imported', resolution: 'Original file' },
      };
      await handleSaveProject(proj);
      setStudioInitialPreset(null);
      setStudioProjectId(proj.id);
      setActiveTab('create');
      notify('success', files.length > 1 ? 'Combined photos into a context frame.' : 'Imported photo into studio.');
    } catch {
      notify('error', 'Could not import selected photo.');
    }
  };

  const handleDuplicateProject = async (project: PhotoProject) => {
    const now = new Date().toISOString();
    const copy: PhotoProject = {
      ...project,
      id: `dup-${Date.now()}`,
      title: `${project.title} Copy`,
      createdAt: now,
      updatedAt: now,
      isSample: false,
    };
    await handleSaveProject(copy);
  };

  const handleDeleteProject = async (id: string) => {
    await deleteProject(id);
    setProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      if (studioProjectId === id) {
        setStudioProjectId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    notify('success', 'Memory deleted from device.');
  };

  const handleClearLocationAll = async () => {
    const updated = projects.map((p) => ({ ...p, location: null }));
    await Promise.all(updated.map((p) => saveProject(p)));
    setProjects(updated);
    notify('success', 'Removed location metadata from all memories.');
  };

  const handleClearLibrary = async () => {
    const remaining = await clearAllProjects(false);
    setProjects(remaining);
    setStudioProjectId(null);
    notify('info', 'Cleared local library.');
  };

  const handleRestoreSamples = async () => {
    const restored = await restoreSampleProjects();
    setProjects(restored);
    setStudioProjectId(restored[0]?.id ?? null);
    notify('success', 'Restored sample memory pairs.');
  };

  const studioProject =
    projects.find((p) => p.id === studioProjectId) ??
    projects[0] ??
    createSampleProjects()[0];

  const navItems: {
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'camera', label: 'Camera', icon: Camera },
    { id: 'gallery', label: 'Gallery', icon: Images },
    { id: 'create', label: 'Studio', icon: SlidersHorizontal },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  // Animated ASCII flower loading screen
  if (loading) {
    return (
      <div className="min-h-screen bg-[#08080b] text-white flex flex-col items-center justify-center p-6 gap-6">
        <AsciiFlowerBackdrop variant="loading" />
        <div className="font-display text-lg font-semibold tracking-tight text-zinc-200">
          Frameless
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#08080b] text-zinc-100">
      {/* Top Bar — Clean 3-Zone Contract with opaque glass buttons */}
      <header className="sticky top-0 z-40 h-14 px-4 sm:px-6 flex items-center justify-between gap-8 border-b border-white/10 bg-[#08080b]/85 backdrop-blur-xl">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-white"
        >
          Frameless
        </button>

        {/* Zone 2: 5 clean single-line nav links */}
        <nav className="hidden md:flex items-center gap-2 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id !== 'create') setStudioInitialPreset(null);
                  setActiveTab(item.id);
                }}
                className={`px-3.5 py-1.5 rounded-xl whitespace-nowrap shrink-0 text-xs font-medium ${
                  active ? 'glass-btn-active' : 'glass-btn'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary glass action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'camera' ? 'create' : 'camera')}
            className="glass-btn-primary h-9 px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {activeTab === 'camera' ? 'Open Studio' : 'Capture'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-16 md:pb-0">
        {activeTab === 'home' && (
          <HomeView
            projects={projects}
            onStartCapture={() => setActiveTab('camera')}
            onOpenGallery={() => setActiveTab('gallery')}
            onOpenStudio={(proj, presetId) => {
              if (proj) setStudioProjectId(proj.id);
              setStudioInitialPreset(presetId ?? null);
              setActiveTab('create');
            }}
            onImportFiles={handleImportFilesFromHome}
          />
        )}

        {activeTab === 'camera' && (
          <CameraView
            settings={settings}
            latestProject={projects[0] ?? null}
            onCaptureSaved={handleCaptureSaved}
            onOpenGallery={() => setActiveTab('gallery')}
            onNotify={notify}
          />
        )}

        {activeTab === 'gallery' && (
          <GalleryView
            projects={projects}
            loading={false}
            settings={settings}
            onEditProject={(proj) => {
              setStudioProjectId(proj.id);
              setStudioInitialPreset(null);
              setActiveTab('create');
            }}
            onUpdateProject={handleSaveProject}
            onDuplicateProject={handleDuplicateProject}
            onDeleteProject={handleDeleteProject}
            onImportProject={async (proj) => {
              await handleSaveProject(proj);
              setStudioProjectId(proj.id);
              setStudioInitialPreset(null);
              setActiveTab('create');
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'create' && (
          <CreateStudio
            project={studioProject}
            initialPreset={studioInitialPreset}
            settings={settings}
            allProjects={projects.length > 0 ? projects : createSampleProjects()}
            onSelectProject={(proj) => {
              setStudioInitialPreset(null);
              setStudioProjectId(proj.id);
            }}
            onSaveProject={handleSaveProject}
            onNotify={notify}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            projects={projects}
            onUpdateSettings={handleUpdateSettings}
            onClearLocationAll={handleClearLocationAll}
            onClearLibrary={handleClearLibrary}
            onRestoreSamples={handleRestoreSamples}
            onNotify={notify}
          />
        )}
      </main>

      {/* Mobile Bottom Glass Navigation (5 tabs, thumb zone) */}
      <nav
        aria-label="Primary navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 h-16 pb-safe px-1 gap-1 items-center border-t border-white/15 bg-[#08080b]/88 backdrop-blur-xl"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id !== 'create') setStudioInitialPreset(null);
                setActiveTab(item.id);
              }}
              className={`min-h-[44px] rounded-xl flex flex-col items-center justify-center gap-0.5 ${
                active ? 'glass-btn-active font-semibold' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="text-[10px] leading-tight">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
