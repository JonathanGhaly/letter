export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export interface VideoRecorderHandle {
  stop: (save: boolean) => void;
}

function pickSupportedMimeType(): { mimeType: string; ext: string } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    { mimeType: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return null;
}

export function startCanvasRecording(
  canvas: HTMLCanvasElement,
  durationSeconds: number,
  onProgress: (ratio: number) => void,
  onComplete: (filename: string) => void,
  onError: (message: string) => void,
): VideoRecorderHandle | null {
  if (typeof canvas.captureStream !== 'function') {
    onError('Video recording is not supported in this browser.');
    return null;
  }

  const chosen = pickSupportedMimeType();
  if (!chosen) {
    onError('No supported video encoder found in this browser.');
    return null;
  }

  const stream = canvas.captureStream(30);
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: chosen.mimeType,
      videoBitsPerSecond: 10_000_000,
    });
  } catch {
    onError('Unable to initialize canvas video recorder.');
    return null;
  }

  const chunks: BlobPart[] = [];
  let shouldSave = true;
  let finished = false;
  const startMs = performance.now();

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onstop = () => {
    if (finished) return;
    finished = true;
    window.clearInterval(timerId);
    stream.getTracks().forEach((track) => track.stop());

    if (shouldSave && chunks.length > 0) {
      const blob = new Blob(chunks, { type: chosen.mimeType });
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
      const filename = `glowing-lilies-${stamp}.${chosen.ext}`;
      downloadBlob(blob, filename);
      onComplete(filename);
    }
  };

  recorder.onerror = () => {
    window.clearInterval(timerId);
    stream.getTracks().forEach((track) => track.stop());
    onError('Recording interrupted by browser encoder.');
  };

  const timerId = window.setInterval(() => {
    const elapsedSec = (performance.now() - startMs) / 1000;
    const ratio = Math.min(elapsedSec / durationSeconds, 1.0);
    onProgress(ratio);
    if (elapsedSec >= durationSeconds && recorder.state === 'recording') {
      recorder.stop();
    }
  }, 100);

  recorder.start(250);

  return {
    stop(save: boolean) {
      shouldSave = save;
      window.clearInterval(timerId);
      if (recorder.state === 'recording') {
        recorder.stop();
      }
    },
  };
}
