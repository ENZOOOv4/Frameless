import { useEffect, useRef, useState } from 'react';
import { PhotoProject } from '../types/photo';
import { renderCompositionToCanvas } from '../utils/compositor';

interface RenderedCompositeProps {
  project: PhotoProject;
  baseSize?: number;
  className?: string;
  alt?: string;
}

export function RenderedComposite({
  project,
  baseSize = 480,
  className = '',
  alt,
}: RenderedCompositeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    if (!canvasRef.current) return;
    setHasError(false);
    const offscreen = document.createElement('canvas');
    renderCompositionToCanvas(offscreen, project, baseSize)
      .then(() => {
        if (!active || !canvasRef.current) return;
        const target = canvasRef.current;
        if (target.width !== offscreen.width) target.width = offscreen.width;
        if (target.height !== offscreen.height) target.height = offscreen.height;
        target.getContext('2d')?.drawImage(offscreen, 0, 0);
      })
      .catch(() => {
        if (active) setHasError(true);
      });
    return () => {
      active = false;
    };
  }, [
    project.id,
    project.rearImage,
    project.frontImage,
    project.templateId,
    project.aspectRatio,
    project.swapLayers,
    project.rearTransform,
    project.frontTransform,
    project.adjustments,
    project.frame,
    project.textOverlays,
    project.location,
    project.title,
    baseSize,
  ]);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-zinc-200 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 p-4 text-center ${className}`}
      >
        <span className="text-xs font-medium">{alt || project.title}</span>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt || project.title}
      className={`block w-full h-full object-cover ${className}`}
    />
  );
}
