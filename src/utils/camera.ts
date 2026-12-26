import { CameraFacing } from '../types/photo';

export interface CameraDeviceInfo {
  deviceId: string;
  label: string;
  facing: CameraFacing | 'unknown';
}

export async function listVideoDevices(): Promise<CameraDeviceInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === 'videoinput')
      .map((d, idx) => {
        const lower = (d.label || '').toLowerCase();
        let facing: CameraFacing | 'unknown' = 'unknown';
        if (
          lower.includes('front') ||
          lower.includes('user') ||
          lower.includes('selfie') ||
          lower.includes('facetime')
        ) {
          facing = 'user';
        } else if (
          lower.includes('back') ||
          lower.includes('rear') ||
          lower.includes('environment')
        ) {
          facing = 'environment';
        }
        return {
          deviceId: d.deviceId,
          label: d.label || `Camera ${idx + 1}`,
          facing,
        };
      });
  } catch {
    return [];
  }
}

export function getResolutionConstraints(res: '720p' | '1080p' | 'max') {
  if (res === '720p') {
    return { width: { ideal: 1280 }, height: { ideal: 720 } };
  }
  if (res === 'max') {
    return { width: { ideal: 3840 }, height: { ideal: 2160 } };
  }
  return { width: { ideal: 1920 }, height: { ideal: 1080 } };
}

export async function startCameraStream(
  facing: CameraFacing,
  resolution: '720p' | '1080p' | 'max',
  deviceId?: string
): Promise<MediaStream> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera access is not available in this browser.');
  }

  const res = getResolutionConstraints(resolution);

  if (deviceId) {
    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: deviceId }, ...res },
        audio: false,
      });
    } catch {
      // Fallback to facingMode when exact deviceId is unavailable/overconstrained
    }
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, ...res },
      audio: false,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'OverconstrainedError') {
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
    throw err;
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch {
      // ignore
    }
  });
}

export function captureVideoFrame(
  video: HTMLVideoElement,
  mirror: boolean,
  zoom: number
): string {
  if (!video || video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return '';
  }
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const canvas = document.createElement('canvas');
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const safeZoom = Math.max(1, Number.isFinite(zoom) ? zoom : 1);
  const cropW = vw / safeZoom;
  const cropH = vh / safeZoom;
  const sx = (vw - cropW) / 2;
  const sy = (vh - cropH) / 2;

  ctx.save();
  if (mirror) {
    ctx.translate(vw, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, vw, vh);
  ctx.restore();

  try {
    return canvas.toDataURL('image/jpeg', 0.92);
  } catch {
    return '';
  }
}

export function checkTorchSupport(stream: MediaStream | null): boolean {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== 'function') return false;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
    return Boolean(caps.torch);
  } catch {
    return false;
  }
}

export async function setTorchEnabled(
  stream: MediaStream | null,
  enabled: boolean
): Promise<boolean> {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track) return false;
  try {
    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}
