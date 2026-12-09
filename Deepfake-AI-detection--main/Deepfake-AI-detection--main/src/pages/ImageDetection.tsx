import { useRef, useState } from 'react';
import {
  ScanFace,
  UploadCloud,
  X,
  Sparkles,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Layers,
} from 'lucide-react';
import { useAnalysis } from '@/hooks/useAnalysis';
import { getSampleImages, type SampleImage } from '@/lib/samples';
import { heatmapToDataUrl } from '@/lib/forensics';
import { getArchitecture } from '@/lib/cnn';
import TrainingPanel from '@/components/TrainingPanel';
import { saveAnalysis } from '@/lib/supabase';

const ACCEPTED = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function ScanOverlay() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-lg">
      <div className="absolute inset-0 bg-navy-950/40 backdrop-blur-[1px]" />
      <div className="absolute left-0 h-1 w-full animate-[scanline_1.6s_ease-in-out_infinite] bg-gradient-to-r from-transparent via-accent-400 to-transparent shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
      <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm font-medium text-accent-400">
        <Loader2 className="h-4 w-4 animate-spin" /> Scanning for artifacts...
      </div>
      <style>{`@keyframes scanline { 0% { top: 0; } 50% { top: calc(100% - 4px); } 100% { top: 0; } }`}</style>
    </div>
  );
}

function ProbBar({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className="font-mono text-slate-200">{(value * 100).toFixed(1)}%</span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-navy-900">
        <div
          className={`h-full rounded-full transition-all duration-1000 ${tone}`}
          style={{ width: `${Math.min(100, value * 100)}%` }}
        />
      </div>
    </div>
  );
}

export default function ImageDetection() {
  const { status, progress, train, analyze, verdict, error, paramCount, modelEpoch } =
    useAnalysis();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const samples = getSampleImages();

  function loadFile(f: File | undefined) {
    if (!f) return;
    if (!ACCEPTED.includes(f.type)) {
      setLocalError('Please upload a JPG, PNG or WEBP image.');
      return;
    }
    if (f.size > 15 * 1024 * 1024) {
      setLocalError('Image is too large (max 15 MB).');
      return;
    }
    setLocalError(null);
    setFileName(f.name);
    setPreview(URL.createObjectURL(f));
  }

  function loadSample(s: SampleImage) {
    setLocalError(null);
    setFileName(s.label);
    setPreview(s.dataUrl);
  }

  function clear() {
    setPreview(null);
    setFileName('');
    setLocalError(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function run() {
    if (!preview) return;
    await analyze(fileName, preview);
  }

  const analyzing = status === 'scanning';

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="animate-fade-up mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
          <ScanFace className="h-6 w-6 text-brand-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Image Detection</h1>
          <p className="text-sm text-slate-400">
            In-browser CNN + pixel forensics — nothing leaves your device.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <TrainingPanel status={status} progress={progress} onRetrain={train} />

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="glass animate-fade-up rounded-2xl p-6">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                loadFile(e.dataTransfer.files[0]);
              }}
              onClick={() => inputRef.current?.click()}
              className="group relative flex min-h-[18rem] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-navy-900/50 transition hover:border-brand-500/50 hover:bg-navy-850/60"
            >
              {preview ? (
                <div className="relative w-full p-4">
                  <div className="relative">
                    <img
                      src={preview}
                      alt="Upload preview"
                      className="mx-auto max-h-64 rounded-lg shadow-2xl shadow-black/40"
                    />
                    {analyzing && <ScanOverlay />}
                  </div>
                  {!analyzing && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        clear();
                      }}
                      className="absolute right-2 top-2 rounded-full bg-navy-950/80 p-2 text-slate-300 transition hover:bg-danger hover:text-white"
                      aria-label="Remove image"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                  <p className="mt-3 truncate text-center text-sm text-slate-400">{fileName}</p>
                </div>
              ) : (
                <div className="px-6 py-14 text-center">
                  <UploadCloud className="mx-auto mb-4 h-12 w-12 text-slate-500 transition group-hover:text-brand-400" />
                  <p className="font-medium text-white">Click or drag an image here</p>
                  <p className="mt-1 text-sm text-slate-500">JPG, PNG or WEBP — up to 15 MB</p>
                </div>
              )}
              <input
                ref={inputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp"
                className="hidden"
                onChange={(e) => loadFile(e.target.files?.[0])}
              />
            </div>

            <div className="mt-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs uppercase tracking-wider text-slate-500">
                <Sparkles className="h-3.5 w-3.5" /> One-click sample images
              </p>
              <div className="grid grid-cols-3 gap-3">
                {samples.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => loadSample(s)}
                    className="group overflow-hidden rounded-lg border border-white/10 transition hover:border-brand-500/50"
                  >
                    <img src={s.dataUrl} alt={s.label} className="aspect-square w-full object-cover" />
                    <p className="truncate px-1 py-1.5 text-[11px] text-slate-400 group-hover:text-brand-400">
                      {s.label}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {(localError || error) && (
              <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
                {localError ?? error}
              </p>
            )}

            <button
              onClick={run}
              disabled={!preview || analyzing || status === 'training'}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-3 font-semibold text-white shadow-lg shadow-brand-500/25 transition hover:shadow-brand-500/45 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" /> Analyzing...
                </>
              ) : (
                <>
                  <ScanFace className="h-5 w-5" /> Analyze Image
                </>
              )}
            </button>
          </div>

          <div className="space-y-6">
            {verdict && (
              <div
                className={`animate-fade-up relative overflow-hidden rounded-2xl border p-6 ${
                  verdict.verdict === 'REAL'
                    ? 'border-success/30 bg-gradient-to-br from-success/10 to-navy-850'
                    : 'border-danger/30 bg-gradient-to-br from-danger/10 to-navy-850'
                }`}
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
                      verdict.verdict === 'REAL'
                        ? 'bg-success/15 ring-1 ring-success/40'
                        : 'bg-danger/15 ring-1 ring-danger/40'
                    }`}
                  >
                    {verdict.verdict === 'REAL' ? (
                      <ShieldCheck className="h-8 w-8 text-success" />
                    ) : (
                      <ShieldAlert className="h-8 w-8 text-danger" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm text-slate-400">Final Verdict</p>
                    <p
                      className={`font-display text-3xl font-bold ${
                        verdict.verdict === 'REAL' ? 'text-success' : 'text-danger'
                      }`}
                    >
                      {verdict.verdict === 'REAL' ? 'AUTHENTIC / REAL' : 'DEEPFAKE / AI-GENERATED'}
                    </p>
                    <p className="font-mono text-sm text-slate-300">
                      Confidence {verdict.confidence.toFixed(1)}%
                    </p>
                  </div>
                </div>

                <div className="mt-5 space-y-3">
                  <ProbBar
                    label="Real (authentic)"
                    value={1 - verdict.fusedProb}
                    tone="bg-gradient-to-r from-emerald-500 to-success"
                  />
                  <ProbBar
                    label="Deepfake (AI-generated)"
                    value={verdict.fusedProb}
                    tone="bg-gradient-to-r from-red-500 to-danger"
                  />
                  <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="rounded-lg bg-navy-900/70 p-3">
                      <p className="text-slate-500">CNN softmax (real / fake)</p>
                      <p className="font-mono text-sm text-slate-200">
                        {(verdict.realProb * 100).toFixed(1)}% /{' '}
                        {(verdict.fakeProb * 100).toFixed(1)}%
                      </p>
                    </div>
                    <div className="rounded-lg bg-navy-900/70 p-3">
                      <p className="text-slate-500">Forensic artifact score</p>
                      <p className="font-mono text-sm text-slate-200">
                        {(verdict.forensics.forensicFakeScore * 100).toFixed(1)}%
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {verdict && (
              <div className="glass animate-fade-up rounded-2xl p-6">
                <h3 className="mb-3 font-display text-lg font-bold text-white">
                  Forensic Artifact Heatmap
                </h3>
                <div className="relative overflow-hidden rounded-lg">
                  <img
                    src={verdict.previewUrl}
                    alt="Analyzed"
                    className="absolute inset-0 h-full w-full object-cover opacity-30"
                  />
                  <img
                    src={heatmapToDataUrl(verdict.forensics)}
                    alt="Artifact heatmap"
                    className="relative w-full"
                    key={verdict.analyzedAt}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  Red = high-frequency noise &amp; blending inconsistencies (typical
                  of GAN upsampling or face-swap seams).
                </p>
              </div>
            )}

            {verdict && (
              <div className="glass animate-fade-up rounded-2xl p-6">
                <h3 className="mb-3 flex items-center gap-2 font-display text-lg font-bold text-white">
                  <Layers className="h-5 w-5 text-accent-400" /> CNN Architecture
                  <span className="ml-auto font-mono text-xs font-normal text-slate-500">
                    {paramCount.toLocaleString()} parameters
                  </span>
                </h3>
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-slate-500">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 pr-3">Layer Type</th>
                      <th className="py-2 pr-3">Output Shape</th>
                      <th className="py-2">Params</th>
                    </tr>
                  </thead>
                  <tbody>
                    {getArchitecture().map((l, i) => (
                      <tr key={`${l.name}-${modelEpoch}-${i}`} className="border-b border-white/5">
                        <td className="py-1.5 pr-3 font-mono text-slate-500">{i + 1}</td>
                        <td className="py-1.5 pr-3 text-slate-200">{l.type}</td>
                        <td className="py-1.5 pr-3 font-mono text-slate-400">{l.outputShape}</td>
                        <td className="py-1.5 font-mono text-slate-400">
                          {l.params.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
