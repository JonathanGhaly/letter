import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Images, SlidersHorizontal, Sparkles } from 'lucide-react';
import { AmbientAudioToggle } from './components/AmbientAudioToggle';
import { AtmosphereOverlay } from './components/AtmosphereOverlay';
import { EnvelopeLetter } from './components/EnvelopeLetter';
import { MemoryTimeline } from './components/MemoryTimeline';
import { StudioDock } from './components/StudioDock';
import { GlowingLiliesEngine } from './scene/GlowingLiliesEngine';
import {
  DEFAULT_SETTINGS,
  HudTelemetry,
  PALETTES,
  StudioSettings,
  TOTAL_CYCLE_SECONDS,
} from './scene/constants';
import { RomanticAmbientPlayer } from './utils/ambientAudio';
import {
  VideoRecorderHandle,
  downloadDataUrl,
  startCanvasRecording,
} from './utils/exportMedia';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GlowingLiliesEngine | null>(null);
  const recorderRef = useRef<VideoRecorderHandle | null>(null);
  const ambientRef = useRef<RomanticAmbientPlayer | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [hasOpenedEnvelope, setHasOpenedEnvelope] = useState(false);
  const [showBouquet, setShowBouquet] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);
  const [memoriesOpen, setMemoriesOpen] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioVolume, setAudioVolume] = useState(0.65);
  const [contextLost, setContextLost] = useState(false);
  const [recordingProgress, setRecordingProgress] = useState<number | null>(null);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<HudTelemetry>({
    seconds: 0,
    bloomRatio: 0,
    glowRatio: 0,
    activeGlyphs: 0,
    inIntro: true,
  });

  const showNotice = useCallback((msg: string) => {
    setExportNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setExportNotice(null);
    }, 3600);
  }, []);

  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  // Mount WebGL2 GlowingLiliesEngine once in isolated container ref
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let engine: GlowingLiliesEngine | null = null;
    try {
      engine = new GlowingLiliesEngine(mount, DEFAULT_SETTINGS, {
        onTelemetry: (next) => setTelemetry(next),
        onUserOrbitStart: () => {
          setSettings((prev) =>
            prev.cameraMode === 'orbit' ? prev : { ...prev, cameraMode: 'orbit' },
          );
        },
        onContextLost: (lost) => setContextLost(lost),
      });
      engineRef.current = engine;
    } catch {
      setContextLost(true);
    }

    return () => {
      recorderRef.current?.stop(false);
      recorderRef.current = null;
      ambientRef.current?.dispose();
      ambientRef.current = null;
      engine?.dispose();
      engineRef.current = null;
    };
  }, []);

  const startAmbientAudio = useCallback(() => {
    try {
      if (!ambientRef.current) {
        ambientRef.current = new RomanticAmbientPlayer();
        ambientRef.current.setVolume(audioVolume);
      }
      const player = ambientRef.current;
      if (player.playing) return;
      setAudioPlaying(true);
      player.play().catch(() => {
        setAudioPlaying(false);
        showNotice('Tap Music to enable audio');
      });
    } catch {
      setAudioPlaying(false);
    }
  }, [audioVolume, showNotice]);

  const handleToggleAudio = useCallback(() => {
    if (!ambientRef.current) {
      ambientRef.current = new RomanticAmbientPlayer();
      ambientRef.current.setVolume(audioVolume);
    }
    const player = ambientRef.current;
    if (player.playing) {
      player.pause();
      setAudioPlaying(false);
    } else {
      startAmbientAudio();
    }
  }, [audioVolume, startAmbientAudio]);

  const handleEnvelopeOpen = useCallback(() => {
    setHasOpenedEnvelope(true);
    startAmbientAudio();
  }, [startAmbientAudio]);

  const handleVolumeChange = useCallback((nextVolume: number) => {
    setAudioVolume(nextVolume);
    ambientRef.current?.setVolume(nextVolume);
  }, []);

  useEffect(() => {
    engineRef.current?.applySettings(settings);
  }, [settings]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      engineRef.current?.resize();
    });
    return () => window.cancelAnimationFrame(id);
  }, [settings.aspectMode]);

  const handleSeek = useCallback((sec: number) => {
    engineRef.current?.setSeconds(sec);
    setTelemetry((prev) => ({ ...prev, seconds: sec }));
  }, []);

  const handleReplayIntro = useCallback(() => {
    engineRef.current?.setSeconds(0);
    setSettings((prev) => ({
      ...prev,
      paused: false,
      cameraMode: 'portrait',
      bloomOverride: null,
    }));
  }, []);

  const handleSaveSnapshot = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    try {
      const dataUrl = engine.captureSnapshotDataUrl();
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      downloadDataUrl(dataUrl, `glowing-lilies-${stamp}.png`);
      showNotice('Saved PNG snapshot');
    } catch {
      showNotice('Could not capture snapshot');
    }
  }, [showNotice]);

  const handleToggleRecording = useCallback(() => {
    if (recorderRef.current) {
      recorderRef.current.stop(false);
      recorderRef.current = null;
      setRecordingProgress(null);
      showNotice('Recording cancelled');
      return;
    }

    const engine = engineRef.current;
    if (!engine) return;

    engine.setSeconds(0);
    setSettings((prev) => ({
      ...prev,
      paused: false,
      speed: 1.0,
      cameraMode: 'portrait',
    }));
    setRecordingProgress(0);

    const handle = startCanvasRecording(
      engine.getCanvas(),
      TOTAL_CYCLE_SECONDS,
      (ratio) => setRecordingProgress(ratio),
      (filename) => {
        recorderRef.current = null;
        setRecordingProgress(null);
        showNotice(`Saved ${filename}`);
      },
      (err) => {
        recorderRef.current = null;
        setRecordingProgress(null);
        showNotice(err);
      },
    );
    recorderRef.current = handle;
  }, [showNotice]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Space' && showBouquet && !memoriesOpen) {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, paused: !prev.paused }));
      } else if ((e.key === 'r' || e.key === 'R') && showBouquet && !memoriesOpen) {
        handleReplayIntro();
      } else if ((e.key === 'h' || e.key === 'H') && showBouquet && studioOpen) {
        setDockHidden((v) => !v);
      } else if (e.key === '1' && studioOpen) {
        updateSettings({ renderMode: 'glass-ascii' });
      } else if (e.key === '2' && studioOpen) {
        updateSettings({ renderMode: 'terminal' });
      } else if (e.key === '3' && studioOpen) {
        updateSettings({ renderMode: 'luminous-3d' });
      } else if ((e.key === 'p' || e.key === 'P') && showBouquet && studioOpen) {
        handleSaveSnapshot();
      } else if (e.key === 'm' || e.key === 'M') {
        handleToggleAudio();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleReplayIntro,
    handleSaveSnapshot,
    handleToggleAudio,
    memoriesOpen,
    showBouquet,
    studioOpen,
    updateSettings,
  ]);

  const isReel = settings.aspectMode === 'reel';

  return (
    <main className="relative w-full h-[100dvh] bg-[#040203] overflow-hidden flex items-center justify-center select-none">
      {/* Isolated WebGL2 Canvas Container with gentle parallax depth */}
      <div
        ref={canvasMountRef}
        className={
          isReel
            ? 'relative h-[calc(100dvh-24px)] aspect-[9/16] max-w-[calc(100vw-24px)] border border-white/10 rounded-lg overflow-hidden will-change-transform touch-none'
            : 'relative w-full h-full will-change-transform touch-none'
        }
      />

      {/* Falling Petals, Warm Fireflies, Parallax Planes & Clickable Love Notes */}
      <AtmosphereOverlay
        visible={showBouquet}
        interactive={showBouquet && !memoriesOpen && !studioOpen}
        parallaxLayerRef={canvasMountRef}
      />

      {/* Romantic Ambient Audio Toggle */}
      <AmbientAudioToggle
        isPlaying={audioPlaying}
        volume={audioVolume}
        subtle={showBouquet && studioOpen && dockHidden}
        onTogglePlay={handleToggleAudio}
        onVolumeChange={handleVolumeChange}
      />

      {/* Sealed Envelope & Staggered Love Letter */}
      <EnvelopeLetter
        visible={!showBouquet}
        startOpened={hasOpenedEnvelope}
        onEnvelopeOpen={handleEnvelopeOpen}
        onRevealBouquet={() => {
          setShowBouquet(true);
          setStudioOpen(false);
          handleReplayIntro();
        }}
      />

      {/* Minimal Top-Left Editorial Title */}
      {showBouquet && (
        <header
          className={`fixed top-[max(0.875rem,env(safe-area-inset-top))] left-[max(1rem,env(safe-area-inset-left))] sm:top-5 sm:left-6 z-20 pointer-events-none max-w-[calc(100vw-130px)] transition-opacity duration-300 ${
            studioOpen && dockHidden ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <h1 className="font-display text-[22px] sm:text-[28px] font-medium tracking-wide text-[#f7eff3] leading-none truncate">
            For Mona
          </h1>
          <p className="mt-1 sm:mt-1.5 text-[11px] sm:text-xs text-[#cfa9ba]/85 flex items-center gap-1.5 sm:gap-2 truncate">
            {studioOpen ? (
              <>
                <span>Studio Mode</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Drag to orbit</span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">Scroll to zoom</span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1 truncate">
                <Sparkles className="w-3 h-3 shrink-0 text-[#f4bfd3]" aria-hidden="true" />
                <span className="sm:hidden">Tap glowing petals</span>
                <span className="hidden sm:inline">Tap glowing petals for notes</span>
              </span>
            )}
          </p>
        </header>
      )}

      {/* Personal dedication caption */}
      {showBouquet && !memoriesOpen && (
        <section
          aria-label="A message for Mona"
          className={`fixed left-1/2 -translate-x-1/2 z-10 w-[min(92vw,640px)] text-center pointer-events-none transition-all duration-500 ${
            studioOpen
              ? 'hidden sm:block sm:top-[62%] opacity-90'
              : 'bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+68px)] sm:bottom-[104px] opacity-100'
          }`}
        >
          <p className="font-display text-[28px] sm:text-5xl font-medium tracking-wide text-[#fff4f8] drop-shadow-[0_2px_20px_rgba(255,105,170,0.5)] leading-tight">
            Mona, I love you.
          </p>
          <p className="mt-1.5 sm:mt-2 text-[11px] sm:text-sm tracking-[0.16em] sm:tracking-[0.2em] uppercase text-[#f3b8d0] drop-shadow-[0_1px_12px_rgba(0,0,0,0.85)]">
            Every flower here is a little reminder of you.
          </p>
        </section>
      )}

      {/* Transient gentle notice in Gift Mode */}
      {showBouquet && !studioOpen && exportNotice && (
        <div className="fixed bottom-[calc(max(1.25rem,env(safe-area-inset-bottom))+64px)] left-1/2 -translate-x-1/2 z-30 rounded-full border border-[#e9b9ca]/25 bg-[#160e14]/92 px-4 py-1.5 text-xs text-[#f4bfd3] backdrop-blur-xl shadow-lg pointer-events-none whitespace-nowrap max-w-[calc(100vw-32px)] truncate">
          {exportNotice}
        </div>
      )}

      {/* Pure Romantic Gift Mode Bottom Navigation Capsule */}
      {showBouquet && !studioOpen && !memoriesOpen && (
        <nav
          aria-label="Gift navigation"
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-20 flex items-center gap-0.5 sm:gap-1 rounded-full border border-[#e9b9ca]/25 bg-[#160e14]/82 p-1.5 backdrop-blur-xl shadow-[0_16px_50px_rgba(0,0,0,0.55)] max-w-[calc(100vw-24px)]"
        >
          <button
            type="button"
            onClick={() => setShowBouquet(false)}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-3.5 sm:px-4 min-h-[38px] text-xs font-medium text-[#f4dfe8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#f4bfd3]" />
            <span>Letter</span>
          </button>

          <span aria-hidden="true" className="h-4 w-px bg-[#e9b9ca]/20" />

          <button
            type="button"
            onClick={() => setMemoriesOpen(true)}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full px-3.5 sm:px-4 min-h-[38px] text-xs font-medium text-[#f4dfe8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Images className="w-3.5 h-3.5 text-[#f4bfd3]" />
            <span>Memories</span>
          </button>

          <span aria-hidden="true" className="h-4 w-px bg-[#e9b9ca]/20" />

          <button
            type="button"
            onClick={() => {
              setStudioOpen(true);
              setDockHidden(false);
            }}
            aria-label="Open 3D studio controls"
            className="inline-flex items-center gap-1.5 rounded-full px-3 sm:px-3.5 min-h-[38px] text-xs font-medium text-[#bfa6b2] hover:bg-white/10 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Studio</span>
          </button>
        </nav>
      )}

      {/* Quiet return-to-gift button when Studio is open */}
      {showBouquet && studioOpen && (
        <div className="fixed top-[max(3.9rem,calc(env(safe-area-inset-top)+3rem))] left-[max(1rem,env(safe-area-inset-left))] sm:top-[68px] sm:left-6 z-20 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStudioOpen(false)}
            className="rounded-full border border-[#e9b9ca]/25 bg-[#160e14]/82 px-3 py-1 text-[11px] font-medium text-[#f4bfd3] hover:bg-[#e8a6c2] hover:text-[#21111a] transition-colors backdrop-blur-md cursor-pointer"
          >
            ← Back to Gift View
          </button>
          <button
            type="button"
            onClick={() => setMemoriesOpen(true)}
            className="rounded-full border border-[#e9b9ca]/20 bg-[#160e14]/82 px-3 py-1 text-[11px] font-medium text-[#d9c1cc] hover:bg-white/10 hover:text-white transition-colors backdrop-blur-md cursor-pointer"
          >
            Memories
          </button>
        </div>
      )}

      {/* Faithful Monochrome Readout (shown only in Studio Mode) */}
      {showBouquet && studioOpen && settings.showReadout && (
        <aside
          aria-label="Scene readout"
          className={`fixed bottom-5 left-6 z-10 pointer-events-none hidden lg:block font-mono-code text-[12px] leading-relaxed transition-opacity duration-200 ${
            dockHidden ? 'opacity-80' : 'opacity-90'
          }`}
        >
          <div className="text-[#cbc0c6]">
            {telemetry.inIntro ? 'Growing light' : PALETTES[settings.palette].label}
          </div>
          <div className="text-[#8a7d84]">
            bloom {Math.round(telemetry.bloomRatio * 100).toString().padStart(3, ' ')}%{'   '}glow{' '}
            {Math.round(telemetry.glowRatio * 100).toString().padStart(3, ' ')}%
          </div>
          <div className="text-[#8a7d84]">
            {settings.renderMode === 'luminous-3d'
              ? 'surface luminous glass'
              : `letters ${telemetry.activeGlyphs.toLocaleString()}`}
          </div>
        </aside>
      )}

      {/* Editable Keepsake Memory Timeline Overlay */}
      <MemoryTimeline
        open={memoriesOpen}
        onClose={() => setMemoriesOpen(false)}
        onNotice={showNotice}
      />

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div className="fixed inset-0 z-30 bg-[#040203]/95 flex items-center justify-center p-6">
          <div className="max-w-sm text-center space-y-3">
            <h2 className="font-display text-2xl text-white">Graphics Context Interrupted</h2>
            <p className="text-sm text-[#a89aa2]">
              WebGL rendering paused while your device recovers its graphics context.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#ff69aa] text-[#0c0609] text-sm font-medium cursor-pointer"
            >
              Reload Studio
            </button>
          </div>
        </div>
      )}

      {/* Unified Collapsible Bottom Studio Dock (shown only in Studio Mode) */}
      {showBouquet && studioOpen && (
        <StudioDock
          settings={settings}
          seconds={telemetry.seconds}
          dockHidden={dockHidden}
          recordingProgress={recordingProgress}
          exportNotice={exportNotice}
          onUpdateSettings={updateSettings}
          onSeek={handleSeek}
          onReplayIntro={handleReplayIntro}
          onToggleDock={() => setDockHidden((v) => !v)}
          onSaveSnapshot={handleSaveSnapshot}
          onToggleRecording={handleToggleRecording}
        />
      )}
    </main>
  );
}
