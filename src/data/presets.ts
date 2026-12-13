import {
  DetectedPattern,
  LightRole,
  LightingPreset,
  StudioChallenge,
  StudioLightState,
} from '../types/studio';

export const INITIAL_LIGHTS: Record<LightRole, StudioLightState> = {
  key: {
    id: 'key',
    name: 'Foco Principal (Key)',
    shortLabel: 'Principal',
    enabled: true,
    azimuth: -44,
    elevation: 32,
    distance: 2.5,
    intensity: 88,
    kelvin: 5500,
    modifier: 'softbox',
    uiColor: '#F59E0B',
  },
  fill: {
    id: 'fill',
    name: 'Foco de Relleno (Fill)',
    shortLabel: 'Relleno',
    enabled: true,
    azimuth: 48,
    elevation: 12,
    distance: 2.9,
    intensity: 26,
    kelvin: 6000,
    modifier: 'softbox',
    uiColor: '#60A5FA',
  },
  rim: {
    id: 'rim',
    name: 'Luz de Contra (Rim)',
    shortLabel: 'Contra',
    enabled: true,
    azimuth: 142,
    elevation: 38,
    distance: 2.6,
    intensity: 65,
    kelvin: 5600,
    modifier: 'spot',
    uiColor: '#A78BFA',
  },
  bg: {
    id: 'bg',
    name: 'Luz de Fondo (Bg)',
    shortLabel: 'Fondo',
    enabled: false,
    azimuth: 180,
    elevation: 6,
    distance: 2.5,
    intensity: 75,
    kelvin: 5400,
    modifier: 'softbox',
    uiColor: '#F472B6',
  },
};

export const LIGHTING_PRESETS: LightingPreset[] = [
  {
    id: 'butterfly',
    name: 'Paramount o Butterfly',
    summary:
      'Luz frontal (0°) y elevada (40-45°). Produce una pequeña sombra simétrica en forma de mariposa bajo la nariz.',
    lights: {
      key: {
        enabled: true,
        azimuth: 0,
        elevation: 42,
        distance: 2.2,
        intensity: 92,
        kelvin: 5600,
        modifier: 'beautydish',
      },
      fill: {
        enabled: true,
        azimuth: 0,
        elevation: -20,
        distance: 2.5,
        intensity: 24,
        kelvin: 5600,
        modifier: 'softbox',
      },
      rim: {
        enabled: false,
        intensity: 50,
      },
      bg: {
        enabled: true,
        azimuth: 175,
        elevation: 8,
        distance: 2.5,
        intensity: 65,
        kelvin: 5400,
        modifier: 'softbox',
      },
    },
  },
  {
    id: 'rembrandt',
    name: 'Rembrandt',
    summary:
      'Luz principal a 45° lateral y 30-45° elevada. Genera un triángulo luminoso bajo el ojo de la mejilla en sombra.',
    lights: {
      key: {
        enabled: true,
        azimuth: 45,
        elevation: 30,
        distance: 1.8,
        intensity: 90,
        kelvin: 5400,
        modifier: 'softbox',
      },
      fill: {
        enabled: false,
      },
      rim: {
        enabled: false,
      },
      bg: {
        enabled: false,
      },
    },
  },
  {
    id: 'loop',
    name: 'Loop',
    summary:
      'Luz principal a unos 30-45° lateral y ligeramente elevada. Produce una pequeña sombra curva junto a la nariz, sin llegar a conectarse con la sombra de la mejilla.',
    lights: {
      key: {
        enabled: true,
        azimuth: -34,
        elevation: 26,
        distance: 2.4,
        intensity: 88,
        kelvin: 5600,
        modifier: 'softbox',
      },
      fill: {
        enabled: true,
        azimuth: 44,
        elevation: 10,
        distance: 2.8,
        intensity: 34,
        kelvin: 5800,
        modifier: 'softbox',
      },
      rim: {
        enabled: true,
        azimuth: 148,
        elevation: 36,
        distance: 2.6,
        intensity: 55,
        kelvin: 5600,
        modifier: 'spot',
      },
      bg: {
        enabled: false,
        intensity: 40,
      },
    },
  },
  {
    id: 'contraluz',
    name: 'Contraluz puntual',
    summary:
      'Luz situada detrás del sujeto que perfila el rostro y el cabello con un halo luminoso, mientras el frente queda en sombra o silueta.',
    lights: {
      key: {
        enabled: false,
        azimuth: -44,
        elevation: 32,
        distance: 2.5,
        intensity: 85,
        kelvin: 5500,
        modifier: 'softbox',
      },
      fill: {
        enabled: false,
        azimuth: 48,
        elevation: 12,
        distance: 2.9,
        intensity: 20,
        kelvin: 6000,
        modifier: 'softbox',
      },
      rim: {
        enabled: true,
        azimuth: 180,
        elevation: 28,
        distance: 2.3,
        intensity: 90,
        kelvin: 5600,
        modifier: 'spot',
      },
      bg: {
        enabled: false,
        azimuth: 180,
        elevation: 4,
        distance: 2.2,
        intensity: 60,
        kelvin: 5600,
        modifier: 'softbox',
      },
    },
  },
  {
    id: 'luz-difusa',
    name: 'Luz difusa',
    summary:
      'Iluminación suave y uniforme, sin sombras duras ni contrastes marcados. Envuelve el rostro y suaviza sus volúmenes y rasgos.',
    lights: {
      key: {
        enabled: true,
        azimuth: -34,
        elevation: 18,
        distance: 3.1,
        intensity: 70,
        kelvin: 5600,
        modifier: 'softbox',
      },
      fill: {
        enabled: true,
        azimuth: 34,
        elevation: 16,
        distance: 3.1,
        intensity: 66,
        kelvin: 5600,
        modifier: 'softbox',
      },
      rim: {
        enabled: true,
        azimuth: 160,
        elevation: 30,
        distance: 2.8,
        intensity: 34,
        kelvin: 5600,
        modifier: 'softbox',
      },
      bg: {
        enabled: true,
        azimuth: 180,
        elevation: 8,
        distance: 2.6,
        intensity: 48,
        kelvin: 5600,
        modifier: 'softbox',
      },
    },
  },
  {
    id: 'clamshell',
    name: 'Clamshell',
    summary:
      'Dos fuentes de luz, una frontal y elevada y otra inferior, que iluminan el rostro de forma uniforme y reducen las sombras bajo la nariz, los ojos y la barbilla.',
    lights: {
      key: {
        enabled: true,
        azimuth: 0,
        elevation: 38,
        distance: 2.1,
        intensity: 85,
        kelvin: 5600,
        modifier: 'beautydish',
      },
      fill: {
        enabled: true,
        azimuth: 0,
        elevation: -28,
        distance: 2.1,
        intensity: 68,
        kelvin: 5600,
        modifier: 'softbox',
      },
      rim: {
        enabled: true,
        azimuth: 155,
        elevation: 44,
        distance: 2.5,
        intensity: 50,
        kelvin: 5800,
        modifier: 'softbox',
      },
      bg: {
        enabled: true,
        azimuth: 180,
        elevation: 8,
        distance: 2.4,
        intensity: 65,
        kelvin: 5400,
        modifier: 'softbox',
      },
    },
  },
];

export function kelvinToHex(kelvin: number): number {
  const temp = Math.max(1000, Math.min(40000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (clamp(r) << 16) | (clamp(g) << 8) | clamp(b);
}

export function kelvinToCss(kelvin: number): string {
  return `#${kelvinToHex(kelvin).toString(16).padStart(6, '0')}`;
}

export function detectLightingPattern(
  lights: Record<LightRole, StudioLightState>,
): DetectedPattern {
  const activeCount = Object.values(lights).filter((l) => l.enabled).length;
  const key = lights.key;
  const fill = lights.fill;
  const rim = lights.rim;
  const bg = lights.bg;

  const keyPower = key.enabled ? key.intensity : 0;
  const fillPower = fill.enabled ? fill.intensity : 0;

  let contrastRatioLabel = 'Silueta / Oscuridad';
  if (keyPower > 0 && fillPower > 0) {
    const ratio = (keyPower + fillPower * 0.65) / Math.max(6, fillPower * 0.85);
    const rounded = Math.max(1.1, Math.min(16, ratio)).toFixed(1);
    contrastRatioLabel = `Contraste ${rounded}:1`;
  } else if (keyPower > 0) {
    contrastRatioLabel = 'Alto contraste (sin relleno)';
  } else if ((rim.enabled && rim.intensity > 0) || (bg.enabled && bg.intensity > 0)) {
    contrastRatioLabel = 'Silueta en contraluz';
  }

  if (!key.enabled || key.intensity < 5) {
    if (
      (bg.enabled && bg.intensity >= 20) ||
      (rim.enabled && rim.intensity >= 15 && (!fill.enabled || fill.intensity < 15))
    ) {
      return {
        title: bg.enabled && bg.intensity >= 20 ? 'Contraluz Difuso / Silueta' : 'Contraluz Puntual (Rim)',
        explanation:
          'Con las luces frontales apagadas, la luz trasera y el fondo iluminado recortan el rostro y el cabello en silueta negra.',
        contrastRatioLabel,
        activeCount,
      };
    }
    if (fill.enabled && fill.intensity >= 10) {
      if (fill.elevation <= -20) {
        return {
          title: 'Iluminación Nadir / Contrapicado',
          explanation:
            'El foco de relleno ilumina desde abajo del rostro, invirtiendo las sombras naturales bajo cejas, nariz y mentón.',
          contrastRatioLabel,
          activeCount,
        };
      }
      return {
        title: 'Solo Luz de Relleno',
        explanation:
          'El foco principal está apagado. Observa cómo actúa únicamente la fuente secundaria antes de añadir la luz dominante.',
        contrastRatioLabel,
        activeCount,
      };
    }
    return {
      title: 'Estudio a oscuras',
      explanation:
        'Todos los focos están apagados o al mínimo. Enciende el Foco Principal o la Luz de Fondo para comenzar.',
      contrastRatioLabel,
      activeCount,
    };
  }

  const absAz = Math.abs(key.azimuth);
  const elev = key.elevation;

  if (elev < -8) {
    return {
      title: 'Iluminación Nadir / Contrapicado',
      explanation:
        'El foco ilumina desde abajo del rostro, invirtiendo las sombras naturales bajo cejas, nariz y mentón.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz > 115) {
    return {
      title: 'Contraluz Dominante (135°–180°)',
      explanation:
        'El foco principal está detrás del sujeto, generando un halo en el cabello y bordes mientras la parte frontal queda en silueta.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz <= 16 && elev >= 26) {
    if (fill.enabled && Math.abs(fill.azimuth) <= 18 && fill.elevation <= -8 && fill.intensity >= 42) {
      return {
        title: 'Esquema Clamshell (Concha)',
        explanation:
          'Luz principal frontal elevada combinada con relleno inferior: suaviza las sombras bajo ojos, nariz y mentón.',
        contrastRatioLabel,
        activeCount,
      };
    }
    return {
      title: 'Paramount / Butterfly',
      explanation:
        'Foco frontal elevado alineado con la cámara: proyecta una sombra simétrica en forma de mariposa justo debajo de la nariz.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz <= 16 && elev < 26) {
    return {
      title: 'Iluminación Frontal Plana (0°)',
      explanation:
        'Al estar el foco cerca del eje de cámara y a baja altura, reduce las sombras laterales y aplana el volumen facial.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (
    key.modifier === 'softbox' &&
    fill.enabled &&
    fill.modifier === 'softbox' &&
    fillPower >= keyPower * 0.72 &&
    absAz <= 55 &&
    elev >= 0
  ) {
    return {
      title: 'Luz Difusa',
      explanation:
        'Iluminación suave y uniforme, sin sombras duras ni contrastes marcados. Envuelve el rostro y suaviza sus volúmenes y rasgos.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz > 16 && absAz <= 36) {
    return {
      title: 'Iluminación Loop',
      explanation:
        'Con el foco entre 30° y 45° lateral y ligeramente elevado, la nariz proyecta una pequeña sombra curva sin conectarse con la mejilla.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz > 36 && absAz <= 66 && elev >= 18) {
    return {
      title: 'Iluminación Rembrandt (45°)',
      explanation:
        'Ángulo de ~45° y elevación positiva: la sombra nasal conecta con la mejilla formando el triángulo luminoso bajo el ojo opuesto.',
      contrastRatioLabel,
      activeCount,
    };
  }

  if (absAz > 66 && absAz <= 115) {
    return {
      title: 'Luz Lateral Pura / Split (90°)',
      explanation:
        'El foco lateral divide el rostro longitudinalmente en una mitad iluminada y otra en sombra, acentuando el relieve.',
      contrastRatioLabel,
      activeCount,
    };
  }

  return {
    title: 'Iluminación Lateral Baja',
    explanation:
      'Ángulo medio-lateral a baja altura: modela el rostro suavemente sin caída vertical marcada.',
    contrastRatioLabel,
    activeCount,
  };
}

export const STUDIO_CHALLENGES: StudioChallenge[] = [
  {
    id: 'challenge-rembrandt',
    title: '1. Consigue el triángulo de Rembrandt (45°)',
    objective:
      'Coloca el Foco Principal encendido entre 36° y 62° lateral y entre 20° y 45° de elevación, manteniendo el relleno suave o apagado.',
    hint: 'Arrastra el foco Principal en el visor o usa el esquema 3D a ±45° lateral y +32° de altura.',
    check: (lights) =>
      lights.key.enabled &&
      lights.key.intensity >= 45 &&
      Math.abs(lights.key.azimuth) >= 36 &&
      Math.abs(lights.key.azimuth) <= 62 &&
      lights.key.elevation >= 20 &&
      lights.key.elevation <= 45 &&
      (!lights.fill.enabled || lights.fill.intensity <= 45),
  },
  {
    id: 'challenge-split',
    title: '2. Luz Lateral Pura / Split (90°)',
    objective:
      'Enciende el Foco Principal a ~90° lateral (entre 72° y 108°) con el Foco de Relleno apagado para dividir el rostro en luz y sombra.',
    hint: 'Apaga el Foco de Relleno y mueve el Principal al lateral (90°).',
    check: (lights) =>
      lights.key.enabled &&
      lights.key.intensity >= 50 &&
      Math.abs(lights.key.azimuth) >= 72 &&
      Math.abs(lights.key.azimuth) <= 108 &&
      lights.key.elevation >= -10 &&
      lights.key.elevation <= 28 &&
      (!lights.fill.enabled || lights.fill.intensity <= 10),
  },
  {
    id: 'challenge-butterfly',
    title: '3. Esquema Butterfly / Paramount (0° elevado)',
    objective:
      'Sitúa el Foco Principal justo frente al rostro (Azimut entre -12° y +12°) y bien elevado (+32° a +60°).',
    hint: 'Centra el Foco Principal en 0° y súbelo por encima del nivel de los ojos.',
    check: (lights) =>
      lights.key.enabled &&
      lights.key.intensity >= 50 &&
      Math.abs(lights.key.azimuth) <= 12 &&
      lights.key.elevation >= 32 &&
      lights.key.elevation <= 60,
  },
  {
    id: 'challenge-silhouette',
    title: '4. Contraluz difuso con silueta negra (180°)',
    objective:
      'Apaga Principal y Relleno para dejar el rostro en negro, y enciende la Luz de Fondo (o Contra a ±180°) para recortar la silueta.',
    hint: 'Apaga Principal y Relleno, y enciende Luz de Fondo + Contra detrás de la modelo.',
    check: (lights) =>
      !lights.key.enabled &&
      !lights.fill.enabled &&
      ((lights.bg.enabled && lights.bg.intensity >= 45) ||
        (lights.rim.enabled && lights.rim.intensity >= 45 && Math.abs(lights.rim.azimuth) >= 135)),
  },
];
