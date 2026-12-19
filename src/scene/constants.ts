export const TAU = Math.PI * 2;
export const HALF = 1920 / 1080 / 2; // 0.888888...
export const VIEW_WIDTH = 1.0;

export const INTRO_SECONDS = 4.0;
export const LOOP_SECONDS = 11.0;
export const TOTAL_CYCLE_SECONDS = INTRO_SECONDS + LOOP_SECONDS;
export const SEED = 11;

export const STEM_TIMES: readonly [number, number] = [0.0, 1.4];
export const LEAF_TIMES: readonly [number, number] = [0.9, 1.9];
export const FIBER_TIMES: readonly [readonly [number, number], readonly [number, number]] = [
  [0.0, 1.2],
  [0.9, 1.6],
];
export const BUD_TIMES: readonly [number, number] = [1.3, 2.8];
export const SMOKE_TIMES: readonly [number, number, number] = [0.3, 1.2, 1.0];
export const SPARKLE_TIMES: readonly [number, number] = [3.0, 3.7];
export const FILL_HEAD = 1.4;

export interface LilySpec {
  x: number;
  y: number;
  z: number;
  axis: readonly [number, number, number];
  size: number;
  spinDeg: number;
  times: readonly [number, number];
  antherVariant: 0 | 1;
  stamenAxis: readonly [number, number, number];
}

export const LILIES: readonly LilySpec[] = [
  {
    x: 0.53,
    y: 0.59,
    z: 0.0,
    axis: [0.03, 0.62, 0.78],
    size: 0.52,
    spinDeg: 8.0,
    times: [1.6, 3.5],
    antherVariant: 0,
    stamenAxis: [0.03, 0.74, 0.67],
  },
  {
    x: 0.29,
    y: 1.13,
    z: 0.06,
    axis: [-0.5, 0.42, 0.75],
    size: 0.49,
    spinDeg: 22.0,
    times: [1.0, 3.0],
    antherVariant: 1,
    stamenAxis: [-0.4, 0.55, 0.73],
  },
];

export const PETAL_WIDTH = 0.31;
export const SEPAL_WIDTH = 0.23;
export const OPEN_PROFILE: readonly [readonly number[], readonly number[]] = [
  [24, 44, 64, 84, 106, 132],
  [28, 50, 70, 92, 116, 142],
];
export const CLOSED_PROFILE: readonly number[] = [24, 14, 4, -4, -10, -15];
export const PETAL_CUP = 0.17;
export const PETAL_RUFFLE = 0.05;
export const FILAMENT_REACH = 0.7;
export const FILAMENT_SPREAD = 0.24;
export const PISTIL_REACH = 0.84;
export const ANTHER_LENGTH = 0.13;
export const ANTHER_RADIUS = 0.016;
export const ANTHER_BLEND = 0.9;

export const BUD_BASE: readonly [number, number, number] = [0.69, 1.31, 0.03];
export const BUD_AXIS: readonly [number, number, number] = [0.36, 0.9, 0.25];
export const BUD_LENGTH = 0.56;
export const BUD_RADIUS = 0.098;
export const BUD_TWIST_DEG = 50.0;

export const STEMS: ReadonlyArray<{
  points: readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ];
  radius: number;
}> = [
  {
    points: [
      [0.54, 0.66],
      [0.56, 0.98],
      [0.6, 1.38],
      [0.61, 1.84],
    ],
    radius: 0.01,
  },
  {
    points: [
      [0.33, 1.17],
      [0.44, 1.36],
      [0.56, 1.58],
      [0.59, 1.84],
    ],
    radius: 0.009,
  },
  {
    points: [
      [0.69, 1.31],
      [0.68, 1.47],
      [0.65, 1.64],
      [0.62, 1.84],
    ],
    radius: 0.008,
  },
];
export const STEM_DEPTH = -0.04;

export const LEAVES: ReadonlyArray<{
  points: readonly [
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
    readonly [number, number],
  ];
  width: number;
  twistDeg: number;
  depth: number;
}> = [
  {
    points: [
      [0.55, 0.84],
      [0.68, 0.76],
      [0.82, 0.71],
      [0.95, 0.62],
    ],
    width: 0.034,
    twistDeg: 60.0,
    depth: -0.02,
  },
  {
    points: [
      [0.58, 1.34],
      [0.72, 1.24],
      [0.85, 1.16],
      [0.97, 1.03],
    ],
    width: 0.03,
    twistDeg: -50.0,
    depth: 0.02,
  },
  {
    points: [
      [0.56, 1.5],
      [0.43, 1.43],
      [0.3, 1.37],
      [0.17, 1.24],
    ],
    width: 0.03,
    twistDeg: 40.0,
    depth: 0.03,
  },
  {
    points: [
      [0.6, 1.64],
      [0.68, 1.5],
      [0.78, 1.42],
      [0.9, 1.36],
    ],
    width: 0.024,
    twistDeg: -30.0,
    depth: 0.04,
  },
];
export const LEAF_FOLD = 0.25;

export const FIBERS = 120;
export const FIBER_ROOT: readonly [number, number] = [0.6, 1.84];
export const FIBER_TARGETS: ReadonlyArray<readonly [number, number]> = [
  [0.53, 0.64],
  [0.33, 1.17],
  [0.69, 1.31],
  [0.93, 0.63],
  [0.96, 1.04],
  [0.12, 1.3],
  [0.1, 0.92],
  [0.88, 0.9],
  [0.42, 0.82],
  [0.82, 1.38],
  [0.58, 0.75],
  [0.45, 1.05],
  [0.25, 1.42],
  [0.75, 1.02],
];
export const FIBER_WIDTH = 0.0045;

export const SWAY_DEG = 5.0;
export const ROLL_DEG = 1.2;
export const NOD_DEG = 2.0;
export const BREATH = 0.04;
export const GLOW_BREATH = 0.08;
export const CAUSTIC = 1.3;
export const CAUSTIC_SHARPNESS = 10;
export const SPARKLES = 300;
export const GLITTER = 140;
export const GLITTER_SPREAD = 0.22;

export const SMOKE_M = 0;
export const PETAL_M = 1;
export const GREEN_M = 2;
export const FILAMENT_M = 3;
export const ANTHER_M = 4;
export const STIGMA_M = 5;
export const SPARK_M = 6;
export const PISTIL_M = 7;

export const RAMPS: readonly string[] = [
  ' .,:;~',
  '.,:;+*#',
  '.,:;+*',
  '.:+*',
  '.:;+*',
  '.:+*',
  '.+*',
  '=+*',
];

export const KIND_GLOW: readonly number[] = [0.22, 0.65, 0.5, 0.55, 0.45, 0.2, 2.2, 0.5];

const lDirLen = Math.hypot(-0.3, 0.6, 0.74);
export const LIGHT_DIR: readonly [number, number, number] = [
  -0.3 / lDirLen,
  0.6 / lDirLen,
  0.74 / lDirLen,
];

export type RGB = readonly [number, number, number];
export type PaletteId = 'rose-quartz' | 'celestial-cyan' | 'amber-lotus';

export interface GlowingPalette {
  id: PaletteId;
  label: string;
  swatch: string;
  background: RGB;
  petalPink: RGB;
  petalDeep: RGB;
  petalRim: RGB;
  petalMidrib: RGB;
  petalThroat: RGB;
  budPink: RGB;
  budDeep: RGB;
  stem: RGB;
  leaf: RGB;
  leafRim: RGB;
  fiberColors: readonly [RGB, RGB, RGB, RGB];
  filament: RGB;
  pistil: RGB;
  stigma: RGB;
  antherColors: readonly [readonly [RGB, RGB], readonly [RGB, RGB]];
  smokeCopper: RGB;
  smokeRose: RGB;
  smokeCrest: RGB;
  spark: RGB;
  neonGlow: RGB;
}

export const PALETTES: Record<PaletteId, GlowingPalette> = {
  'rose-quartz': {
    id: 'rose-quartz',
    label: 'Rose Quartz',
    swatch: '#ff69aa',
    background: [4, 2, 3],
    petalPink: [242, 98, 162],
    petalDeep: [208, 46, 124],
    petalRim: [255, 228, 242],
    petalMidrib: [255, 196, 218],
    petalThroat: [255, 232, 224],
    budPink: [238, 120, 164],
    budDeep: [214, 74, 136],
    stem: [186, 228, 160],
    leaf: [160, 214, 146],
    leafRim: [236, 255, 224],
    fiberColors: [
      [214, 240, 180],
      [255, 238, 204],
      [255, 214, 168],
      [255, 192, 212],
    ],
    filament: [255, 230, 222],
    pistil: [252, 238, 220],
    stigma: [246, 214, 206],
    antherColors: [
      [
        [104, 20, 50],
        [178, 52, 88],
      ],
      [
        [150, 78, 34],
        [232, 150, 72],
      ],
    ],
    smokeCopper: [218, 110, 132],
    smokeRose: [240, 136, 182],
    smokeCrest: [255, 214, 232],
    spark: [255, 250, 255],
    neonGlow: [255, 105, 170],
  },
  'celestial-cyan': {
    id: 'celestial-cyan',
    label: 'Celestial Glass',
    swatch: '#5eead4',
    background: [2, 4, 7],
    petalPink: [94, 204, 246],
    petalDeep: [42, 118, 214],
    petalRim: [228, 248, 255],
    petalMidrib: [190, 236, 255],
    petalThroat: [236, 248, 252],
    budPink: [118, 214, 248],
    budDeep: [56, 132, 218],
    stem: [148, 232, 204],
    leaf: [116, 210, 192],
    leafRim: [220, 255, 248],
    fiberColors: [
      [172, 246, 232],
      [216, 244, 255],
      [194, 222, 255],
      [212, 204, 255],
    ],
    filament: [228, 246, 255],
    pistil: [236, 250, 255],
    stigma: [210, 236, 248],
    antherColors: [
      [
        [36, 62, 126],
        [92, 148, 224],
      ],
      [
        [136, 98, 42],
        [232, 186, 96],
      ],
    ],
    smokeCopper: [82, 132, 198],
    smokeRose: [110, 184, 236],
    smokeCrest: [216, 244, 255],
    spark: [242, 252, 255],
    neonGlow: [86, 198, 255],
  },
  'amber-lotus': {
    id: 'amber-lotus',
    label: 'Amber Lotus',
    swatch: '#fb923c',
    background: [5, 3, 2],
    petalPink: [248, 138, 84],
    petalDeep: [204, 62, 48],
    petalRim: [255, 236, 210],
    petalMidrib: [255, 212, 174],
    petalThroat: [255, 240, 206],
    budPink: [242, 146, 96],
    budDeep: [198, 76, 54],
    stem: [196, 224, 142],
    leaf: [172, 206, 126],
    leafRim: [244, 255, 210],
    fiberColors: [
      [246, 234, 166],
      [255, 226, 182],
      [255, 196, 146],
      [255, 174, 164],
    ],
    filament: [255, 236, 204],
    pistil: [255, 244, 212],
    stigma: [248, 214, 184],
    antherColors: [
      [
        [112, 34, 22],
        [194, 76, 48],
      ],
      [
        [152, 86, 24],
        [242, 168, 66],
      ],
    ],
    smokeCopper: [206, 110, 74],
    smokeRose: [238, 152, 108],
    smokeCrest: [255, 226, 196],
    spark: [255, 250, 238],
    neonGlow: [255, 142, 82],
  },
};

export type RenderMode = 'glass-ascii' | 'terminal' | 'luminous-3d';
export type CameraMode = 'portrait' | 'orbit' | 'upper-lily' | 'lower-lily';
export type AspectMode = 'full' | 'reel';

export interface StudioSettings {
  renderMode: RenderMode;
  cameraMode: CameraMode;
  aspectMode: AspectMode;
  palette: PaletteId;
  paused: boolean;
  speed: number;
  showSmoke: boolean;
  showSparkles: boolean;
  showReadout: boolean;
  bloomOverride: number | null;
  charSize: number; // 6..15 px
  cellFill: number; // 0.05..0.8
  glowIntensity: number; // 0..1.8
  smokeIntensity: number; // 0..1.8
  brightness: number; // 0.7..1.6
}

export const DEFAULT_SETTINGS: StudioSettings = {
  renderMode: 'glass-ascii',
  cameraMode: 'portrait',
  aspectMode: 'full',
  palette: 'rose-quartz',
  paused: false,
  speed: 1.0,
  showSmoke: true,
  showSparkles: true,
  showReadout: true,
  bloomOverride: null,
  charSize: 8,
  cellFill: 0.45,
  glowIntensity: 1.0,
  smokeIntensity: 1.0,
  brightness: 1.1,
};

export interface HudTelemetry {
  seconds: number;
  bloomRatio: number;
  glowRatio: number;
  activeGlyphs: number;
  inIntro: boolean;
}
