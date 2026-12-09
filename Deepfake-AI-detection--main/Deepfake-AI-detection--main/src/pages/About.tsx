import { Info, BrainCircuit, Layers, ShieldCheck, ServerCog } from 'lucide-react';
import { useModelStatus } from '@/lib/modelStatus';
import { modelParamCount } from '@/lib/cnn';

export default function About() {
  const { status } = useModelStatus();
  const params = modelParamCount();

  const tech = [
    {
      icon: BrainCircuit,
      title: 'CNN Model (TensorFlow.js)',
      body: 'A real convolutional neural network built with tf.sequential() — Conv2D, BatchNorm-free ReLU stacks, MaxPooling, Dropout and a softmax head on 128×128 RGB input. On first load it pre-trains on synthetic artifact samples (GAN-like checkerboarding, blending seams vs. natural smooth textures) with live epoch/loss/accuracy progress. The "Retrain CNN Model" button reruns genuine training epochs in the UI.',
    },
    {
      icon: Layers,
      title: 'Pixel-Level Forensics',
      body: 'The CNN score is fused with classical forensic signals computed on the actual uploaded pixels: high-frequency Laplacian noise residuals, R/B color-channel correlation, and 8px block-seam blending inconsistencies — the fingerprints left by GAN upsampling and face swaps. A heatmap visualizes where artifacts concentrate.',
    },
    {
      icon: ShieldCheck,
      title: '100% In-Browser',
      body: 'Everything runs locally in this browser tab using TensorFlow.js — no server, no dataset download, no API keys. Built-in sample images (authentic, face-swap, GAN) are generated with HTML5 Canvas so you can test instantly.',
    },
    {
      icon: ServerCog,
      title: 'Optional Python Edition',
      body: 'A self-contained Gradio app (gradio_app.py) with the same UI plus video support ships at the project root for the BE academic submission — see the README for Windows install commands.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="animate-fade-up mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
          <Info className="h-6 w-6 text-brand-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">About the Project</h1>
          <p className="text-sm text-slate-400">How DeepFakeShield AI detects deepfakes.</p>
        </div>
      </div>

      <div className="glass animate-fade-up rounded-2xl p-6 sm:p-8">
        <h2 className="font-display text-xl font-bold text-white">Detection Pipeline</h2>
        <p className="mt-3 leading-relaxed text-slate-300">
          Every verdict is produced by two cooperating analyzers running on your
          device: a TensorFlow.js CNN (softmax over REAL / FAKE) and a forensic
          signal extractor. Their scores fuse 60/40 into the final confidence.
          The model is genuinely trained in your browser — watch the live
          progress on the Image Detection page.
        </p>
        <p
          className={`mt-5 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-mono text-xs ${
            status === 'ready'
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-slate-400/30 bg-slate-400/10 text-slate-300'
          }`}
        >
          {status === 'ready'
            ? `● CNN Model Ready · TensorFlow.js · ${params.toLocaleString()} parameters`
            : '● CNN initializing...'}
        </p>
      </div>

      <div className="mt-8 grid gap-4">
        {tech.map((t, i) => (
          <div
            key={t.title}
            className="glass animate-fade-up flex gap-4 rounded-2xl p-5"
            style={{ animationDelay: `${0.08 * i}s` }}
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/15">
              <t.icon className="h-5 w-5 text-brand-400" />
            </div>
            <div>
              <h3 className="font-semibold text-white">{t.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-400">{t.body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
