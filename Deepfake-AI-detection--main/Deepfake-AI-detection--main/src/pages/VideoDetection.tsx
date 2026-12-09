import { useRef, useState } from 'react';
import { Clapperboard, UploadCloud, Loader2, X, Film, Info } from 'lucide-react';
import { saveAnalysis } from '@/lib/supabase';
import { predictCnn } from '@/lib/cnn';
import TrainingPanel from '@/components/TrainingPanel';
import { useAnalysis } from '@/hooks/useAnalysis';

interface FrameRow {
  frame: number;
  verdict: 'REAL' | 'FAKE';
  confidence: number;
}

interface VideoResult {
  verdict: 'REAL' | 'FAKE';
  confidence: number;
  real_frames: number;
  fake_frames: number;
  frame_results: FrameRow[];
}

const SAMPLE_COUNT = 12;
const FRAME_SIZE = 128;

/**
 * Extracts frames in-browser from the uploaded video via a hidden <video>
 * element, then scores each with the TensorFlow.js CNN.
 */
async function analyzeVideoInBrowser(
  videoUrl: string,
  onFrame: (i: number, total: number) => void
): Promise<VideoResult> {
  const video = document.createElement('video');
  video.src = videoUrl;
  video.muted = true;
  video.playsInline = true;

  await new Promise<void>((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () =>
      reject(new Error('Could not read the video. Is it a valid MP4?'));
  });

  const duration = video.duration;
  if (!duration || Number.isNaN(duration)) {
    throw new Error('The video has no readable duration.');
  }

  const canvas = document.createElement('canvas');
  canvas.width = FRAME_SIZE;
  canvas.height = FRAME_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas not supported in this browser.');

  const frame_results: FrameRow[] = [];
  for (let i = 0; i < SAMPLE_COUNT; i++) {
    onFrame(i, SAMPLE_COUNT);
    const t = (duration * i) / SAMPLE_COUNT + Math.min(0.05, duration / (SAMPLE_COUNT * 4));
    await new Promise<void>((resolve) => {
      video.onseeked = () => resolve();
      video.currentTime = Math.min(t, Math.max(0, duration - 0.01));
    });
    ctx.drawImage(video, 0, 0, FRAME_SIZE, FRAME_SIZE);

    // Score this frame through the CNN
    const pixels = ctx.getImageData(0, 0, FRAME_SIZE, FRAME_SIZE);
    const img = new Image();
    img.src = canvas.toDataURL('image/png');
    await img.decode();
    const { realProb, fakeProb } = await predictCnn(img);
    void pixels;
    const verdict = fakeProb >= 0.5 ? 'FAKE' : 'REAL';
    frame_results.push({
      frame: i + 1,
      verdict,
      confidence: (Math.max(realProb, fakeProb)) * 100,
    });
  }

  const fakeFrames = frame_results.filter((f) => f.verdict === 'FAKE').length;
  const realFrames = frame_results.length - fakeFrames;
  const fakeRatio = fakeFrames / frame_results.length;
  return {
    verdict: fakeRatio >= 0.5 ? 'FAKE' : 'REAL',
    confidence: Math.max(fakeRatio, 1 - fakeRatio) * 100,
    real_frames: realFrames,
    fake_frames: fakeFrames,
    frame_results,
  };
}

export default function VideoDetection() {
  const { status, progress, train } = useAnalysis();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [frameProg, setFrameProg] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VideoResult | null>(null);
  const [saved, setSaved] = useState(false);

  function pickFile(f: File | undefined) {
    if (!f) return;
    if (f.type !== 'video/mp4' && !f.name.toLowerCase().endsWith('.mp4')) {
      setError('Please upload an MP4 video.');
      return;
    }
    if (f.size > 100 * 1024 * 1024) {
      setError('Video is too large (max 100 MB).');
      return;
    }
    setError(null);
    setResult(null);
    setSaved(false);
    setFile(f);
    setPreview(URL.createObjectURL(f));
  }

  function clearFile() {
    setFile(null);
    setPreview(null);
    setResult(null);
    setSaved(false);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function run() {
    if (!preview || !file) return;
    setAnalyzing(true);
    setError(null);
    setResult(null);
    setSaved(false);
    setFrameProg(0);
    try {
      const r = await analyzeVideoInBrowser(preview, (i, total) =>
        setFrameProg(Math.round(((i + 1) / total) * 100))
      );
      setResult(r);
      await saveAnalysis({
        media_type: 'video',
        file_name: file.name,
        verdict: r.verdict,
        confidence: Number(r.confidence.toFixed(2)),
        real_frames: r.real_frames,
        fake_frames: r.fake_frames,
        frame_results: r.frame_results,
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Video analysis failed. Try again.');
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="animate-fade-up mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
          <Clapperboard className="h-6 w-6 text-brand-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Video Detection</h1>
          <p className="text-sm text-slate-400">
            Frames are extracted in-browser and scored by the TensorFlow.js CNN.
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <TrainingPanel status={status} progress={progress} onRetrain={train} />

        <div className="glass animate-fade-up rounded-2xl p-6 sm:p-8">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickFile(e.dataTransfer.files[0]);
            }}
            onClick={() => inputRef.current?.click()}
            className="group relative flex min-h-[14rem] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-white/15 bg-navy-900/50 transition hover:border-brand-500/50 hover:bg-navy-850/60"
          >
            {preview ? (
              <div className="relative w-full p-4">
                <video
                  src={preview}
                  controls
                  className="mx-auto max-h-72 rounded-lg shadow-2xl shadow-black/40"
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    clearFile();
                  }}
                  className="absolute right-2 top-2 rounded-full bg-navy-950/80 p-2 text-slate-300 transition hover:bg-danger hover:text-white"
                  aria-label="Remove video"
                >
                  <X className="h-4 w-4" />
                </button>
                <p className="mt-3 truncate text-center text-sm text-slate-400">{file?.name}</p>
              </div>
            ) : (
              <div className="px-6 py-14 text-center">
                <UploadCloud className="mx-auto mb-4 h-12 w-12 text-slate-500 transition group-hover:text-brand-400" />
                <p className="font-medium text-white">Click or drag a video here</p>
                <p className="mt-1 text-sm text-slate-500">MP4 — up to 100 MB</p>
              </div>
            )}
            <input
              ref={inputRef}
              type="file"
              accept=".mp4,video/mp4"
              className="hidden"
              onChange={(e) => pickFile(e.target.files?.[0])}
            />
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {error}
            </p>
          )}

          {analyzing && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Scoring frame {Math.ceil((frameProg / 100) * SAMPLE_COUNT)} of {SAMPLE_COUNT}</span>
                <span className="font-mono">{frameProg}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-900">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-400 transition-all"
                  style={{ width: `${frameProg}%` }}
                />
              </div>
            </div>
          )}

          <button
            onClick={run}
            disabled={!file || analyzing || status === 'training'}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-6 py-3 font-semibold text-white shadow-lg shadow-brand-500/25 transition hover:shadow-brand-500/45 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {analyzing ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Analyzing frames...
              </>
            ) : (
              <>
                <Film className="h-5 w-5" />
                Analyze Video
              </>
            )}
          </button>
        </div>

        {result && (
          <div className="space-y-6">
            <div
              className={`animate-fade-up relative overflow-hidden rounded-2xl border p-6 sm:p-8 ${
                result.verdict === 'REAL'
                  ? 'border-success/30 bg-gradient-to-br from-success/10 to-navy-850'
                  : 'border-danger/30 bg-gradient-to-br from-danger/10 to-navy-850'
              }`}
            >
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-sm text-slate-400">
                    Overall video assessment · {result.frame_results.length} frames analyzed
                    {saved && ' · saved to history'}
                  </p>
                  <p
                    className={`font-display text-3xl font-bold sm:text-4xl ${
                      result.verdict === 'REAL' ? 'text-success' : 'text-danger'
                    }`}
                  >
                    {result.verdict === 'REAL' ? 'AUTHENTIC / REAL' : 'DEEPFAKE / AI-GENERATED'}
                  </p>
                  <p className="font-mono text-sm text-slate-300">
                    Confidence {result.confidence.toFixed(1)}%
                  </p>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-4 text-sm">
                <div className="rounded-lg bg-navy-900/70 p-3 text-center">
                  <p className="text-slate-500">Real frames</p>
                  <p className="font-mono text-lg text-success">{result.real_frames}</p>
                </div>
                <div className="rounded-lg bg-navy-900/70 p-3 text-center">
                  <p className="text-slate-500">Fake frames</p>
                  <p className="font-mono text-lg text-danger">{result.fake_frames}</p>
                </div>
                <div className="rounded-lg bg-navy-900/70 p-3 text-center">
                  <p className="text-slate-500">Total frames</p>
                  <p className="font-mono text-lg text-white">{result.frame_results.length}</p>
                </div>
              </div>
            </div>

            <div className="glass animate-fade-up rounded-2xl p-6">
              <h3 className="mb-4 font-display text-lg font-bold text-white">
                Frame-wise Results
              </h3>
              <div className="flex h-32 items-end gap-1 rounded-lg bg-navy-900/60 p-3">
                {result.frame_results.map((fr) => (
                  <div
                    key={fr.frame}
                    title={`Frame ${fr.frame}: ${fr.verdict} (${fr.confidence.toFixed(1)}%)`}
                    className={`flex h-full min-w-[6px] flex-1 items-end rounded-sm transition-all hover:opacity-80 ${
                      fr.verdict === 'REAL'
                        ? 'bg-gradient-to-t from-success/40 to-success'
                        : 'bg-gradient-to-t from-danger/40 to-danger'
                    }`}
                    style={{ height: `${Math.max(8, fr.confidence)}%` }}
                  />
                ))}
              </div>
              <div className="mt-3 flex items-center gap-6 text-xs text-slate-400">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-success" /> REAL frame
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-danger" /> FAKE frame
                </span>
                <span>Height = confidence</span>
              </div>
            </div>

            <p className="flex items-start gap-2 rounded-xl border border-accent-400/20 bg-accent-400/5 px-4 py-3 text-xs text-slate-400">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
              Frames are sampled uniformly across the video and classified
              independently by the CNN; the overall verdict is the majority.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
