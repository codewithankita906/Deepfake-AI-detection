
import { useCallback, useEffect, useState } from 'react';
import {
  predictCnn,
  isModelReady,
  modelParamCount,
  initTraining,
  type TrainingProgress,
} from '@/lib/cnn';
import { analyzeForensics, type Forensics } from '@/lib/forensics';
import { saveAnalysis } from '@/lib/supabase';

export type AnalysisStatus = 'training' | 'idle' | 'scanning' | 'done' | 'error';

export interface Verdict {
  fileName: string;
  previewUrl: string;
  verdict: 'REAL' | 'FAKE';
  confidence: number;
  realProb: number;
  fakeProb: number;
  forensics: Forensics;
  fusedProb: number;
  analyzedAt: number;
}

export function useAnalysis() {
  const [status, setStatus] = useState<AnalysisStatus>('training');
  const [progress, setProgress] = useState<TrainingProgress | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [paramCount, setParamCount] = useState(0);
  const [modelEpoch, setModelEpoch] = useState(0);

  const train = useCallback(async () => {
    setStatus('training');
    setError(null);

    try {
      await initTraining((p) => setProgress(p));
      setParamCount(modelParamCount());
      setModelEpoch((e) => e + 1);
      setStatus('idle');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CNN training failed.');
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    if (!isModelReady()) void train();
    else setStatus('idle');
  }, [train]);

  const analyze = useCallback(
    async (fileName: string, previewUrl: string) => {
      setError(null);
      setVerdict(null);
      setStatus('scanning');

      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = () => reject(new Error('Could not load the image.'));
          el.src = previewUrl;
        });

        await new Promise((r) => setTimeout(r, 1100));

        const cnn = await predictCnn(img);
        const forensics = analyzeForensics(img);

        const fused = 0.6 * cnn.fakeProb + 0.4 * forensics.forensicFakeScore;

        const v: Verdict = {
          fileName,
          previewUrl,
          verdict: fused >= 0.5 ? 'FAKE' : 'REAL',
          confidence: (fused >= 0.5 ? fused : 1 - fused) * 100,
          realProb: cnn.realProb,
          fakeProb: cnn.fakeProb,
          forensics,
          fusedProb: fused,
          analyzedAt: Date.now(),
        };

        // Display the detection result
        setVerdict(v);

        // Save the detection result to Supabase
        await saveAnalysis({
          media_type: 'image',
          file_name: fileName,
          verdict: v.verdict,
          confidence: v.confidence,
          real_frames: null,
          fake_frames: null,
          frame_results: null,
        });

        setStatus('done');
      } catch (e) {
        setError(
          e instanceof Error
            ? `Analysis or database save failed: ${e.message}`
            : 'Analysis or database save failed.'
        );
        setStatus('error');
      }
    },
    []
  );

  return {
    status,
    progress,
    train,
    analyze,
    verdict,
    error,
    paramCount,
    modelEpoch,
  };
}
