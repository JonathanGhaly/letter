export interface MemoryItem {
  id: string;
  date: string;
  title: string;
  caption: string;
  /** Either a relative URL (e.g. "./memories/photo.jpg"), https URL, or compressed JPEG data URL */
  photoDataUrl?: string | null;
}

const DRAFT_STORAGE_KEY = 'mona_memories_draft_v1';
const STATIC_MEMORIES_URL = './memories/memories.json';

export const DEFAULT_MEMORIES: readonly MemoryItem[] = [
  {
    id: 'mem-1',
    date: 'Chapter One · The Day We First Dated',
    title: 'The moment everything started',
    caption:
      "The day our story began. I didn't know then how many beautiful memories, laughs, conversations, and little moments would come from meeting you. Looking back, I'm so grateful that our paths crossed. If I could go back to that day, I wouldn't change a thing. I'd just tell myself how special this person would become to me.\n\nHere's to the first page of our story, Mona. ❤️",
    photoDataUrl: './assets/1.jpg',
  },
  {
    id: 'mem-2',
    date: 'About Time · One of My Favorite Days',
    title: 'If I could live one day again',
    caption:
      "If I could go back and live one day all over again, I'd choose this one without hesitation. Everything about that day felt right. The place, the conversations, the laughter, and most importantly, having you beside me.\n\nI remember how happy I was, wishing the day would just slow down a little because I wasn't ready for it to end. It's funny how an ordinary day out can turn into a memory you never want to forget, simply because you spent it with the right person.\n\nIf I had the chance to relive it, I'd do it a thousand times. Not because everything was perfect, but because I got to experience it with you.\n\nAnd if I could ask for one thing, it would be to have a thousand more days like this with you, Mona. ❤️",
    photoDataUrl: './assets/2.jpg',
  },
  {
    id: 'mem-3',
    date: 'The Little Things',
    title: 'Just another day with you',
    caption:
      "Nothing extraordinary happened that day, and that's exactly what makes it special to me. Just spending time together, talking, laughing, and enjoying each other's company.\n\nIt reminds me that I don't need fancy plans or special occasions to be happy. Even the most ordinary day becomes one of my favorite memories when you're part of it.\n\nI hope we have countless more simple days like this, because honestly, I don't need every day to be an adventure. Sometimes, all I need is you beside me.\n\nMy favorite kind of day is simply a day with you, Mona. ❤️",
    photoDataUrl: './assets/3.jpg',
  },
  {
    id: 'mem-4',
    date: 'My Little Family ❤️',
    title: 'A picture of my favorite people',
    caption:
      "There is something about this picture that makes me smile every time I see it. Seeing you together with my little furry family makes my heart so happy. It's one of those moments that feels warm, simple, and full of love.\n\nI love seeing you become part of these little pieces of my life. And honestly, imagining more moments like this, with you and our little four-legged troublemaker, makes me look forward to the future even more.\n\nI hope this is just one of many pictures of us together, surrounded by all the love and happiness we can share.\n\nYou, me, and our little family. That's a picture I want to keep making forever. ❤️",
    photoDataUrl: './assets/4.jpg',
  },
  {
    id: 'mem-5',
    date: 'December 18, 2026 · Another Beautiful Memory',
    title: 'Yesterday, today, and all the days ahead ❤️',
    caption:
      "Yesterday gave me another little memory I wish I could keep forever. Being with you, sharing smiles, and seeing you with my little furry family made me so happy. It's these simple moments that make me realize how much I love having you in my life.\n\nI hope one day we'll look back at pictures like this and smile at how our little story started and how many beautiful memories we made along the way.\n\nMy favorite people, all in one picture. I love you, Mona. ❤️",
    photoDataUrl: './assets/5.jpg',
  },
];

function normalizePhotoUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Convert root-relative paths like "/memories/x.jpg" to "./memories/x.jpg" for GitHub Pages subpaths
  if (trimmed.startsWith('/memories/')) {
    return `.${trimmed}`;
  }
  return trimmed;
}

function normalizeMemories(parsed: unknown): MemoryItem[] {
  if (!Array.isArray(parsed) || parsed.length === 0) {
    return DEFAULT_MEMORIES.map((m) => ({ ...m }));
  }
  return parsed.map((item, i) => {
    const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    return {
      id: typeof rec.id === 'string' && rec.id.trim() ? rec.id : `mem-${i + 1}`,
      date: typeof rec.date === 'string' ? rec.date : 'A Memory',
      title: typeof rec.title === 'string' ? rec.title : 'Untitled moment',
      caption: typeof rec.caption === 'string' ? rec.caption : '',
      photoDataUrl: normalizePhotoUrl(rec.photo ?? rec.photoDataUrl),
    };
  });
}

/**
 * Fetches the shared static memories JSON bundled with the site so every device
 * sees the exact same photos, dates, and notes.
 */
export async function fetchStaticMemories(): Promise<MemoryItem[]> {
  try {
    const res = await fetch(STATIC_MEMORIES_URL, { cache: 'no-cache' });
    if (!res.ok) return DEFAULT_MEMORIES.map((m) => ({ ...m }));
    const data = await res.json();
    return normalizeMemories(data);
  } catch {
    return DEFAULT_MEMORIES.map((m) => ({ ...m }));
  }
}

export function loadLocalDraft(): MemoryItem[] | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return normalizeMemories(parsed);
  } catch {
    return null;
  }
}

export function saveLocalDraft(memories: MemoryItem[]): boolean {
  try {
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(memories));
    return true;
  } catch {
    return false;
  }
}

export function clearLocalDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

/**
 * Downloads a static memories.json file ready to replace public/memories/memories.json
 * in your repository so every device receives the updated memories.
 */
export function downloadMemoriesJson(memories: MemoryItem[]): void {
  const payload = memories.map((m) => ({
    id: m.id,
    date: m.date,
    title: m.title,
    caption: m.caption,
    photo: m.photoDataUrl ?? null,
  }));
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'memories.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downscales an uploaded photo on an offscreen canvas to a crisp JPEG data URL
 * so memories stay lightweight inside static memories.json and browser drafts.
 */
export function compressImageFile(file: File, maxDim = 920, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose an image file'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load that image'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
