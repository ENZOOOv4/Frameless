import {
  AspectRatioId,
  ColorPresetId,
  CompositionTemplateId,
  EditAdjustments,
  FrameStyle,
  LayerTransform,
  PhotoProject,
} from '../types/photo';

export interface CompositionTemplateDef {
  id: CompositionTemplateId;
  name: string;
  description: string;
  category: 'PiP' | 'Split' | 'Print';
  defaultPipX?: number;
  defaultPipY?: number;
  defaultPipSize?: number;
  defaultRadius?: number;
  defaultThickness?: number;
}

export const COMPOSITION_TEMPLATES: CompositionTemplateDef[] = [
  {
    id: 'pip-top-left',
    name: 'Corner Left',
    description: 'Floating selfie in upper left corner',
    category: 'PiP',
    defaultPipX: 0.22,
    defaultPipY: 0.21,
    defaultPipSize: 0.32,
    defaultRadius: 28,
    defaultThickness: 0,
  },
  {
    id: 'pip-top-right',
    name: 'Corner Right',
    description: 'Floating selfie in upper right corner',
    category: 'PiP',
    defaultPipX: 0.78,
    defaultPipY: 0.21,
    defaultPipSize: 0.32,
    defaultRadius: 28,
    defaultThickness: 0,
  },
  {
    id: 'pip-bottom-right',
    name: 'Anchor Lower',
    description: 'Reaction inset along lower right edge',
    category: 'PiP',
    defaultPipX: 0.76,
    defaultPipY: 0.74,
    defaultPipSize: 0.34,
    defaultRadius: 24,
    defaultThickness: 0,
  },
  {
    id: 'pip-circle',
    name: 'Portrait Lens',
    description: 'Circular reaction bubble with ring',
    category: 'PiP',
    defaultPipX: 0.76,
    defaultPipY: 0.2,
    defaultPipSize: 0.3,
    defaultRadius: 64,
    defaultThickness: 0,
  },
  {
    id: 'split-horizontal',
    name: 'Horizon Split',
    description: 'Stacked equal top and bottom frames',
    category: 'Split',
    defaultRadius: 0,
    defaultThickness: 0,
  },
  {
    id: 'split-vertical',
    name: 'Side by Side',
    description: 'Balanced left and right perspective',
    category: 'Split',
    defaultRadius: 0,
    defaultThickness: 0,
  },
  {
    id: 'polaroid-postcard',
    name: 'Postcard Print',
    description: 'Wide bottom paper margin for stamps',
    category: 'Print',
    defaultPipX: 0.76,
    defaultPipY: 0.22,
    defaultPipSize: 0.3,
    defaultRadius: 18,
    defaultThickness: 28,
  },
  {
    id: 'diptych-frame',
    name: 'Gallery Diptych',
    description: 'Matted twin print with crisp border',
    category: 'Print',
    defaultRadius: 8,
    defaultThickness: 24,
  },
  {
    id: 'filmstrip-dual',
    name: '35mm Strip',
    description: 'Analog dark film frame pairing',
    category: 'Print',
    defaultRadius: 6,
    defaultThickness: 20,
  },
  {
    id: 'editorial-inset',
    name: 'Editorial Frame',
    description: 'Full-bleed backdrop with floating plate',
    category: 'Print',
    defaultPipX: 0.5,
    defaultPipY: 0.5,
    defaultPipSize: 0.58,
    defaultRadius: 16,
    defaultThickness: 18,
  },
];

export interface ColorGradeOverlay {
  shadowColor?: string; // e.g. 'rgba(13, 148, 136, 0.24)'
  highlightColor?: string; // e.g. 'rgba(251, 146, 60, 0.22)'
  fadeBlack?: number; // 0 to 0.22
  grain?: number; // 0 to 0.28
  vignette?: number; // 0 to 0.35
}

export interface ColorPresetDef {
  id: ColorPresetId;
  index: string;
  name: string;
  shortName: string;
  description: string;
  swatch: string;
  adjustments: Partial<EditAdjustments>;
  grading: ColorGradeOverlay;
}

export const COLOR_PRESETS: ColorPresetDef[] = [
  {
    id: 'teal-orange',
    index: '01',
    name: 'Cinematic Teal & Orange',
    shortName: 'Teal & Orange',
    description: 'Teal shadows, warm orange highlights, cinematic contrast.',
    swatch: 'linear-gradient(135deg, #0d9488 0%, #115e59 42%, #f97316 100%)',
    adjustments: {
      exposure: 2,
      contrast: 22,
      highlights: -10,
      shadows: -8,
      saturation: -6,
      temperature: 14,
      tint: -4,
      sharpness: 14,
    },
    grading: {
      shadowColor: 'rgba(10, 118, 128, 0.26)',
      highlightColor: 'rgba(255, 148, 66, 0.22)',
      vignette: 0.22,
    },
  },
  {
    id: 'moody-dark',
    index: '02',
    name: 'Moody Dark',
    shortName: 'Moody Dark',
    description: 'Deep shadows, rich blacks, muted cool atmosphere.',
    swatch: 'linear-gradient(135deg, #09090b 0%, #1e293b 55%, #475569 100%)',
    adjustments: {
      exposure: -18,
      contrast: 24,
      highlights: -26,
      shadows: -28,
      saturation: -28,
      temperature: -12,
      tint: 2,
      sharpness: 10,
    },
    grading: {
      shadowColor: 'rgba(30, 48, 72, 0.28)',
      highlightColor: 'rgba(180, 195, 210, 0.08)',
      vignette: 0.34,
    },
  },
  {
    id: 'golden-hour',
    index: '03',
    name: 'Golden Hour',
    shortName: 'Golden Hour',
    description: 'Warm amber sunlight, glowing highlights, soft contrast.',
    swatch: 'linear-gradient(135deg, #fde68a 0%, #f59e0b 52%, #b45309 100%)',
    adjustments: {
      exposure: 10,
      contrast: 6,
      highlights: -6,
      shadows: 16,
      saturation: 14,
      temperature: 34,
      tint: 8,
      sharpness: 6,
    },
    grading: {
      shadowColor: 'rgba(146, 64, 14, 0.14)',
      highlightColor: 'rgba(253, 210, 118, 0.28)',
      vignette: 0.12,
    },
  },
  {
    id: 'vintage-film',
    index: '04',
    name: 'Vintage Film',
    shortName: 'Vintage Film',
    description: 'Faded blacks, warm undertones, subtle analog grain.',
    swatch: 'linear-gradient(135deg, #d6c5a3 0%, #a08360 55%, #44403c 100%)',
    adjustments: {
      exposure: 4,
      contrast: -12,
      highlights: -18,
      shadows: 24,
      saturation: -18,
      temperature: 18,
      tint: 6,
      grain: 28,
    },
    grading: {
      shadowColor: 'rgba(68, 60, 52, 0.24)',
      highlightColor: 'rgba(245, 222, 179, 0.16)',
      fadeBlack: 0.14,
      grain: 0.22,
      vignette: 0.18,
    },
  },
  {
    id: 'clean-natural',
    index: '05',
    name: 'Clean Natural',
    shortName: 'Clean Natural',
    description: 'Balanced white balance, natural skin tones, soft clarity.',
    swatch: 'linear-gradient(135deg, #f4f4f5 0%, #a1a1aa 55%, #52525b 100%)',
    adjustments: {
      exposure: 4,
      contrast: 6,
      highlights: -4,
      shadows: 8,
      saturation: 2,
      temperature: 0,
      tint: 0,
      sharpness: 8,
    },
    grading: {},
  },
  {
    id: 'arctic-blue',
    index: '06',
    name: 'Arctic Blue',
    shortName: 'Arctic Blue',
    description: 'Icy cool shadows, crisp highlights, clean cinematic blue.',
    swatch: 'linear-gradient(135deg, #e0f2fe 0%, #38bdf8 48%, #1e3a8a 100%)',
    adjustments: {
      exposure: 2,
      contrast: 16,
      highlights: 10,
      shadows: -6,
      saturation: -20,
      temperature: -36,
      tint: -8,
      sharpness: 16,
    },
    grading: {
      shadowColor: 'rgba(14, 74, 148, 0.28)',
      highlightColor: 'rgba(186, 230, 253, 0.22)',
      vignette: 0.16,
    },
  },
];

export const ASPECT_RATIOS: { id: AspectRatioId; label: string; ratio: number }[] = [
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
];

export const FRAME_COLORS = [
  { label: 'Obsidian', value: '#09090B' },
  { label: 'Deep Slate', value: '#1E293B' },
  { label: 'Chalk White', value: '#FFFFFF' },
  { label: 'Warm Paper', value: '#F5F0E8' },
  { label: 'Orchid Tint', value: '#2E1065' },
  { label: 'Petal Rose', value: '#E11D48' },
];

export const DEFAULT_TRANSFORM: LayerTransform = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
};

export const DEFAULT_ADJUSTMENTS: EditAdjustments = {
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
  presetIntensity: 100,
};

export const DEFAULT_FRAME: FrameStyle = {
  thickness: 0,
  radius: 28,
  color: '#09090B',
  bgBlur: 0,
  showDateStamp: true,
  showLocationStamp: true,
  stampStyle: 'clean',
  stampPosition: 'bottom-left',
  pipSize: 0.32,
  pipX: 0.22,
  pipY: 0.21,
};

export const SAMPLE_IMAGES = {
  kyotoRear: '/src/assets/images/kyoto_rear_1798314227475.jpg',
  kyotoFront: '/src/assets/images/kyoto_front_1798314227457.jpg',
  coastRear: '/src/assets/images/coast_rear_1798314228859.jpg',
  coastFront: '/src/assets/images/coast_front_1798314229054.jpg',
  cafeRear: '/src/assets/images/cafe_rear_1798314228945.jpg',
  cafeFront: '/src/assets/images/cafe_front_1798314229626.jpg',
};

export function createSampleProjects(): PhotoProject[] {
  return [
    {
      id: 'sample-kyoto-sunset',
      title: 'Higashiyama Lantern Dusk',
      rearImage: SAMPLE_IMAGES.kyotoRear,
      frontImage: SAMPLE_IMAGES.kyotoFront,
      rearOriginal: SAMPLE_IMAGES.kyotoRear,
      frontOriginal: SAMPLE_IMAGES.kyotoFront,
      thumbnail: '',
      templateId: 'pip-top-left',
      aspectRatio: '3:4',
      swapLayers: false,
      rearTransform: { ...DEFAULT_TRANSFORM },
      frontTransform: { ...DEFAULT_TRANSFORM },
      adjustments: { ...DEFAULT_ADJUSTMENTS, preset: 'golden-hour', presetIntensity: 85 },
      frame: { ...DEFAULT_FRAME, showDateStamp: true, showLocationStamp: true },
      textOverlays: [],
      location: {
        label: 'Higashiyama Terrace',
        city: 'Kyoto',
        country: 'Japan',
        lat: 34.9949,
        lng: 135.785,
        source: 'manual',
      },
      createdAt: '2026-12-18T16:48:00.000Z',
      updatedAt: '2026-12-18T16:52:00.000Z',
      isFavorite: true,
      isEdited: true,
      preserveOriginals: true,
      cameraInfo: {
        rearLabel: '24mm Wide Lens',
        frontLabel: 'Front Selfie Camera',
        resolution: '3072 × 4096',
        captureMode: 'sequential',
      },
      isSample: true,
    },
    {
      id: 'sample-coast-drive',
      title: 'Pacific Cliff Overlook',
      rearImage: SAMPLE_IMAGES.coastRear,
      frontImage: SAMPLE_IMAGES.coastFront,
      rearOriginal: SAMPLE_IMAGES.coastRear,
      frontOriginal: SAMPLE_IMAGES.coastFront,
      thumbnail: '',
      templateId: 'split-horizontal',
      aspectRatio: '3:4',
      swapLayers: false,
      rearTransform: { ...DEFAULT_TRANSFORM },
      frontTransform: { ...DEFAULT_TRANSFORM },
      adjustments: {
        ...DEFAULT_ADJUSTMENTS,
        preset: 'teal-orange',
        presetIntensity: 90,
      },
      frame: {
        ...DEFAULT_FRAME,
        thickness: 0,
        radius: 0,
        showDateStamp: true,
        showLocationStamp: true,
      },
      textOverlays: [],
      location: {
        label: 'Coastal Highway',
        city: 'Big Sur',
        country: 'United States',
        lat: 36.2704,
        lng: -121.8081,
        source: 'manual',
      },
      createdAt: '2026-12-11T14:20:00.000Z',
      updatedAt: '2026-12-11T14:34:00.000Z',
      isFavorite: true,
      isEdited: true,
      preserveOriginals: true,
      cameraInfo: {
        rearLabel: '16mm Ultrawide',
        frontLabel: 'Front Selfie Camera',
        resolution: '3072 × 4096',
        captureMode: 'simultaneous',
      },
      isSample: true,
    },
    {
      id: 'sample-tokyo-cafe',
      title: 'Rainy Pour-Over Break',
      rearImage: SAMPLE_IMAGES.cafeRear,
      frontImage: SAMPLE_IMAGES.cafeFront,
      rearOriginal: SAMPLE_IMAGES.cafeRear,
      frontOriginal: SAMPLE_IMAGES.cafeFront,
      thumbnail: '',
      templateId: 'pip-top-right',
      aspectRatio: '3:4',
      swapLayers: false,
      rearTransform: { ...DEFAULT_TRANSFORM },
      frontTransform: { ...DEFAULT_TRANSFORM },
      adjustments: {
        ...DEFAULT_ADJUSTMENTS,
        preset: 'vintage-film',
        presetIntensity: 80,
      },
      frame: {
        ...DEFAULT_FRAME,
        pipX: 0.77,
        pipY: 0.22,
        pipSize: 0.31,
        radius: 26,
        showDateStamp: true,
        showLocationStamp: true,
      },
      textOverlays: [],
      location: {
        label: 'Shimokitazawa Coffee Bar',
        city: 'Tokyo',
        country: 'Japan',
        lat: 35.6619,
        lng: 139.6682,
        source: 'manual',
      },
      createdAt: '2026-12-03T18:15:00.000Z',
      updatedAt: '2026-12-03T18:22:00.000Z',
      isFavorite: false,
      isEdited: true,
      preserveOriginals: true,
      cameraInfo: {
        rearLabel: '24mm Wide Lens',
        frontLabel: 'Front Selfie Camera',
        resolution: '3072 × 4096',
        captureMode: 'sequential',
      },
      isSample: true,
    },
  ];
}

export const ANDROID_BLUEPRINT_SECTIONS = [
  {
    id: 'structure',
    title: 'Project Structure (MVVM)',
    code: `app/src/main/java/com/frameless/camera/
├── FramelessApplication.kt
├── MainActivity.kt
├── data/
│   ├── local/
│   │   ├── FramelessDatabase.kt        // Room DB v1
│   │   ├── PhotoProjectDao.kt
│   │   ├── PhotoProjectEntity.kt
│   │   └── PreferencesDataStore.kt     // DataStore<Preferences>
│   └── repository/
│       ├── PhotoRepository.kt
│       └── LocationRepository.kt       // FusedLocationProvider (opt-in)
├── camera/
│   ├── CameraCapabilityDetector.kt     // Camera2 concurrent stream check
│   ├── DualCameraController.kt         // CameraX ConcurrentCamera + fallback
│   └── SequentialCaptureManager.kt     // Rear -> Front reliable capture flow
├── domain/
│   ├── compositor/
│   │   ├── ContextCompositorEngine.kt  // Offscreen Canvas / Bitmap / RenderEffect
│   │   └── CompositionTemplate.kt
│   ├── grading/
│   │   └── ColorGradingPipeline.kt     // 6 AGSL RuntimeShader LUT presets
│   └── export/
│       └── ExportWorker.kt             // WorkManager + MediaStore writer
└── ui/
    ├── theme/AsciiFlowers.kt           // Animated multicolour ASCII blooms
    ├── theme/GlassButtons.kt           // Opaque frosted glass button kit
    ├── home/HomeScreen.kt
    ├── camera/CameraScreen.kt
    ├── gallery/GalleryScreen.kt
    ├── studio/EditStudioScreen.kt
    └── settings/SettingsScreen.kt`,
  },
  {
    id: 'manifest',
    title: 'AndroidManifest.xml Permissions',
    code: `<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-feature android:name="android.hardware.camera.any" android:required="true" />
    <uses-feature android:name="android.hardware.camera.front" android:required="false" />
    <uses-feature android:name="android.hardware.location.gps" android:required="false" />

    <uses-permission android:name="android.permission.CAMERA" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-permission
        android:name="android.permission.WRITE_EXTERNAL_STORAGE"
        android:maxSdkVersion="28" />

    <application
        android:name=".FramelessApplication"
        android:allowBackup="false"
        android:theme="@style/Theme.Frameless">
        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data
                android:name="android.support.FILE_PROVIDER_PATHS"
                android:resource="@xml/file_paths" />
        </provider>
    </application>
</manifest>`,
  },
  {
    id: 'camerax',
    title: 'CameraX Concurrent + Sequential Fallback',
    code: `class CameraCapabilityDetector(context: Context) {
    private val manager = context.getSystemService(CameraManager::class.java)

    fun supportsConcurrentFrontRear(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return false
        return manager.concurrentCameraIds.any { group ->
            val facings = group.mapNotNull { id ->
                manager.getCameraCharacteristics(id)
                    .get(CameraCharacteristics.LENS_FACING)
            }
            CameraCharacteristics.LENS_FACING_BACK in facings &&
                CameraCharacteristics.LENS_FACING_FRONT in facings
        }
    }
}`,
  },
  {
    id: 'gradle',
    title: 'Key Gradle Dependencies',
    code: `dependencies {
    implementation(platform("androidx.compose:compose-bom:2025.02.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.navigation:navigation-compose:2.8.5")

    // CameraX + Camera2 interop
    implementation("androidx.camera:camera-camera2:1.4.1")
    implementation("androidx.camera:camera-lifecycle:1.4.1")
    implementation("androidx.camera:camera-view:1.4.1")

    // Persistence & background export
    implementation("androidx.room:room-ktx:2.6.1")
    ksp("androidx.room:room-compiler:2.6.1")
    implementation("androidx.datastore:datastore-preferences:1.1.2")
    implementation("androidx.work:work-runtime-ktx:2.10.0")

    // Opt-in location + image loading
    implementation("com.google.android.gms:play-services-location:21.3.0")
    implementation("io.coil-kt.coil3:coil-compose:3.0.4")
}`,
  },
];
