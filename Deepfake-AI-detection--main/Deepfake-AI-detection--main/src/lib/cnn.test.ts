import * as tf from '@tensorflow/tfjs';
import { describe, it, expect } from 'vitest';
import { buildModel, IMG_SIZE } from '@/lib/cnn';

describe('cnn model', () => {
  it('builds and forward-passes a 128x128x3 input', async () => {
    const m = buildModel();
    const out = m.predict(tf.zeros([1, IMG_SIZE, IMG_SIZE, 3])) as tf.Tensor2D;
    const data = await out.data();
    expect(data.length).toBe(2);
    const sum = data[0] + data[1];
    expect(sum).toBeGreaterThan(0.99);
    expect(sum).toBeLessThan(1.01);
    out.dispose();
    m.dispose();
  });
});
