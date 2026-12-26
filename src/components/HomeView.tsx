import React, { useEffect, useRef } from 'react';
import { Camera, ImagePlus, SlidersHorizontal, ArrowRight } from 'lucide-react';
import { ColorPresetId, PhotoProject } from '../types/photo';
import { COLOR_PRESETS, SAMPLE_IMAGES } from '../data/presets';
import { formatStampDate, renderPresetPreviewToCanvas } from '../utils/compositor';
import { AsciiFlowerBackdrop, AsciiGarlandDivider } from './AsciiFlowers';
import { RenderedComposite } from './RenderedComposite';

interface HomeViewProps {
  projects: PhotoProject[];
  onStartCapture: () => void;
  onOpenGallery: () => void;
  onOpenStudio: (project?: PhotoProject, presetId?: ColorPresetId) => void;
  onImportFiles: (files: File[]) => void;
}

function PresetShowcaseTile({
  presetId,
  index,
  shortName,
  src,
  onClick,
}: {
  presetId: ColorPresetId;
  index: string;
  shortName: string;
  src: string;
  onClick: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!canvasRef.current) return;
    const offscreen = document.createElement('canvas');
    renderPresetPreviewToCanvas(offscreen, src, presetId, 200)
      .then(() => {
        if (cancelled || !canvasRef.current) return;
        const target = canvasRef.current;
        target.width = offscreen.width;
        target.height = offscreen.height;
        target.getContext('2d')?.drawImage(offscreen, 0, 0);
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
      className="group text-left rounded-2xl overflow-hidden glass-btn p-1.5 flex flex-col gap-2"
    >
      <div className="w-full aspect-[4/5] rounded-xl overflow-hidden bg-zinc-900">
        <canvas
          ref={canvasRef}
          className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300"
        />
      </div>
      <div className="px-1 pb-1">
        <div className="text-[11px] font-mono text-zinc-400">{index}</div>
        <div className="text-xs font-semibold text-white truncate">{shortName}</div>
      </div>
    </button>
  );
}

export function HomeView({
  projects,
  onStartCapture,
  onOpenGallery,
  onOpenStudio,
  onImportFiles,
}: HomeViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const previewSrc = projects[0]?.rearImage || SAMPLE_IMAGES.kyotoRear;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) onImportFiles(files);
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-[#08080b] text-zinc-100">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Hero with animated multicolour ASCII flowers */}
      <section className="relative overflow-hidden border-b border-white/10">
        <AsciiFlowerBackdrop variant="home" />

        <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24 text-center flex flex-col items-center gap-6">
          <h1
            className="text-4xl sm:text-6xl font-display font-bold tracking-tight text-white max-w-2xl leading-[1.06]"
            style={{ textWrap: 'balance' }}
          >
            Both sides of every moment
          </h1>

          <p className="text-sm sm:text-base text-zinc-300 max-w-xl leading-relaxed">
            Capture the view and your reaction in one frame, then grade with six Lightroom-inspired cinematic presets.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onStartCapture}
              className="glass-btn-primary h-12 px-6 rounded-2xl text-sm font-semibold flex items-center gap-2 whitespace-nowrap"
            >
              <Camera className="w-4 h-4" />
              <span>Capture Moment</span>
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="glass-btn h-12 px-5 rounded-2xl text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <ImagePlus className="w-4 h-4" />
              <span>Import Photos</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenStudio(projects[0])}
              className="glass-btn h-12 px-5 rounded-2xl text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Open Studio</span>
            </button>
          </div>

          <AsciiGarlandDivider className="pt-4 max-w-full" />
        </div>
      </section>

      {/* Six Colour Grading Filters Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-5">
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-display font-semibold text-white">
              Six signature grades
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Tap any preset to preview and fine-tune intensity from 0 to 100%.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {COLOR_PRESETS.map((preset) => (
            <PresetShowcaseTile
              key={preset.id}
              presetId={preset.id}
              index={preset.index}
              shortName={preset.shortName}
              src={previewSrc}
              onClick={() => onOpenStudio(projects[0], preset.id)}
            />
          ))}
        </div>
      </section>

      {/* Recent Creations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-5">
        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-10">
          <h2 className="text-xl sm:text-2xl font-display font-semibold text-white">
            Recent creations
          </h2>
          <button
            type="button"
            onClick={onOpenGallery}
            className="glass-btn h-9 px-4 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>View Gallery</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="glass-surface rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-zinc-300">No captures yet. Start with the camera or import existing photos.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.slice(0, 3).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenStudio(item)}
                className="group text-left space-y-2.5"
              >
                <div className="aspect-[3/4] rounded-2xl overflow-hidden border border-white/15 bg-zinc-900">
                  <RenderedComposite
                    project={item}
                    baseSize={520}
                    className="group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </div>
                <div className="px-0.5">
                  <div className="text-sm font-semibold text-white truncate">{item.title}</div>
                  <div className="text-xs text-zinc-400 font-mono mt-0.5">
                    {item.location?.city || 'Local'} · {formatStampDate(item.createdAt)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
