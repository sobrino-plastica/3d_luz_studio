export type LightRole = 'key' | 'fill' | 'rim' | 'bg';

export type LightModifier = 'softbox' | 'spot' | 'beautydish';

export type CameraPresetId = 'portrait' | 'threequarter' | 'top' | 'profile';

export interface StudioLightState {
  id: LightRole;
  name: string;
  shortLabel: string;
  enabled: boolean;
  /** Horizontal angle in degrees around the subject: 0° = camera axis (+Z), +90° = model's left (viewer's right), -90° = model's right (viewer's left), ±180° = behind */
  azimuth: number;
  /** Vertical elevation in degrees: 0° = eye level, +90° = overhead, -30° = below chin */
  elevation: number;
  /** Distance from subject center in meters (1.5m to 4.5m) */
  distance: number;
  /** Relative output power in percent (0 - 100%) */
  intensity: number;
  /** Color temperature in Kelvin (2800K - 8000K) */
  kelvin: number;
  /** Modifier shaping beam cone and softness */
  modifier: LightModifier;
  /** Accent swatch hex for UI pairing (never sole state indicator) */
  uiColor: string;
}

export interface LightingPreset {
  id: string;
  name: string;
  summary: string;
  lights: Record<LightRole, Partial<StudioLightState>>;
}

export interface DetectedPattern {
  title: string;
  explanation: string;
  contrastRatioLabel: string;
  activeCount: number;
}

export interface StudioChallenge {
  id: string;
  title: string;
  objective: string;
  hint: string;
  check: (lights: Record<LightRole, StudioLightState>) => boolean;
}
