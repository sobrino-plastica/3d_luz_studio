import React from 'react';
import { X } from 'lucide-react';
import { LIGHTING_PRESETS } from '../data/presets';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  onSelectPreset: (presetId: string) => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  onSelectPreset,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75"
    >
      <div className="w-full max-w-2xl max-h-[86vh] flex flex-col bg-[#151821] border border-white/14 rounded-xl shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-white/10">
          <div>
            <h2
              id="guide-modal-title"
              className="font-display text-lg font-semibold text-white"
            >
              Guía de Iluminación de Estudio
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Arrastra los focos en la escena 3D, en el esquema o usa los controles inferiores.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía"
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-6">
          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-2.5">
              Función de cada foco en el estudio
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-[#11131a] border border-white/8">
                <div className="font-semibold text-amber-300 mb-1">
                  Foco Principal (Key Light)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Fuente dominante que define la dirección de las sombras principales y el
                  esquema del retrato (Rembrandt, Loop, Split o Paramount).
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#11131a] border border-white/8">
                <div className="font-semibold text-blue-300 mb-1">
                  Foco de Relleno (Fill Light)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Suaviza las sombras producidas por la luz principal para controlar la
                  relación de contraste (2:1, 4:1, 8:1) sin crear segundas sombras duras.
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#11131a] border border-white/8">
                <div className="font-semibold text-violet-300 mb-1">
                  Luz de Contra (Rim / Hair)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Se sitúa detrás del sujeto para crear un borde luminoso en orejas, pómulos y
                  hombros, separando el volumen del fondo oscuro.
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#11131a] border border-white/8">
                <div className="font-semibold text-pink-300 mb-1">
                  Luz de Fondo (Background)
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Ilumina directamente el ciclorama trasero para crear un halo de contraste
                  detrás del modelo o modificar el tono del fondo.
                </p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm font-semibold text-white mb-2.5">
              Esquemas de iluminación de referencia (pulsa para cargar)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LIGHTING_PRESETS.map((preset, index) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onSelectPreset(preset.id);
                    onClose();
                  }}
                  className="text-left p-3 rounded-lg bg-[#11131a] hover:bg-[#191d28] border border-white/8 hover:border-amber-400/50 transition-colors"
                >
                  <div className="text-xs font-semibold text-white">
                    {index + 1}. {preset.name}
                  </div>
                  <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                    {preset.summary}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 bg-[#11131a] flex items-center justify-between gap-4">
          <span className="text-xs text-slate-400">
            Consejo: arrastra cualquier foco en la vista 3D o pulsa <strong className="text-slate-200">H</strong> para ver el retrato a pantalla completa.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#232735] hover:bg-[#2d3244] rounded-lg transition-colors whitespace-nowrap"
          >
            Volver al estudio
          </button>
        </div>
      </div>
    </div>
  );
};
