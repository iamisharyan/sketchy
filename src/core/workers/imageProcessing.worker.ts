export interface RemoveBackgroundRequest {
  id: number;
  width: number;
  height: number;
  pixels: Uint8ClampedArray;
  tolerance: number;
}

export interface RemoveBackgroundResponse {
  id: number;
  pixels: Uint8ClampedArray;
}

/**
 * Edge-seeded background removal using color distance flood fill + soft feathering.
 */
export function removeBackgroundPixels(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  tolerance = 36,
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(data);
  const total = width * height;
  if (total === 0) return out;

  // Sample 4 corners to estimate dominant background color
  const samples = [
    0,
    (width - 1) * 4,
    (height - 1) * width * 4,
    (total - 1) * 4,
  ];
  let rSum = 0;
  let gSum = 0;
  let bSum = 0;
  for (const idx of samples) {
    rSum += out[idx];
    gSum += out[idx + 1];
    bSum += out[idx + 2];
  }
  const bgR = rSum / 4;
  const bgG = gSum / 4;
  const bgB = bSum / 4;

  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seedIfMatches = (x: number, y: number) => {
    const p = y * width + x;
    if (visited[p]) return;
    visited[p] = 1;
    queue[tail++] = p;
  };

  for (let x = 0; x < width; x++) {
    seedIfMatches(x, 0);
    seedIfMatches(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    seedIfMatches(0, y);
    seedIfMatches(width - 1, y);
  }

  const tolSq = tolerance * tolerance * 3;
  const featherSq = (tolerance + 18) * (tolerance + 18) * 3;

  while (head < tail) {
    const p = queue[head++];
    const idx = p * 4;
    const dr = out[idx] - bgR;
    const dg = out[idx + 1] - bgG;
    const db = out[idx + 2] - bgB;
    const distSq = dr * dr + dg * dg + db * db;

    if (distSq <= tolSq) {
      out[idx + 3] = 0;
      const x = p % width;
      const y = (p - x) / width;
      if (x > 0 && !visited[p - 1]) {
        visited[p - 1] = 1;
        queue[tail++] = p - 1;
      }
      if (x + 1 < width && !visited[p + 1]) {
        visited[p + 1] = 1;
        queue[tail++] = p + 1;
      }
      if (y > 0 && !visited[p - width]) {
        visited[p - width] = 1;
        queue[tail++] = p - width;
      }
      if (y + 1 < height && !visited[p + width]) {
        visited[p + width] = 1;
        queue[tail++] = p + width;
      }
    } else if (distSq <= featherSq) {
      const ratio = (distSq - tolSq) / Math.max(1, featherSq - tolSq);
      out[idx + 3] = Math.round(out[idx + 3] * ratio);
    }
  }

  return out;
}

self.onmessage = (e: MessageEvent<RemoveBackgroundRequest>) => {
  const { id, width, height, pixels, tolerance } = e.data;
  const result = removeBackgroundPixels(pixels, width, height, tolerance);
  const msg: RemoveBackgroundResponse = { id, pixels: result };
  (self as unknown as Worker).postMessage(msg, [result.buffer]);
};
