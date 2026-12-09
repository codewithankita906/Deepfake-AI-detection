import { Link } from 'react-router-dom';
import {
  Shield,
  ScanFace,
  Clapperboard,
  LayoutDashboard,
  Cpu,
  Layers,
  Gauge,
  ArrowRight,
  BrainCircuit,
} from 'lucide-react';
import { useModelStatus } from '@/lib/modelStatus';

export default function Home() {
  const { status } = useModelStatus();

  const features = [
    {
      icon: ScanFace,
      title: 'Image Detection',
      desc: 'Upload a JPG, PNG or WEBP image and get an AUTHENTIC or DEEPFAKE verdict with a confidence score from the in-browser CNN.',
      to: '/detect/image',
    },
    {
      icon: Clapperboard,
      title: 'Video Detection',
      desc: 'Upload an MP4 video. Frames are extracted in-browser, scored frame-by-frame by the CNN, and aggregated into one verdict.',
      to: '/detect/video',
    },
    {
      icon: LayoutDashboard,
      title: 'Analytics Dashboard',
      desc: 'Track total images analyzed, videos processed, real vs fake detections and browse the full history.',
      to: '/dashboard',
    },
  ];

  const stats = [
    { icon: BrainCircuit, label: 'Model', value: 'CNN · tf.js' },
    { icon: Layers, label: 'Forensics', value: 'Noise + seams' },
    { icon: Cpu, label: 'Runtime', value: '100% in-browser' },
    { icon: Gauge, label: 'Output', value: 'Real vs Deepfake' },
  ];

  return (
    <div className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute -top-32 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-brand-600/25 blur-[128px]" />

      <section className="relative mx-auto max-w-7xl px-4 pb-20 pt-20 text-center sm:px-6 sm:pt-28">
        <span className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-sm text-brand-400">
          <Shield className="h-4 w-4" />
          BE Computer Science Project · Deep Learning
        </span>

        <h1 className="animate-fade-up mx-auto mt-6 max-w-4xl font-display text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl" style={{ animationDelay: '0.1s' }}>
          Detect Deepfakes with a
          <span className="text-gradient"> Trained CNN</span>
        </h1>

        <p className="animate-fade-up mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-400" style={{ animationDelay: '0.2s' }}>
          DeepfakeShield AI analyzes images and videos with a real convolutional
          neural network running in your browser via TensorFlow.js, fused with
          pixel-level forensic analysis. Every prediction is computed on your
          device — no servers, no datasets, no API keys.
        </p>

        <div className="animate-fade-up mt-10 flex flex-wrap items-center justify-center gap-4" style={{ animationDelay: '0.3s' }}>
          <Link
            to="/detect/image"
            className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-3 font-semibold text-white shadow-lg shadow-brand-500/30 transition hover:shadow-brand-500/50"
          >
            Analyze an Image
            <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
          </Link>
          <Link
            to="/detect/video"
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
          >
            <Clapperboard className="h-4 w-4" />
            Analyze a Video
          </Link>
        </div>

        <p
          className={`animate-fade-up mt-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 font-mono text-xs ${
            status === 'ready'
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-slate-400/30 bg-slate-400/10 text-slate-300'
          }`}
          style={{ animationDelay: '0.4s' }}
        >
          {status === 'ready'
            ? '● CNN Model Ready — TensorFlow.js running in your browser'
            : '● Initializing CNN — training on synthetic artifacts...'}
        </p>
      </section>

      <section className="relative mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="grid gap-6 md:grid-cols-3">
          {features.map((f, i) => (
            <Link
              key={f.title}
              to={f.to}
              className="group glass animate-fade-up rounded-2xl p-6 transition hover:-translate-y-1 hover:border-brand-500/40 hover:shadow-xl hover:shadow-brand-500/10"
              style={{ animationDelay: `${0.1 * i}s` }}
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
                <f.icon className="h-6 w-6 text-brand-400" />
              </div>
              <h3 className="font-display text-lg font-bold text-white">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-400 transition group-hover:gap-2">
                Open <ArrowRight className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-7xl px-4 pb-24 sm:px-6">
        <div className="glass grid grid-cols-2 gap-6 rounded-2xl p-8 md:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="text-center">
              <s.icon className="mx-auto mb-3 h-6 w-6 text-accent-400" />
              <p className="font-display text-xl font-bold text-white">{s.value}</p>
              <p className="mt-1 text-xs uppercase tracking-widest text-slate-500">{s.label}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
