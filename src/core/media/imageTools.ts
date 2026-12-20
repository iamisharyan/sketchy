import { removeBackgroundPixels } from '@/core/workers/imageProcessing.worker';

let bgWorker: Worker | null = null;
let jobId = 0;

export async function removeImageBackground(dataUrl: string, tolerance = 38): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Failed to load image'));
    el.src = dataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth || img.width;
  canvas.height = img.naturalHeight || img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

  let processed: Uint8ClampedArray;
  if (typeof Worker !== 'undefined') {
    try {
      if (!bgWorker) {
        bgWorker = new Worker(
          new URL('../workers/imageProcessing.worker.ts', import.meta.url),
          { type: 'module' },
        );
      }
      const id = ++jobId;
      processed = await new Promise<Uint8ClampedArray>((resolve) => {
        const w = bgWorker!;
        const timer = setTimeout(() => {
          w.removeEventListener('message', onMsg);
          resolve(removeBackgroundPixels(imageData.data, canvas.width, canvas.height, tolerance));
        }, 4000);
        const onMsg = (ev: MessageEvent<{ id: number; pixels: Uint8ClampedArray }>) => {
          if (ev.data.id !== id) return;
          clearTimeout(timer);
          w.removeEventListener('message', onMsg);
          resolve(ev.data.pixels);
        };
        w.addEventListener('message', onMsg);
        const copy = new Uint8ClampedArray(imageData.data);
        w.postMessage(
          { id, width: canvas.width, height: canvas.height, pixels: copy, tolerance },
          [copy.buffer],
        );
      });
    } catch {
      processed = removeBackgroundPixels(imageData.data, canvas.width, canvas.height, tolerance);
    }
  } else {
    processed = removeBackgroundPixels(imageData.data, canvas.width, canvas.height, tolerance);
  }

  imageData.data.set(processed);
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}
