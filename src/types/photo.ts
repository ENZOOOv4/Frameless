export type AppTab = 'home' | 'camera' | 'gallery' | 'create' | 'settings';

export type ThemeMode = 'system' | 'light' | 'dark';

export type GalleryViewMode = 'grid' | 'timeline' | 'calendar' | 'locations';

export type CompositionTemplateId =
  | 'pip-top-left'
  | 'pip-top-right'
  | 'pip-bottom-right'
  | 'pip-circle'
  | 'split-vertical'
  | 'split-horizontal'
  | 'polaroid-postcard'
  | 'diptych-frame'
  | 'filmstrip-dual'
  | 'editorial-inset';

export type AspectRatioId = '3:4' | '4:5' | '1:1' | '9:16' | '16:9';

export type ColorPresetId =
  | 'clean-natural'
  | 'teal-orange'
  | 'moody-dark'
  | 'golden-hour'
  | 'vintage-film'
  | 'arctic-blue';

export type GridOverlayType = 'off' | 'thirds' | 'crosshair' | 'golden';

export type ResolutionPreset = '720p' | '1080p' | '1440p' | 'max';

export type ExportFormat = 'image/jpeg' | 'image/png';

export type CameraFacing = 'environment' | 'user';

export interface LayerTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

export interface EditAdjustments {
  exposure: number; // -100 to 100
  brightness: number; // -100 to 100
  contrast: number; // -100 to 100
  highlights: number; // -100 to 100
  shadows: number; // -100 to 100
  saturation: number; // -100 to 100
  temperature: number; // -100 (cool) to 100 (warm)
  tint: number; // -100 (green) to 100 (magenta)
  sharpness: number; // 0 to 100
  blur: number; // 0 to 20
  grain: number; // 0 to 100
  preset: ColorPresetId;
  presetIntensity: number; // 0 to 100
}

export interface FrameStyle {
  thickness: number;
  radius: number;
  color: string;
  bgBlur: number;
  showDateStamp: boolean;
  showLocationStamp: boolean;
  stampStyle: 'clean' | 'film' | 'minimal';
  stampPosition: 'bottom-left' | 'bottom-right' | 'top-left';
  pipSize: number;
  pipX: number;
  pipY: number;
}

export interface TextOverlay {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  size: number;
  fontStyle: 'sans' | 'display' | 'mono';
}

export interface LocationMeta {
  label: string;
  city: string;
  country: string;
  lat?: number;
  lng?: number;
  source: 'gps' | 'manual';
}

export interface CameraInfo {
  rearLabel?: string;
  frontLabel?: string;
  resolution?: string;
  captureMode: 'sequential' | 'simultaneous' | 'imported' | 'preview';
}

export interface PhotoProject {
  id: string;
  title: string;
  rearImage: string;
  frontImage: string;
  rearOriginal: string;
  frontOriginal: string;
  thumbnail: string;
  templateId: CompositionTemplateId;
  aspectRatio: AspectRatioId;
  swapLayers: boolean;
  rearTransform: LayerTransform;
  frontTransform: LayerTransform;
  adjustments: EditAdjustments;
  frame: FrameStyle;
  textOverlays: TextOverlay[];
  location: LocationMeta | null;
  createdAt: string;
  updatedAt: string;
  isFavorite: boolean;
  isEdited: boolean;
  preserveOriginals: boolean;
  cameraInfo: CameraInfo;
  isSample?: boolean;
}

export interface AppSettings {
  theme: ThemeMode;
  defaultFacing: CameraFacing;
  mirrorFrontSelfie: boolean;
  defaultGrid: GridOverlayType;
  defaultTimer: 0 | 3 | 5 | 10;
  screenFlashEnabled: boolean;
  cameraResolution: '720p' | '1080p' | 'max';
  defaultTemplate: CompositionTemplateId;
  exportFormat: ExportFormat;
  exportQuality: number;
  exportResolution: '1080p' | '1440p' | 'max';
  preserveOriginals: boolean;
  locationEnabled: boolean;
  autoStampDate: boolean;
  autoStampLocation: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
