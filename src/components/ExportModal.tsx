import { useState } from 'react';
import { X, Download, Share2, Check, Loader2, Layers } from 'lucide-react';
import { AppSettings, ExportFormat, PhotoProject } from '../types/photo';
import {
  downloadBlob,
  exportProjectToBlob,
  getCanvasDimensions,
  shareImageBlob,
} from '../utils/compositor';

interface ExportModalProps {
  project: PhotoProject;
  settings: AppSettings;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function ExportModal({ project, settings, onClose, onNotify }: ExportModalProps) {
  const [resolution, setResolution] = useState<'1080p' | '1440p' | 'max'>(
    settings.exportResolution
  );
  const [format, setFormat] = useState<ExportFormat>(settings.exportFormat);
  const [quality, setQuality] = useState<number>(settings.exportQuality);
  const [exportOriginalsToo, setExportOriginalsToo] = useState(false);
  const [working, setWorking] = useState<'download' | 'share' | null>(null);
  const [progress, setProgress] = useState<string>('');
  const [completed, setCompleted] = useState<string | null>(null);

  const baseSize = resolution === 'max' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  const dims = getCanvasDimensions(project.aspectRatio, baseSize);
  const ext = format === 'image/png' ? 'png' : 'jpg';
  const safeSlug =
    (project.title || 'frameless-memory')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'frameless-memory';

  const exportSourceUrl = async (src: string, filename: string) => {
    if (src.startsWith('data:')) {
      const [header, b64] = src.split(',');
      const mimeMatch = /data:([^;]+);/.exec(header);
      const mime = mimeMatch?.[1] || 'image/jpeg';
      const binary = atob(b64 || '');
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      downloadBlob(new Blob([bytes], { type: mime }), filename);
      return;
    }
    const res = await fetch(src);
    if (!res.ok) throw new Error('Could not read original image for export.');
    const blob = await res.blob();
    downloadBlob(blob, filename);
  };

  const handleDownload = async () => {
    setWorking('download');
    setCompleted(null);
    setProgress('Rendering high-resolution composition…');
    try {
      const { blob, width, height } = await exportProjectToBlob(
        project,
        resolution,
        format,
        quality
      );
      const filename = `${safeSlug}-composite.${ext}`;
      downloadBlob(blob, filename);

      if (exportOriginalsToo) {
        setProgress('Saving original rear & front captures…');
        await exportSourceUrl(project.rearOriginal, `${safeSlug}-rear-original.jpg`);
        await exportSourceUrl(project.frontOriginal, `${safeSlug}-front-original.jpg`);
      }

      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      const summary = `${width} × ${height} ${ext.toUpperCase()} (${mb} MB) saved`;
      setCompleted(summary);
      onNotify('success', exportOriginalsToo ? `${summary} with originals.` : `${summary}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setWorking(null);
      setProgress('');
    }
  };

  const handleShare = async () => {
    setWorking('share');
    setCompleted(null);
    setProgress('Preparing shareable file…');
    try {
      const { blob } = await exportProjectToBlob(project, resolution, format, quality);
      const outcome = await shareImageBlob(
        blob,
        project.title,
        `${safeSlug}-frameless.${ext}`
      );
      if (outcome === 'shared') {
        onNotify('success', 'Opened system share sheet.');
        setCompleted('Shared via device share sheet.');
      } else {
        onNotify('info', 'Direct sharing unavailable here — downloaded image instead.');
        setCompleted('Downloaded image for manual sharing.');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      onNotify('error', err instanceof Error ? err.message : 'Unable to share image.');
    } finally {
      setWorking(null);
      setProgress('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
    >
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div>
            <h2 id="export-modal-title" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Export & Share
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 font-mono">
              {dims.width} × {dims.height} px · {ext.toUpperCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Close export dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Resolution */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Output Resolution
            </label>
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
              {([
                { id: '1080p', label: 'HD 1080' },
                { id: '1440p', label: 'QHD 1440' },
                { id: 'max', label: 'Max 4K' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setResolution(item.id)}
                  className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    resolution === item.id
                      ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Format */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              File Format
            </label>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
              {([
                { id: 'image/jpeg', label: 'JPEG (Smaller)' },
                { id: 'image/png', label: 'PNG (Lossless)' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFormat(item.id)}
                  className={`py-2 px-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    format === item.id
                      ? 'bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quality */}
          {format === 'image/jpeg' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-600 dark:text-zinc-300">
                  Compression Quality
                </span>
                <span className="font-mono text-zinc-900 dark:text-zinc-100">
                  {Math.round(quality * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1}
                step={0.02}
                value={quality}
                onChange={(e) => setQuality(Number(e.target.value))}
                className="w-full studio-slider"
              />
            </div>
          )}

          {/* Export originals separately */}
          <button
            type="button"
            onClick={() => setExportOriginalsToo((prev) => !prev)}
            className="w-full flex items-center justify-between py-3 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors text-left"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Layers className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" />
              <div>
                <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Also export original captures
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Saves raw rear & front photos alongside composite
                </div>
              </div>
            </div>
            <div
              className={`w-10 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                exportOriginalsToo ? 'bg-rose-600' : 'bg-zinc-300 dark:bg-zinc-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  exportOriginalsToo ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </div>
          </button>

          {progress && (
            <div className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{progress}</span>
            </div>
          )}

          {completed && !working && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4 shrink-0" />
              <span>{completed}</span>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-white/10 flex items-center gap-3 bg-black/30">
          <button
            type="button"
            disabled={working !== null}
            onClick={handleShare}
            className="glass-btn flex-1 h-11 px-4 rounded-xl text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {working === 'share' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
            <span>Share</span>
          </button>
          <button
            type="button"
            disabled={working !== null}
            onClick={handleDownload}
            className="glass-btn-primary flex-1 h-11 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 whitespace-nowrap"
          >
            {working === 'download' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            <span>Save Image</span>
          </button>
        </div>
      </div>
    </div>
  );
}
