import React, { useEffect, useRef, useState } from 'react';
import {
  Undo2,
  Redo2,
  Download,
  Save,
  ImagePlus,
  ArrowLeftRight,
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  Columns2,
  LayoutGrid,
  Sliders,
  Palette,
  Type,
  Layers,
  MapPin,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  AppSettings,
  AspectRatioId,
  EditAdjustments,
  FrameStyle,
  LayerTransform,
  PhotoProject,
  TextOverlay,
} from '../types/photo';
import {
  ASPECT_RATIOS,
  COLOR_PRESETS,
  COMPOSITION_TEMPLATES,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_TRANSFORM,
  FRAME_COLORS,
} from '../data/presets';
import {
  renderCompositionToCanvas,
  renderPresetPreviewToCanvas,
} from '../utils/compositor';
import { readFileAsDataUrl } from '../utils/storage';
import { detectCurrentLocation } from '../utils/location';
import { ExportModal } from './ExportModal';
import { ColorPresetId } from '../types/photo';

interface CreateStudioProps {
  project: PhotoProject;
  initialPreset?: ColorPresetId | null;
  settings: AppSettings;
  allProjects: PhotoProject[];
  onSelectProject: (project: PhotoProject) => void;
  onSaveProject: (project: PhotoProject) => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

function PresetThumb({
  src,
  presetId,
  index,
  shortName,
  description,
  active,
  onClick,
}: {
  src: string;
  presetId: ColorPresetId;
  index: string;
  shortName: string;
  description: string;
  active: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    const target = ref.current;
    if (!target) return;
    const offscreen = document.createElement('canvas');
    renderPresetPreviewToCanvas(offscreen, src, presetId, 160)
      .then(() => {
        if (cancelled || !ref.current) return;
        ref.current.width = offscreen.width;
        ref.current.height = offscreen.height;
        ref.current.getContext('2d')?.drawImage(offscreen, 0, 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [src, presetId]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-1.5 rounded-xl text-left transition-all flex flex-col gap-1.5 ${
        active
          ? 'glass-btn-active'
          : 'glass-btn'
      }`}
    >
      <div className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-zinc-900">
        <canvas ref={ref} className="w-full h-full object-cover" />
      </div>
      <div className="px-0.5 pb-0.5 min-w-0">
        <div className="flex items-center justify-between gap-1">
          <span className="text-[11px] font-semibold truncate">{shortName}</span>
          <span className={`text-[10px] font-mono shrink-0 ${active ? 'text-zinc-600' : 'text-zinc-400'}`}>
            {index}
          </span>
        </div>
        <div className={`text-[10px] leading-tight line-clamp-1 mt-0.5 ${active ? 'text-zinc-600' : 'text-zinc-400'}`}>
          {description}
        </div>
      </div>
    </button>
  );
}

type StudioTab = 'layout' | 'adjust' | 'preset' | 'frame' | 'layers' | 'memory';

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  onCommit?: () => void;
}) {
  const safeVal = Number.isFinite(value) ? value : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="text-zinc-300 font-medium">{label}</span>
        <span className="font-mono text-zinc-400">
          {safeVal > 0 && min < 0 ? `+${safeVal}` : safeVal}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={safeVal}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
        className="w-full studio-slider"
      />
    </div>
  );
}

export function CreateStudio({
  project: initialProject,
  initialPreset = null,
  settings,
  allProjects,
  onSelectProject,
  onSaveProject,
  onNotify,
}: CreateStudioProps) {
  const [draft, setDraft] = useState<PhotoProject>(() =>
    initialPreset
      ? {
          ...initialProject,
          adjustments: {
            ...initialProject.adjustments,
            preset: initialPreset,
            presetIntensity: 100,
          },
        }
      : initialProject
  );
  const [history, setHistory] = useState<PhotoProject[]>([]);
  const [future, setFuture] = useState<PhotoProject[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTab>('preset');
  const [activeLayer, setActiveLayer] = useState<'rear' | 'front'>('front');
  const [compareMode, setCompareMode] = useState(false);
  const [compareSplit, setCompareSplit] = useState(50);
  const [showExport, setShowExport] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [newOverlayText, setNewOverlayText] = useState('');
  const [hasUnsaved, setHasUnsaved] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    mode: 'pip' | 'layer';
    baseX: number;
    baseY: number;
  } | null>(null);
  const multiImportRef = useRef<HTMLInputElement | null>(null);
  const rearReplaceRef = useRef<HTMLInputElement | null>(null);
  const frontReplaceRef = useRef<HTMLInputElement | null>(null);

  // Sync when user opens a different project or jumps straight to a preset
  useEffect(() => {
    setDraft(
      initialPreset
        ? {
            ...initialProject,
            adjustments: {
              ...initialProject.adjustments,
              preset: initialPreset,
              presetIntensity: 100,
            },
            isEdited: true,
          }
        : initialProject
    );
    if (initialPreset) setActiveTab('preset');
    setHistory([]);
    setFuture([]);
    setHasUnsaved(Boolean(initialPreset));
  }, [initialProject.id, initialPreset]);

  // Live canvas rendering with offscreen atomic blit to prevent slider flicker/races
  useEffect(() => {
    let cancelled = false;
    if (!canvasRef.current) return;
    const offscreen = document.createElement('canvas');
    renderCompositionToCanvas(offscreen, draft, 900)
      .then(() => {
        if (cancelled || !canvasRef.current) return;
        const target = canvasRef.current;
        if (target.width !== offscreen.width) target.width = offscreen.width;
        if (target.height !== offscreen.height) target.height = offscreen.height;
        target.getContext('2d')?.drawImage(offscreen, 0, 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [draft]);

  useEffect(() => {
    if (!compareMode) return;
    let cancelled = false;
    if (!originalCanvasRef.current) return;
    const offscreen = document.createElement('canvas');
    renderCompositionToCanvas(offscreen, draft, 900, { ignoreEdits: true })
      .then(() => {
        if (cancelled || !originalCanvasRef.current) return;
        const target = originalCanvasRef.current;
        if (target.width !== offscreen.width) target.width = offscreen.width;
        if (target.height !== offscreen.height) target.height = offscreen.height;
        target.getContext('2d')?.drawImage(offscreen, 0, 0);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [compareMode, draft]);

  const commitSnapshot = (next: PhotoProject) => {
    setHistory((h) => [...h.slice(-24), draft]);
    setFuture([]);
    setDraft({ ...next, isEdited: true, updatedAt: new Date().toISOString() });
    setHasUnsaved(true);
  };

  const pushCurrentToHistory = () => {
    setHistory((h) => [...h.slice(-24), draft]);
    setFuture([]);
  };

  const updateDraftLive = (updater: (prev: PhotoProject) => PhotoProject) => {
    setDraft((prev) => ({
      ...updater(prev),
      isEdited: true,
      updatedAt: new Date().toISOString(),
    }));
    setHasUnsaved(true);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setFuture((f) => [draft, ...f.slice(0, 24)]);
    setDraft(previous);
    setHasUnsaved(true);
  };

  const handleRedo = () => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setHistory((h) => [...h.slice(-24), draft]);
    setDraft(next);
    setHasUnsaved(true);
  };

  const isPipTemplate =
    draft.templateId === 'pip-top-left' ||
    draft.templateId === 'pip-top-right' ||
    draft.templateId === 'pip-bottom-right' ||
    draft.templateId === 'pip-circle' ||
    draft.templateId === 'polaroid-postcard';

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (compareMode) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    pushCurrentToHistory();

    const shouldMovePip = activeTab === 'layout' && isPipTemplate;
    if (shouldMovePip) {
      dragStateRef.current = {
        startX: nx,
        startY: ny,
        mode: 'pip',
        baseX: draft.frame.pipX,
        baseY: draft.frame.pipY,
      };
    } else {
      const layerTransform = activeLayer === 'rear' ? draft.rearTransform : draft.frontTransform;
      dragStateRef.current = {
        startX: nx,
        startY: ny,
        mode: 'layer',
        baseX: layerTransform.x,
        baseY: layerTransform.y,
      };
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
    const ny = (e.clientY - rect.top) / Math.max(1, rect.height);
    const dx = nx - dragStateRef.current.startX;
    const dy = ny - dragStateRef.current.startY;
    const { mode, baseX, baseY } = dragStateRef.current;

    if (mode === 'pip') {
      updateDraftLive((prev) => ({
        ...prev,
        frame: {
          ...prev.frame,
          pipX: Math.max(0.12, Math.min(0.88, baseX + dx)),
          pipY: Math.max(0.12, Math.min(0.88, baseY + dy)),
        },
      }));
    } else {
      updateDraftLive((prev) => {
        const key = activeLayer === 'rear' ? 'rearTransform' : 'frontTransform';
        return {
          ...prev,
          [key]: {
            ...prev[key],
            x: Math.max(-0.5, Math.min(0.5, Number((baseX + dx).toFixed(3)))),
            y: Math.max(-0.5, Math.min(0.5, Number((baseY + dy).toFixed(3)))),
          },
        };
      });
    }
  };

  const handleCanvasPointerUp = () => {
    dragStateRef.current = null;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = -e.deltaY * 0.001;
      setDraft((prev) => {
        const key = activeLayer === 'rear' ? 'rearTransform' : 'frontTransform';
        const nextScale = Math.max(0.7, Math.min(3, prev[key].scale + delta));
        return {
          ...prev,
          [key]: { ...prev[key], scale: Number(nextScale.toFixed(2)) },
          isEdited: true,
          updatedAt: new Date().toISOString(),
        };
      });
      setHasUnsaved(true);
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', onWheel);
  }, [activeLayer]);

  const applyTemplate = (templateId: PhotoProject['templateId']) => {
    const def = COMPOSITION_TEMPLATES.find((t) => t.id === templateId);
    if (!def) return;
    commitSnapshot({
      ...draft,
      templateId,
      frame: {
        ...draft.frame,
        pipX: def.defaultPipX ?? draft.frame.pipX,
        pipY: def.defaultPipY ?? draft.frame.pipY,
        pipSize: def.defaultPipSize ?? draft.frame.pipSize,
        radius: def.defaultRadius ?? draft.frame.radius,
        thickness: def.defaultThickness ?? draft.frame.thickness,
      },
    });
  };

  const updateAdjustment = (key: keyof EditAdjustments, value: number | EditAdjustments['preset']) => {
    updateDraftLive((prev) => ({
      ...prev,
      adjustments: { ...prev.adjustments, [key]: value },
    }));
  };

  const updateFrame = <K extends keyof FrameStyle>(key: K, value: FrameStyle[K]) => {
    updateDraftLive((prev) => ({
      ...prev,
      frame: { ...prev.frame, [key]: value },
    }));
  };

  const updateLayerTransform = <K extends keyof LayerTransform>(
    layer: 'rear' | 'front',
    key: K,
    value: LayerTransform[K]
  ) => {
    updateDraftLive((prev) => {
      const prop = layer === 'rear' ? 'rearTransform' : 'frontTransform';
      return {
        ...prev,
        [prop]: { ...prev[prop], [key]: value },
      };
    });
  };

  const handleMultiImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const first = await readFileAsDataUrl(files[0]);
      const second = files[1] ? await readFileAsDataUrl(files[1]) : draft.frontImage;
      const newProject: PhotoProject = {
        ...draft,
        id: `imp-${Date.now()}`,
        title: files[0].name.replace(/\.[^.]+$/, '') || 'Imported Memory',
        rearImage: first,
        rearOriginal: first,
        frontImage: files[1] ? second : first,
        frontOriginal: files[1] ? second : first,
        rearTransform: { ...DEFAULT_TRANSFORM },
        frontTransform: { ...DEFAULT_TRANSFORM },
        adjustments: { ...DEFAULT_ADJUSTMENTS },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isEdited: false,
        isSample: false,
        cameraInfo: { captureMode: 'imported', resolution: 'Original file' },
      };
      onSaveProject(newProject);
      setDraft(newProject);
      setHasUnsaved(false);
      onNotify(
        'success',
        files.length > 1 ? 'Imported both images into a new composition.' : 'Imported photo into studio.'
      );
    } catch {
      onNotify('error', 'Failed to import selected images.');
    }
  };

  const handleReplaceLayer = async (
    layer: 'rear' | 'front',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await readFileAsDataUrl(file);
      commitSnapshot({
        ...draft,
        [layer === 'rear' ? 'rearImage' : 'frontImage']: url,
        [layer === 'rear' ? 'rearOriginal' : 'frontOriginal']: url,
      });
      onNotify('success', `Replaced ${layer} perspective.`);
    } catch {
      onNotify('error', 'Unable to read image file.');
    }
  };

  const handleAddTextOverlay = () => {
    const text = newOverlayText.trim();
    if (!text) return;
    const item: TextOverlay = {
      id: `txt-${Date.now()}`,
      text,
      x: 0.5,
      y: 0.5,
      color: '#FFFFFF',
      size: 40,
      fontStyle: 'display',
    };
    commitSnapshot({ ...draft, textOverlays: [...draft.textOverlays, item] });
    setNewOverlayText('');
  };

  const handleSave = () => {
    onSaveProject(draft);
    setHasUnsaved(false);
    onNotify('success', 'Saved changes to local gallery.');
  };

  const handleDetectGps = async () => {
    if (!settings.locationEnabled) {
      onNotify('info', 'Turn on GPS location in Settings to use automatic tagging.');
      return;
    }
    setLocLoading(true);
    try {
      const loc = await detectCurrentLocation();
      commitSnapshot({ ...draft, location: loc });
      onNotify('success', `Location updated to ${loc.label}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'GPS lookup failed.');
    } finally {
      setLocLoading(false);
    }
  };

  const currentLayerTransform =
    activeLayer === 'rear' ? draft.rearTransform : draft.frontTransform;

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'layout', label: 'Layout', icon: LayoutGrid },
    { id: 'adjust', label: 'Adjust', icon: Sliders },
    { id: 'preset', label: 'Preset', icon: Palette },
    { id: 'frame', label: 'Frame', icon: Type },
    { id: 'layers', label: 'Layers', icon: Layers },
    { id: 'memory', label: 'Memory', icon: MapPin },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden">
      {/* Hidden file inputs */}
      <input
        ref={multiImportRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleMultiImport}
        className="hidden"
      />
      <input
        ref={rearReplaceRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleReplaceLayer('rear', e)}
        className="hidden"
      />
      <input
        ref={frontReplaceRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleReplaceLayer('front', e)}
        className="hidden"
      />

      {/* Studio Top Toolbar */}
      <div className="h-14 px-3 sm:px-5 border-b border-white/10 bg-[#08080b]/95 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => multiImportRef.current?.click()}
            className="glass-btn h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ImagePlus className="w-4 h-4" />
            <span className="hidden sm:inline">Import</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPicker((v) => !v)}
            className="glass-btn h-9 px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0"
          >
            Switch Photo
          </button>

          <span className="hidden md:inline text-xs text-zinc-400 truncate pl-2">
            {draft.title}
            {hasUnsaved ? ' · Unsaved' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={history.length === 0}
            onClick={handleUndo}
            className="glass-btn w-9 h-9 rounded-xl flex items-center justify-center"
            aria-label="Undo"
            title="Undo"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            className="glass-btn w-9 h-9 rounded-xl flex items-center justify-center"
            aria-label="Redo"
            title="Redo"
          >
            <Redo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCompareMode((m) => !m)}
            className={`h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
              compareMode ? 'glass-btn-active' : 'glass-btn'
            }`}
            aria-label="Compare original and edited"
          >
            <Columns2 className="w-4 h-4" />
            <span className="hidden sm:inline">Compare</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="glass-btn h-9 px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={() => setShowExport(true)}
            className="glass-btn-primary h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
        </div>
      </div>

      {/* Inline Quick Gallery Switcher */}
      {showPicker && (
        <div className="px-4 py-3 border-b border-zinc-800 bg-zinc-900/95 flex items-center gap-2.5 overflow-x-auto no-scrollbar shrink-0">
          {allProjects.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectProject(item);
                setShowPicker(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap border transition-colors ${
                item.id === draft.id
                  ? 'bg-white text-zinc-950 border-white'
                  : 'bg-zinc-950 text-zinc-300 border-zinc-700 hover:border-zinc-500'
              }`}
            >
              {item.title}
            </button>
          ))}
        </div>
      )}

      {/* Workspace Body */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Live Canvas Viewport */}
        <div className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 bg-zinc-950 overflow-hidden relative min-h-[340px]">
          <div className="relative max-w-full max-h-[60vh] lg:max-h-[calc(100vh-11.5rem)] flex items-center justify-center">
            <canvas
              ref={canvasRef}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={handleCanvasPointerUp}
              onPointerCancel={handleCanvasPointerUp}
              className={`max-w-full max-h-[58vh] lg:max-h-[calc(100vh-12rem)] w-auto h-auto rounded-xl shadow-2xl border border-zinc-800 touch-none ${
                compareMode ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
              }`}
            />

            {/* Before / After Comparison Overlay */}
            {compareMode && (
              <div
                className="absolute inset-0 pointer-events-none rounded-xl overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
              >
                <canvas
                  ref={originalCanvasRef}
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-3 left-3 px-2 py-1 rounded bg-black/70 text-[11px] font-medium text-white">
                  Original
                </div>
              </div>
            )}
            {compareMode && (
              <>
                <div
                  className="absolute inset-y-0 w-0.5 bg-white shadow pointer-events-none"
                  style={{ left: `${compareSplit}%` }}
                />
                <div className="absolute top-3 right-3 px-2 py-1 rounded bg-black/70 text-[11px] font-medium text-white pointer-events-none">
                  Edited
                </div>
              </>
            )}
          </div>

          {compareMode ? (
            <div className="mt-4 w-full max-w-sm flex items-center gap-3">
              <span className="text-[11px] text-zinc-400">Original</span>
              <input
                type="range"
                min={0}
                max={100}
                value={compareSplit}
                onChange={(e) => setCompareSplit(Number(e.target.value))}
                className="flex-1 studio-slider"
              />
              <span className="text-[11px] text-zinc-400">Edited</span>
            </div>
          ) : (
            <div className="mt-3 text-[11px] text-zinc-500">
              {activeTab === 'layout' && isPipTemplate
                ? 'Drag directly on the canvas to reposition the picture-in-picture inset.'
                : `Drag canvas to pan ${activeLayer} perspective · Scroll to zoom.`}
            </div>
          )}
        </div>

        {/* Right Controls Panel (Desktop) / Bottom Drawer (Mobile) */}
        <aside className="w-full lg:w-[360px] border-t lg:border-t-0 lg:border-l border-zinc-800 bg-zinc-900/60 flex flex-col shrink-0 lg:h-full overflow-hidden">
          {/* Panel Tabs */}
          <div className="grid grid-cols-6 border-b border-zinc-800 bg-zinc-950/60 shrink-0">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[10px] font-medium transition-colors border-b-2 ${
                    isActive
                      ? 'border-rose-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Scrollable Tab Controls */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 max-h-[38vh] lg:max-h-none">
            {activeTab === 'layout' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">Templates</span>
                  <button
                    type="button"
                    onClick={() => commitSnapshot({ ...draft, swapLayers: !draft.swapLayers })}
                    className="h-8 px-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-100 flex items-center gap-1.5 transition-colors"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Swap Cameras</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {COMPOSITION_TEMPLATES.map((tpl) => {
                    const active = draft.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => applyTemplate(tpl.id)}
                        className={`text-left p-3 rounded-xl border transition-colors ${
                          active
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                            : 'bg-zinc-950/70 text-zinc-200 border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold truncate">{tpl.name}</span>
                        </div>
                        <div
                          className={`text-[11px] mt-0.5 truncate ${
                            active ? 'text-zinc-600' : 'text-zinc-500'
                          }`}
                        >
                          {tpl.category}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-3 border-t border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-200">Aspect Ratio</span>
                  <div className="grid grid-cols-5 gap-1.5">
                    {ASPECT_RATIOS.map((ar) => (
                      <button
                        key={ar.id}
                        type="button"
                        onClick={() =>
                          commitSnapshot({ ...draft, aspectRatio: ar.id as AspectRatioId })
                        }
                        className={`py-2 rounded-lg text-xs font-mono border transition-colors ${
                          draft.aspectRatio === ar.id
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-600'
                        }`}
                      >
                        {ar.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isPipTemplate && (
                  <div className="space-y-4 pt-3 border-t border-zinc-800">
                    <SliderRow
                      label="Inset Size"
                      value={Math.round(draft.frame.pipSize * 100)}
                      min={20}
                      max={48}
                      unit="%"
                      onChange={(v) => updateFrame('pipSize', v / 100)}
                      onCommit={pushCurrentToHistory}
                    />
                    <SliderRow
                      label="Background Blur"
                      value={draft.frame.bgBlur}
                      min={0}
                      max={28}
                      unit=" px"
                      onChange={(v) => updateFrame('bgBlur', v)}
                      onCommit={pushCurrentToHistory}
                    />
                  </div>
                )}
              </>
            )}

            {activeTab === 'adjust' && (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">Tone & Colour</span>
                  <button
                    type="button"
                    onClick={() =>
                      commitSnapshot({
                        ...draft,
                        adjustments: {
                          ...DEFAULT_ADJUSTMENTS,
                          preset: draft.adjustments.preset,
                          presetIntensity: draft.adjustments.presetIntensity,
                        },
                      })
                    }
                    className="glass-btn h-7 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                <div className="space-y-4">
                  <SliderRow
                    label="Exposure"
                    value={draft.adjustments.exposure}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('exposure', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Contrast"
                    value={draft.adjustments.contrast}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('contrast', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Highlights"
                    value={draft.adjustments.highlights}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('highlights', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Shadows"
                    value={draft.adjustments.shadows}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('shadows', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Saturation"
                    value={draft.adjustments.saturation}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('saturation', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Temperature"
                    value={draft.adjustments.temperature}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('temperature', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Tint"
                    value={draft.adjustments.tint}
                    min={-100}
                    max={100}
                    onChange={(v) => updateAdjustment('tint', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Sharpness"
                    value={draft.adjustments.sharpness}
                    min={0}
                    max={100}
                    onChange={(v) => updateAdjustment('sharpness', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Film Grain"
                    value={draft.adjustments.grain}
                    min={0}
                    max={100}
                    onChange={(v) => updateAdjustment('grain', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Soft Blur"
                    value={draft.adjustments.blur}
                    min={0}
                    max={16}
                    step={0.5}
                    unit=" px"
                    onChange={(v) => updateAdjustment('blur', v)}
                    onCommit={pushCurrentToHistory}
                  />
                </div>
              </>
            )}

            {activeTab === 'preset' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-200">
                    Colour Grading Presets
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      commitSnapshot({
                        ...draft,
                        adjustments: { ...DEFAULT_ADJUSTMENTS },
                      })
                    }
                    className="glass-btn h-7 px-2.5 rounded-lg text-[11px] font-medium flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                </div>

                {/* Live visual thumbnails rendered on the active image */}
                <div className="grid grid-cols-2 gap-2.5">
                  {COLOR_PRESETS.map((preset) => (
                    <PresetThumb
                      key={preset.id}
                      src={draft.swapLayers ? draft.frontImage : draft.rearImage}
                      presetId={preset.id}
                      index={preset.index}
                      shortName={preset.shortName}
                      description={preset.description}
                      active={draft.adjustments.preset === preset.id}
                      onClick={() => {
                        pushCurrentToHistory();
                        updateAdjustment('preset', preset.id);
                      }}
                    />
                  ))}
                </div>

                {/* Intensity Slider (0-100%) */}
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <SliderRow
                    label="Filter Intensity"
                    value={draft.adjustments.presetIntensity}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(v) => updateAdjustment('presetIntensity', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    {COLOR_PRESETS.find((p) => p.id === draft.adjustments.preset)?.description}
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'frame' && (
              <div className="space-y-5">
                <div className="space-y-4">
                  <SliderRow
                    label="Border Thickness"
                    value={draft.frame.thickness}
                    min={0}
                    max={48}
                    unit=" px"
                    onChange={(v) => updateFrame('thickness', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Corner Radius"
                    value={draft.frame.radius}
                    min={0}
                    max={64}
                    unit=" px"
                    onChange={(v) => updateFrame('radius', v)}
                    onCommit={pushCurrentToHistory}
                  />
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-medium text-zinc-300">Frame Color</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {FRAME_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => {
                          pushCurrentToHistory();
                          updateFrame('color', c.value);
                        }}
                        title={c.label}
                        className={`w-8 h-8 rounded-full border-2 transition-transform ${
                          draft.frame.color === c.value
                            ? 'border-rose-500 scale-110'
                            : 'border-zinc-600'
                        }`}
                        style={{ backgroundColor: c.value }}
                        aria-label={`Set frame color ${c.label}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-200">Memory Stamps</span>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-300">Date Stamp</span>
                    <button
                      type="button"
                      onClick={() => {
                        pushCurrentToHistory();
                        updateFrame('showDateStamp', !draft.frame.showDateStamp);
                      }}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                        draft.frame.showDateStamp ? 'bg-rose-600' : 'bg-zinc-700'
                      }`}
                      aria-label="Toggle date stamp"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          draft.frame.showDateStamp ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-zinc-300">Location Stamp</span>
                    <button
                      type="button"
                      onClick={() => {
                        pushCurrentToHistory();
                        updateFrame('showLocationStamp', !draft.frame.showLocationStamp);
                      }}
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors ${
                        draft.frame.showLocationStamp ? 'bg-rose-600' : 'bg-zinc-700'
                      }`}
                      aria-label="Toggle location stamp"
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white transition-transform ${
                          draft.frame.showLocationStamp ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['clean', 'film', 'minimal'] as const).map((style) => (
                      <button
                        key={style}
                        type="button"
                        onClick={() => updateFrame('stampStyle', style)}
                        className={`py-1.5 rounded-lg text-xs capitalize border transition-colors ${
                          draft.frame.stampStyle === style
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                        }`}
                      >
                        {style}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {([
                      { id: 'bottom-left', label: 'Low Left' },
                      { id: 'bottom-right', label: 'Low Right' },
                      { id: 'top-left', label: 'Top Left' },
                    ] as const).map((pos) => (
                      <button
                        key={pos.id}
                        type="button"
                        onClick={() => updateFrame('stampPosition', pos.id)}
                        className={`py-1.5 rounded-lg text-xs border transition-colors ${
                          draft.frame.stampPosition === pos.id
                            ? 'bg-zinc-100 text-zinc-950 border-zinc-100 font-medium'
                            : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                        }`}
                      >
                        {pos.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Text Overlays */}
                <div className="space-y-3 pt-4 border-t border-zinc-800">
                  <span className="text-xs font-semibold text-zinc-200">Text Overlays</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newOverlayText}
                      onChange={(e) => setNewOverlayText(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddTextOverlay()}
                      placeholder="Add caption overlay…"
                      className="flex-1 h-9 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white placeholder:text-zinc-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddTextOverlay}
                      className="h-9 px-3 rounded-lg bg-zinc-100 text-zinc-950 hover:bg-white text-xs font-medium flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {draft.textOverlays.map((ov) => (
                    <div
                      key={ov.id}
                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={ov.text}
                          onChange={(e) =>
                            updateDraftLive((prev) => ({
                              ...prev,
                              textOverlays: prev.textOverlays.map((t) =>
                                t.id === ov.id ? { ...t, text: e.target.value } : t
                              ),
                            }))
                          }
                          className="flex-1 bg-transparent text-xs text-white font-medium border-b border-zinc-700 pb-0.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            commitSnapshot({
                              ...draft,
                              textOverlays: draft.textOverlays.filter((t) => t.id !== ov.id),
                            })
                          }
                          className="text-zinc-500 hover:text-rose-400"
                          aria-label="Remove text overlay"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <SliderRow
                        label="Vertical Position"
                        value={Math.round(ov.y * 100)}
                        min={10}
                        max={92}
                        unit="%"
                        onChange={(v) =>
                          updateDraftLive((prev) => ({
                            ...prev,
                            textOverlays: prev.textOverlays.map((t) =>
                              t.id === ov.id ? { ...t, y: v / 100 } : t
                            ),
                          }))
                        }
                      />
                      <SliderRow
                        label="Size"
                        value={ov.size}
                        min={18}
                        max={84}
                        unit=" px"
                        onChange={(v) =>
                          updateDraftLive((prev) => ({
                            ...prev,
                            textOverlays: prev.textOverlays.map((t) =>
                              t.id === ov.id ? { ...t, size: v } : t
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'layers' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-950 border border-zinc-800">
                  {(['rear', 'front'] as const).map((layer) => (
                    <button
                      key={layer}
                      type="button"
                      onClick={() => setActiveLayer(layer)}
                      className={`py-2 rounded-lg text-xs font-medium capitalize transition-colors ${
                        activeLayer === layer
                          ? 'bg-zinc-100 text-zinc-950'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {layer === 'rear' ? 'Rear View' : 'Front Selfie'}
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  <SliderRow
                    label="Zoom / Crop"
                    value={Number(currentLayerTransform.scale.toFixed(2))}
                    min={0.7}
                    max={3}
                    step={0.05}
                    unit="×"
                    onChange={(v) => updateLayerTransform(activeLayer, 'scale', v)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Horizontal Offset"
                    value={Math.round(currentLayerTransform.x * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(v) => updateLayerTransform(activeLayer, 'x', v / 100)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Vertical Offset"
                    value={Math.round(currentLayerTransform.y * 100)}
                    min={-50}
                    max={50}
                    unit="%"
                    onChange={(v) => updateLayerTransform(activeLayer, 'y', v / 100)}
                    onCommit={pushCurrentToHistory}
                  />
                  <SliderRow
                    label="Rotate"
                    value={currentLayerTransform.rotation}
                    min={-180}
                    max={180}
                    unit="°"
                    onChange={(v) => updateLayerTransform(activeLayer, 'rotation', v)}
                    onCommit={pushCurrentToHistory}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateLayerTransform(
                        activeLayer,
                        'rotation',
                        ((currentLayerTransform.rotation + 90 + 180) % 360) - 180
                      )
                    }
                    className="h-10 rounded-lg bg-zinc-950 border border-zinc-800 hover:border-zinc-600 text-xs flex items-center justify-center gap-1"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                    <span>90°</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateLayerTransform(activeLayer, 'flipX', !currentLayerTransform.flipX)
                    }
                    className={`h-10 rounded-lg border text-xs flex items-center justify-center gap-1 ${
                      currentLayerTransform.flipX
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <FlipHorizontal2 className="w-3.5 h-3.5" />
                    <span>Flip H</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateLayerTransform(activeLayer, 'flipY', !currentLayerTransform.flipY)
                    }
                    className={`h-10 rounded-lg border text-xs flex items-center justify-center gap-1 ${
                      currentLayerTransform.flipY
                        ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                        : 'bg-zinc-950 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    <FlipVertical2 className="w-3.5 h-3.5" />
                    <span>Flip V</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() =>
                      activeLayer === 'rear'
                        ? rearReplaceRef.current?.click()
                        : frontReplaceRef.current?.click()
                    }
                    className="h-10 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-white font-medium"
                  >
                    Replace Photo
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitSnapshot({
                        ...draft,
                        [activeLayer === 'rear' ? 'rearTransform' : 'frontTransform']: {
                          ...DEFAULT_TRANSFORM,
                        },
                      })
                    }
                    className="h-10 rounded-lg border border-zinc-700 hover:bg-zinc-800 text-xs text-zinc-300"
                  >
                    Reset Layer
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'memory' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Memory Title</label>
                  <input
                    type="text"
                    value={draft.title}
                    onChange={(e) =>
                      updateDraftLive((prev) => ({ ...prev, title: e.target.value }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-300">Date & Time</label>
                  <input
                    type="datetime-local"
                    value={draft.createdAt.slice(0, 16)}
                    onChange={(e) => {
                      if (!e.target.value) return;
                      updateDraftLive((prev) => ({
                        ...prev,
                        createdAt: new Date(e.target.value).toISOString(),
                      }));
                    }}
                    className="w-full h-10 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white font-mono"
                  />
                </div>

                <div className="pt-3 border-t border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-200">Location Tag</span>
                    <button
                      type="button"
                      onClick={handleDetectGps}
                      disabled={locLoading}
                      className="text-xs text-rose-400 hover:text-rose-300 font-medium"
                    >
                      {locLoading ? 'Detecting…' : 'Use GPS'}
                    </button>
                  </div>

                  <input
                    type="text"
                    value={draft.location?.label ?? ''}
                    placeholder="Place name (e.g. Harbor Overlook)"
                    onChange={(e) =>
                      updateDraftLive((prev) => ({
                        ...prev,
                        location: {
                          label: e.target.value,
                          city: prev.location?.city ?? '',
                          country: prev.location?.country ?? '',
                          source: 'manual',
                        },
                      }))
                    }
                    className="w-full h-10 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={draft.location?.city ?? ''}
                      placeholder="City"
                      onChange={(e) =>
                        updateDraftLive((prev) => ({
                          ...prev,
                          location: {
                            label: prev.location?.label ?? '',
                            city: e.target.value,
                            country: prev.location?.country ?? '',
                            source: 'manual',
                          },
                        }))
                      }
                      className="h-10 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={draft.location?.country ?? ''}
                      placeholder="Country"
                      onChange={(e) =>
                        updateDraftLive((prev) => ({
                          ...prev,
                          location: {
                            label: prev.location?.label ?? '',
                            city: prev.location?.city ?? '',
                            country: e.target.value,
                            source: 'manual',
                          },
                        }))
                      }
                      className="h-10 px-3 rounded-lg bg-zinc-950 border border-zinc-700 text-xs text-white"
                    />
                  </div>

                  {draft.location && (
                    <button
                      type="button"
                      onClick={() => commitSnapshot({ ...draft, location: null })}
                      className="text-xs text-zinc-400 hover:text-rose-400 transition-colors"
                    >
                      Remove location metadata
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {showExport && (
        <ExportModal
          project={draft}
          settings={settings}
          onClose={() => setShowExport(false)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
