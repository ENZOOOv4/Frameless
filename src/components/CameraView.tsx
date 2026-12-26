import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  RotateCcw,
  RefreshCw,
  Zap,
  ZapOff,
  Timer,
  Grid3x3,
  ImagePlus,
  MapPin,
  Check,
  Trash2,
  SlidersHorizontal,
  Maximize2,
  Sun,
} from 'lucide-react';
import {
  AppSettings,
  AspectRatioId,
  CameraFacing,
  CompositionTemplateId,
  GridOverlayType,
  LocationMeta,
  PhotoProject,
} from '../types/photo';
import {
  COMPOSITION_TEMPLATES,
  DEFAULT_ADJUSTMENTS,
  DEFAULT_FRAME,
  DEFAULT_TRANSFORM,
  SAMPLE_IMAGES,
} from '../data/presets';
import {
  CameraDeviceInfo,
  captureVideoFrame,
  checkTorchSupport,
  listVideoDevices,
  setTorchEnabled,
  startCameraStream,
  stopCameraStream,
} from '../utils/camera';
import { detectCurrentLocation } from '../utils/location';
import { readFileAsDataUrl } from '../utils/storage';
import { RenderedComposite } from './RenderedComposite';
import { AsciiFlowerBackdrop } from './AsciiFlowers';

interface CameraViewProps {
  settings: AppSettings;
  latestProject: PhotoProject | null;
  onCaptureSaved: (project: PhotoProject, openInStudio: boolean) => void;
  onOpenGallery: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

type CaptureStage = 'rear' | 'front' | 'review';

export function CameraView({
  settings,
  latestProject,
  onCaptureSaved,
  onOpenGallery,
  onNotify,
}: CameraViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const mountedRef = useRef(true);
  const pinchDistanceRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facing, setFacing] = useState<CameraFacing>(settings.defaultFacing);
  const [devices, setDevices] = useState<CameraDeviceInfo[]>([]);
  const [activeDeviceId, setActiveDeviceId] = useState<string | undefined>(undefined);
  const [streamReady, setStreamReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [screenFlashPulse, setScreenFlashPulse] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [timerSec, setTimerSec] = useState<0 | 3 | 5 | 10>(settings.defaultTimer);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [grid, setGrid] = useState<GridOverlayType>(settings.defaultGrid);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioId>('3:4');
  const [resolution, setResolution] = useState<'720p' | '1080p' | 'max'>(
    settings.cameraResolution
  );
  const [templateId, setTemplateId] = useState<CompositionTemplateId>(settings.defaultTemplate);
  const [stage, setStage] = useState<CaptureStage>('rear');

  const [capturedRear, setCapturedRear] = useState<string | null>(null);
  const [capturedFront, setCapturedFront] = useState<string | null>(null);
  const [captureLocation, setCaptureLocation] = useState<LocationMeta | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [isFallbackScene, setIsFallbackScene] = useState(false);
  const [sampleSceneIdx, setSampleSceneIdx] = useState(0);

  const samplePairs = [
    { rear: SAMPLE_IMAGES.kyotoRear, front: SAMPLE_IMAGES.kyotoFront, place: 'Higashiyama, Kyoto' },
    { rear: SAMPLE_IMAGES.coastRear, front: SAMPLE_IMAGES.coastFront, place: 'Pacific Coast Road' },
    { rear: SAMPLE_IMAGES.cafeRear, front: SAMPLE_IMAGES.cafeFront, place: 'Shimokitazawa Café' },
  ];
  const currentSample = samplePairs[sampleSceneIdx % samplePairs.length];

  const initCamera = useCallback(
    async (targetFacing: CameraFacing, targetDeviceId?: string) => {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
      if (!mountedRef.current) return;
      setStreamReady(false);
      setCameraError(null);

      try {
        const stream = await startCameraStream(targetFacing, resolution, targetDeviceId);
        if (!mountedRef.current) {
          stopCameraStream(stream);
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        if (!mountedRef.current) return;
        setStreamReady(true);
        setIsFallbackScene(false);
        setTorchSupported(checkTorchSupport(stream));
        const detected = await listVideoDevices();
        if (mountedRef.current) setDevices(detected);
      } catch (err) {
        if (!mountedRef.current) return;
        const message =
          err instanceof Error
            ? err.message
            : 'Camera permission unavailable. Switch to studio preview or import photos.';
        setCameraError(message);
        setIsFallbackScene(true);
        setStreamReady(false);
        setTorchSupported(false);
      }
    },
    [resolution]
  );

  useEffect(() => {
    mountedRef.current = true;
    initCamera(facing, activeDeviceId);
    return () => {
      mountedRef.current = false;
      stopCameraStream(streamRef.current);
      streamRef.current = null;
    };
  }, [facing, activeDeviceId, initCamera]);

  const handleToggleFlash = async () => {
    const next = !flashOn;
    setFlashOn(next);
    if (facing === 'environment' && torchSupported) {
      const ok = await setTorchEnabled(streamRef.current, next);
      if (!ok) {
        onNotify('info', 'Hardware torch control unavailable on this device.');
      }
    }
  };

  const handleSwitchLens = () => {
    setZoom(1);
    setFlashOn(false);
    const nextFacing: CameraFacing = facing === 'environment' ? 'user' : 'environment';
    const matching = devices.find((d) => d.facing === nextFacing);
    setActiveDeviceId(matching?.deviceId);
    setFacing(nextFacing);
  };

  const handleCycleTimer = () => {
    const order: (0 | 3 | 5 | 10)[] = [0, 3, 5, 10];
    const next = order[(order.indexOf(timerSec) + 1) % order.length];
    setTimerSec(next);
  };

  const handleCycleGrid = () => {
    const order: GridOverlayType[] = ['off', 'thirds', 'crosshair', 'golden'];
    setGrid(order[(order.indexOf(grid) + 1) % order.length]);
  };

  const handleToggleLocation = async () => {
    if (captureLocation) {
      setCaptureLocation(null);
      return;
    }
    if (!settings.locationEnabled) {
      onNotify('info', 'Enable GPS location in Settings first to stay privacy-first.');
      return;
    }
    setLocLoading(true);
    try {
      const loc = await detectCurrentLocation();
      setCaptureLocation(loc);
      onNotify('success', `Tagged: ${loc.label}`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Location unavailable.');
    } finally {
      setLocLoading(false);
    }
  };

  const performShot = useCallback(() => {
    const isFrontShot = stage === 'front' || facing === 'user';
    if (isFrontShot && (settings.screenFlashEnabled || flashOn)) {
      setScreenFlashPulse(true);
      setTimeout(() => setScreenFlashPulse(false), 260);
    }

    let dataUrl = '';
    if (streamReady && videoRef.current && videoRef.current.videoWidth > 0) {
      dataUrl = captureVideoFrame(
        videoRef.current,
        facing === 'user' && settings.mirrorFrontSelfie,
        zoom
      );
    } else {
      dataUrl = stage === 'rear' ? currentSample.rear : currentSample.front;
    }

    if (stage === 'rear') {
      setCapturedRear(dataUrl);
      setStage('front');
      setFacing('user');
      setActiveDeviceId(undefined);
      onNotify('info', 'Rear scene captured. Now capture your reaction.');
    } else if (stage === 'front') {
      setCapturedFront(dataUrl);
      setStage('review');
    }
  }, [
    stage,
    facing,
    settings.screenFlashEnabled,
    settings.mirrorFrontSelfie,
    flashOn,
    streamReady,
    zoom,
    currentSample,
    onNotify,
  ]);

  const handleShutterPress = () => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    if (timerSec === 0) {
      performShot();
      return;
    }
    setCountdown(timerSec);
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown === 0) {
      setCountdown(null);
      performShot();
      return;
    }
    const id = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(id);
  }, [countdown, performShot]);

  const buildDraftProject = (): PhotoProject => {
    const tpl = COMPOSITION_TEMPLATES.find((t) => t.id === templateId) ?? COMPOSITION_TEMPLATES[0];
    const now = new Date().toISOString();
    const rear = capturedRear || currentSample.rear;
    const front = capturedFront || currentSample.front;
    return {
      id: `cap-${Date.now()}`,
      title: captureLocation?.label || `Context Moment`,
      rearImage: rear,
      frontImage: front,
      rearOriginal: rear,
      frontOriginal: front,
      thumbnail: '',
      templateId,
      aspectRatio,
      swapLayers: false,
      rearTransform: { ...DEFAULT_TRANSFORM },
      frontTransform: { ...DEFAULT_TRANSFORM },
      adjustments: { ...DEFAULT_ADJUSTMENTS },
      frame: {
        ...DEFAULT_FRAME,
        pipX: tpl.defaultPipX ?? DEFAULT_FRAME.pipX,
        pipY: tpl.defaultPipY ?? DEFAULT_FRAME.pipY,
        pipSize: tpl.defaultPipSize ?? DEFAULT_FRAME.pipSize,
        radius: tpl.defaultRadius ?? DEFAULT_FRAME.radius,
        thickness: tpl.defaultThickness ?? 0,
        showDateStamp: settings.autoStampDate,
        showLocationStamp: settings.autoStampLocation && Boolean(captureLocation),
      },
      textOverlays: [],
      location: captureLocation,
      createdAt: now,
      updatedAt: now,
      isFavorite: false,
      isEdited: false,
      preserveOriginals: settings.preserveOriginals,
      cameraInfo: {
        rearLabel: devices.find((d) => d.facing === 'environment')?.label || 'Rear Camera',
        frontLabel: devices.find((d) => d.facing === 'user')?.label || 'Front Camera',
        resolution: resolution === 'max' ? 'Max Sensor' : resolution.toUpperCase(),
        captureMode: isFallbackScene ? 'preview' : 'sequential',
      },
    };
  };

  const handleSaveCapture = (openInStudio: boolean) => {
    const project = buildDraftProject();
    onCaptureSaved(project, openInStudio);
    setCapturedRear(null);
    setCapturedFront(null);
    setStage('rear');
    setFacing('environment');
    setActiveDeviceId(undefined);
  };

  const handleRetake = () => {
    setCapturedRear(null);
    setCapturedFront(null);
    setStage('rear');
    setFacing('environment');
    setActiveDeviceId(undefined);
  };

  const handleImportPair = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const rear = await readFileAsDataUrl(files[0]);
      const front = files[1] ? await readFileAsDataUrl(files[1]) : rear;
      setCapturedRear(rear);
      setCapturedFront(front);
      setStage('review');
      onNotify('success', files.length > 1 ? 'Imported dual perspective pair.' : 'Imported photo into context frame.');
    } catch {
      onNotify('error', 'Failed to read selected file.');
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      if (pinchDistanceRef.current !== null) {
        const delta = (dist - pinchDistanceRef.current) / 160;
        setZoom((z) => Math.max(0.5, Math.min(3, Number((z + delta).toFixed(2)))));
      }
      pinchDistanceRef.current = dist;
    }
  };

  const handleTouchEnd = () => {
    pinchDistanceRef.current = null;
  };

  useEffect(() => {
    const el = viewfinderRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => Math.max(0.5, Math.min(3, Number((z - e.deltaY * 0.002).toFixed(2)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [stage]);

  const previewAspectClass =
    aspectRatio === '16:9'
      ? 'aspect-video max-w-3xl'
      : aspectRatio === '1:1'
      ? 'aspect-square max-w-xl'
      : aspectRatio === '9:16'
      ? 'aspect-[9/16] max-h-[68vh]'
      : 'aspect-[3/4] max-h-[68vh]';

  // Review modal after completing 2-shot sequence
  if (stage === 'review' && capturedRear && capturedFront) {
    const draft = buildDraftProject();
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex flex-col">
        <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-zinc-800/80">
          <div className="text-sm font-medium text-zinc-200">
            Review Capture
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-400 font-mono">
            <span>{aspectRatio}</span>
            <span>·</span>
            <span>{resolution.toUpperCase()}</span>
          </div>
        </div>

        <div className="flex-1 flex flex-col lg:flex-row items-center justify-center gap-6 p-4 sm:p-8 max-w-6xl mx-auto w-full">
          <div className="w-full max-w-md aspect-[3/4] rounded-2xl overflow-hidden bg-zinc-900 shadow-2xl border border-zinc-800">
            <RenderedComposite project={draft} baseSize={720} alt="Captured context selfie preview" />
          </div>

          <div className="w-full max-w-sm space-y-6">
            <div className="space-y-1.5">
              <h2 className="text-2xl font-semibold tracking-tight text-white">
                Both perspectives ready
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Switch layout immediately, retake both shots, save to your local gallery, or open in the editing studio.
              </p>
            </div>

            <div className="space-y-2.5">
              <div className="text-xs font-medium text-zinc-400">Composition</div>
              <div className="grid grid-cols-3 gap-2">
                {COMPOSITION_TEMPLATES.slice(0, 6).map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`py-2 px-2.5 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap truncate ${
                      templateId === tpl.id
                        ? 'bg-white text-zinc-950 border-white'
                        : 'bg-zinc-900 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleSaveCapture(true)}
                className="w-full h-12 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Save & Edit in Studio</span>
              </button>
              <button
                type="button"
                onClick={() => handleSaveCapture(false)}
                className="w-full h-11 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Save to Gallery</span>
              </button>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleRetake}
                  className="h-11 rounded-xl border border-zinc-700 text-zinc-200 hover:bg-zinc-900 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Retake</span>
                </button>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="h-11 rounded-xl border border-zinc-800 text-zinc-400 hover:text-rose-400 hover:border-rose-900 text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Discard</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-4rem)] lg:h-[calc(100vh-4rem)] bg-zinc-950 text-zinc-100 flex flex-col lg:flex-row overflow-hidden">
      {/* Screen flash pulse for front-camera selfies */}
      {screenFlashPulse && (
        <div
          className="fixed inset-0 z-[90] bg-amber-50 pointer-events-none transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleImportPair}
        className="hidden"
      />

      {/* Main Viewfinder Stage */}
      <div className="flex-1 relative flex flex-col items-center justify-between px-4 py-4 lg:py-5 overflow-hidden bg-[#08080b]">
        <AsciiFlowerBackdrop variant="camera" />
        {/* Top Camera Controls Bar */}
        <div className="w-full max-w-3xl flex items-center justify-between gap-2 z-20">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleFlash}
              className={`min-w-[40px] h-10 px-2.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium ${
                flashOn ? 'glass-btn-active' : 'glass-btn'
              }`}
              aria-label={flashOn ? 'Disable flash' : 'Enable flash'}
              title={facing === 'user' ? 'Screen Flash' : 'Camera Flash'}
            >
              {facing === 'user' ? (
                <Sun className="w-4 h-4" />
              ) : flashOn ? (
                <Zap className="w-4 h-4" />
              ) : (
                <ZapOff className="w-4 h-4" />
              )}
              <span className="hidden sm:inline whitespace-nowrap">
                {facing === 'user' ? 'Screen Flash' : flashOn ? 'Flash On' : 'Flash'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleCycleTimer}
              className={`min-w-[40px] h-10 px-2.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium font-mono ${
                timerSec > 0 ? 'glass-btn-active' : 'glass-btn'
              }`}
              aria-label="Cycle capture timer"
            >
              <Timer className="w-4 h-4" />
              <span>{timerSec === 0 ? 'Off' : `${timerSec}s`}</span>
            </button>

            <button
              type="button"
              onClick={handleCycleGrid}
              className={`min-w-[40px] h-10 px-2.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium ${
                grid !== 'off' ? 'glass-btn-active' : 'glass-btn'
              }`}
              aria-label="Toggle alignment grid"
            >
              <Grid3x3 className="w-4 h-4" />
              <span className="hidden sm:inline capitalize whitespace-nowrap">{grid}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setAspectRatio((r) => (r === '3:4' ? '16:9' : r === '16:9' ? '1:1' : r === '1:1' ? '9:16' : '3:4'))
              }
              className="glass-btn h-10 px-3 rounded-full text-xs font-mono flex items-center gap-1.5 whitespace-nowrap"
              aria-label="Switch aspect ratio"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{aspectRatio}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setResolution((r) => (r === '720p' ? '1080p' : r === '1080p' ? 'max' : '720p'))
              }
              className="hidden sm:flex glass-btn h-10 px-3 rounded-full text-xs font-mono items-center whitespace-nowrap"
              aria-label="Switch camera resolution"
            >
              {resolution === 'max' ? '4K MAX' : resolution.toUpperCase()}
            </button>

            <button
              type="button"
              onClick={handleToggleLocation}
              disabled={locLoading}
              className={`min-w-[40px] h-10 px-2.5 rounded-full flex items-center justify-center gap-1.5 text-xs font-medium ${
                captureLocation ? 'glass-btn-active' : 'glass-btn'
              }`}
              aria-label="Tag current location"
            >
              <MapPin className="w-4 h-4" />
              {captureLocation && <span className="hidden sm:inline truncate max-w-[110px]">{captureLocation.label}</span>}
            </button>
          </div>
        </div>

        {/* Center Live Viewfinder */}
        <div
          ref={viewfinderRef}
          className={`relative w-full ${previewAspectClass} my-3 rounded-3xl overflow-hidden bg-zinc-900 border border-zinc-800 shadow-2xl select-none`}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Live Video Element */}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`w-full h-full object-cover transition-transform duration-150 ${
              streamReady ? 'opacity-100' : 'opacity-0'
            }`}
            style={{
              transform: `scale(${zoom}) ${facing === 'user' && settings.mirrorFrontSelfie ? 'scaleX(-1)' : ''}`,
            }}
          />

          {/* Graceful Viewfinder Preview when hardware camera is unavailable/denied */}
          {!streamReady && (
            <img
              src={stage === 'rear' ? currentSample.rear : currentSample.front}
              alt="Camera preview scene"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-150"
              style={{
                transform: `scale(${zoom})`,
              }}
            />
          )}

          {/* Alignment Grid Overlay */}
          {grid === 'thirds' && (
            <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-r border-b border-white/25" />
              <div className="border-b border-white/25" />
              <div className="border-r border-white/25" />
              <div className="border-r border-white/25" />
              <div />
            </div>
          )}
          {grid === 'crosshair' && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div className="w-12 h-[1px] bg-white/60" />
              <div className="absolute w-[1px] h-12 bg-white/60" />
              <div className="absolute w-16 h-16 rounded-full border border-white/30" />
            </div>
          )}
          {grid === 'golden' && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-[38.2%] inset-x-0 border-t border-white/25" />
              <div className="absolute top-[61.8%] inset-x-0 border-t border-white/25" />
              <div className="absolute left-[38.2%] inset-y-0 border-l border-white/25" />
              <div className="absolute left-[61.8%] inset-y-0 border-l border-white/25" />
            </div>
          )}

          {/* Captured Rear Thumbnail Inset during Sequential Step 2 */}
          {stage === 'front' && capturedRear && (
            <div className="absolute top-4 left-4 w-20 sm:w-24 aspect-[3/4] rounded-2xl overflow-hidden border-2 border-white shadow-xl bg-zinc-900">
              <img
                src={capturedRear}
                alt="Captured rear view"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Live Step Prompt Overlay with measured contrast scrim */}
          <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end justify-between">
            <div className="space-y-0.5">
              <div className="text-xs font-medium text-white">
                {stage === 'rear' ? 'Step 1 of 2 · Capture environment' : 'Step 2 of 2 · Capture your reaction'}
              </div>
              <div className="text-[11px] text-zinc-300">
                {isFallbackScene
                  ? `Preview mode (${currentSample.place}) — connect camera or import photos`
                  : `${facing === 'environment' ? 'Rear lens' : 'Front lens'} · Sequential dual capture`}
              </div>
            </div>
            {stage === 'front' && (
              <button
                type="button"
                onClick={handleRetake}
                className="text-xs font-medium text-white/90 hover:text-white underline underline-offset-2 whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>

          {/* Countdown Display */}
          {countdown !== null && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center z-30">
              <span className="text-7xl sm:text-8xl font-display font-semibold text-white tabular-nums drop-shadow-2xl">
                {countdown}
              </span>
            </div>
          )}
        </div>

        {/* Bottom Zoom + Primary Shutter Controls */}
        <div className="w-full max-w-xl flex flex-col items-center gap-3 z-20">
          {/* Zoom selector */}
          <div className="flex items-center gap-1 p-1 rounded-full bg-zinc-900/90 border border-zinc-800">
            {[0.5, 1, 2, 3].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setZoom(val)}
                className={`min-w-[42px] h-7 px-2 rounded-full text-xs font-mono transition-colors ${
                  Math.abs(zoom - val) < 0.15
                    ? 'bg-zinc-100 text-zinc-950 font-medium'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {val}×
              </button>
            ))}
          </div>

          {/* Main Shutter Row */}
          <div className="w-full flex items-center justify-around">
            {/* Gallery Shortcut */}
            <button
              type="button"
              onClick={onOpenGallery}
              className="glass-btn w-12 h-12 rounded-2xl overflow-hidden flex items-center justify-center shrink-0 p-0.5"
              aria-label="Open gallery"
            >
              {latestProject ? (
                <div className="w-full h-full rounded-[14px] overflow-hidden">
                  <RenderedComposite project={latestProject} baseSize={96} alt="Latest memory" />
                </div>
              ) : (
                <Camera className="w-5 h-5 text-zinc-200" />
              )}
            </button>

            {/* Primary Glass Shutter Button */}
            <button
              type="button"
              onClick={handleShutterPress}
              className="glass-btn w-[76px] h-[76px] rounded-full p-1.5 flex items-center justify-center active:scale-95 transition-transform shrink-0"
              aria-label={
                stage === 'rear'
                  ? 'Capture environment photo'
                  : 'Capture selfie reaction'
              }
            >
              <span
                className={`w-full h-full rounded-full transition-colors ${
                  stage === 'front' ? 'glass-btn-primary' : 'bg-white'
                }`}
              />
            </button>

            {/* Flip Camera Lens */}
            <button
              type="button"
              onClick={handleSwitchLens}
              className="glass-btn w-12 h-12 rounded-full flex items-center justify-center shrink-0"
              aria-label="Switch front and rear camera"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop / Bottom Side Controls Rail */}
      <aside className="lg:w-80 border-t lg:border-t-0 lg:border-l border-zinc-800 bg-zinc-950/95 p-5 flex flex-col gap-6 shrink-0">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Composition Layout</h2>
            <span className="text-xs text-zinc-500">Live target</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {COMPOSITION_TEMPLATES.slice(0, 6).map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setTemplateId(tpl.id)}
                className={`text-left px-3 py-2.5 rounded-xl border transition-colors ${
                  templateId === tpl.id
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                    : 'bg-zinc-900/80 text-zinc-300 border-zinc-800 hover:border-zinc-600'
                }`}
              >
                <div className="text-xs font-medium truncate">{tpl.name}</div>
                <div
                  className={`text-[11px] truncate ${
                    templateId === tpl.id ? 'text-zinc-600' : 'text-zinc-500'
                  }`}
                >
                  {tpl.category}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 pt-4 border-t border-zinc-800/80">
          <h3 className="text-sm font-semibold text-white">Quick Actions</h3>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full h-11 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-100 text-xs font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Import Pair from Device</span>
          </button>

          {isFallbackScene && (
            <button
              type="button"
              onClick={() => setSampleSceneIdx((i) => (i + 1) % samplePairs.length)}
              className="w-full h-10 px-4 rounded-xl border border-zinc-800 hover:bg-zinc-900 text-zinc-300 text-xs font-medium transition-colors"
            >
              Cycle Preview Scene
            </button>
          )}

          {cameraError && (
            <p className="text-xs text-zinc-400 leading-relaxed">
              {cameraError}
            </p>
          )}

          {devices.length > 1 && (
            <div className="space-y-1.5 pt-2">
              <label className="text-xs text-zinc-400">Detected Lenses</label>
              <select
                value={activeDeviceId || ''}
                onChange={(e) => setActiveDeviceId(e.target.value || undefined)}
                className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
              >
                <option value="">Automatic ({facing})</option>
                {devices.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
