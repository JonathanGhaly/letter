import { useCallback, useEffect, useRef, useState } from 'react';
import { StudioDock } from './components/StudioDock';
import { GlowingLiliesEngine } from './scene/GlowingLiliesEngine';
import {
  DEFAULT_SETTINGS,
  HudTelemetry,
  PALETTES,
  StudioSettings,
  TOTAL_CYCLE_SECONDS,
} from './scene/constants';
import {
  VideoRecorderHandle,
  downloadDataUrl,
  startCanvasRecording,
} from './utils/exportMedia';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GlowingLiliesEngine | null>(null);
  const recorderRef = useRef<VideoRecorderHandle | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<StudioSettings>(DEFAULT_SETTINGS);
  const [showBouquet, setShowBouquet] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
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

    const engine = new GlowingLiliesEngine(mount, DEFAULT_SETTINGS, {
      onTelemetry: (next) => setTelemetry(next),
      onUserOrbitStart: () => {
        setSettings((prev) =>
          prev.cameraMode === 'orbit' ? prev : { ...prev, cameraMode: 'orbit' },
        );
      },
      onContextLost: (lost) => setContextLost(lost),
    });
    engineRef.current = engine;

    return () => {
      recorderRef.current?.stop(false);
      recorderRef.current = null;
      engine.dispose();
      engineRef.current = null;
    };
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
      if (e.code === 'Space') {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, paused: !prev.paused }));
      } else if (e.key === 'r' || e.key === 'R') {
        handleReplayIntro();
      } else if (e.key === 'h' || e.key === 'H') {
        setDockHidden((v) => !v);
      } else if (e.key === '1') {
        updateSettings({ renderMode: 'glass-ascii' });
      } else if (e.key === '2') {
        updateSettings({ renderMode: 'terminal' });
      } else if (e.key === '3') {
        updateSettings({ renderMode: 'luminous-3d' });
      } else if (e.key === 'p' || e.key === 'P') {
        handleSaveSnapshot();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReplayIntro, handleSaveSnapshot, updateSettings]);

  const isReel = settings.aspectMode === 'reel';

  return (
    <main className="relative w-screen h-screen bg-[#040203] overflow-hidden flex items-center justify-center select-none">
      {/* Isolated WebGL2 Canvas Container */}
      <div
        ref={canvasMountRef}
        className={
          isReel
            ? 'relative h-[calc(100vh-24px)] aspect-[9/16] max-w-[calc(100vw-24px)] border border-white/10 rounded-lg overflow-hidden'
            : 'relative w-full h-full'
        }
      />

      {/* Opening letter: the bouquet is revealed when Mona presses Next */}
      {!showBouquet && (
        <section className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[radial-gradient(ellipse_at_50%_35%,#321827_0%,#130b12_48%,#040203_100%)] px-5 py-10">
          <div className="pointer-events-none absolute inset-0 opacity-30" aria-hidden="true">
            <div className="absolute left-[12%] top-[16%] h-32 w-32 rounded-full bg-[#b64d7a] blur-[90px]" />
            <div className="absolute bottom-[12%] right-[10%] h-40 w-40 rounded-full bg-[#74406c] blur-[100px]" />
          </div>
          <div className="relative w-full max-w-[650px] border border-[#e9b9ca]/20 bg-[#160e14]/80 px-7 py-10 shadow-[0_25px_100px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:px-14 sm:py-14">
            <div className="mb-8 flex items-center gap-3 text-[10px] uppercase tracking-[0.38em] text-[#d99ab5]">
              <span className="h-px w-8 bg-[#d99ab5]/60" /> A little something for you
              <span className="h-px flex-1 bg-[#d99ab5]/30" />
            </div>
            <p className="mb-3 font-display text-lg italic text-[#e8b9cc]">My dearest Mona,</p>
            <h1 className="mb-7 font-display text-5xl font-medium leading-[0.98] text-[#fff2f7] sm:text-6xl">
              A letter from<br /><em className="text-[#e8a6c2]">my heart to yours.</em>
            </h1>
            <div className="space-y-4 font-display text-xl leading-relaxed text-[#e5d5dc] sm:text-2xl">
              <p>I wanted to make you something a little different, something that could hold a small piece of what you mean to me.</p>
              <p>Just like these flowers, you bring color, warmth, and beauty into my world. Even an ordinary day feels brighter because you're in it.</p>
              <p>So here's a little reminder, wrapped up in flowers and made just for you:</p>
            </div>
            <p className="mt-8 font-display text-3xl italic text-[#f4bfd3]">I love you, Mona.</p>
            <div className="mt-10 flex items-center justify-between gap-4 border-t border-[#e9b9ca]/15 pt-6">
              <span className="font-display text-base italic text-[#a995a0]">With all my love</span>
              <button type="button" onClick={() => { setShowBouquet(true); handleReplayIntro(); }}
                className="group inline-flex items-center gap-3 rounded-full border border-[#e8a6c2]/50 bg-[#e8a6c2] px-6 py-3 text-sm font-semibold tracking-wide text-[#21111a] shadow-[0_8px_30px_rgba(232,166,194,0.2)] transition hover:-translate-y-0.5 hover:bg-[#f4bfd3] focus:outline-none focus:ring-2 focus:ring-[#f4bfd3] focus:ring-offset-2 focus:ring-offset-[#160e14]">
                Next <span aria-hidden="true" className="text-lg transition-transform group-hover:translate-x-1">→</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Minimal Top-Left Editorial Title */}
      {showBouquet && <header
        className={`fixed top-5 left-6 z-10 pointer-events-none transition-opacity duration-200 ${
          dockHidden ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <h1 className="font-display text-2xl sm:text-[28px] font-medium tracking-wide text-[#f7eff3] leading-none">
          For Mona
        </h1>
        <p className="mt-1.5 text-xs text-[#9f9199] flex items-center gap-2">
          <span>Luminous Glass ASCII</span>
          <span aria-hidden="true">·</span>
          <span className="hidden sm:inline">Drag to orbit</span>
          <span aria-hidden="true" className="hidden sm:inline">·</span>
          <span className="hidden sm:inline">Scroll to zoom</span>
        </p>
      </header>}

      {/* Personal message */}
      {showBouquet && <section
        aria-label="A message for Mona"
        className={`fixed left-1/2 top-[68%] -translate-x-1/2 z-10 w-[min(92vw,620px)] text-center pointer-events-none transition-opacity duration-500 ${
          dockHidden ? 'opacity-100' : 'opacity-95'
        }`}
      >
        <p className="font-display text-3xl sm:text-5xl font-medium tracking-wide text-[#fff4f8] drop-shadow-[0_2px_18px_rgba(255,105,170,0.45)]">
          Mona, I love you.
        </p>
        <p className="mt-2 text-xs sm:text-sm tracking-[0.18em] uppercase text-[#f3b8d0] drop-shadow-[0_1px_10px_rgba(0,0,0,0.8)]">
          Every flower here is a little reminder of you.
        </p>
      </section>}

      {/* Faithful Monochrome Readout (Bottom-Left matching glowing_lilies.py HUD) */}
      {showBouquet && settings.showReadout && (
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

      {/* Unified Collapsible Bottom Studio Dock */}
      {showBouquet && <StudioDock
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
      />}
    </main>
  );
}
