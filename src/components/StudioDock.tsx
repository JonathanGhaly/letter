import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Square,
} from 'lucide-react';
import {
  AspectMode,
  CameraMode,
  INTRO_SECONDS,
  PALETTES,
  PaletteId,
  RenderMode,
  StudioSettings,
  TOTAL_CYCLE_SECONDS,
} from '../scene/constants';

interface StudioDockProps {
  settings: StudioSettings;
  seconds: number;
  dockHidden: boolean;
  recordingProgress: number | null;
  exportNotice: string | null;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onSeek: (sec: number) => void;
  onReplayIntro: () => void;
  onToggleDock: () => void;
  onSaveSnapshot: () => void;
  onToggleRecording: () => void;
}

const RENDER_MODES: ReadonlyArray<{ id: RenderMode; label: string }> = [
  { id: 'glass-ascii', label: 'Glass ASCII' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'luminous-3d', label: 'Luminous 3D' },
];

const CAMERA_MODES: ReadonlyArray<{ id: CameraMode; label: string }> = [
  { id: 'portrait', label: 'Portrait' },
  { id: 'orbit', label: 'Free Orbit' },
  { id: 'upper-lily', label: 'Upper Lily' },
  { id: 'lower-lily', label: 'Lower Lily' },
];

const SPEEDS = [0.5, 1.0, 1.5] as const;

export const StudioDock: React.FC<StudioDockProps> = ({
  settings,
  seconds,
  dockHidden,
  recordingProgress,
  exportNotice,
  onUpdateSettings,
  onSeek,
  onReplayIntro,
  onToggleDock,
  onSaveSnapshot,
  onToggleRecording,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const clampedSeconds = Math.min(Math.max(seconds, 0), TOTAL_CYCLE_SECONDS);
  const introMarkerPct = (INTRO_SECONDS / TOTAL_CYCLE_SECONDS) * 100;
  const isRecording = recordingProgress !== null;

  return (
    <div className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center w-[min(860px,calc(100vw-20px))] pointer-events-none">
      {/* Transient notice or active recording progress */}
      {(exportNotice || isRecording) && !dockHidden && (
        <div className="mb-2 px-3.5 py-1.5 rounded-lg bg-[#0d0a0c]/95 border border-white/10 text-xs text-[#ece0e6] flex items-center gap-3 pointer-events-auto">
          {isRecording ? (
            <>
              <span className="font-mono-code text-[#ff69aa]">
                Recording loop {Math.round(recordingProgress * 100)}%
              </span>
              <div className="w-28 h-1 bg-white/15 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#ff69aa] transition-[width] duration-100"
                  style={{ width: `${Math.round(recordingProgress * 100)}%` }}
                />
              </div>
              <button
                type="button"
                onClick={onToggleRecording}
                className="text-white/80 hover:text-white underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </>
          ) : (
            <span>{exportNotice}</span>
          )}
        </div>
      )}

      {/* Collapse / Expand HUD toggle */}
      <button
        type="button"
        onClick={onToggleDock}
        aria-label={dockHidden ? 'Show controls' : 'Hide controls'}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-md bg-[#0d0a0c]/95 border border-white/10 text-[11px] font-medium text-[#c2b5bc] hover:text-white hover:border-white/20 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
      >
        {dockHidden ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{dockHidden ? 'Show Controls' : 'Hide Controls'}</span>
      </button>

      {/* Main Dock Wrapper */}
      <div
        className={`w-full transition-all duration-200 ease-out ${
          dockHidden
            ? 'translate-y-8 opacity-0 pointer-events-none h-0 overflow-hidden'
            : 'translate-y-0 opacity-100 pointer-events-auto'
        }`}
      >
        {/* Expandable Appearance & Shader Drawer */}
        {drawerOpen && (
          <div className="mb-2 p-4 max-h-[46dvh] overflow-y-auto overscroll-contain rounded-xl bg-[#0d0a0c]/95 border border-white/10 text-xs text-[#dacdd4]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Column 1: Palette, Framing & Layers */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[#9f9199] font-medium">Palette</span>
                  <span className="text-[#efe4ea]">{PALETTES[settings.palette].label}</span>
                </div>
                <div className="flex items-center gap-2">
                  {(Object.keys(PALETTES) as PaletteId[]).map((pid) => {
                    const p = PALETTES[pid];
                    const active = settings.palette === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => onUpdateSettings({ palette: pid })}
                        className={`flex-1 py-1.5 px-2.5 rounded-lg border text-left transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                          active
                            ? 'bg-white/10 border-white/25 text-white'
                            : 'bg-transparent border-white/8 text-[#a89aa2] hover:border-white/15 hover:text-white'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: p.swatch }}
                        />
                        <span className="truncate">{p.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#9f9199] font-medium">Frame</span>
                  <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg">
                    {(
                      [
                        { id: 'full', label: 'Full' },
                        { id: 'reel', label: '9:16 Reel' },
                      ] as ReadonlyArray<{ id: AspectMode; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ aspectMode: opt.id })}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          settings.aspectMode === opt.id
                            ? 'bg-white/15 text-white'
                            : 'text-[#9f9199] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1">
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.showSmoke}
                      onChange={(e) => onUpdateSettings({ showSmoke: e.target.checked })}
                      className="accent-[#ff69aa] rounded cursor-pointer"
                    />
                    <span className="text-[#cfc2c9]">Smoke</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.showSparkles}
                      onChange={(e) => onUpdateSettings({ showSparkles: e.target.checked })}
                      className="accent-[#ff69aa] rounded cursor-pointer"
                    />
                    <span className="text-[#cfc2c9]">Sparkles</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={settings.showReadout}
                      onChange={(e) => onUpdateSettings({ showReadout: e.target.checked })}
                      className="accent-[#ff69aa] rounded cursor-pointer"
                    />
                    <span className="text-[#cfc2c9]">Readout</span>
                  </label>
                </div>
              </div>

              {/* Column 2: Optics & Atmosphere */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9f9199] font-medium">Neon Glow</span>
                    <span className="font-mono-code text-[#efe4ea]">
                      {Math.round(settings.glowIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.8}
                    step={0.02}
                    value={settings.glowIntensity}
                    onChange={(e) =>
                      onUpdateSettings({ glowIntensity: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-full"
                    aria-label="Neon glow intensity"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9f9199] font-medium">Smoke Veil</span>
                    <span className="font-mono-code text-[#efe4ea]">
                      {Math.round(settings.smokeIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1.8}
                    step={0.02}
                    value={settings.smokeIntensity}
                    onChange={(e) =>
                      onUpdateSettings({ smokeIntensity: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-full"
                    aria-label="Smoke intensity"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9f9199] font-medium">Lily Bloom</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-[#efe4ea]">
                        {settings.bloomOverride === null
                          ? 'Auto'
                          : `${Math.round(settings.bloomOverride * 100)}%`}
                      </span>
                      {settings.bloomOverride !== null && (
                        <button
                          type="button"
                          onClick={() => onUpdateSettings({ bloomOverride: null })}
                          className="text-[11px] text-[#ff69aa] hover:underline cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={settings.bloomOverride ?? 1}
                    onChange={(e) =>
                      onUpdateSettings({ bloomOverride: parseFloat(e.target.value) })
                    }
                    className="studio-slider w-full"
                    aria-label="Manual lily bloom"
                  />
                </div>
              </div>

              {/* Column 3: ASCII Typography & Speed */}
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9f9199] font-medium">Glyph Size</span>
                    <span className="font-mono-code text-[#efe4ea]">{settings.charSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={6}
                    max={15}
                    step={1}
                    value={settings.charSize}
                    onChange={(e) => onUpdateSettings({ charSize: parseInt(e.target.value, 10) })}
                    className="studio-slider w-full"
                    aria-label="Glyph size"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9f9199] font-medium">Cell Fill</span>
                    <span className="font-mono-code text-[#efe4ea]">
                      {Math.round(settings.cellFill * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={0.8}
                    step={0.01}
                    value={settings.cellFill}
                    onChange={(e) => onUpdateSettings({ cellFill: parseFloat(e.target.value) })}
                    className="studio-slider w-full"
                    aria-label="ASCII cell fill"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#9f9199] font-medium">Speed</span>
                  <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg">
                    {SPEEDS.map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => onUpdateSettings({ speed: spd })}
                        className={`px-2 py-0.5 rounded-md font-mono-code text-[11px] transition-colors cursor-pointer ${
                          settings.speed === spd
                            ? 'bg-white/15 text-white'
                            : 'text-[#9f9199] hover:text-white'
                        }`}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Primary Horizontal Dock Bar */}
        <div className="px-4 py-3 rounded-xl bg-[#0d0a0c]/95 border border-white/10 flex flex-col gap-2.5">
          {/* Row 1: Play/Pause, Replay Intro, Scrubber */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onUpdateSettings({ paused: !settings.paused })}
              aria-label={settings.paused ? 'Play animation' : 'Pause animation'}
              title="Play / Pause (Space)"
              className="w-8 h-8 rounded-lg bg-[#ff69aa] hover:bg-[#ff7eb6] text-[#0c0609] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              {settings.paused ? (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              ) : (
                <Pause className="w-4 h-4 fill-current" />
              )}
            </button>

            <button
              type="button"
              onClick={onReplayIntro}
              aria-label="Replay growth intro"
              title="Replay Intro (R)"
              className="w-8 h-8 rounded-lg bg-white/6 hover:bg-white/12 text-[#dccfd6] hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <div className="relative flex-1 flex items-center">
              <div
                aria-hidden="true"
                className="absolute top-1/2 -translate-y-1/2 w-[1px] h-3 bg-white/30 pointer-events-none"
                style={{ left: `${introMarkerPct}%` }}
              />
              <input
                type="range"
                min={0}
                max={TOTAL_CYCLE_SECONDS}
                step={0.05}
                value={clampedSeconds}
                onChange={(e) => onSeek(parseFloat(e.target.value))}
                className="studio-slider w-full"
                aria-label="Animation timeline"
              />
            </div>

            <span className="font-mono-code text-[11px] text-[#aea0a8] whitespace-nowrap shrink-0 w-[76px] text-right">
              {clampedSeconds.toFixed(1)}s / {TOTAL_CYCLE_SECONDS.toFixed(0)}s
            </span>
          </div>

          {/* Row 2: Render Style | Camera Presets | Tune & Capture */}
          <div className="flex items-center sm:justify-between gap-2 pt-1 border-t border-white/8 overflow-x-auto no-scrollbar sm:flex-wrap">
            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg shrink-0">
              {RENDER_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onUpdateSettings({ renderMode: m.id })}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.renderMode === m.id
                      ? 'bg-white/15 text-white'
                      : 'text-[#9f9199] hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg shrink-0">
              {CAMERA_MODES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onUpdateSettings({ cameraMode: c.id })}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    settings.cameraMode === c.id
                      ? 'bg-white/15 text-white'
                      : 'text-[#9f9199] hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer border ${
                  drawerOpen
                    ? 'bg-white/14 border-white/25 text-white'
                    : 'bg-white/5 border-transparent text-[#cfc2c9] hover:bg-white/10 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Tune</span>
              </button>

              <button
                type="button"
                onClick={onSaveSnapshot}
                title="Save PNG Snapshot (P)"
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-xs font-medium text-[#cfc2c9] hover:text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>PNG</span>
              </button>

              <button
                type="button"
                onClick={onToggleRecording}
                title="Record full 15s loop video"
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  isRecording
                    ? 'bg-[#e11d48] hover:bg-[#f43f5e] text-white'
                    : 'bg-white/5 hover:bg-white/12 text-[#cfc2c9] hover:text-white'
                }`}
              >
                {isRecording ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Film className="w-3.5 h-3.5" />
                    <span>Record</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
