import React from 'react';
import { BookOpen } from 'lucide-react';

interface TopBarProps {
  onOpenGuide: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({ onOpenGuide }) => {
  return (
    <header className="relative z-20 flex items-center justify-between gap-4 px-6 py-3.5 bg-[#12141b]/95 border-b border-white/10">
      {/* Zone 1: Single-line brand wordmark */}
      <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0">
        Estudio Luz 3D
      </span>

      {/* Zone 2: Minimalist designer credit link */}
      <p className="text-xs font-normal text-slate-400 whitespace-nowrap">
        Diseñado por{' '}
        <a
          href="https://www.instagram.com/miprofedeplastica/"
          target="_blank"
          rel="noopener noreferrer"
          className="font-normal text-slate-300 hover:text-amber-300 transition-colors duration-150 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-sm"
        >
          @miprofedeplastica
        </a>
      </p>

      {/* Zone 3: 1 primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenGuide}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0c0d11] bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Guía de estudio</span>
        </button>
      </div>
    </header>
  );
};
