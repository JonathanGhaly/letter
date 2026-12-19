import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Download,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_MEMORIES,
  MemoryItem,
  clearLocalDraft,
  compressImageFile,
  downloadMemoriesJson,
  fetchStaticMemories,
  loadLocalDraft,
  saveLocalDraft,
} from '../utils/memoriesStorage';

interface MemoryTimelineProps {
  open: boolean;
  onClose: () => void;
  onNotice?: (message: string) => void;
}

const FALLBACK_EXTS = ['jpg', 'jpeg', 'png', 'webp'] as const;

/**
 * Renders a memory photo. For relative "./assets/N.ext" files, automatically
 * tries jpg / jpeg / png / webp so numbered images work regardless of format.
 */
const MemoryPhoto: React.FC<{
  src: string;
  alt: string;
  onMissing: () => void;
}> = ({ src, alt, onMissing }) => {
  const [attempt, setAttempt] = useState(0);

  const candidates = (() => {
    const match = src.match(/^(\.\/assets\/\d+)\.(jpg|jpeg|png|webp)$/i);
    if (!match) return [src];
    const base = match[1];
    const primary = match[2].toLowerCase();
    const ordered = [primary, ...FALLBACK_EXTS.filter((ext) => ext !== primary)];
    return ordered.map((ext) => `${base}.${ext}`);
  })();

  useEffect(() => {
    setAttempt(0);
  }, [src]);

  const activeSrc = candidates[attempt];
  if (!activeSrc) return null;

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      onError={() => {
        if (attempt + 1 < candidates.length) {
          setAttempt((a) => a + 1);
        } else {
          onMissing();
        }
      }}
      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
    />
  );
};

export const MemoryTimeline: React.FC<MemoryTimelineProps> = ({ open, onClose, onNotice }) => {
  const [memories, setMemories] = useState<MemoryItem[]>(() =>
    DEFAULT_MEMORIES.map((m) => ({ ...m })),
  );
  const [hasLocalDraft, setHasLocalDraft] = useState(false);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [missingIds, setMissingIds] = useState<Set<string>>(() => new Set());
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  // Load shared static ./memories/memories.json (or local unsaved draft if the user edited locally)
  useEffect(() => {
    let active = true;
    const draft = loadLocalDraft();
    if (draft) {
      setMemories(draft);
      setHasLocalDraft(true);
      setLoading(false);
      return;
    }
    fetchStaticMemories().then((items) => {
      if (!active) return;
      setMemories(items);
      setHasLocalDraft(false);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const persistDraft = (next: MemoryItem[]) => {
    setMemories(next);
    setHasLocalDraft(true);
    const ok = saveLocalDraft(next);
    if (!ok) {
      setStorageWarning(
        'Local preview storage is full — click Export memories.json now so you keep every photo.',
      );
    } else {
      setStorageWarning(null);
    }
  };

  const handleFieldChange = (id: string, patch: Partial<MemoryItem>) => {
    persistDraft(memories.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleUploadPhoto = async (id: string, file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file);
      setMissingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
      handleFieldChange(id, { photoDataUrl: dataUrl });
      onNotice?.('Photo added — export memories.json to publish to all devices');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not add photo';
      setStorageWarning(msg);
    }
  };

  const handleAddMemory = () => {
    const newItem: MemoryItem = {
      id: `mem-${Date.now()}`,
      date: 'New Date',
      title: 'A moment to remember',
      caption: 'Write a little note about this day and add a favorite photo.',
      photoDataUrl: null,
    };
    persistDraft([...memories, newItem]);
    setEditing(true);
  };

  const handleDeleteMemory = (id: string) => {
    persistDraft(memories.filter((m) => m.id !== id));
    setConfirmDeleteId(null);
  };

  const handleExport = () => {
    downloadMemoriesJson(memories);
    onNotice?.('Downloaded memories.json — place in public/memories/');
  };

  const handleResetToStatic = async () => {
    clearLocalDraft();
    setLoading(true);
    setStorageWarning(null);
    const items = await fetchStaticMemories();
    setMemories(items);
    setHasLocalDraft(false);
    setLoading(false);
    onNotice?.('Loaded published memories.json');
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Our memory timeline"
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-[radial-gradient(ellipse_at_50%_20%,#2c1523_0%,#120a10_52%,#050204_100%)]/96 backdrop-blur-2xl select-text"
    >
      {/* Top sticky bar */}
      <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#e9b9ca]/15 bg-[#120a10]/90 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xl sm:px-10 sm:py-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="h-px w-6 bg-[#e8a6c2]/60 hidden sm:block" />
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#fff2f7] leading-none truncate">
              Our Memories
            </h2>
            <p className="mt-1 text-[10px] sm:text-[11px] uppercase tracking-[0.22em] sm:tracking-[0.26em] text-[#cf9fb4]">
              {loading
                ? 'Loading chapters…'
                : `${memories.length} ${memories.length === 1 ? 'chapter' : 'chapters'}${
                    hasLocalDraft ? ' · local draft' : ''
                  }`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setConfirmDeleteId(null);
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 sm:px-4 py-2 text-xs font-medium tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
              editing
                ? 'border-[#e8a6c2] bg-[#e8a6c2] text-[#21111a]'
                : 'border-[#e9b9ca]/25 bg-white/5 text-[#f4bfd3] hover:bg-white/10'
            }`}
          >
            {editing ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>Done</span>
              </>
            ) : (
              <>
                <Pencil className="w-3.5 h-3.5" />
                <span className="sm:hidden">Edit</span>
                <span className="hidden sm:inline">Edit &amp; Photos</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close memories"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e9b9ca]/20 bg-white/5 text-[#e5d5dc] hover:bg-white/12 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main editorial timeline */}
      <div className="mx-auto max-w-[960px] px-4 pt-8 pb-[max(3.5rem,env(safe-area-inset-bottom))] sm:px-10 sm:py-14">
        <p className="mx-auto mb-8 max-w-[540px] text-center font-display text-lg sm:text-xl italic leading-relaxed text-[#dfc4d1]">
          {editing || hasLocalDraft
            ? 'Edit dates, notes, and photos below, then export memories.json to update every device.'
            : 'Every laugh, every quiet moment, and every chapter still waiting for us.'}
        </p>

        {/* Export / Reset Static File Strip (shown when editing or when local edits exist) */}
        {(editing || hasLocalDraft) && (
          <div className="mx-auto mb-10 flex flex-wrap items-center justify-center gap-2.5 rounded-2xl border border-[#e9b9ca]/20 bg-[#1a0f17]/85 px-4 py-3 text-xs text-[#e5d5dc] max-w-[680px]">
            <span className="text-[#cfb2c0] text-center sm:text-left">
              To publish edits to every device, export and replace{' '}
              <span className="font-mono-code text-[#f4bfd3]">public/memories/memories.json</span>:
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#e8a6c2] px-3.5 py-1.5 text-xs font-semibold text-[#21111a] hover:bg-[#f4bfd3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export memories.json</span>
              </button>
              {hasLocalDraft && (
                <button
                  type="button"
                  onClick={() => void handleResetToStatic()}
                  className="inline-flex items-center gap-1 rounded-full border border-[#e9b9ca]/25 px-3 py-1.5 text-xs text-[#dfc4d1] hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        )}

        {storageWarning && (
          <div className="mx-auto mb-8 max-w-[600px] rounded-xl border border-[#ff8fb8]/35 bg-[#3d1a2a]/80 px-4 py-3 text-center text-xs text-[#ffdce9]">
            {storageWarning}
          </div>
        )}

        <div className="relative">
          {/* Glowing vertical spine */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-2 bottom-2 w-px bg-gradient-to-b from-transparent via-[#e8a6c2]/45 to-transparent md:left-1/2 md:-translate-x-1/2"
          />

          <div className="space-y-12 sm:space-y-16">
            {memories.map((item, idx) => {
              const isRight = idx % 2 === 1;
              return (
                <article
                  key={item.id}
                  className="relative pl-12 md:pl-0 md:grid md:grid-cols-2 md:gap-12 md:items-center"
                >
                  {/* Spine node diamond */}
                  <div
                    aria-hidden="true"
                    className="absolute left-4 top-7 -translate-x-1/2 md:left-1/2 md:top-1/2 md:-translate-y-1/2 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-[#f4bfd3] bg-[#24121d] shadow-[0_0_16px_rgba(244,191,211,0.55)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[#f4bfd3]" />
                  </div>

                  {/* Photo Frame */}
                  <div className={isRight ? 'md:order-2' : 'md:order-1'}>
                    <input
                      ref={(el) => {
                        fileInputsRef.current[item.id] = el;
                      }}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handleUploadPhoto(item.id, file);
                      }}
                    />

                    <div className="group relative overflow-hidden rounded-2xl border border-[#e9b9ca]/20 bg-[#180f16]/85 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
                      {item.photoDataUrl && !missingIds.has(item.id) ? (
                        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#0d070c]">
                          <MemoryPhoto
                            src={item.photoDataUrl}
                            alt={item.title}
                            onMissing={() =>
                              setMissingIds((prev) => {
                                const next = new Set(prev);
                                next.add(item.id);
                                return next;
                              })
                            }
                          />
                          {editing && (
                            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/80 via-black/35 to-transparent p-3">
                              <button
                                type="button"
                                onClick={() => fileInputsRef.current[item.id]?.click()}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#160e14]/88 border border-white/20 px-3 py-1.5 text-[11px] font-medium text-[#fff2f7] hover:bg-[#e8a6c2] hover:text-[#21111a] transition-colors cursor-pointer"
                              >
                                <Camera className="w-3 h-3" />
                                Replace
                              </button>
                              <button
                                type="button"
                                onClick={() => handleFieldChange(item.id, { photoDataUrl: null })}
                                className="inline-flex items-center gap-1 rounded-full bg-[#160e14]/88 border border-white/20 px-3 py-1.5 text-[11px] font-medium text-[#ffb4cb] hover:bg-rose-500/30 transition-colors cursor-pointer"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => fileInputsRef.current[item.id]?.click()}
                          className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[#e9b9ca]/25 bg-[radial-gradient(circle_at_50%_40%,rgba(232,166,194,0.1),transparent_72%)] text-[#cfa9ba] transition-colors hover:border-[#f4bfd3]/60 hover:text-[#fff2f7] cursor-pointer"
                        >
                          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#e9b9ca]/25 bg-[#e8a6c2]/10">
                            <ImagePlus className="w-5 h-5" />
                          </div>
                          <span className="font-display italic text-lg">Add a photo</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Story Card */}
                  <div
                    className={`mt-4 md:mt-0 ${
                      isRight ? 'md:order-1 md:text-right' : 'md:order-2 md:text-left'
                    }`}
                  >
                    {editing ? (
                      <div className="space-y-3 rounded-2xl border border-[#e9b9ca]/20 bg-[#180f16]/85 p-5 text-left">
                        <div>
                          <label className="block text-[10px] uppercase tracking-[0.26em] text-[#cf9fb4] mb-1">
                            Date / Label
                          </label>
                          <input
                            type="text"
                            value={item.date}
                            onChange={(e) => handleFieldChange(item.id, { date: e.target.value })}
                            className="w-full rounded-lg border border-[#e9b9ca]/20 bg-[#0d070c]/80 px-3 py-2 text-base sm:text-sm text-[#fff2f7] focus:border-[#f4bfd3] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase tracking-[0.26em] text-[#cf9fb4] mb-1">
                            Title
                          </label>
                          <input
                            type="text"
                            value={item.title}
                            onChange={(e) => handleFieldChange(item.id, { title: e.target.value })}
                            className="w-full rounded-lg border border-[#e9b9ca]/20 bg-[#0d070c]/80 px-3 py-2 font-display text-lg text-[#fff2f7] focus:border-[#f4bfd3] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] uppercase tracking-[0.26em] text-[#cf9fb4] mb-1">
                            Memory Note
                          </label>
                          <textarea
                            rows={3}
                            value={item.caption}
                            onChange={(e) =>
                              handleFieldChange(item.id, { caption: e.target.value })
                            }
                            className="w-full resize-none rounded-lg border border-[#e9b9ca]/20 bg-[#0d070c]/80 px-3 py-2 text-base sm:text-sm leading-relaxed text-[#e5d5dc] focus:border-[#f4bfd3] focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center justify-end gap-2 pt-1">
                          {confirmDeleteId === item.id ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-full px-3 py-1 text-xs text-[#cbb3be] hover:text-white cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMemory(item.id)}
                                className="rounded-full bg-rose-500/80 px-3 py-1 text-xs font-medium text-white hover:bg-rose-500 cursor-pointer"
                              >
                                Confirm Remove
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs text-[#d698af] hover:bg-white/5 hover:text-[#ffadc8] transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete chapter
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <span className="inline-block text-[11px] uppercase tracking-[0.32em] text-[#e8a6c2]">
                          {item.date}
                        </span>
                        <h3 className="font-display text-2xl sm:text-3xl font-medium text-[#fff2f7] leading-snug">
                          {item.title}
                        </h3>
                        <p className="whitespace-pre-line font-display text-lg sm:text-[19px] leading-relaxed text-[#dfd0d7]">
                          {item.caption}
                        </p>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Add Chapter Button */}
        {editing && (
          <div className="mt-14 flex justify-center">
            <button
              type="button"
              onClick={handleAddMemory}
              className="inline-flex items-center gap-2 rounded-full border border-[#e9b9ca]/30 bg-[#1a0f17]/85 px-6 py-3 text-sm font-medium text-[#f4bfd3] shadow-[0_12px_36px_rgba(0,0,0,0.4)] transition hover:-translate-y-0.5 hover:border-[#f4bfd3]/60 hover:bg-[#e8a6c2] hover:text-[#21111a] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add a memory</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
