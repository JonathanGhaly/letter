import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, X } from 'lucide-react';

interface LoveNote {
  id: string;
  label: string;
  text: string;
  leftPct: number;
  topPct: number;
  mobileLeftPct: number;
  mobileTopPct: number;
  sizePx: number;
  rotation: number;
  driftDelay: number;
  driftDuration: number;
}

const LOVE_NOTES: readonly LoveNote[] = [
  {
    id: 'n1',
    label: 'Your laugh',
    text: 'Every laugh with you instantly turns an ordinary day into a memory I want to keep.',
    leftPct: 12,
    topPct: 24,
    mobileLeftPct: 11,
    mobileTopPct: 19,
    sizePx: 30,
    rotation: -28,
    driftDelay: 0,
    driftDuration: 7.4,
  },
  {
    id: 'n2',
    label: 'About Time',
    text: 'If I could live any day twice, I would spend every extra second appreciating the little moments with you.',
    leftPct: 84,
    topPct: 22,
    mobileLeftPct: 89,
    mobileTopPct: 20,
    sizePx: 32,
    rotation: 24,
    driftDelay: 1.2,
    driftDuration: 8.1,
  },
  {
    id: 'n3',
    label: 'The little things',
    text: 'I adore the way you light up talking about the things you love — even the small habits you never notice.',
    leftPct: 9,
    topPct: 56,
    mobileLeftPct: 10,
    mobileTopPct: 33,
    sizePx: 28,
    rotation: 42,
    driftDelay: 2.3,
    driftDuration: 7.9,
  },
  {
    id: 'n4',
    label: 'Lighter days',
    text: 'You have this quiet way of making everything feel softer, brighter, and easier to carry.',
    leftPct: 88,
    topPct: 48,
    mobileLeftPct: 90,
    mobileTopPct: 35,
    sizePx: 29,
    rotation: -18,
    driftDelay: 0.6,
    driftDuration: 8.6,
  },
  {
    id: 'n5',
    label: 'Every season',
    text: 'Through every version of life — the loud adventures and the quiet evenings — I want to keep finding my way back to you.',
    leftPct: 20,
    topPct: 39,
    mobileLeftPct: 11,
    mobileTopPct: 48,
    sizePx: 26,
    rotation: 16,
    driftDelay: 3.1,
    driftDuration: 7.2,
  },
  {
    id: 'n6',
    label: 'Future chapters',
    text: 'More dates, more pictures, more inside jokes, more new places. I cannot wait for all the days we have not met yet.',
    leftPct: 78,
    topPct: 62,
    mobileLeftPct: 89,
    mobileTopPct: 50,
    sizePx: 27,
    rotation: -36,
    driftDelay: 1.8,
    driftDuration: 8.4,
  },
  {
    id: 'n7',
    label: 'Choosing you',
    text: 'I want to grow with you, celebrate your victories, stand beside you on hard days, and keep choosing you.',
    leftPct: 18,
    topPct: 76,
    mobileLeftPct: 13,
    mobileTopPct: 62,
    sizePx: 28,
    rotation: 32,
    driftDelay: 2.7,
    driftDuration: 7.6,
  },
  {
    id: 'n8',
    label: 'Next moment',
    text: 'You are the person I already look forward to seeing again even when we have only just said goodbye.',
    leftPct: 82,
    topPct: 78,
    mobileLeftPct: 87,
    mobileTopPct: 63,
    sizePx: 26,
    rotation: -22,
    driftDelay: 0.9,
    driftDuration: 8.2,
  },
];

interface AtmosphereOverlayProps {
  visible: boolean;
  interactive: boolean;
  parallaxLayerRef?: React.RefObject<HTMLDivElement | null>;
}

// Deterministic pseudo-random generator so particle layouts stay consistent across renders
function seeded(i: number, salt: number): number {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

const PetalSvg: React.FC<{
  className?: string;
  glow?: boolean;
  style?: React.CSSProperties;
}> = ({ className, glow, style }) => (
  <svg viewBox="0 0 36 48" fill="none" className={className} style={style} aria-hidden="true">
    <path
      d="M18 2C27 10 34 22 30 35C27 42 22 46 18 46C14 46 9 42 6 35C2 22 9 10 18 2Z"
      fill={glow ? 'url(#petalGlowGrad)' : 'url(#petalSoftGrad)'}
      stroke={glow ? 'rgba(255,228,242,0.72)' : 'rgba(255,214,232,0.32)'}
      strokeWidth={glow ? '1.1' : '0.7'}
    />
    <path
      d="M18 7C18 19 18 32 18 43"
      stroke={glow ? 'rgba(255,244,248,0.65)' : 'rgba(255,224,238,0.28)'}
      strokeWidth="0.9"
      strokeLinecap="round"
    />
    <defs>
      <linearGradient id="petalSoftGrad" x1="18" y1="2" x2="18" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#ffd6e8" stopOpacity="0.82" />
        <stop offset="55%" stopColor="#f07ab0" stopOpacity="0.62" />
        <stop offset="100%" stopColor="#a6366d" stopOpacity="0.28" />
      </linearGradient>
      <linearGradient id="petalGlowGrad" x1="18" y1="2" x2="18" y2="46" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#fff3f8" stopOpacity="0.98" />
        <stop offset="50%" stopColor="#ff88be" stopOpacity="0.88" />
        <stop offset="100%" stopColor="#cf3d82" stopOpacity="0.58" />
      </linearGradient>
    </defs>
  </svg>
);

export const AtmosphereOverlay: React.FC<AtmosphereOverlayProps> = ({
  visible,
  interactive,
  parallaxLayerRef,
}) => {
  const [activeNote, setActiveNote] = useState<LoveNote | null>(null);
  const [openedIds, setOpenedIds] = useState<Set<string>>(() => new Set());
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const fireflyPlaneRef = useRef<HTMLDivElement | null>(null);
  const fallingPlaneRef = useRef<HTMLDivElement | null>(null);
  const notesPlaneRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const fireflies = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: seeded(i, 1) * 100,
        top: seeded(i, 2) * 100,
        size: 3 + seeded(i, 3) * 5.5,
        duration: 6 + seeded(i, 4) * 8,
        delay: -seeded(i, 5) * 10,
        warm: seeded(i, 6) > 0.35,
      })),
    [],
  );

  const fallingPetals = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => ({
        id: i,
        left: seeded(i, 11) * 102 - 1,
        size: 13 + seeded(i, 12) * 18,
        duration: 13 + seeded(i, 13) * 14,
        delay: -seeded(i, 14) * 20,
        swayX: (seeded(i, 15) - 0.5) * 120,
        rot: (seeded(i, 16) - 0.5) * 140,
        opacity: 0.25 + seeded(i, 17) * 0.45,
        blur: seeded(i, 18) > 0.65 ? 1.5 : 0,
      })),
    [],
  );

  // Subtle multi-plane mouse parallax depth (desktop fine-pointer devices only)
  useEffect(() => {
    if (!visible) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;

    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;
    let rafId = 0;

    const handleMove = (clientX: number, clientY: number) => {
      targetX = (clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      targetY = (clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    const onPointerMove = (e: PointerEvent) => handleMove(e.clientX, e.clientY);
    const onPointerLeave = () => {
      targetX = 0;
      targetY = 0;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);

    const step = () => {
      curX += (targetX - curX) * 0.045;
      curY += (targetY - curY) * 0.045;

      if (parallaxLayerRef?.current) {
        parallaxLayerRef.current.style.transform = `translate3d(${(-curX * 10).toFixed(2)}px, ${(-curY * 7).toFixed(2)}px, 0) scale(1.03)`;
      }
      if (fireflyPlaneRef.current) {
        fireflyPlaneRef.current.style.transform = `translate3d(${(-curX * 18).toFixed(2)}px, ${(-curY * 14).toFixed(2)}px, 0)`;
      }
      if (fallingPlaneRef.current) {
        fallingPlaneRef.current.style.transform = `translate3d(${(-curX * 26).toFixed(2)}px, ${(-curY * 18).toFixed(2)}px, 0)`;
      }
      if (notesPlaneRef.current) {
        notesPlaneRef.current.style.transform = `translate3d(${(-curX * 14).toFixed(2)}px, ${(-curY * 10).toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      if (parallaxLayerRef?.current) {
        parallaxLayerRef.current.style.transform = '';
      }
    };
  }, [visible, parallaxLayerRef]);

  useEffect(() => {
    if (!activeNote) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveNote(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeNote]);

  if (!visible) return null;

  const handleOpenNote = (note: LoveNote) => {
    setActiveNote(note);
    setOpenedIds((prev) => {
      const next = new Set(prev);
      next.add(note.id);
      return next;
    });
  };

  return (
    <>
      {/* Plane 1: Warm drifting fireflies */}
      <div
        ref={fireflyPlaneRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[5] overflow-hidden will-change-transform"
      >
        {fireflies.map((f) => (
          <span
            key={f.id}
            className="firefly-orb absolute rounded-full"
            style={{
              left: `${f.left}%`,
              top: `${f.top}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              background: f.warm
                ? 'radial-gradient(circle, rgba(255,244,214,0.95) 0%, rgba(255,212,150,0.45) 45%, transparent 72%)'
                : 'radial-gradient(circle, rgba(255,232,245,0.95) 0%, rgba(255,140,198,0.45) 45%, transparent 72%)',
              boxShadow: f.warm
                ? '0 0 12px rgba(255,216,158,0.55)'
                : '0 0 12px rgba(255,130,190,0.55)',
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Plane 2: Ambient tumbling falling petals */}
      <div
        ref={fallingPlaneRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[6] overflow-hidden will-change-transform"
      >
        {fallingPetals.map((p, idx) => (
          <div
            key={p.id}
            className={`falling-petal absolute -top-12 ${idx >= 10 ? 'hidden sm:block' : ''}`}
            style={
              {
                left: `${p.left}%`,
                width: `${p.size}px`,
                opacity: p.opacity,
                filter: p.blur ? `blur(${p.blur}px)` : undefined,
                animationDuration: `${p.duration}s`,
                animationDelay: `${p.delay}s`,
                '--sway-x': `${p.swayX}px`,
                '--start-rot': `${p.rot}deg`,
              } as React.CSSProperties
            }
          >
            <PetalSvg className="w-full h-auto" />
          </div>
        ))}
      </div>

      {/* Plane 3: Interactive floating clickable petals with hidden love notes */}
      {interactive && (
        <div
          ref={notesPlaneRef}
          className="pointer-events-none fixed inset-0 z-[11] overflow-hidden will-change-transform"
        >
          {LOVE_NOTES.map((note) => {
            const discovered = openedIds.has(note.id);
            const isSelected = activeNote?.id === note.id;
            const left = isMobile ? note.mobileLeftPct : note.leftPct;
            const top = isMobile ? note.mobileTopPct : note.topPct;
            const petalSize = isMobile ? Math.max(22, note.sizePx - 4) : note.sizePx;
            return (
              <button
                key={note.id}
                type="button"
                onClick={() => handleOpenNote(note)}
                aria-label={`Open love note: ${note.label}`}
                title={discovered ? note.label : 'Tap petal for a note'}
                className={`pointer-events-auto love-petal-float absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f4bfd3] rounded-full min-w-[44px] min-h-[44px] flex items-center justify-center p-2 transition-transform duration-300 hover:scale-125 active:scale-110 ${
                  isSelected ? 'scale-125' : ''
                }`}
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  animationDuration: `${note.driftDuration}s`,
                  animationDelay: `${note.driftDelay}s`,
                }}
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 rounded-full transition-opacity duration-500 ${
                    discovered
                      ? 'bg-[radial-gradient(circle,rgba(255,224,180,0.28),transparent_70%)] opacity-80'
                      : 'bg-[radial-gradient(circle,rgba(255,142,196,0.45),transparent_70%)] opacity-75 group-hover:opacity-100 seal-pulse-ring'
                  }`}
                />
                <PetalSvg
                  glow={!discovered}
                  className="relative drop-shadow-[0_0_12px_rgba(255,130,190,0.6)]"
                  style={{
                    width: `${petalSize}px`,
                    height: 'auto',
                    transform: `rotate(${note.rotation}deg)`,
                  }}
                />
                {!discovered && (
                  <span
                    aria-hidden="true"
                    className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#fff2f7] shadow-[0_0_8px_#ff98ca]"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Active Floating Love Note Popover */}
      {activeNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#060305]/50 backdrop-blur-[3px] px-4 py-6"
          onClick={() => setActiveNote(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeNote.label}
            onClick={(e) => e.stopPropagation()}
            className="letter-sheet-enter relative w-full max-w-[440px] max-h-[85dvh] overflow-y-auto border border-[#f0bed2]/30 bg-[#180e16]/92 px-6 py-8 sm:px-8 sm:py-9 text-center shadow-[0_24px_80px_rgba(0,0,0,0.65),0_0_40px_rgba(255,105,170,0.12)] backdrop-blur-xl rounded-2xl"
          >
            <button
              type="button"
              onClick={() => setActiveNote(null)}
              aria-label="Close love note"
              className="absolute right-4 top-4 rounded-full p-1.5 text-[#c7a9b8] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="mb-4 inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.34em] text-[#e8a6c2]">
              <Sparkles className="w-3 h-3" />
              <span>{activeNote.label}</span>
            </div>

            <p className="font-display text-2xl sm:text-[26px] italic leading-relaxed text-[#fff2f7]">
              &ldquo;{activeNote.text}&rdquo;
            </p>

            <div className="mt-7 pt-4 border-t border-[#e9b9ca]/15 flex items-center justify-between text-xs text-[#b59aa7]">
              <span className="font-display italic text-sm">
                {openedIds.size} of {LOVE_NOTES.length} petals discovered
              </span>
              <button
                type="button"
                onClick={() => setActiveNote(null)}
                className="text-[#f4bfd3] hover:text-white transition-colors cursor-pointer"
              >
                Keep glowing
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
