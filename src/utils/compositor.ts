import {
  AspectRatioId,
  ColorPresetId,
  EditAdjustments,
  ExportFormat,
  LayerTransform,
  PhotoProject,
} from '../types/photo';
import { ASPECT_RATIOS, COLOR_PRESETS } from '../data/presets';

const MAX_IMAGE_CACHE = 24;
const imageCache = new Map<string, Promise<HTMLImageElement>>();
let cachedGrainCanvas: HTMLCanvasElement | null = null;

function getGrainPatternCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedGrainCanvas) return cachedGrainCanvas;
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 160;
  const ctx = c.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(c.width, c.height);
    const data = img.data;
    // Lightweight deterministic pseudo-random analog film grain
    let seed = 4271;
    for (let i = 0; i < data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const v = ((seed & 255) - 128) * 0.7 + 128;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  cachedGrainCanvas = c;
  return c;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  if (!src) return Promise.reject(new Error('Missing image source'));
  if (imageCache.has(src)) {
    const hit = imageCache.get(src)!;
    // Refresh recency
    imageCache.delete(src);
    imageCache.set(src, hit);
    return hit;
  }
  if (imageCache.size >= MAX_IMAGE_CACHE) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error(`Unable to load image: ${src.slice(0, 60)}`));
    };
    img.src = src;
  });
  imageCache.set(src, promise);
  return promise;
}

export function getCanvasDimensions(
  aspectRatio: AspectRatioId,
  baseSize: number
): { width: number; height: number } {
  const safeBase = Number.isFinite(baseSize) && baseSize > 0 ? baseSize : 1080;
  const entry = ASPECT_RATIOS.find((a) => a.id === aspectRatio) ?? ASPECT_RATIOS[0];
  const ratio = entry.ratio || 0.75;
  if (ratio >= 1) {
    return { width: Math.max(1, Math.round(safeBase)), height: Math.max(1, Math.round(safeBase / ratio)) };
  }
  return { width: Math.max(1, Math.round(safeBase * ratio)), height: Math.max(1, Math.round(safeBase)) };
}

function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function getEffectiveAdjustments(adj: EditAdjustments) {
  const presetDef = COLOR_PRESETS.find((p) => p.id === adj.preset);
  const preset = presetDef?.adjustments ?? {};
  const intensity = Math.max(0, Math.min(1, num(adj.presetIntensity, 100) / 100));

  return {
    exposure: Math.max(-100, Math.min(100, num(adj.exposure) + num(preset.exposure) * intensity)),
    brightness: Math.max(-100, Math.min(100, num(adj.brightness) + num(preset.brightness) * intensity)),
    contrast: Math.max(-100, Math.min(100, num(adj.contrast) + num(preset.contrast) * intensity)),
    highlights: Math.max(-100, Math.min(100, num(adj.highlights) + num(preset.highlights) * intensity)),
    shadows: Math.max(-100, Math.min(100, num(adj.shadows) + num(preset.shadows) * intensity)),
    saturation: Math.max(-100, Math.min(100, num(adj.saturation) + num(preset.saturation) * intensity)),
    temperature: Math.max(-100, Math.min(100, num(adj.temperature) + num(preset.temperature) * intensity)),
    tint: Math.max(-100, Math.min(100, num(adj.tint) + num(preset.tint) * intensity)),
    sharpness: Math.max(0, Math.min(100, num(adj.sharpness) + num(preset.sharpness) * intensity)),
    blur: Math.max(0, Math.min(20, num(adj.blur))),
    grain: Math.max(0, Math.min(100, num(adj.grain) + num(preset.grain) * intensity)),
    intensity,
    grading: presetDef?.grading ?? {},
  };
}

function buildFilterString(
  adj: ReturnType<typeof getEffectiveAdjustments>,
  extraBlurPx = 0
): string {
  const b =
    1 +
    adj.exposure / 110 +
    adj.brightness / 130 +
    adj.shadows / 420 +
    adj.highlights / 460;
  const c = 1 + adj.contrast / 96 + adj.sharpness / 300;
  const s = Math.max(0, 1 + adj.saturation / 100);
  const sepia = adj.temperature > 0 ? Math.min(0.32, adj.temperature / 260) : 0;
  const hue = (adj.temperature < 0 ? (adj.temperature / 100) * 14 : 0) + (adj.tint / 100) * 10;
  const totalBlur = adj.blur + extraBlurPx;
  const parts = [
    `brightness(${Math.max(0.25, b).toFixed(3)})`,
    `contrast(${Math.max(0.4, c).toFixed(3)})`,
    `saturate(${s.toFixed(3)})`,
  ];
  if (sepia > 0.005) parts.push(`sepia(${sepia.toFixed(3)})`);
  if (Math.abs(hue) > 0.2) parts.push(`hue-rotate(${hue.toFixed(1)}deg)`);
  if (totalBlur > 0.2) parts.push(`blur(${totalBlur.toFixed(1)}px)`);
  return parts.join(' ');
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  transform: LayerTransform,
  filterStr: string
) {
  ctx.save();
  ctx.filter = filterStr;
  const cx = dx + dw / 2;
  const cy = dy + dh / 2;
  ctx.translate(cx + transform.x * dw, cy + transform.y * dh);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.scale(
    transform.scale * (transform.flipX ? -1 : 1),
    transform.scale * (transform.flipY ? -1 : 1)
  );

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = dw / Math.max(1, dh);
  let renderW = dw;
  let renderH = dh;
  if (imgRatio > boxRatio) {
    renderH = dh;
    renderW = dh * imgRatio;
  } else {
    renderW = dw;
    renderH = dw / imgRatio;
  }
  ctx.drawImage(img, -renderW / 2, -renderH / 2, renderW, renderH);
  ctx.restore();
}

function applyColorGradingOverlays(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  adj: ReturnType<typeof getEffectiveAdjustments>
) {
  const intensity = adj.intensity;

  // Temperature wash
  if (adj.temperature > 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(255, 168, 76, ${Math.min(0.28, adj.temperature / 340)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (adj.temperature < -2) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(76, 162, 255, ${Math.min(0.3, Math.abs(adj.temperature) / 310)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Tint wash (green <-> magenta)
  if (adj.tint > 2) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(232, 121, 249, ${Math.min(0.18, adj.tint / 480)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  } else if (adj.tint < -2) {
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = `rgba(74, 222, 128, ${Math.min(0.18, Math.abs(adj.tint) / 480)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Split-toning shadows (multiply/soft-light tinted dark regions)
  if (adj.grading.shadowColor && intensity > 0.02) {
    ctx.save();
    ctx.globalAlpha = intensity;
    ctx.globalCompositeOperation = 'color';
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, adj.grading.shadowColor);
    g.addColorStop(0.65, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Split-toning highlights
  if (adj.grading.highlightColor && intensity > 0.02) {
    ctx.save();
    ctx.globalAlpha = intensity;
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, adj.grading.highlightColor);
    g.addColorStop(0.7, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Vintage Film faded black matte lift
  if (adj.grading.fadeBlack && intensity > 0.02) {
    ctx.save();
    ctx.globalAlpha = adj.grading.fadeBlack * intensity;
    ctx.globalCompositeOperation = 'lighten';
    ctx.fillStyle = '#3f3a36';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Subtle cinematic vignette
  if (adj.grading.vignette && intensity > 0.02) {
    ctx.save();
    const grad = ctx.createRadialGradient(
      w / 2,
      h / 2,
      Math.min(w, h) * 0.34,
      w / 2,
      h / 2,
      Math.max(w, h) * 0.78
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${(adj.grading.vignette * intensity).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // Analog film grain (scaled gently for performance & realism)
  const grainAmount = Math.min(0.32, (adj.grain / 100) * 0.24);
  if (grainAmount > 0.015) {
    const grainCanvas = getGrainPatternCanvas();
    if (grainCanvas) {
      ctx.save();
      ctx.globalAlpha = grainAmount;
      ctx.globalCompositeOperation = 'overlay';
      const pattern = ctx.createPattern(grainCanvas, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();
    }
  }
}

export function formatStampDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export async function renderPresetPreviewToCanvas(
  canvas: HTMLCanvasElement,
  src: string,
  presetId: ColorPresetId,
  size = 160
): Promise<void> {
  canvas.width = size;
  canvas.height = Math.round(size * 1.15);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  try {
    const img = await loadImageElement(src);
    const adj = getEffectiveAdjustments({
      exposure: 0,
      brightness: 0,
      contrast: 0,
      highlights: 0,
      shadows: 0,
      saturation: 0,
      temperature: 0,
      tint: 0,
      sharpness: 0,
      blur: 0,
      grain: 0,
      preset: presetId,
      presetIntensity: 100,
    });
    drawCoverImage(
      ctx,
      img,
      0,
      0,
      canvas.width,
      canvas.height,
      { x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false },
      buildFilterString(adj, 0)
    );
    applyColorGradingOverlays(ctx, canvas.width, canvas.height, adj);
  } catch {
    const def = COLOR_PRESETS.find((p) => p.id === presetId);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (def) {
      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, '#27272a');
      grad.addColorStop(1, '#09090b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
}

export async function renderCompositionToCanvas(
  canvas: HTMLCanvasElement,
  project: PhotoProject,
  baseSize = 1080,
  options?: { ignoreEdits?: boolean }
): Promise<void> {
  const { width, height } = getCanvasDimensions(project.aspectRatio, baseSize);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const scaleFactor = width / 810;
  const frame = project.frame;
  const rawAdj: EditAdjustments = options?.ignoreEdits
    ? {
        exposure: 0,
        brightness: 0,
        contrast: 0,
        highlights: 0,
        shadows: 0,
        saturation: 0,
        temperature: 0,
        tint: 0,
        sharpness: 0,
        blur: 0,
        grain: 0,
        preset: 'clean-natural',
        presetIntensity: 0,
      }
    : project.adjustments;

  const adj = getEffectiveAdjustments(rawAdj);
  const mainFilter = buildFilterString(adj, 0);
  const bgBlurFilter = buildFilterString(adj, frame.bgBlur * scaleFactor);

  const isFilmstrip = project.templateId === 'filmstrip-dual';
  const bgFill = isFilmstrip ? '#09090B' : frame.color || '#09090B';
  ctx.fillStyle = bgFill;
  ctx.fillRect(0, 0, width, height);

  const primarySrc = project.swapLayers ? project.frontImage : project.rearImage;
  const secondarySrc = project.swapLayers ? project.rearImage : project.frontImage;
  const primaryTransform = project.swapLayers ? project.frontTransform : project.rearTransform;
  const secondaryTransform = project.swapLayers ? project.rearTransform : project.frontTransform;

  let primaryImg: HTMLImageElement | null = null;
  let secondaryImg: HTMLImageElement | null = null;

  try {
    primaryImg = await loadImageElement(primarySrc);
  } catch {
    primaryImg = null;
  }
  try {
    secondaryImg = await loadImageElement(secondarySrc);
  } catch {
    secondaryImg = null;
  }

  const drawFallback = (x: number, y: number, w: number, h: number, label: string) => {
    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    grad.addColorStop(0, '#27272a');
    grad.addColorStop(1, '#09090b');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = `500 ${Math.round(18 * scaleFactor)}px "DM Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2);
  };

  const pad = Math.round(frame.thickness * scaleFactor);
  const isPostcard = project.templateId === 'polaroid-postcard';
  const bottomPad = isPostcard ? Math.round(Math.max(pad * 3.4, height * 0.14)) : pad;
  const innerX = pad;
  const innerY = pad;
  const innerW = Math.max(100, width - pad * 2);
  const innerH = Math.max(100, height - pad - bottomPad);

  const drawPrimaryInBox = (
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    useBgBlur: boolean
  ) => {
    ctx.save();
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    if (primaryImg) {
      drawCoverImage(
        ctx,
        primaryImg,
        x,
        y,
        w,
        h,
        primaryTransform,
        useBgBlur ? bgBlurFilter : mainFilter
      );
    } else {
      drawFallback(x, y, w, h, 'Primary Perspective');
    }
    ctx.restore();
  };

  const drawSecondaryInBox = (x: number, y: number, w: number, h: number, radius: number) => {
    ctx.save();
    roundedRectPath(ctx, x, y, w, h, radius);
    ctx.clip();
    if (secondaryImg) {
      drawCoverImage(ctx, secondaryImg, x, y, w, h, secondaryTransform, mainFilter);
    } else {
      drawFallback(x, y, w, h, 'Reaction Perspective');
    }
    ctx.restore();
  };

  if (project.templateId === 'split-horizontal') {
    const gap = Math.max(pad > 0 ? Math.round(pad * 0.45) : 0, Math.round(4 * scaleFactor));
    const halfH = (innerH - gap) / 2;
    const r = Math.round(frame.radius * 0.35 * scaleFactor);
    drawPrimaryInBox(innerX, innerY, innerW, halfH, r, false);
    drawSecondaryInBox(innerX, innerY + halfH + gap, innerW, halfH, r);
  } else if (project.templateId === 'split-vertical' || project.templateId === 'diptych-frame') {
    const gap =
      project.templateId === 'diptych-frame'
        ? Math.max(Math.round(14 * scaleFactor), Math.round(pad * 0.65))
        : Math.max(pad > 0 ? Math.round(pad * 0.45) : 0, Math.round(4 * scaleFactor));
    const halfW = (innerW - gap) / 2;
    const r = Math.round(frame.radius * 0.28 * scaleFactor);
    drawPrimaryInBox(innerX, innerY, halfW, innerH, r, false);
    drawSecondaryInBox(innerX + halfW + gap, innerY, halfW, innerH, r);
  } else if (project.templateId === 'filmstrip-dual') {
    const stripPad = Math.max(pad, Math.round(28 * scaleFactor));
    const sideRail = Math.round(44 * scaleFactor);
    const frameX = stripPad + sideRail * 0.4;
    const frameW = width - frameX * 2;
    const gap = Math.round(22 * scaleFactor);
    const frameH = (height - stripPad * 2 - gap) / 2;
    drawPrimaryInBox(frameX, stripPad, frameW, frameH, 4 * scaleFactor, false);
    drawSecondaryInBox(frameX, stripPad + frameH + gap, frameW, frameH, 4 * scaleFactor);

    ctx.save();
    ctx.fillStyle = '#27272A';
    const holeW = Math.round(10 * scaleFactor);
    const holeH = Math.round(18 * scaleFactor);
    const holeR = Math.round(2.5 * scaleFactor);
    const count = Math.floor((height - 24 * scaleFactor) / (44 * scaleFactor));
    for (let i = 0; i < count; i++) {
      const hy = 22 * scaleFactor + i * 44 * scaleFactor;
      roundedRectPath(ctx, Math.round(14 * scaleFactor), hy, holeW, holeH, holeR);
      ctx.fill();
      roundedRectPath(ctx, width - Math.round(14 * scaleFactor) - holeW, hy, holeW, holeH, holeR);
      ctx.fill();
    }
    ctx.restore();
  } else if (project.templateId === 'editorial-inset') {
    drawPrimaryInBox(0, 0, width, height, 0, true);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    const plateW = innerW * 0.72;
    const plateH = innerH * 0.62;
    const plateX = (width - plateW) / 2;
    const plateY = (height - plateH) / 2 - 20 * scaleFactor;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 32 * scaleFactor;
    ctx.shadowOffsetY = 12 * scaleFactor;
    ctx.fillStyle = frame.color || '#FFFFFF';
    roundedRectPath(
      ctx,
      plateX - 10 * scaleFactor,
      plateY - 10 * scaleFactor,
      plateW + 20 * scaleFactor,
      plateH + 20 * scaleFactor,
      Math.round(frame.radius * 0.5 * scaleFactor)
    );
    ctx.fill();
    ctx.restore();
    drawSecondaryInBox(plateX, plateY, plateW, plateH, Math.round(frame.radius * 0.35 * scaleFactor));
  } else {
    const baseRadius = pad > 0 ? Math.round(10 * scaleFactor) : 0;
    drawPrimaryInBox(innerX, innerY, innerW, innerH, baseRadius, frame.bgBlur > 0);

    const pipW = Math.round(innerW * frame.pipSize);
    const isCircle = project.templateId === 'pip-circle';
    const pipH = isCircle ? pipW : Math.round(pipW * 1.33);
    const pipCenterX = innerX + innerW * frame.pipX;
    const pipCenterY = innerY + innerH * frame.pipY;
    const pipX = Math.max(
      innerX + 12 * scaleFactor,
      Math.min(innerX + innerW - pipW - 12 * scaleFactor, pipCenterX - pipW / 2)
    );
    const pipY = Math.max(
      innerY + 12 * scaleFactor,
      Math.min(innerY + innerH - pipH - 12 * scaleFactor, pipCenterY - pipH / 2)
    );
    const pipRadius = isCircle ? pipW / 2 : Math.round(frame.radius * scaleFactor);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 24 * scaleFactor;
    ctx.shadowOffsetY = 8 * scaleFactor;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    roundedRectPath(
      ctx,
      pipX - 3.5 * scaleFactor,
      pipY - 3.5 * scaleFactor,
      pipW + 7 * scaleFactor,
      pipH + 7 * scaleFactor,
      pipRadius + 3.5 * scaleFactor
    );
    ctx.fill();
    ctx.restore();

    drawSecondaryInBox(pipX, pipY, pipW, pipH, pipRadius);
  }

  // Apply Lightroom-inspired split-toning, fade, vignette, and film grain
  if (!options?.ignoreEdits) {
    applyColorGradingOverlays(ctx, width, height, adj);
  }

  // Date & Location Stamp
  const showDate = frame.showDateStamp;
  const showLoc = frame.showLocationStamp && Boolean(project.location?.label || project.location?.city);
  if ((showDate || showLoc) && !options?.ignoreEdits) {
    const locText = project.location
      ? [project.location.label, project.location.city].filter(Boolean).join(', ')
      : '';
    const dateText = formatStampDate(project.createdAt);
    const stampParts: string[] = [];
    if (showLoc && locText) stampParts.push(locText);
    if (showDate) stampParts.push(dateText);
    const stampText = stampParts.join(' · ');

    if (isPostcard) {
      const darkFrame = bgFill === '#09090B' || bgFill === '#111113' || bgFill === '#1E293B' || bgFill === '#2E1065';
      ctx.save();
      ctx.fillStyle = darkFrame ? '#F4F4F5' : '#18181B';
      ctx.font = `500 ${Math.round(22 * scaleFactor)}px "Outfit", sans-serif`;
      ctx.textAlign = 'left';
      ctx.fillText(
        project.title || 'Context Memory',
        innerX + 4 * scaleFactor,
        height - bottomPad + 46 * scaleFactor
      );
      ctx.fillStyle = darkFrame ? '#A1A1AA' : '#52525B';
      ctx.font = `400 ${Math.round(16 * scaleFactor)}px "IBM Plex Mono", monospace`;
      ctx.fillText(stampText, innerX + 4 * scaleFactor, height - bottomPad + 78 * scaleFactor);
      ctx.restore();
    } else {
      const margin = Math.round(28 * scaleFactor);
      const isTop = frame.stampPosition === 'top-left';
      const isRight = frame.stampPosition === 'bottom-right';
      const textY = isTop ? innerY + margin + 10 * scaleFactor : innerY + innerH - margin;
      const textX = isRight ? innerX + innerW - margin : innerX + margin;

      ctx.save();
      if (!isTop) {
        const scrim = ctx.createLinearGradient(
          0,
          innerY + innerH - 120 * scaleFactor,
          0,
          innerY + innerH
        );
        scrim.addColorStop(0, 'rgba(0,0,0,0)');
        scrim.addColorStop(1, 'rgba(0,0,0,0.56)');
        ctx.fillStyle = scrim;
        ctx.fillRect(innerX, innerY + innerH - 120 * scaleFactor, innerW, 120 * scaleFactor);
      }

      if (frame.stampStyle === 'film') {
        ctx.fillStyle = 'rgba(255, 198, 92, 0.94)';
        ctx.font = `500 ${Math.round(18 * scaleFactor)}px "IBM Plex Mono", monospace`;
        ctx.shadowColor = 'rgba(234, 88, 12, 0.55)';
        ctx.shadowBlur = 8 * scaleFactor;
      } else if (frame.stampStyle === 'minimal') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = `400 ${Math.round(16 * scaleFactor)}px "IBM Plex Mono", monospace`;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
        ctx.shadowBlur = 6 * scaleFactor;
      } else {
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `500 ${Math.round(18 * scaleFactor)}px "DM Sans", sans-serif`;
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 10 * scaleFactor;
      }
      ctx.textAlign = isRight ? 'right' : 'left';
      ctx.fillText(stampText, textX, textY);
      ctx.restore();
    }
  }

  // Custom Text Overlays
  if (!options?.ignoreEdits && project.textOverlays.length > 0) {
    for (const overlay of project.textOverlays) {
      if (!overlay.text.trim()) continue;
      ctx.save();
      const fontFamily =
        overlay.fontStyle === 'display'
          ? '"Outfit", sans-serif'
          : overlay.fontStyle === 'mono'
          ? '"IBM Plex Mono", monospace'
          : '"DM Sans", sans-serif';
      ctx.font = `600 ${Math.round(overlay.size * scaleFactor)}px ${fontFamily}`;
      ctx.fillStyle = overlay.color || '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 10 * scaleFactor;
      ctx.fillText(overlay.text, overlay.x * width, overlay.y * height);
      ctx.restore();
    }
  }
}

export async function renderThumbnailDataUrl(
  project: PhotoProject,
  size = 480
): Promise<string> {
  const canvas = document.createElement('canvas');
  await renderCompositionToCanvas(canvas, project, size);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export async function exportProjectToBlob(
  project: PhotoProject,
  resolution: '1080p' | '1440p' | 'max',
  format: ExportFormat,
  quality: number
): Promise<{ blob: Blob; width: number; height: number }> {
  const baseSize = resolution === 'max' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  const canvas = document.createElement('canvas');
  await renderCompositionToCanvas(canvas, project, baseSize);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Export encoding failed.'));
      },
      format,
      format === 'image/png' ? undefined : quality
    );
  });
  return { blob, width: canvas.width, height: canvas.height };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function shareImageBlob(
  blob: Blob,
  title: string,
  filename: string
): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: blob.type });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    await navigator.share({
      title,
      text: `${title} — captured with Frameless`,
      files: [file],
    });
    return 'shared';
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}
