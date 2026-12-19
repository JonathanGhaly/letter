import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface EnvelopeLetterProps {
  visible: boolean;
  startOpened?: boolean;
  onEnvelopeOpen: () => void;
  onRevealBouquet: () => void;
}

const LETTER_PARAGRAPHS: ReadonlyArray<{
  key: string;
  content: React.ReactNode;
  className?: string;
}> = [
  {
    key: 'p1',
    content:
      "Sometimes I find myself thinking about all the time we've spent together, and I realize just how lucky I am to have these memories with you. Every laugh, every conversation, every little moment, even the ordinary days that somehow become special just because you're there. I wish I could pause some of those moments and live in them a little longer.",
  },
  {
    key: 'p2',
    content:
      "I'm genuinely so happy whenever I'm with you. You have this way of making everything feel lighter and making even the simplest things worth remembering. And when I look back at our memories, I don't just feel nostalgic. I feel grateful. Grateful that I got to experience them with you, and excited because I know there are so many more waiting for us.",
  },
  {
    key: 'p3',
    content:
      "I don't think I'll ever get tired of admiring you. Your smile, your laugh, the way you talk about things you're passionate about, the little things you probably don't even notice about yourself. I adore all of them. And somehow, the more I get to know you, the more reasons I find to adore you.",
  },
  {
    key: 'p4',
    content: (
      <>
        There&apos;s a line from <em className="italic text-[#f4bfd3]">About Time</em> that captures
        something I wish I could do with every day we spend together: live it again, appreciating
        all the little moments. Because that&apos;s what being with you feels like. Even the
        smallest memories become some of my favorites.
      </>
    ),
  },
  {
    key: 'p5',
    content:
      'And as One Direction would put it, I want to keep finding my way back to you, through every season and every version of life. Not just for the exciting moments, but for the quiet ones too.',
  },
  {
    key: 'p6',
    content:
      "I look forward to our future more than I can explain. I look forward to more dates, more adventures, more ridiculous conversations, more pictures, more inside jokes, and more memories that we'll look back on and smile about. I look forward to discovering new places with you and making even the most ordinary days feel extraordinary.",
  },
  {
    key: 'p7',
    content:
      "I don't know exactly what every chapter of our story will look like, but I know I want to keep turning those pages with you. I want to grow with you, support you, celebrate your victories, stand beside you through the difficult days, and keep choosing you.",
  },
  {
    key: 'p8',
    content: "If there's one thing I hope you never doubt, it's how special you are to me.",
  },
  {
    key: 'p9',
    content:
      "Thank you for every memory, every smile, every second, and for being someone I can look forward to seeing again even when we've only just said goodbye.",
  },
  {
    key: 'p10',
    className: 'font-semibold text-[#fff2f7]',
    content:
      "I adore you, Mona. I love spending time with you, I treasure everything we've shared, and I cannot wait for everything we haven't experienced yet.",
  },
  {
    key: 'p11',
    content: "Here's to us, to our memories, and to all the beautiful ones still waiting for us.",
  },
  {
    key: 'p12',
    className: 'pt-2 text-[22px] font-semibold text-[#f4bfd3] sm:text-2xl',
    content: 'I love you. Always looking forward to the next moment with you. ❤️',
  },
];

type LetterStage = 'sealed' | 'opening' | 'reading';

export const EnvelopeLetter: React.FC<EnvelopeLetterProps> = ({
  visible,
  startOpened = false,
  onEnvelopeOpen,
  onRevealBouquet,
}) => {
  const [stage, setStage] = useState<LetterStage>(startOpened ? 'reading' : 'sealed');
  const [revealedCount, setRevealedCount] = useState<number>(
    startOpened ? LETTER_PARAGRAPHS.length : 0,
  );

  useEffect(() => {
    if (startOpened) {
      setStage('reading');
      setRevealedCount(LETTER_PARAGRAPHS.length);
    }
  }, [startOpened]);

  // Gently stagger paragraph fade-ins once the letter opens
  useEffect(() => {
    if (stage !== 'reading') return;
    if (revealedCount >= LETTER_PARAGRAPHS.length) return;

    const delay = revealedCount === 0 ? 120 : 190;
    const timer = window.setTimeout(() => {
      setRevealedCount((c) => Math.min(LETTER_PARAGRAPHS.length, c + 1));
    }, delay);

    return () => window.clearTimeout(timer);
  }, [stage, revealedCount]);

  const handleOpenSeal = () => {
    if (stage !== 'sealed') return;
    onEnvelopeOpen();
    setStage('opening');
    window.setTimeout(() => {
      setStage('reading');
      setRevealedCount(1);
    }, 880);
  };

  if (!visible) return null;

  return (
    <section
      aria-label={stage === 'reading' ? 'Love letter for Mona' : 'Sealed envelope for Mona'}
      className={`fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_50%_35%,#351929_0%,#140b12_50%,#040203_100%)] px-4 sm:px-5 pt-[max(4.75rem,calc(env(safe-area-inset-top)+3.5rem))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:py-12 flex justify-center select-text transition-opacity duration-700 ${
        stage === 'sealed' || stage === 'opening' ? 'items-center !pt-10' : 'items-start'
      }`}
    >
      {/* Ambient rose backlight */}
      <div className="pointer-events-none fixed inset-0 opacity-35" aria-hidden="true">
        <div className="absolute left-[10%] top-[14%] h-44 w-44 rounded-full bg-[#b64d7a] blur-[110px]" />
        <div className="absolute bottom-[10%] right-[10%] h-52 w-52 rounded-full bg-[#74406c] blur-[120px]" />
        <div className="absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e8a6c2]/15 blur-[130px]" />
      </div>

      {/* Stage 1 & 2: Sealed Heirloom Envelope */}
      {(stage === 'sealed' || stage === 'opening') && (
        <div
          className={`relative z-10 flex flex-col items-center justify-center w-full max-w-[490px] transition-all duration-700 ${
            stage === 'opening' ? 'scale-[1.03]' : 'scale-100'
          }`}
        >
          <p className="mb-7 font-display text-xs uppercase tracking-[0.42em] text-[#e0a8c0]/85 text-center">
            A sealed letter for you
          </p>

          <button
            type="button"
            onClick={handleOpenSeal}
            aria-label="Tap the wax seal to open the letter and start ambient music"
            className="group relative w-full aspect-[1.48/1] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f4bfd3] focus-visible:ring-offset-4 focus-visible:ring-offset-[#140b12] rounded-lg"
            style={{ perspective: '1400px' }}
          >
            {/* Outer soft halo */}
            <div
              aria-hidden="true"
              className={`absolute -inset-4 rounded-2xl bg-[radial-gradient(ellipse_at_center,rgba(232,166,194,0.22),transparent_70%)] transition-opacity duration-700 ${
                stage === 'opening' ? 'opacity-90' : 'opacity-50 group-hover:opacity-85'
              }`}
            />

            {/* Envelope back body */}
            <div className="relative w-full h-full rounded-lg border border-[#e9b9ca]/25 bg-gradient-to-b from-[#2a1622] to-[#1a0d15] shadow-[0_28px_80px_rgba(0,0,0,0.68),inset_0_1px_0_rgba(255,220,235,0.12)] overflow-visible">
              {/* Rising inner letter slip preview */}
              <div
                aria-hidden="true"
                className={`absolute left-[6%] right-[6%] top-[10%] bottom-[8%] rounded-sm border border-[#f4bfd3]/25 bg-gradient-to-b from-[#331c29] to-[#21111a] shadow-[0_-6px_28px_rgba(0,0,0,0.35)] flex flex-col items-center justify-start pt-5 px-6 transition-transform duration-700 ease-out ${
                  stage === 'opening' ? '-translate-y-[48%] opacity-100' : 'translate-y-0 opacity-90'
                }`}
              >
                <span className="h-px w-12 bg-[#e8a6c2]/45 mb-3" />
                <span className="font-display italic text-xl sm:text-2xl text-[#f7dce7]/90">
                  To my Mona, ❤️
                </span>
                <span className="mt-2.5 h-px w-24 bg-[#e8a6c2]/20" />
                <span className="mt-2 h-px w-16 bg-[#e8a6c2]/15" />
              </div>

              {/* Left & right side pocket folds */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-lg overflow-hidden"
              >
                <div
                  className="absolute inset-0 bg-gradient-to-br from-[#281520] to-[#1d0f18]"
                  style={{ clipPath: 'polygon(0 0, 52% 54%, 0 100%)' }}
                />
                <div
                  className="absolute inset-0 bg-gradient-to-bl from-[#2c1723] to-[#1b0e16]"
                  style={{ clipPath: 'polygon(100% 0, 48% 54%, 100% 100%)' }}
                />
                {/* Bottom pocket fold */}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-[#1f1019] via-[#2b1623] to-[#341a2a] border-t border-[#e9b9ca]/15"
                  style={{ clipPath: 'polygon(0 100%, 50% 47%, 100% 100%)' }}
                />
                {/* Delicate fold seam lines */}
                <svg
                  className="absolute inset-0 w-full h-full opacity-30"
                  viewBox="0 0 100 68"
                  preserveAspectRatio="none"
                >
                  <line x1="0" y1="68" x2="50" y2="32" stroke="#f0bed2" strokeWidth="0.28" />
                  <line x1="100" y1="68" x2="50" y2="32" stroke="#f0bed2" strokeWidth="0.28" />
                </svg>
              </div>

              {/* Recipient inscription on bottom fold */}
              <div
                className={`pointer-events-none absolute bottom-3.5 sm:bottom-5 left-0 right-0 text-center transition-opacity duration-500 ${
                  stage === 'opening' ? 'opacity-20' : 'opacity-100'
                }`}
              >
                <span className="font-display italic text-xl sm:text-[26px] text-[#f6dce6] drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">
                  For Mona
                </span>
              </div>

              {/* Animated Top Flap */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 top-0 h-[56%] origin-top transition-transform duration-700 ease-[cubic-bezier(0.34,1.2,0.64,1)]"
                style={{
                  transform: stage === 'opening' ? 'rotateX(176deg)' : 'rotateX(0deg)',
                  transformStyle: 'preserve-3d',
                  zIndex: stage === 'opening' ? 0 : 20,
                }}
              >
                <div
                  className="w-full h-full bg-gradient-to-b from-[#3a1f2e] via-[#2e1724] to-[#23111c] shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
                  style={{ clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }}
                />
                <svg
                  className="absolute inset-0 w-full h-full opacity-40"
                  viewBox="0 0 100 56"
                  preserveAspectRatio="none"
                >
                  <polyline
                    points="0,0 50,55.5 100,0"
                    fill="none"
                    stroke="#f0bed2"
                    strokeWidth="0.45"
                  />
                </svg>
              </div>

              {/* Wax Seal */}
              <div
                aria-hidden="true"
                className={`absolute left-1/2 top-[52%] sm:top-[53%] -translate-x-1/2 -translate-y-1/2 z-30 transition-all duration-500 ${
                  stage === 'opening'
                    ? 'opacity-0 scale-75 -translate-y-10'
                    : 'opacity-100 scale-100 group-hover:scale-105'
                }`}
              >
                {/* Soft breathing pulse ring */}
                <span className="seal-pulse-ring absolute -inset-2 sm:-inset-2.5 rounded-full border border-[#f4bfd3]/40" />
                <div className="relative flex h-14 w-14 sm:h-[72px] sm:w-[72px] items-center justify-center rounded-full bg-[radial-gradient(circle_at_35%_30%,#e07099_0%,#a83760_48%,#6d1e3b_100%)] shadow-[0_10px_24px_rgba(0,0,0,0.55),inset_0_2px_4px_rgba(255,220,235,0.35),inset_0_-3px_6px_rgba(40,8,20,0.55)] border border-[#f4b0c9]/35">
                  <div className="flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-[#f8c8da]/30 shadow-[inset_0_1px_4px_rgba(0,0,0,0.4)]">
                    <span className="font-display text-xl sm:text-2xl font-semibold text-[#ffe8f0] drop-shadow-[0_1px_2px_rgba(60,12,30,0.8)]">
                      M
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </button>

          <p
            className={`mt-8 font-display text-base italic text-[#c99cb0] transition-opacity duration-500 ${
              stage === 'opening' ? 'opacity-0' : 'opacity-90'
            }`}
          >
            Tap the seal to open · music begins softly
          </p>
        </div>
      )}

      {/* Stage 3: Full Letter with Staggered Paragraph Fade-Ins */}
      {stage === 'reading' && (
        <div className="letter-sheet-enter relative z-10 my-auto w-full max-w-[700px] border border-[#e9b9ca]/20 bg-[#160e14]/84 px-5 py-8 shadow-[0_25px_100px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:px-14 sm:py-14">
          <div className="mb-6 sm:mb-8 flex items-center gap-3 text-[10px] uppercase tracking-[0.3em] sm:tracking-[0.38em] text-[#d99ab5]">
            <span className="h-px w-6 sm:w-8 bg-[#d99ab5]/60" /> A little something for you
            <span className="h-px flex-1 bg-[#d99ab5]/30" />
          </div>

          <h1 className="mb-6 sm:mb-8 font-display text-[34px] sm:text-5xl font-semibold leading-[1.08] text-[#fff2f7]">
            To my Mona, ❤️
          </h1>

          <div className="space-y-4 sm:space-y-5 font-display text-[17.5px] leading-[1.68] text-[#e5d5dc] sm:text-[21px] sm:leading-[1.65]">
            {LETTER_PARAGRAPHS.map((para, idx) => {
              const shown = idx < revealedCount;
              return (
                <p
                  key={para.key}
                  className={`${para.className ?? ''} transition-all duration-700 ease-out ${
                    shown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
                  }`}
                >
                  {para.content}
                </p>
              );
            })}
          </div>

          <div
            className={`mt-9 sm:mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#e9b9ca]/15 pt-6 transition-all duration-700 ${
              revealedCount >= Math.min(4, LETTER_PARAGRAPHS.length)
                ? 'opacity-100 translate-y-0'
                : 'opacity-0 translate-y-2'
            }`}
          >
            <span className="font-display text-base italic text-[#a995a0]">With all my love</span>
            <button
              type="button"
              onClick={onRevealBouquet}
              className="group inline-flex items-center gap-2.5 rounded-full border border-[#e8a6c2]/50 bg-[#e8a6c2] px-5 sm:px-6 py-3 text-sm font-semibold tracking-wide text-[#21111a] shadow-[0_8px_30px_rgba(232,166,194,0.25)] transition hover:-translate-y-0.5 hover:bg-[#f4bfd3] focus:outline-none focus:ring-2 focus:ring-[#f4bfd3] focus:ring-offset-2 focus:ring-offset-[#160e14] cursor-pointer whitespace-nowrap"
            >
              <span>See your flowers</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
