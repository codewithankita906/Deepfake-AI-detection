import { useEffect, useRef, useState } from 'react';
import { Loader2, BrainCircuit, RefreshCw, CheckCircle2 } from 'lucide-react';
import type { TrainingProgress } from '@/lib/cnn';

interface Props {
  status: 'training' | 'idle' | 'scanning' | 'done' | 'error';
  progress: TrainingProgress | null;
  onRetrain: () => void;
}

export default function TrainingPanel({ status, progress, onRetrain }: Props) {
  const [pct, setPct] = useState(0);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (progress) {
      setPct(Math.round((progress.epoch / progress.totalEpochs) * 100));
    }
  }, [progress]);

  const training = status === 'training';

  return (
    <div className="glass rounded-2xl p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              training
                ? 'bg-brand-500/15'
                : 'bg-success/15'
            }`}
          >
            {training ? (
              <Loader2 className="h-5 w-5 animate-spin text-brand-400" />
            ) : (
              <CheckCircle2 className="h-5 w-5 text-success" />
            )}
          </div>
          <div>
            <p className="font-display font-bold text-white">
              {training ? 'Training CNN Model...' : 'CNN Model Ready'}
            </p>
            <p className="text-xs text-slate-400">
              {training
                ? 'Synthetic artifact pre-training running in your browser'
                : 'TensorFlow.js model trained and ready to analyze'}
            </p>
          </div>
        </div>
        <button
          onClick={onRetrain}
          disabled={training}
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${training ? 'animate-spin' : ''}`} />
          Retrain CNN Model
        </button>
      </div>

      {training && progress && (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <BrainCircuit className="h-3.5 w-3.5 text-brand-400" />
              Epoch {progress.epoch} / {progress.totalEpochs}
            </span>
            <span className="font-mono">
              loss {progress.loss.toFixed(4)} · acc{' '}
              {(progress.accuracy * 100).toFixed(1)}%
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-navy-900">
            <div
              ref={barRef}
              className="h-full rounded-full bg-gradient-to-r from-brand-600 to-accent-400 transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {!training && progress && (
        <p className="mt-3 font-mono text-xs text-slate-500">
          Final training loss {progress.loss.toFixed(4)} · accuracy{' '}
          {(progress.accuracy * 100).toFixed(1)}% · val accuracy{' '}
          {progress.valAccuracy !== undefined
            ? `${(progress.valAccuracy * 100).toFixed(1)}%`
            : '—'}
        </p>
      )}
    </div>
  );
}
