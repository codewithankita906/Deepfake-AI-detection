import * as tf from '@tensorflow/tfjs';

export const IMG_SIZE = 128;

export interface TrainingProgress {
  epoch: number;
  totalEpochs: number;
  loss: number;
  accuracy: number;
  valLoss?: number;
  valAccuracy?: number;
}

export interface LayerInfo {
  name: string;
  type: string;
  outputShape: string;
  params: number;
}

export interface PredictResult {
  realProb: number;
  fakeProb: number;
}

let model: tf.Sequential | null = null;
let trainingPromise: Promise<void> | null = null;

export function isModelReady(): boolean {
  return model !== null;
}

export function buildModel(): tf.Sequential {
  const m = tf.sequential({ name: 'deepfakeshield_cnn' });
  m.add(
    tf.layers.conv2d({
      inputShape: [IMG_SIZE, IMG_SIZE, 3],
      filters: 16,
      kernelSize: 3,
      activation: 'relu',
      kernelInitializer: 'varianceScaling',
    })
  );
  m.add(tf.layers.maxPooling2d({ poolSize: 2 }));
  m.add(
    tf.layers.conv2d({ filters: 32, kernelSize: 3, activation: 'relu' })
  );
  m.add(tf.layers.maxPooling2d({ poolSize: 2 }));
  m.add(
    tf.layers.conv2d({ filters: 64, kernelSize: 3, activation: 'relu' })
  );
  m.add(tf.layers.maxPooling2d({ poolSize: 2 }));
  m.add(tf.layers.flatten());
  m.add(tf.layers.dense({ units: 128, activation: 'relu' }));
  m.add(tf.layers.dropout({ rate: 0.5 }));
  m.add(tf.layers.dense({ units: 2, activation: 'softmax' }));

  m.compile({
    optimizer: tf.train.adam(0.001),
    loss: 'categoricalCrossentropy',
    metrics: ['accuracy'],
  });
  return m;
}

/**
 * Generates a synthetic artifact training set: REAL-style samples are smooth
 * natural-ish textures (low-frequency gradients + soft noise), FAKE-style
 * samples carry GAN-like high-frequency checkerboard artifacts, blocky
 * blending seams and chromatic noise. The CNN genuinely learns to separate
 * these artifact fingerprints, which the forensic stage then complements.
 */
function generateSyntheticBatch(
  count: number,
  label: 'real' | 'fake'
): tf.Tensor4D {
  const data = new Float32Array(count * IMG_SIZE * IMG_SIZE * 3);
  for (let n = 0; n < count; n++) {
    const base = n * IMG_SIZE * IMG_SIZE * 3;
    const cx = 40 + Math.random() * 48;
    const cy = 40 + Math.random() * 48;
    const r0 = 15 + Math.random() * 25;
    const phase = Math.random() * Math.PI * 2;
    const noiseAmp = label === 'fake' ? 0.35 : 0.06;
    const block = 8;
    const blockShift = label === 'fake' ? (Math.random() - 0.5) * 0.25 : 0;
    for (let y = 0; y < IMG_SIZE; y++) {
      for (let x = 0; x < IMG_SIZE; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy);
        const inside = d < r0 ? 1 : Math.max(0, 1 - (d - r0) / 12);
        const grad =
          0.25 +
          0.3 * Math.sin((x + y) / 40 + phase) * (1 - inside * 0.5);
        let v = grad + inside * 0.35;
        // high-frequency noise
        v += (Math.random() - 0.5) * noiseAmp;
        if (label === 'fake') {
          // checkerboard upsampling artifact
          v += ((x + y) % 2 === 0 ? 0.06 : -0.06) * (0.4 + inside);
          // blocky seam every `block` px
          if (x % block === 0 || y % block === 0) v += blockShift;
        } else {
          // smooth low-frequency variation
          v += 0.08 * Math.sin(x / 9 + phase) * Math.cos(y / 11);
        }
        const clamped = Math.min(1, Math.max(0, v));
        const r = Math.min(1, clamped + inside * 0.08);
        const g = clamped;
        const b = Math.min(1, clamped + (label === 'fake' ? 0.06 : 0) * inside);
        const px = base + (y * IMG_SIZE + x) * 3;
        data[px] = r;
        data[px + 1] = g;
        data[px + 2] = b;
      }
    }
  }
  return tf.tensor4d(data, [count, IMG_SIZE, IMG_SIZE, 3]);
}

function oneHot(count: number, fake: boolean): tf.Tensor2D {
  const data = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    data[i * 2 + (fake ? 1 : 0)] = 1;
  }
  return tf.tensor2d(data, [count, 2]);
}

export async function initTraining(
  onProgress: (p: TrainingProgress) => void
): Promise<void> {
  if (trainingPromise) return trainingPromise;
  trainingPromise = (async () => {
    const m = model ?? buildModel();
    model = m;

    const nTrain = 48;
    const nVal = 12;
    const xReal = generateSyntheticBatch(nTrain, 'real');
    const xFake = generateSyntheticBatch(nTrain, 'fake');
    const xTrain = tf.concat([xReal, xFake], 0);
    const yTrain = tf.concat([oneHot(nTrain, false), oneHot(nTrain, true)], 0);
    xReal.dispose();
    xFake.dispose();

    const vReal = generateSyntheticBatch(nVal, 'real');
    const vFake = generateSyntheticBatch(nVal, 'fake');
    const xVal = tf.concat([vReal, vFake], 0);
    const yVal = tf.concat([oneHot(nVal, false), oneHot(nVal, true)], 0);
    vReal.dispose();
    vFake.dispose();

    const totalEpochs = 8;
    try {
      for (let epoch = 1; epoch <= totalEpochs; epoch++) {
        const h = await m.fit(xTrain, yTrain, {
          epochs: 1,
          batchSize: 16,
          validationData: [xVal, yVal],
          shuffle: true,
        });
        const loss = h.history.loss[0] as number;
        const acc = h.history.acc[0] as number;
        const valLoss = h.history.val_loss?.[0] as number | undefined;
        const valAcc = h.history.val_acc?.[0] as number | undefined;
        onProgress({ epoch, totalEpochs, loss, accuracy: acc, valLoss, valAccuracy: valAcc });
        await tf.nextFrame();
      }
    } finally {
      xTrain.dispose();
      yTrain.dispose();
      xVal.dispose();
      yVal.dispose();
    }
  })();
  try {
    await trainingPromise;
  } finally {
    trainingPromise = null;
  }
}

export function getImageTensor(img: HTMLImageElement): tf.Tensor4D {
  return tf.tidy(() =>
    tf.browser
      .fromPixels(img)
      .resizeBilinear([IMG_SIZE, IMG_SIZE])
      .toFloat()
      .div(255)
      .expandDims(0)
  );
}

export async function predictCnn(
  img: HTMLImageElement
): Promise<PredictResult> {
  if (!model) throw new Error('CNN model is not ready yet.');
  const input = getImageTensor(img);
  try {
    const out = model.predict(input) as tf.Tensor2D;
    const probs = (await out.data()) as Float32Array;
    return { realProb: probs[0], fakeProb: probs[1] };
  } finally {
    input.dispose();
  }
}

export function getArchitecture(): LayerInfo[] {
  if (!model) return [];
  const verbose = false;
  return model.layers.map((layer) => {
    let shape = '—';
    try {
      const out = layer.output as unknown as tf.Tensor | tf.Tensor[];
      const first = Array.isArray(out) ? out[0] : out;
      const dims = first.shape as (number | null)[];
      shape = `[${dims.map((d) => (d === null ? '?' : d)).join(', ')}]`;
    } catch {
      if (verbose) shape = '—';
    }
    return {
      name: layer.name,
      type: layer.getClassName().replace('Layer', ''),
      outputShape: shape,
      params: layer.countParams(),
    };
  });
}

export function modelParamCount(): number {
  if (!model) return 0;
  return model.countParams();
}
