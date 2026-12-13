import React, { useRef } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Power,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { kelvinToCss, LIGHTING_PRESETS } from '../data/presets';
import {
  CameraPresetId,
  DetectedPattern,
  LightModifier,
  LightRole,
  StudioLightState,
} from '../types/studio';

interface ControlDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  lights: Record<LightRole, StudioLightState>;
  selectedLightId: LightRole | null;
  headYawDeg: number;
  ambientLevel: number;
  cameraPreset: CameraPresetId;
  activePresetId: string | null;
  pattern: DetectedPattern;
  customModelName: string | null;
  customSkinTint: boolean;
  customModelError: string | null;
  onUploadModel: (file: File) => void;
  onToggleCustomSkinTint: () => void;
  onClearCustomModel: () => void;
  onSelectLight: (id: LightRole | null) => void;
  onToggleLightPower: (id: LightRole) => void;
  onUpdateLight: (id: LightRole, patch: Partial<StudioLightState>) => void;
  onChangeHeadYaw: (deg: number) => void;
  onChangeAmbient: (val: number) => void;
  cameraZoom: number;
  onChangeCameraZoom: (zoomPct: number) => void;
  onSelectCamera: (cam: CameraPresetId) => void;
  onSelectPreset: (presetId: string) => void;
  onCapturePhoto: () => void;
  captureFeedback: string | null;
  onReset: () => void;
}

const LIGHT_ORDER: LightRole[] = ['key', 'fill', 'rim', 'bg'];

const MODIFIER_OPTIONS: Array<{ id: LightModifier; label: string }> = [
  { id: 'softbox', label: 'Softbox' },
  { id: 'beautydish', label: 'Beauty Dish' },
  { id: 'spot', label: 'Foco duro' },
];

const CAMERA_OPTIONS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'portrait', label: 'Retrato' },
  { id: 'threequarter', label: 'Estudio 3/4' },
  { id: 'top', label: 'Cenital' },
  { id: 'profile', label: 'Perfil' },
];

export const ControlDock: React.FC<ControlDockProps> = ({
  collapsed,
  onToggleCollapse,
  lights,
  selectedLightId,
  headYawDeg,
  ambientLevel,
  cameraPreset,
  activePresetId,
  pattern,
  customModelName,
  customSkinTint,
  customModelError,
  onUploadModel,
  onToggleCustomSkinTint,
  onClearCustomModel,
  onSelectLight,
  onToggleLightPower,
  onUpdateLight,
  onChangeHeadYaw,
  onChangeAmbient,
  cameraZoom,
  onChangeCameraZoom,
  onSelectCamera,
  onSelectPreset,
  onCapturePhoto,
  captureFeedback,
  onReset,
}) => {
  const activeLight = selectedLightId ? lights[selectedLightId] : null;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="fixed bottom-2.5 left-1/2 z-20 w-[min(1120px,96vw)] -translate-x-1/2">
      {/* iPhone-style circular camera shutter button centered directly above controls */}
      <div className="grid grid-cols-3 items-end mb-1.5">
        <div />
        <div className="flex flex-col items-center gap-1">
          {captureFeedback && (
            <span className="px-2.5 py-0.5 rounded-md bg-[#13151c]/95 border border-white/15 text-[11px] font-medium text-emerald-300 shadow-lg whitespace-nowrap">
              {captureFeedback}
            </span>
          )}
          <button
            type="button"
            onClick={onCapturePhoto}
            title="Hacer captura de pantalla del modelo"
            aria-label="Hacer captura de pantalla del modelo"
            className="group w-11 h-11 rounded-full p-[2.5px] border-[2.5px] border-white bg-[#0c0d11]/75 shadow-[0_4px_18px_rgba(0,0,0,0.75)] hover:scale-105 active:scale-95 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span className="block w-full h-full rounded-full bg-white group-active:scale-90 transition-transform duration-100" />
          </button>
        </div>

        {/* Collapse / Expand Handle */}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1.5 px-3 py-0.5 text-[11px] font-medium text-slate-200 bg-[#151821] hover:bg-[#1e222f] border border-white/15 rounded-t-lg transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {collapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Mostrar controles</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span>Ocultar controles (H)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Dock Container */}
      <section
        aria-label="Panel de control de iluminación"
        className={
          collapsed
            ? 'hidden'
            : 'bg-[#13151c]/95 border border-white/12 rounded-xl shadow-2xl px-3.5 py-2.5 flex items-stretch gap-3'
        }
      >
        {/* Vertical Camera Zoom Slider on Left Edge of Controls Frame */}
        <div className="flex flex-col items-center justify-between py-0.5 pr-2.5 border-r border-white/8 shrink-0 w-10">
          <label
            htmlFor="slider-zoom"
            className="text-[10px] font-medium text-slate-300 select-none"
          >
            Zoom
          </label>
          <div className="flex-1 w-full flex items-center justify-center min-h-[82px]">
            <input
              id="slider-zoom"
              type="range"
              min={0}
              max={100}
              step={1}
              value={cameraZoom}
              title="Acercar o alejar cámara (0% a 100%). Doble clic para vista estándar."
              onDoubleClick={() => onChangeCameraZoom(31)}
              onChange={(e) => onChangeCameraZoom(Number(e.target.value))}
              className="studio-slider studio-slider-vertical -rotate-90"
            />
          </div>
          <span className="text-[10px] font-mono-tabular text-slate-400">
            {cameraZoom}%
          </span>
        </div>

        {/* Main Right Controls Column */}
        <div className="flex-1 min-w-0 space-y-2">
        {/* Row 1: Pattern Detection + Camera & Material Selectors */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/8">
          <div className="min-w-0 flex-1" title={pattern.explanation}>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400">
              <span className="font-display text-xs sm:text-sm font-semibold text-white truncate">
                {pattern.title}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[11px] text-amber-300">
                {pattern.contrastRatioLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular text-[11px]">
                {pattern.activeCount} {pattern.activeCount === 1 ? 'foco activo' : 'focos activos'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Mobile preset selector */}
            <select
              aria-label="Esquema predefinido"
              value={activePresetId ?? ''}
              onChange={(e) => {
                if (e.target.value) onSelectPreset(e.target.value);
              }}
              className="md:hidden bg-[#1b1e28] text-xs text-slate-200 border border-white/12 rounded-lg px-2.5 py-1.5"
            >
              <option value="" disabled>
                Esquema...
              </option>
              {LIGHTING_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {/* Camera View Tabs */}
            <div
              role="group"
              aria-label="Vista de cámara"
              className="flex items-center gap-0.5 p-0.5 bg-[#0d0f14] border border-white/10 rounded-lg"
            >
              <Camera className="w-3 h-3 text-slate-400 mx-1 hidden sm:block" aria-hidden="true" />
              {CAMERA_OPTIONS.map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onSelectCamera(cam.id)}
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    cameraPreset === cam.id
                      ? 'bg-[#232734] text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>

            {/* Upload custom .glb / .gltf / .obj / .fbx / .stl */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".glb,.gltf,.obj,.fbx,.stl"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadModel(file);
                  e.target.value = '';
                }
              }}
            />

            {customModelName ? (
              <div className="flex items-center gap-1 bg-[#1b1e28] border border-amber-400/40 rounded-lg p-0.5">
                <button
                  type="button"
                  onClick={onToggleCustomSkinTint}
                  aria-pressed={customSkinTint}
                  title="Aplicar tono piel al modelo cargado"
                  className={`px-2 py-0.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    customSkinTint
                      ? 'bg-amber-400 text-[#0c0d11] font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Tono piel
                </button>
                <span className="text-[11px] text-slate-300 px-1 max-w-[90px] truncate">
                  {customModelName}
                </span>
                <button
                  type="button"
                  onClick={onClearCustomModel}
                  title="Volver al busto estándar"
                  aria-label="Quitar modelo cargado"
                  className="p-0.5 text-slate-400 hover:text-white rounded-md transition-colors"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Cargar modelo 3D (.glb, .gltf, .obj, .fbx, .stl)"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-200 hover:text-white bg-[#1b1e28] hover:bg-[#242836] border border-white/12 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3 h-3 text-amber-400" aria-hidden="true" />
                <span>Subir .glb</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReset}
              title="Restablecer estudio"
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-[#1b1e28] hover:bg-[#242836] border border-white/10 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span className="hidden sm:inline">Reiniciar</span>
            </button>
          </div>
        </div>

        {customModelError && (
          <div className="text-xs text-red-300 bg-red-950/50 border border-red-400/30 rounded-lg px-3 py-1.5">
            {customModelError}
          </div>
        )}

        {/* Row 2: 4 Studio Light Cards (Select + Direct Power On/Off Toggle) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {LIGHT_ORDER.map((role) => {
            const l = lights[role];
            const isSelected = role === selectedLightId;
            return (
              <div
                key={role}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[#1c1f2a] border-amber-400/70'
                    : 'bg-[#171922] border-white/8 hover:border-white/20'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLight(role)}
                  className="flex-1 min-w-0 text-left focus-visible:outline-none"
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-sm shrink-0"
                      style={{ backgroundColor: l.enabled ? l.uiColor : '#4b5563' }}
                    />
                    <span className="text-xs font-semibold text-white truncate">
                      {l.shortLabel}
                    </span>
                  </div>
                  <div className="mt-0.5 flex items-center gap-1 text-[10px] font-mono-tabular text-slate-400 truncate">
                    <span>{l.enabled ? `${l.intensity}%` : 'Apagado'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{l.azimuth > 0 ? `+${l.azimuth}°` : `${l.azimuth}°`}</span>
                    <span aria-hidden="true">·</span>
                    <span>{l.elevation > 0 ? `+${l.elevation}°` : `${l.elevation}°`}</span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLightPower(role)}
                  aria-pressed={l.enabled}
                  aria-label={`${l.enabled ? 'Apagar' : 'Encender'} ${l.name}`}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold transition-colors duration-150 shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                    l.enabled
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40 hover:bg-amber-400/30'
                      : 'bg-[#101218] text-slate-400 border border-white/10 hover:text-slate-200'
                  }`}
                >
                  <Power className="w-3 h-3" aria-hidden="true" />
                  <span>{l.enabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* Row 3: Selected Light Parameters & Subject Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
          {/* Sliders for Selected Light (9 cols) */}
          {activeLight ? (
            <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-x-3 gap-y-2">
              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <label htmlFor="slider-intensity" className="text-slate-300 font-medium">
                    Intensidad
                  </label>
                  <span className="font-mono-tabular text-white">
                    {activeLight.intensity}%
                  </span>
                </div>
                <input
                  id="slider-intensity"
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={activeLight.intensity}
                  onChange={(e) =>
                    onUpdateLight(activeLight.id, {
                      intensity: Number(e.target.value),
                      enabled: Number(e.target.value) > 0 ? true : activeLight.enabled,
                    })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <label htmlFor="slider-azimuth" className="text-slate-300 font-medium">
                    Azimut
                  </label>
                  <span className="font-mono-tabular text-white">
                    {activeLight.azimuth > 0
                      ? `+${activeLight.azimuth}°`
                      : `${activeLight.azimuth}°`}
                  </span>
                </div>
                <input
                  id="slider-azimuth"
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={activeLight.azimuth}
                  onChange={(e) =>
                    onUpdateLight(activeLight.id, { azimuth: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <label htmlFor="slider-elevation" className="text-slate-300 font-medium">
                    Elevación
                  </label>
                  <span className="font-mono-tabular text-white">
                    {activeLight.elevation > 0
                      ? `+${activeLight.elevation}°`
                      : `${activeLight.elevation}°`}
                  </span>
                </div>
                <input
                  id="slider-elevation"
                  type="range"
                  min={activeLight.id === 'key' || activeLight.id === 'fill' ? -80 : -32}
                  max={78}
                  step={1}
                  value={activeLight.elevation}
                  onChange={(e) =>
                    onUpdateLight(activeLight.id, { elevation: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <label htmlFor="slider-distance" className="text-slate-300 font-medium">
                    Distancia
                  </label>
                  <span className="font-mono-tabular text-white">
                    {activeLight.distance.toFixed(1)} m
                  </span>
                </div>
                <input
                  id="slider-distance"
                  type="range"
                  min={1.5}
                  max={4.5}
                  step={0.1}
                  value={activeLight.distance}
                  onChange={(e) =>
                    onUpdateLight(activeLight.id, { distance: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] mb-0.5">
                  <label htmlFor="slider-kelvin" className="text-slate-300 font-medium">
                    Temperatura
                  </label>
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-white">
                    <span
                      className="w-2 h-2 rounded-sm border border-white/20"
                      style={{ backgroundColor: kelvinToCss(activeLight.kelvin) }}
                    />
                    {activeLight.kelvin} K
                  </span>
                </div>
                <input
                  id="slider-kelvin"
                  type="range"
                  min={2800}
                  max={8000}
                  step={100}
                  value={activeLight.kelvin}
                  onChange={(e) =>
                    onUpdateLight(activeLight.id, { kelvin: Number(e.target.value) })
                  }
                  className="studio-slider"
                />
              </div>
            </div>
          ) : (
            <div className="lg:col-span-9 flex items-center justify-center py-2 px-3 rounded-lg bg-[#0d0f14] border border-white/8 text-[11px] text-slate-400">
              Ningún foco seleccionado. Pulsa sobre un foco en la escena, en el plano o en las tarjetas superiores para ajustarlo.
            </div>
          )}

          {/* Modifier & Subject Controls (3 cols) */}
          <div className="lg:col-span-3 flex flex-col gap-1.5 lg:border-l lg:border-white/8 lg:pl-3">
            <div
              role="group"
              aria-label="Modificador de luz"
              className={`flex items-center gap-1 p-0.5 bg-[#0d0f14] border border-white/10 rounded-lg ${
                !activeLight ? 'opacity-45 pointer-events-none' : ''
              }`}
            >
              {MODIFIER_OPTIONS.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  disabled={!activeLight}
                  onClick={() => activeLight && onUpdateLight(activeLight.id, { modifier: mod.id })}
                  className={`flex-1 px-1.5 py-0.5 text-[10px] font-medium rounded-md transition-colors duration-150 whitespace-nowrap ${
                    activeLight?.modifier === mod.id
                      ? 'bg-amber-400 text-[#0c0d11] font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {mod.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <label htmlFor="slider-yaw" className="text-slate-400">
                    Giro rostro
                  </label>
                  <span className="font-mono-tabular text-slate-200">
                    {headYawDeg > 0 ? `+${headYawDeg}°` : `${headYawDeg}°`}
                  </span>
                </div>
                <input
                  id="slider-yaw"
                  type="range"
                  min={-180}
                  max={180}
                  step={1}
                  value={headYawDeg}
                  title="Gira el rostro (-180° a +180°). Doble clic para centrar."
                  onDoubleClick={() => onChangeHeadYaw(0)}
                  onChange={(e) => onChangeHeadYaw(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[10px] mb-0.5">
                  <label htmlFor="slider-ambient" className="text-slate-400">
                    Luz sala
                  </label>
                  <span className="font-mono-tabular text-slate-200">
                    {ambientLevel}%
                  </span>
                </div>
                <input
                  id="slider-ambient"
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={ambientLevel}
                  onChange={(e) => onChangeAmbient(Number(e.target.value))}
                  className="studio-slider"
                />
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>
    </div>
  );
};
