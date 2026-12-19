import React, { useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';

interface AmbientAudioToggleProps {
  isPlaying: boolean;
  volume: number;
  subtle?: boolean;
  onTogglePlay: () => void;
  onVolumeChange: (volume: number) => void;
}

export const AmbientAudioToggle: React.FC<AmbientAudioToggleProps> = ({
  isPlaying,
  volume,
  subtle = false,
  onTogglePlay,
  onVolumeChange,
}) => {
  const [mobileVolumeOpen, setMobileVolumeOpen] = useState(false);
  const isMuted = volume <= 0.001;

  return (
    <div
      className={`fixed top-[max(0.875rem,env(safe-area-inset-top))] right-[max(0.875rem,env(safe-area-inset-right))] sm:top-5 sm:right-6 z-50 flex flex-col items-end gap-2 transition-all duration-300 ${
        subtle ? 'opacity-45 hover:opacity-100 focus-within:opacity-100' : 'opacity-100'
      }`}
    >
      <div className="group flex items-center gap-1 sm:gap-2 rounded-full border border-[#e9b9ca]/25 bg-[#160e14]/82 p-1 sm:p-1.5 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
        {/* Desktop expandable volume slider on hover/focus */}
        <div className="hidden sm:flex items-center gap-2 overflow-hidden transition-all duration-300 ease-out w-0 opacity-0 group-hover:w-28 group-hover:pl-2.5 group-hover:opacity-100 group-focus-within:w-28 group-focus-within:pl-2.5 group-focus-within:opacity-100">
          {isMuted ? (
            <VolumeX className="w-3.5 h-3.5 shrink-0 text-[#a995a0]" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#e8a6c2]" aria-hidden="true" />
          )}
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            aria-label="Ambient music volume"
            className="studio-slider w-full"
          />
        </div>

        {/* Mobile compact volume popover button */}
        <button
          type="button"
          onClick={() => setMobileVolumeOpen((v) => !v)}
          aria-label="Adjust ambient volume"
          aria-expanded={mobileVolumeOpen}
          className="flex sm:hidden h-8 w-8 items-center justify-center rounded-full text-[#e8a6c2] hover:bg-white/10 transition-colors cursor-pointer"
        >
          {isMuted ? (
            <VolumeX className="w-3.5 h-3.5 text-[#a995a0]" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>

        {/* Play / Pause button */}
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause ambient music' : 'Play ambient music'}
          aria-pressed={isPlaying}
          title={isPlaying ? 'Pause Ambient Music (M)' : 'Play Ambient Music (M)'}
          className="flex items-center gap-2 sm:gap-2.5 rounded-full pl-1 pr-2.5 sm:pl-2 sm:pr-3 py-1 sm:py-1.5 text-xs font-medium tracking-wide text-[#f7eff3] transition-colors hover:bg-white/5 focus:outline-none focus:ring-2 focus:ring-[#f4bfd3]/60 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
              isPlaying
                ? 'bg-[#e8a6c2] text-[#21111a] shadow-[0_0_16px_rgba(232,166,194,0.45)]'
                : 'bg-[#e8a6c2]/15 text-[#f4bfd3] border border-[#e8a6c2]/35'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            )}
          </span>

          <span className="hidden sm:inline font-display text-[15px] italic text-[#f4bfd3] leading-none">
            {isPlaying ? 'Playing' : 'Music'}
          </span>

          {/* Delicate breathing equalizer bars when playing */}
          <span
            aria-hidden="true"
            className="flex items-end gap-[2px] h-3 w-3.5 justify-center"
          >
            <span
              className={`w-[2px] rounded-full bg-[#e8a6c2] transition-all duration-300 ${
                isPlaying ? 'ambient-bar ambient-bar-1 h-2.5' : 'h-1 opacity-40'
              }`}
            />
            <span
              className={`w-[2px] rounded-full bg-[#f4bfd3] transition-all duration-300 ${
                isPlaying ? 'ambient-bar ambient-bar-2 h-3' : 'h-1.5 opacity-40'
              }`}
            />
            <span
              className={`w-[2px] rounded-full bg-[#e8a6c2] transition-all duration-300 ${
                isPlaying ? 'ambient-bar ambient-bar-3 h-2' : 'h-1 opacity-40'
              }`}
            />
          </span>
        </button>
      </div>

      {/* Mobile tap-to-open volume slider popover */}
      {mobileVolumeOpen && (
        <div className="flex sm:hidden items-center gap-2.5 rounded-full border border-[#e9b9ca]/25 bg-[#160e14]/92 px-3.5 py-2.5 backdrop-blur-xl shadow-lg w-40">
          <Volume2 className="w-3.5 h-3.5 shrink-0 text-[#e8a6c2]" aria-hidden="true" />
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            aria-label="Ambient music volume"
            className="studio-slider w-full"
          />
        </div>
      )}
    </div>
  );
};
