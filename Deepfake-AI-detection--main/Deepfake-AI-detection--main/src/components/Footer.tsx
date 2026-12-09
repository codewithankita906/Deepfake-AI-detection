export default function Footer() {
  return (
    <footer className="border-t border-white/10 bg-navy-950">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
        <p>
          DeepFakeShield AI — BE Computer Science academic project. CNN-based
          deepfake detection.
        </p>
        <p className="font-mono text-xs">
          Model: Custom CNN · Dataset: RVF10K (Kaggle)
        </p>
      </div>
    </footer>
  );
}
