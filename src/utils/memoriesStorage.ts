export interface MemoryItem {
  id: string;
  date: string;
  title: string;
  caption: string;
  photoDataUrl?: string | null;
}

const STORAGE_KEY = 'mona_memories_timeline_v1';

export const DEFAULT_MEMORIES: readonly MemoryItem[] = [
  {
    id: 'mem-1',
    date: 'Chapter One',
    title: 'The moment everything felt lighter',
    caption:
      'Add a date and a favorite photo from when we first started making memories together.',
    photoDataUrl: null,
  },
  {
    id: 'mem-2',
    date: 'An Ordinary Day',
    title: 'Simple moments worth keeping',
    caption:
      'The laughs, the quiet conversations, and the ordinary days that somehow became my favorite ones.',
    photoDataUrl: null,
  },
  {
    id: 'mem-3',
    date: 'About Time',
    title: 'If I could live one day again',
    caption:
      'Drop in a picture from a day you never wanted to end, so we can keep coming back to it.',
    photoDataUrl: null,
  },
  {
    id: 'mem-4',
    date: 'Adventures & Laughs',
    title: 'Inside jokes and new places',
    caption:
      'Here is to more ridiculous conversations, more pictures, and more stories to smile about later.',
    photoDataUrl: null,
  },
  {
    id: 'mem-5',
    date: 'Next Chapter',
    title: 'Still waiting for us',
    caption:
      'A blank frame saved for our next favorite memory together. Always looking forward to it.',
    photoDataUrl: null,
  },
];

export function loadMemories(): MemoryItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MEMORIES.map((m) => ({ ...m }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_MEMORIES.map((m) => ({ ...m }));
    }
    return parsed.map((item, i) => ({
      id: typeof item?.id === 'string' ? item.id : `mem-${i}-${Date.now()}`,
      date: typeof item?.date === 'string' ? item.date : 'A Memory',
      title: typeof item?.title === 'string' ? item.title : 'Untitled moment',
      caption: typeof item?.caption === 'string' ? item.caption : '',
      photoDataUrl: typeof item?.photoDataUrl === 'string' ? item.photoDataUrl : null,
    }));
  } catch {
    return DEFAULT_MEMORIES.map((m) => ({ ...m }));
  }
}

export function saveMemories(memories: MemoryItem[]): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memories));
    return true;
  } catch {
    return false;
  }
}

/**
 * Downscales an uploaded photo on an offscreen canvas to a crisp JPEG data URL
 * so multiple keepsake photos fit comfortably in browser localStorage.
 */
export function compressImageFile(file: File, maxDim = 920, quality = 0.8): Promise<string> {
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
