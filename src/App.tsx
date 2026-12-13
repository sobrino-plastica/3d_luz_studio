import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ControlDock } from './components/ControlDock';
import { GuideModal } from './components/GuideModal';
import { CustomModelPayload, StudioViewport } from './components/StudioViewport';
import { TopBar } from './components/TopBar';
import {
  detectLightingPattern,
  INITIAL_LIGHTS,
  LIGHTING_PRESETS,
} from './data/presets';
import {
  CameraPresetId,
  LightRole,
  StudioLightState,
} from './types/studio';
import {
  clearSavedCustomModel,
  loadSavedCustomModel,
  saveCustomModel,
} from './utils/modelStorage';

function cloneInitialLights(): Record<LightRole, StudioLightState> {
  return {
    key: { ...INITIAL_LIGHTS.key },
    fill: { ...INITIAL_LIGHTS.fill },
    rim: { ...INITIAL_LIGHTS.rim },
    bg: { ...INITIAL_LIGHTS.bg },
  };
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

interface SaveFilePickerWindow extends Window {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<{
    createWritable: () => Promise<{
      write: (data: Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export default function App() {
  const [lights, setLights] = useState<Record<LightRole, StudioLightState>>(cloneInitialLights);
  const [selectedLightId, setSelectedLightId] = useState<LightRole | null>('key');
  const [headYawDeg, setHeadYawDeg] = useState<number>(0);
  const [ambientLevel, setAmbientLevel] = useState<number>(0);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('threequarter');
  const [cameraPresetTrigger, setCameraPresetTrigger] = useState<number>(0);
  const [cameraZoom, setCameraZoom] = useState<number>(31);
  const [zoomRequestId, setZoomRequestId] = useState<number>(0);
  const [activePresetId, setActivePresetId] = useState<string | null>('rembrandt');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);

  const [customModel, setCustomModel] = useState<CustomModelPayload | null>(null);
  const [customSkinTint, setCustomSkinTint] = useState<boolean>(false);
  const [isModelLoading, setIsModelLoading] = useState<boolean>(true);
  const [customModelError, setCustomModelError] = useState<string | null>(null);

  const captureRef = useRef<(() => string | null) | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const [shutterFlash, setShutterFlash] = useState<boolean>(false);
  const [captureFeedback, setCaptureFeedback] = useState<string | null>(null);

  const loadBundledDefaultModel = useCallback(async () => {
    setIsModelLoading(true);
    try {
      const resp = await fetch('/human_male_head.glb');
      if (!resp.ok) throw new Error('No se encontró human_male_head.glb');
      const buffer = await resp.arrayBuffer();
      setCustomSkinTint(false);
      setCustomModel({
        fileName: 'human_male_head.glb',
        buffer,
        version: Date.now(),
        isDefault: true,
      });
    } catch {
      setCustomModel(null);
    } finally {
      setIsModelLoading(false);
    }
  }, []);

  // Load user-uploaded override from IndexedDB if present, otherwise load human_male_head.glb by default
  useEffect(() => {
    let active = true;
    (async () => {
      const saved = await loadSavedCustomModel();
      if (!active) return;
      if (saved && saved.fileName !== 'human_male_head.glb') {
        setCustomSkinTint(saved.skinTint);
        setCustomModel({
          fileName: saved.fileName,
          buffer: saved.buffer,
          version: 1,
          isDefault: false,
        });
        setIsModelLoading(false);
        return;
      }
      await loadBundledDefaultModel();
    })();
    return () => {
      active = false;
    };
  }, [loadBundledDefaultModel]);

  const pattern = useMemo(() => detectLightingPattern(lights), [lights]);

  const handleUploadModel = useCallback(async (file: File) => {
    try {
      setCustomModelError(null);
      const buffer = await file.arrayBuffer();
      const payload: CustomModelPayload = {
        fileName: file.name,
        buffer,
        version: Date.now(),
        isDefault: false,
      };
      setCustomModel(payload);
      await saveCustomModel({
        fileName: file.name,
        buffer,
        skinTint: customSkinTint,
      });
    } catch {
      setCustomModelError('No se pudo leer el archivo seleccionado.');
    }
  }, [customSkinTint]);

  const handleToggleCustomSkinTint = useCallback(() => {
    setCustomSkinTint((prev) => {
      const next = !prev;
      if (customModel && !customModel.isDefault) {
        saveCustomModel({
          fileName: customModel.fileName,
          buffer: customModel.buffer,
          skinTint: next,
        }).catch(() => {});
      }
      return next;
    });
  }, [customModel]);

  const handleClearCustomModel = useCallback(() => {
    setCustomModelError(null);
    clearSavedCustomModel();
    loadBundledDefaultModel();
  }, [loadBundledDefaultModel]);

  const handleToggleLightPower = useCallback((id: LightRole) => {
    setActivePresetId(null);
    setLights((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        enabled: !prev[id].enabled,
      },
    }));
  }, []);

  const handleUpdateLight = useCallback(
    (id: LightRole, patch: Partial<StudioLightState>) => {
      setActivePresetId(null);
      setLights((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          ...patch,
        },
      }));
    },
    [],
  );

  const handleMoveLight = useCallback(
    (id: LightRole, azimuth: number, elevation: number, distance: number) => {
      setActivePresetId(null);
      setLights((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          azimuth,
          elevation,
          distance,
        },
      }));
    },
    [],
  );

  const handleSelectPreset = useCallback((presetId: string) => {
    const preset = LIGHTING_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setLights((prev) => {
      const next = { ...prev };
      (Object.keys(preset.lights) as LightRole[]).forEach((role) => {
        next[role] = {
          ...prev[role],
          ...preset.lights[role],
        };
      });
      return next;
    });
  }, []);

  const handleSelectCamera = useCallback((cam: CameraPresetId) => {
    setCameraPreset(cam);
    setCameraPresetTrigger((n) => n + 1);
  }, []);

  const handleChangeCameraZoom = useCallback((zoomPct: number) => {
    setCameraZoom(zoomPct);
    setZoomRequestId((n) => n + 1);
  }, []);

  const showCaptureStatus = useCallback((message: string) => {
    setCaptureFeedback(message);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setCaptureFeedback(null);
      feedbackTimerRef.current = null;
    }, 2600);
  }, []);

  const handleCapturePhoto = useCallback(async () => {
    const captureFn = captureRef.current;
    if (!captureFn) return;

    const dataUrl = captureFn();
    if (!dataUrl) return;

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 160);

    const blob = dataUrlToBlob(dataUrl);
    const slug = pattern.title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const now = new Date();
    const stamp = `${String(now.getHours()).padStart(2, '0')}-${String(now.getMinutes()).padStart(2, '0')}-${String(now.getSeconds()).padStart(2, '0')}`;
    const suggestedName = `estudio-luz-${slug || 'captura'}-${stamp}.png`;

    const triggerFallbackDownload = () => {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = suggestedName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    };

    const pickerWin = window as SaveFilePickerWindow;
    if (typeof pickerWin.showSaveFilePicker === 'function') {
      try {
        const handle = await pickerWin.showSaveFilePicker({
          suggestedName,
          types: [
            {
              description: 'Imagen PNG',
              accept: { 'image/png': ['.png'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        showCaptureStatus('Captura guardada');
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Embedded iframe or browser restriction: fall back to direct download
        triggerFallbackDownload();
        showCaptureStatus('Captura descargada');
        return;
      }
    }

    triggerFallbackDownload();
    showCaptureStatus('Captura descargada');
  }, [pattern.title, showCaptureStatus]);

  const handleReset = useCallback(() => {
    setLights(cloneInitialLights());
    setSelectedLightId('key');
    setHeadYawDeg(0);
    setAmbientLevel(0);
    setActivePresetId('rembrandt');
    setCameraPreset('threequarter');
    setCameraZoom(31);
    setCameraPresetTrigger((n) => n + 1);
  }, []);

  // Keyboard shortcut 'H' to toggle HUD dock for Zen inspection
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((c) => !c);
      } else if (e.key === 'Escape') {
        if (guideOpen) {
          setGuideOpen(false);
        } else {
          setSelectedLightId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guideOpen]);

  return (
    <div className="relative w-screen h-screen flex flex-col overflow-hidden bg-[#0c0d11]">
      <TopBar onOpenGuide={() => setGuideOpen(true)} />

      <main className="relative flex-1 min-h-0">
        <StudioViewport
          lights={lights}
          selectedLightId={selectedLightId}
          headYawDeg={headYawDeg}
          ambientLevel={ambientLevel}
          cameraPreset={cameraPreset}
          cameraPresetTrigger={cameraPresetTrigger}
          cameraZoom={cameraZoom}
          zoomRequestId={zoomRequestId}
          onSyncZoom={setCameraZoom}
          customModel={customModel}
          customSkinTint={customSkinTint}
          isModelLoading={isModelLoading}
          captureRef={captureRef}
          shutterFlash={shutterFlash}
          onCustomModelError={setCustomModelError}
          onSelectLight={setSelectedLightId}
          onMoveLight={handleMoveLight}
        />

        <ControlDock
          collapsed={dockCollapsed}
          onToggleCollapse={() => setDockCollapsed((c) => !c)}
          lights={lights}
          selectedLightId={selectedLightId}
          headYawDeg={headYawDeg}
          ambientLevel={ambientLevel}
          cameraPreset={cameraPreset}
          activePresetId={activePresetId}
          pattern={pattern}
          customModelName={customModel && !customModel.isDefault ? customModel.fileName : null}
          customSkinTint={customSkinTint}
          customModelError={customModelError}
          onUploadModel={handleUploadModel}
          onToggleCustomSkinTint={handleToggleCustomSkinTint}
          onClearCustomModel={handleClearCustomModel}
          onSelectLight={setSelectedLightId}
          onToggleLightPower={handleToggleLightPower}
          onUpdateLight={handleUpdateLight}
          onChangeHeadYaw={setHeadYawDeg}
          onChangeAmbient={setAmbientLevel}
          cameraZoom={cameraZoom}
          onChangeCameraZoom={handleChangeCameraZoom}
          onSelectCamera={handleSelectCamera}
          onSelectPreset={handleSelectPreset}
          onCapturePhoto={handleCapturePhoto}
          captureFeedback={captureFeedback}
          onReset={handleReset}
        />
      </main>

      <GuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        onSelectPreset={handleSelectPreset}
      />
    </div>
  );
}
