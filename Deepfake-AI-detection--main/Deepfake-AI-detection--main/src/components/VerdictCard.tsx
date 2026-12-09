import type { ReactNode } from 'react';
import { ShieldCheck, ShieldAlert } from 'lucide-react';

interface Props {
  verdict: 'REAL' | 'FAKE';
  confidence: number;
  title?: string;
  children?: ReactNode;
}

export default function VerdictCard({ verdict, confidence, title, children }: Props) {
  const isReal = verdict === 'REAL';
  return (
    <div
      className={`animate-fade-up relative overflow-hidden rounded-2xl border p-6 sm:p-8 ${
        isReal
          ? 'border-success/30 bg-gradient-to-br from-success/10 to-navy-850'
          : 'border-danger/30 bg-gradient-to-br from-danger/10 to-navy-850'
      }`}
    >
      <div
        className={`pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full blur-3xl ${
          isReal ? 'bg-success/20' : 'bg-danger/20'
        }`}
      />
      <div className="relative">
        <div className="flex items-center gap-4">
          <div
            className={`flex h-14 w-14 items-center justify-center rounded-2xl ${
              isReal ? 'bg-success/15 ring-1 ring-success/40' : 'bg-danger/15 ring-1 ring-danger/40'
            }`}
          >
            {isReal ? (
              <ShieldCheck className="h-8 w-8 text-success" />
            ) : (
              <ShieldAlert className="h-8 w-8 text-danger" />
            )}
          </div>
          <div>
            {title && <p className="text-sm text-slate-400">{title}</p>}
            <p
              className={`font-display text-3xl font-bold tracking-tight sm:text-4xl ${
                isReal ? 'text-success' : 'text-danger'
              }`}
            >
              {verdict}
            </p>
          </div>
          <div className="ml-auto text-right">
            <p className="text-sm text-slate-400">Confidence</p>
            <p className="font-display text-3xl font-bold text-white">
              {confidence.toFixed(1)}%
            </p>
          </div>
        </div>

        <div className="mt-5 h-3 w-full overflow-hidden rounded-full bg-navy-900">
          <div
            className={`h-full rounded-full transition-all duration-1000 ${
              isReal ? 'bg-gradient-to-r from-emerald-500 to-success' : 'bg-gradient-to-r from-red-500 to-danger'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, confidence))}%` }}
          />
        </div>

        {children && <div className="mt-6">{children}</div>}
      </div>
    </div>
  );
}
