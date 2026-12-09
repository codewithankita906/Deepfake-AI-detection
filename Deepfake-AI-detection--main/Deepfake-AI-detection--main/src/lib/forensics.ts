/**
 * Pixel-level forensic analysis of an image, fully in-browser.
 * Combines three independent signals with the CNN output:
 *  - high-frequency noise residual energy
 *  - color channel correlation (real photos correlate; fakes often drift)
 *  - edge/blending inconsistency (seams from face swaps, GAN upscaling)
 */

export interface ForensicSignals {
  /** variance of the high-frequency Laplacian residual, 0..1 normalized */
  noiseResidual: number;
  /** Pearson correlation between R and B channels, -1..1 */
  channelCorrelation: number;
  /** normalized mean |discontinuity| along 8px block seams, 0..1 */
  blendingInconsistency: number;
}

export interface Forensics extends ForensicSignals {
  /** 0..1, higher = more artifact-like */
  forensicFakeScore: number;
  /** Gray-scale 0..255 heatmap pixels (IMG x IMG) highlighting artifacts */
  heatmap: Uint8ClampedArray;
  heatmapWidth: number;
  heatmapHeight: number;
}

export function analyzeForensics(img: HTMLImageElement): Forensics {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas not supported in this browser.');
  ctx.drawImage(img, 0, 0, S, S);
  const { data } = ctx.getImageData(0, 0, S, S);

  // Split into channel planes
  const R = new Float32Array(S * S);
  const G = new Float32Array(S * S);
  const B = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) {
    R[i] = data[i * 4];
    G[i] = data[i * 4 + 1];
    B[i] = data[i * 4 + 2];
  }

  // --- 1. High-frequency noise residual (Laplacian) ---
  const residual = new Float32Array(S * S);
  let residualSum = 0;
  let residualMax = 1e-6;
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      // Laplacian on luma
      const luma = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b;
      const c = luma(R[i], G[i], B[i]);
      const l = luma(R[i - 1], G[i - 1], B[i - 1]);
      const r = luma(R[i + 1], G[i + 1], B[i + 1]);
      const u = luma(R[i - S], G[i - S], B[i - S]);
      const d = luma(R[i + S], G[i + S], B[i + S]);
      const res = Math.abs(4 * c - l - r - u - d);
      residual[i] = res;
      residualSum += res;
      if (res > residualMax) residualMax = res;
    }
  }
  const noiseResidual = Math.min(1, residualSum / (S * S) / 24);

  // --- Heatmap: local residual energy, blurred for display ---
  const heat = new Float32Array(S * S);
  const win = 8;
  for (let y = 0; y < S; y += 1) {
    for (let x = 0; x < S; x += 1) {
      let acc = 0;
      let n = 0;
      for (let dy = -win / 2; dy < win / 2; dy += 2) {
        for (let dx = -win / 2; dx < win / 2; dx += 2) {
          const yy = y + dy;
          const xx = x + dx;
          if (yy >= 0 && yy < S && xx >= 0 && xx < S) {
            acc += residual[yy * S + xx];
            n++;
          }
        }
      }
      heat[y * S + x] = n > 0 ? acc / n : 0;
    }
  }
  // normalize heatmap
  let heatMax = 1e-6;
  for (let i = 0; i < S * S; i++) if (heat[i] > heatMax) heatMax = heat[i];
  const heatmap = new Uint8ClampedArray(S * S);
  for (let i = 0; i < S * S; i++) {
    heatmap[i] = Math.round((heat[i] / heatMax) * 255);
  }

  // --- 2. Color channel correlation (R vs B, downsampled) ---
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  const nSamples = S * S;
  for (let i = 0; i < nSamples; i++) {
    const x = R[i];
    const y = B[i];
    sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
  }
  const cov = sxy / nSamples - (sx / nSamples) * (sy / nSamples);
  const vx = sxx / nSamples - (sx / nSamples) ** 2;
  const vy = syy / nSamples - (sy / nSamples) ** 2;
  const channelCorrelation = vx > 1e-6 && vy > 1e-6 ? cov / Math.sqrt(vx * vy) : 0;

  // --- 3. Blending inconsistency: jumps across 8px block seams ---
  let seamSum = 0;
  let seamCount = 0;
  let innerSum = 0;
  for (let y = 1; y < S - 1; y++) {
    for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      const grad =
        Math.abs(R[i + 1] - R[i - 1]) +
        Math.abs(G[i + 1] - G[i - 1]) +
        Math.abs(B[i + 1] - B[i - 1]) +
        Math.abs(R[i + S] - R[i - S]) +
        Math.abs(G[i + S] - G[i - S]) +
        Math.abs(B[i + S] - B[i - S]);
      const onSeam = x % 8 === 0 || y % 8 === 0;
      if (onSeam) {
        seamSum += grad;
        seamCount++;
      } else {
        innerSum += grad;
      }
    }
  }
  const seamMean = seamCount > 0 ? seamSum / seamCount : 0;
  const innerMean = innerSum / Math.max(1, nSamples - seamCount);
  const blendingInconsistency = Math.min(
    1,
    innerMean > 1e-6 ? Math.max(0, seamMean / innerMean - 1) : 0
  );

  // --- Combine into forensic fake score ---
  // Natural photos: low noise residual, high channel correlation, low seams.
  const corrPenalty = Math.max(0, 0.75 - channelCorrelation) / 0.75; // 0..1
  const forensicFakeScore = Math.min(
    1,
    0.55 * Math.min(1, noiseResidual * 2.2) +
      0.25 * corrPenalty +
      0.2 * Math.min(1, blendingInconsistency * 3)
  );

  return {
    noiseResidual,
    channelCorrelation,
    blendingInconsistency,
    forensicFakeScore,
    heatmap,
    heatmapWidth: S,
    heatmapHeight: S,
  };
}

export function heatmapToDataUrl(f: Forensics): string {
  const { heatmap, heatmapWidth: w, heatmapHeight: h } = f;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const imgData = ctx.createImageData(w, h);
  for (let i = 0; i < w * h; i++) {
    const v = heatmap[i] / 255;
    // dark blue (calm) -> yellow -> red (suspicious)
    const r = Math.round(255 * Math.min(1, Math.max(0, v * 1.6)));
    const g = Math.round(200 * v * (1 - v * 0.5));
    const b = Math.round(120 * (1 - v));
    imgData.data[i * 4] = r;
    imgData.data[i * 4 + 1] = g;
    imgData.data[i * 4 + 2] = b;
    imgData.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}
