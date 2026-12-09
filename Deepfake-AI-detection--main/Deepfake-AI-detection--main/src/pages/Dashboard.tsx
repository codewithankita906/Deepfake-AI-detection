import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Images,
  Clapperboard,
  ShieldCheck,
  ShieldAlert,
  History,
  Trash2,
  Gauge,
} from 'lucide-react';
import { fetchAnalyses, deleteAnalysis, computeStats, type Analysis } from '@/lib/supabase';

function StatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: typeof Images;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <div className="glass rounded-2xl p-5">
      <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${tone}`}>
        <Icon className="h-5 w-5" />
      </div>
      <p className="font-display text-3xl font-bold text-white">{value}</p>
      <p className="mt-1 text-sm text-slate-400">{label}</p>
    </div>
  );
}

export default function Dashboard() {
  const [analyses, setAnalyses] = useState<Analysis[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setAnalyses(await fetchAnalyses());
    } catch {
      setError('Could not load history from the database.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function remove(id: string) {
    try {
      await deleteAnalysis(id);
      setAnalyses((prev) => prev.filter((a) => a.id !== id));
    } catch {
      setError('Could not delete that record.');
    }
  }

  const stats = computeStats(analyses);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="animate-fade-up mb-8 flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500/25 to-accent-500/25 ring-1 ring-white/10">
          <LayoutDashboard className="h-6 w-6 text-brand-400" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-sm text-slate-400">Detection analytics and recent history.</p>
        </div>
      </div>

      {loading ? (
        <div className="grid animate-pulse gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-navy-850" />
          ))}
        </div>
      ) : error ? (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-danger">{error}</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              icon={Images}
              label="Images Analyzed"
              value={String(stats.totalImages)}
              tone="bg-brand-500/15 text-brand-400"
            />
            <StatCard
              icon={Clapperboard}
              label="Videos Analyzed"
              value={String(stats.totalVideos)}
              tone="bg-accent-500/15 text-accent-400"
            />
            <StatCard
              icon={ShieldCheck}
              label="Real Detections"
              value={String(stats.realDetections)}
              tone="bg-success/15 text-success"
            />
            <StatCard
              icon={ShieldAlert}
              label="Fake Detections"
              value={String(stats.fakeDetections)}
              tone="bg-danger/15 text-danger"
            />
            <StatCard
              icon={Gauge}
              label="Avg Confidence"
              value={`${stats.avgConfidence.toFixed(1)}%`}
              tone="bg-fuchsia-500/15 text-fuchsia-300"
            />
          </div>

          <div className="mt-8 glass rounded-2xl p-6">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-5 w-5 text-brand-400" />
              <h2 className="font-display text-lg font-bold text-white">Recent History</h2>
            </div>

            {analyses.length === 0 ? (
              <div className="py-12 text-center">
                <p className="text-slate-400">No analyses yet.</p>
                <div className="mt-4 flex justify-center gap-3">
                  <Link
                    to="/detect/image"
                    className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-500"
                  >
                    Analyze an Image
                  </Link>
                  <Link
                    to="/detect/video"
                    className="rounded-lg border border-white/15 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
                  >
                    Analyze a Video
                  </Link>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-slate-500">
                      <th className="py-3 pr-4">File</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">Verdict</th>
                      <th className="py-3 pr-4">Confidence</th>
                      <th className="py-3 pr-4">Frames (R/F)</th>
                      <th className="py-3 pr-4">When</th>
                      <th className="py-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {analyses.map((a) => (
                      <tr
                        key={a.id}
                        className="border-b border-white/5 transition hover:bg-white/5"
                      >
                        <td className="max-w-[14rem] truncate py-3 pr-4 font-medium text-white">
                          {a.file_name}
                        </td>
                        <td className="py-3 pr-4 capitalize text-slate-400">{a.media_type}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              a.verdict === 'REAL'
                                ? 'bg-success/15 text-success'
                                : 'bg-danger/15 text-danger'
                            }`}
                          >
                            {a.verdict}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-300">
                          {a.confidence.toFixed(1)}%
                        </td>
                        <td className="py-3 pr-4 font-mono text-slate-400">
                          {a.media_type === 'video' && a.real_frames !== null && a.fake_frames !== null
                            ? `${a.real_frames} / ${a.fake_frames}`
                            : '—'}
                        </td>
                        <td className="py-3 pr-4 text-slate-400">
                          {new Date(a.created_at).toLocaleString()}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            onClick={() => remove(a.id)}
                            className="rounded-lg p-2 text-slate-500 transition hover:bg-danger/10 hover:text-danger"
                            aria-label={`Delete record for ${a.file_name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
