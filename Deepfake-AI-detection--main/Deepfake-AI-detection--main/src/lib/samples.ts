/**
 * Built-in sample test images drawn via HTML5 Canvas at runtime —
 * no external files or downloads needed.
 */

export interface SampleImage {
  id: string;
  label: string;
  kind: 'authentic' | 'faceswap' | 'gan';
  dataUrl: string;
}

function makeCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported.');
  return { canvas, ctx };
}

function drawBase(ctx: CanvasRenderingContext2D, hue: number): void {
  // soft natural-like background
  const bg = ctx.createLinearGradient(0, 0, 320, 320);
  bg.addColorStop(0, `hsl(${hue}, 45%, 70%)`);
  bg.addColorStop(1, `hsl(${hue + 30}, 40%, 40%)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 320);

  // face-like oval
  ctx.fillStyle = 'rgba(235, 210, 190, 0.95)';
  ctx.beginPath();
  ctx.ellipse(160, 160, 78, 104, 0, 0, Math.PI * 2);
  ctx.fill();

  // eyes + mouth
  ctx.fillStyle = '#3a2e28';
  ctx.beginPath();
  ctx.ellipse(132, 138, 10, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(188, 138, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5548';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(160, 185, 30, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
}

function applyAuthentic(ctx: CanvasRenderingContext2D): void {
  // mild photographic grain, smooth
  const img = ctx.getImageData(0, 0, 320, 320);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 6;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
}

function applyFaceSwapArtifacts(ctx: CanvasRenderingContext2D): void {
  // blending seam around the face region + slight color mismatch
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(160, 160, 80, 106, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 190, 160, 0.12)';
  ctx.fillRect(0, 0, 320, 320);
  ctx.restore();
  ctx.strokeStyle = 'rgba(200, 120, 90, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(160, 160, 80, 106, 0, 0, Math.PI * 2);
  ctx.stroke();
  applyAuthentic(ctx);
}

function applyGanArtifacts(ctx: CanvasRenderingContext2D): void {
  // checkerboard upsampling pattern + blocky seams
  const img = ctx.getImageData(0, 0, 320, 320);
  for (let y = 0; y < 320; y++) {
    for (let x = 0; x < 320; x++) {
      const i = (y * 320 + x) * 4;
      const checker = (x + y) % 2 === 0 ? 7 : -7;
      const seam = x % 8 === 0 || y % 8 === 0 ? 10 : 0;
      img.data[i] += checker + seam;
      img.data[i + 1] += checker;
      img.data[i + 2] += checker - seam * 0.5;
    }
  }
  ctx.putImageData(img, 0, 0);
}

let cache: SampleImage[] | null = null;

export function getSampleImages(): SampleImage[] {
  if (cache) return cache;
  const make = (
    id: string,
    label: string,
    kind: SampleImage['kind'],
    hue: number,
    apply: (ctx: CanvasRenderingContext2D) => void
  ): SampleImage => {
    const { canvas, ctx } = makeCanvas();
    drawBase(ctx, hue);
    apply(ctx);
    return { id, label, kind, dataUrl: canvas.toDataURL('image/png') };
  };

  cache = [
    make('authentic', 'Authentic Sample', 'authentic', 210, applyAuthentic),
    make('faceswap', 'Face-Swap Artifact', 'faceswap', 20, applyFaceSwapArtifacts),
    make('gan', 'GAN-Generated', 'gan', 280, applyGanArtifacts),
  ];
  return cache;
}
