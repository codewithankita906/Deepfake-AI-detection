import { Link } from 'react-router-dom';
import { Shield, ScanFace, Clapperboard, LayoutDashboard, Info } from 'lucide-react';
import { useModelStatus } from '@/lib/modelStatus';

export default function Navbar() {
  const { status } = useModelStatus();

  const badge =
    status === 'ready'
      ? { text: 'CNN Model Ready • TensorFlow.js', cls: 'bg-success/15 text-success border-success/30' }
      : { text: 'Initializing CNN...', cls: 'bg-slate-500/20 text-slate-300 border-slate-400/30' };

  const linkCls =
    'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-slate-300 transition hover:bg-white/5 hover:text-white';

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-navy-950/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-accent-500 shadow-lg shadow-brand-500/30">
            <Shield className="h-5 w-5 text-white" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-white">
            Deepfake<span className="text-gradient">Shield</span>
            <span className="ml-1 text-xs font-medium text-slate-400"> AI</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <Link to="/" className={linkCls}>Home</Link>
          <Link to="/dashboard" className={linkCls}>
            <LayoutDashboard className="h-4 w-4" /> Dashboard
          </Link>
          <Link to="/detect/image" className={linkCls}>
            <ScanFace className="h-4 w-4" /> Image
          </Link>
          <Link to="/detect/video" className={linkCls}>
            <Clapperboard className="h-4 w-4" /> Video
          </Link>
          <Link to="/results" className={linkCls}>Results</Link>
          <Link to="/about" className={linkCls}>
            <Info className="h-4 w-4" /> About
          </Link>
        </nav>

        <span
          className={`hidden items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium sm:flex ${badge.cls}`}
          role="status"
        >
          <span className="relative flex h-2 w-2">
            <span
              className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${
                status === 'ready' ? 'animate-ping bg-success' : 'animate-ping bg-slate-400'
              }`}
            />
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                status === 'ready' ? 'bg-success' : 'bg-slate-400'
              }`}
            />
          </span>
          {badge.text}
        </span>
      </div>
    </header>
  );
}
