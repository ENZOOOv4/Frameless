import React, { useMemo, useRef, useState } from 'react';
import {
  Search,
  Heart,
  Grid,
  Clock,
  Calendar as CalendarIcon,
  MapPin,
  ImagePlus,
  X,
  SlidersHorizontal,
  Share2,
  Copy,
  RotateCcw,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { AppSettings, GalleryViewMode, PhotoProject } from '../types/photo';
import {
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  DEFAULT_TRANSFORM,
} from '../data/presets';
import { readFileAsDataUrl } from '../utils/storage';
import { formatStampDate } from '../utils/compositor';
import { RenderedComposite } from './RenderedComposite';
import { ExportModal } from './ExportModal';
import { AsciiFlowerBackdrop } from './AsciiFlowers';

interface GalleryViewProps {
  projects: PhotoProject[];
  loading: boolean;
  settings: AppSettings;
  onEditProject: (project: PhotoProject) => void;
  onUpdateProject: (project: PhotoProject) => void;
  onDuplicateProject: (project: PhotoProject) => void;
  onDeleteProject: (id: string) => void;
  onImportProject: (project: PhotoProject) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type GalleryFilter = 'all' | 'favorites' | 'edited';

export function GalleryView({
  projects,
  loading,
  settings,
  onEditProject,
  onUpdateProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProject,
  onNotify,
}: GalleryViewProps) {
  const [viewMode, setViewMode] = useState<GalleryViewMode>('grid');
  const [filter, setFilter] = useState<GalleryFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date('2026-12-01T00:00:00');
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const [activeId, setActiveId] = useState<string | null>(null);
  const [inspectLayer, setInspectLayer] = useState<'composite' | 'rear' | 'front'>('composite');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exportTarget, setExportTarget] = useState<PhotoProject | null>(null);
  const [editingLocation, setEditingLocation] = useState(false);
  const [locLabel, setLocLabel] = useState('');
  const [locCity, setLocCity] = useState('');
  const [locCountry, setLocCountry] = useState('');

  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (filter === 'favorites' && !p.isFavorite) return false;
      if (filter === 'edited' && !p.isEdited) return false;
      if (selectedCity) {
        const dest = p.location?.city || p.location?.country || 'Untagged';
        if (dest !== selectedCity) return false;
      }
      if (selectedDayKey) {
        if (p.createdAt.slice(0, 10) !== selectedDayKey) return false;
      }
      if (!q) return true;
      const hay = [
        p.title,
        p.location?.label,
        p.location?.city,
        p.location?.country,
        p.createdAt.slice(0, 10),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [projects, filter, search, selectedCity, selectedDayKey]);

  const timelineGroups = useMemo(() => {
    const map = new Map<string, PhotoProject[]>();
    filtered.forEach((p) => {
      const label = new Date(p.createdAt).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      if (!map.has(label)) map.set(label, []);
      map.get(label)!.push(p);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const locationGroups = useMemo(() => {
    const map = new Map<string, PhotoProject[]>();
    projects.forEach((p) => {
      const key = p.location?.city || p.location?.country || 'Untagged';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(p);
    });
    return Array.from(map.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [projects]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeId) ?? null,
    [projects, activeId]
  );

  const openDetail = (p: PhotoProject) => {
    setActiveId(p.id);
    setInspectLayer('composite');
    setConfirmDelete(false);
    setEditingLocation(false);
    setLocLabel(p.location?.label ?? '');
    setLocCity(p.location?.city ?? '');
    setLocCountry(p.location?.country ?? '');
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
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
        frame: {
          ...DEFAULT_FRAME,
          showDateStamp: settings.autoStampDate,
          showLocationStamp: false,
        },
        textOverlays: [],
        location: null,
        createdAt: now,
        updatedAt: now,
        isFavorite: false,
        isEdited: false,
        preserveOriginals: settings.preserveOriginals,
        cameraInfo: { captureMode: 'imported', resolution: 'Original file' },
      };
      onImportProject(proj);
      onNotify(
        'success',
        files.length > 1 ? 'Combined selected photos into a new memory.' : 'Imported photo to gallery.'
      );
    } catch {
      onNotify('error', 'Could not import selected photo.');
    }
  };

  const handleRestoreOriginal = (p: PhotoProject) => {
    onUpdateProject({
      ...p,
      rearImage: p.rearOriginal,
      frontImage: p.frontOriginal,
      rearTransform: { ...DEFAULT_TRANSFORM },
      frontTransform: { ...DEFAULT_TRANSFORM },
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      frame: { ...DEFAULT_FRAME },
      textOverlays: [],
      isEdited: false,
      updatedAt: new Date().toISOString(),
    });
    onNotify('success', 'Restored original unedited captures.');
  };

  const handleSaveLocationEdit = (p: PhotoProject) => {
    const hasText = locLabel.trim() || locCity.trim() || locCountry.trim();
    onUpdateProject({
      ...p,
      location: hasText
        ? {
            label: locLabel.trim(),
            city: locCity.trim(),
            country: locCountry.trim(),
            source: 'manual',
          }
        : null,
      updatedAt: new Date().toISOString(),
    });
    setEditingLocation(false);
    onNotify('success', hasText ? 'Location updated.' : 'Location removed.');
  };

  // Calendar math
  const firstOfMonth = new Date(calendarMonth.year, calendarMonth.month, 1);
  const startDay = firstOfMonth.getDay();
  const daysInMonth = new Date(calendarMonth.year, calendarMonth.month + 1, 0).getDate();
  const monthLabel = firstOfMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
  const dayCounts = useMemo(() => {
    const map = new Map<string, number>();
    projects.forEach((p) => {
      const k = p.createdAt.slice(0, 10);
      map.set(k, (map.get(k) ?? 0) + 1);
    });
    return map;
  }, [projects]);

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#08080b] text-zinc-100 relative overflow-hidden">
      <AsciiFlowerBackdrop variant="gallery" />
      <input
        ref={importInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImportFiles}
        className="hidden"
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 space-y-6">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-3xl font-semibold tracking-tight text-white">
              Memories
            </h1>
            <p className="text-sm text-zinc-400">
              {projects.length} {projects.length === 1 ? 'capture' : 'captures'} stored privately on this device
              {selectedCity ? ` · Filtered by ${selectedCity}` : ''}
              {selectedDayKey ? ` · ${selectedDayKey}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {(selectedCity || selectedDayKey) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCity(null);
                  setSelectedDayKey(null);
                }}
                className="glass-btn h-10 px-3 rounded-xl text-xs font-medium whitespace-nowrap"
              >
                Clear filter
              </button>
            )}
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="glass-btn-primary h-10 px-4 rounded-xl text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Import Photos</span>
            </button>
          </div>
        </div>

        {/* Controls Bar: Search, Filters, View Mode */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, city, or date…"
                className="w-full h-10 pl-9 pr-3 rounded-xl glass-surface text-sm text-white placeholder:text-zinc-400"
              />
            </div>

            <div className="flex items-center gap-1.5 self-start">
              {([
                { id: 'all', label: 'All' },
                { id: 'favorites', label: 'Favorites' },
                { id: 'edited', label: 'Edited' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFilter(item.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap ${
                    filter === item.id ? 'glass-btn-active' : 'glass-btn'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start">
            {([
              { id: 'grid', label: 'Grid', icon: Grid },
              { id: 'timeline', label: 'Timeline', icon: Clock },
              { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
              { id: 'locations', label: 'Places', icon: MapPin },
            ] as const).map((mode) => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setViewMode(mode.id)}
                  className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap ${
                    viewMode === mode.id ? 'glass-btn-active' : 'glass-btn'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{mode.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="aspect-[3/4] rounded-2xl bg-zinc-200 dark:bg-zinc-800 animate-pulse"
              />
            ))}
          </div>
        )}

        {/* Calendar View */}
        {!loading && viewMode === 'calendar' && (
          <div className="max-w-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                {monthLabel}
              </h2>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((m) =>
                      m.month === 0 ? { year: m.year - 1, month: 11 } : { year: m.year, month: m.month - 1 }
                    )
                  }
                  className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth((m) =>
                      m.month === 11 ? { year: m.year + 1, month: 0 } : { year: m.year, month: m.month + 1 }
                    )
                  }
                  className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  aria-label="Next month"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center text-xs text-zinc-500 font-medium">
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: startDay }).map((_, idx) => (
                <div key={`pad-${idx}`} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const day = idx + 1;
                const key = `${calendarMonth.year}-${String(calendarMonth.month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                const count = dayCounts.get(key) ?? 0;
                const isSelected = selectedDayKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      setSelectedDayKey(isSelected ? null : key);
                      if (count > 0) setViewMode('grid');
                    }}
                    className={`h-12 rounded-xl flex flex-col items-center justify-center text-sm font-mono transition-colors border ${
                      isSelected
                        ? 'bg-rose-600 text-white border-rose-600'
                        : count > 0
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 border-transparent hover:opacity-90'
                        : 'border-transparent text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span>{day}</span>
                    {count > 0 && (
                      <span className="text-[10px] leading-none opacity-80">{count}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Locations View */}
        {!loading && viewMode === 'locations' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {locationGroups.map(([dest, items]) => (
              <button
                key={dest}
                type="button"
                onClick={() => {
                  setSelectedCity(dest);
                  setViewMode('grid');
                }}
                className="group text-left bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden hover:border-zinc-400 dark:hover:border-zinc-600 transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                  <RenderedComposite
                    project={items[0]}
                    baseSize={480}
                    className="group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                      {dest}
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400">
                      {items.length} {items.length === 1 ? 'memory' : 'memories'}
                    </div>
                  </div>
                  <MapPin className="w-4 h-4 text-zinc-400 shrink-0" />
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading &&
          (viewMode === 'grid' || viewMode === 'timeline') &&
          filtered.length === 0 && (
            <div className="py-20 text-center space-y-4">
              <div className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                No matching memories
              </div>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto">
                Capture a dual-perspective moment with the camera, import photos from your device, or reset your active filters.
              </p>
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setFilter('all');
                    setSelectedCity(null);
                    setSelectedDayKey(null);
                  }}
                  className="h-10 px-4 rounded-lg border border-zinc-300 dark:border-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  Clear Filters
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="h-10 px-4 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-700"
                >
                  Import Photos
                </button>
              </div>
            </div>
          )}

        {/* Grid View */}
        {!loading && viewMode === 'grid' && filtered.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((item) => (
              <article key={item.id} className="group flex flex-col gap-2.5">
                <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => openDetail(item)}
                    className="w-full h-full block focus-visible:outline-offset-0"
                    aria-label={`Open ${item.title}`}
                  >
                    <RenderedComposite
                      project={item}
                      baseSize={520}
                      className="group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateProject({ ...item, isFavorite: !item.isFavorite });
                    }}
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/65 transition-colors"
                    aria-label={item.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        item.isFavorite ? 'fill-rose-500 text-rose-500' : 'text-white'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-start justify-between gap-2 px-0.5">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {item.title}
                    </h3>
                    <div className="flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                      <span>{item.location?.city || 'Untagged'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{formatStampDate(item.createdAt)}</span>
                      {item.isEdited && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Edited</span>
                        </>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditProject(item)}
                    className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors shrink-0"
                    aria-label={`Edit ${item.title}`}
                    title="Open in Studio"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Timeline View */}
        {!loading && viewMode === 'timeline' && timelineGroups.length > 0 && (
          <div className="space-y-10">
            {timelineGroups.map(([month, items]) => (
              <section key={month} className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-zinc-200 dark:border-zinc-800 pb-2">
                  <h2 className="text-xl font-semibold text-zinc-900 dark:text-zinc-100">
                    {month}
                  </h2>
                  <span className="text-xs font-mono text-zinc-500">
                    {items.length} {items.length === 1 ? 'entry' : 'entries'}
                  </span>
                </div>
                <div className="space-y-3">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => openDetail(item)}
                      className="flex items-center gap-4 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600 cursor-pointer transition-colors"
                    >
                      <div className="w-16 h-20 rounded-xl overflow-hidden bg-zinc-200 dark:bg-zinc-800 shrink-0">
                        <RenderedComposite project={item} baseSize={180} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {item.title}
                        </h3>
                        <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 flex flex-wrap items-center gap-x-2">
                          <span>{formatStampDate(item.createdAt)}</span>
                          {item.location?.label && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {[item.location.label, item.location.city]
                                  .filter(Boolean)
                                  .join(', ')}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{item.cameraInfo.captureMode}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditProject(item);
                        }}
                        className="h-9 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox & Memory Detail Modal */}
      {activeProject && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full h-full sm:h-auto sm:max-h-[92vh] max-w-5xl bg-zinc-950 text-zinc-100 sm:rounded-3xl border border-zinc-800 overflow-hidden flex flex-col lg:flex-row shadow-2xl">
            {/* Image Viewer */}
            <div className="flex-1 relative bg-black flex flex-col items-center justify-center p-4 min-h-[320px]">
              <div className="w-full max-w-md aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900">
                {inspectLayer === 'composite' ? (
                  <RenderedComposite project={activeProject} baseSize={900} />
                ) : (
                  <img
                    src={
                      inspectLayer === 'rear'
                        ? activeProject.rearOriginal
                        : activeProject.frontOriginal
                    }
                    alt={`${inspectLayer} original perspective`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="mt-4 flex items-center gap-1.5">
                {([
                  { id: 'composite', label: 'Composite' },
                  { id: 'rear', label: 'Rear Original' },
                  { id: 'front', label: 'Front Original' },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setInspectLayer(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap ${
                      inspectLayer === tab.id ? 'glass-btn-active' : 'glass-btn'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Detail Rail */}
            <div className="w-full lg:w-[340px] border-t lg:border-t-0 lg:border-l border-zinc-800 p-6 flex flex-col gap-5 overflow-y-auto max-h-[45vh] lg:max-h-none">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold text-white truncate">
                    {activeProject.title}
                  </h2>
                  <p className="text-xs text-zinc-400 font-mono mt-1">
                    {formatStampDate(activeProject.createdAt)} · {activeProject.aspectRatio}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveId(null)}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 shrink-0"
                  aria-label="Close detail view"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Location Info / Inline Editor */}
              <div className="py-3 border-y border-zinc-800 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Location</span>
                  <button
                    type="button"
                    onClick={() => setEditingLocation((v) => !v)}
                    className="text-rose-400 hover:text-rose-300 font-medium"
                  >
                    {editingLocation ? 'Cancel' : activeProject.location ? 'Edit' : 'Add'}
                  </button>
                </div>

                {!editingLocation ? (
                  <div className="text-sm text-zinc-200">
                    {activeProject.location
                      ? [
                          activeProject.location.label,
                          activeProject.location.city,
                          activeProject.location.country,
                        ]
                          .filter(Boolean)
                          .join(', ')
                      : 'No location attached'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={locLabel}
                      onChange={(e) => setLocLabel(e.target.value)}
                      placeholder="Place label"
                      className="w-full h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={locCity}
                        onChange={(e) => setLocCity(e.target.value)}
                        placeholder="City"
                        className="h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={locCountry}
                        onChange={(e) => setLocCountry(e.target.value)}
                        placeholder="Country"
                        className="h-9 px-3 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSaveLocationEdit(activeProject)}
                      className="w-full h-9 rounded-lg bg-zinc-100 text-zinc-950 text-xs font-medium hover:bg-white"
                    >
                      Save Location
                    </button>
                  </div>
                )}

                <div className="text-xs text-zinc-500 pt-1 space-y-0.5 font-mono">
                  <div>
                    Capture: {activeProject.cameraInfo.captureMode}
                    {activeProject.cameraInfo.resolution
                      ? ` · ${activeProject.cameraInfo.resolution}`
                      : ''}
                  </div>
                  <div>
                    Originals preserved: {activeProject.preserveOriginals ? 'Yes' : 'No'}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onEditProject(activeProject);
                    setActiveId(null);
                  }}
                  className="glass-btn-primary w-full h-11 rounded-xl text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Edit in Studio</span>
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setExportTarget(activeProject)}
                    className="glass-btn h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Export / Share</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateProject({
                        ...activeProject,
                        isFavorite: !activeProject.isFavorite,
                      })
                    }
                    className="glass-btn h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        activeProject.isFavorite ? 'fill-pink-500 text-pink-500' : ''
                      }`}
                    />
                    <span>{activeProject.isFavorite ? 'Favorited' : 'Favorite'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onDuplicateProject(activeProject);
                      onNotify('success', 'Duplicated memory.');
                    }}
                    className="glass-btn h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRestoreOriginal(activeProject)}
                    className="glass-btn h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Orig</span>
                  </button>
                </div>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="glass-btn-danger w-full h-10 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Memory</span>
                  </button>
                ) : (
                  <div className="p-3 rounded-xl border border-rose-800/80 bg-rose-950/30 space-y-2">
                    <div className="text-xs text-rose-200">
                      Permanently delete this memory from device storage?
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="h-9 rounded-lg border border-zinc-700 text-xs text-zinc-200"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProject(activeProject.id);
                          setActiveId(null);
                          setConfirmDelete(false);
                        }}
                        className="h-9 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs text-white font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {exportTarget && (
        <ExportModal
          project={exportTarget}
          settings={settings}
          onClose={() => setExportTarget(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
