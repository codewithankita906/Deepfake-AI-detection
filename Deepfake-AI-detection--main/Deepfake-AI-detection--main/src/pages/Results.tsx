import { useEffect, useState } from 'react';
import { ListChecks, Loader2 } from 'lucide-react';
import { fetchAnalyses, type Analysis } from '@/lib/supabase';
import VerdictCard from '@/components/VerdictCard';

export default function Results() {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [selected, setSelected] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalyses()
      .then((rows) => {
        setAnalyses(rows);
        setSelected(rows[0] ?? null);
      })
      .catch(() => setError('Could not load results from the database.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="animate-fade-up mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
          <ListChecks className="h-6 w-6 text-brand-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Results</h1>
          <p className="text-sm text-slate-400">
            Every past prediction, with full frame details for videos.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-3 py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" /> Loading results...
        </div>
      ) : error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-danger">{error}</p>
      ) : analyses.length === 0 ? (
        <p className="glass rounded-2xl py-16 text-center text-slate-400">
          No results yet — analyze an image or video first.
        </p>
      ) : (
        <div className="grid gap-8 lg:grid-cols-[24rem_1fr]">
          <div className="space-y-3">
            {analyses.map((a) => (
              <button
                key={a.id}
                onClick={() => setSelected(a)}
                className={`w-full rounded-xl border p-4 text-left transition ${
                  selected?.id === a.id
                    ? 'border-brand-500/50 bg-brand-500/10'
                    : 'border-white/10 bg-navy-850/60 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate font-medium text-white">{a.file_name}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      a.verdict === 'REAL'
                        ? 'bg-success/15 text-success'
                        : 'bg-danger/15 text-danger'
                    }`}
                  >
                    {a.verdict}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  {a.media_type === 'video' ? 'Video' : 'Image'} ·{' '}
                  {a.confidence.toFixed(1)}% confidence ·{' '}
                  {new Date(a.created_at).toLocaleString()}
                </p>
              </button>
            ))}
          </div>

          {selected && (
            <div className="space-y-6">
              <VerdictCard
                verdict={selected.verdict}
                confidence={selected.confidence}
                title={`${selected.media_type === 'video' ? 'Video' : 'Image'} · ${selected.file_name}`}
              />
              {selected.media_type === 'video' &&
                selected.frame_results &&
                selected.frame_results.length > 0 && (
                  <div className="glass rounded-2xl p-6">
                    <h3 className="mb-4 font-display text-lg font-bold text-white">
                      Frame-wise Results
                    </h3>
                    <div className="grid max-h-96 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                      {selected.frame_results.map((fr) => (
                        <div
                          key={fr.frame}
                          className={`rounded-lg border p-3 text-sm ${
                            fr.verdict === 'REAL'
                              ? 'border-success/25 bg-success/5'
                              : 'border-danger/25 bg-danger/5'
                          }`}
                        >
                          <p className="font-mono text-slate-300">Frame {fr.frame}</p>
                          <p
                            className={`font-bold ${
                              fr.verdict === 'REAL' ? 'text-success' : 'text-danger'
                            }`}
                          >
                            {fr.verdict} · {fr.confidence.toFixed(1)}%
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
