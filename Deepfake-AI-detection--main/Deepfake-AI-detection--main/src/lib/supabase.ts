import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface FrameResult {
  frame: number;
  verdict: 'REAL' | 'FAKE';
  confidence: number;
}

export interface Analysis {
  id: string;
  media_type: 'image' | 'video';
  file_name: string;
  verdict: 'REAL' | 'FAKE';
  confidence: number;
  real_frames: number | null;
  fake_frames: number | null;
  frame_results: FrameResult[] | null;
  created_at: string;
}

export async function saveAnalysis(
  a: Omit<Analysis, 'id' | 'created_at'>
): Promise<void> {
  const { error } = await supabase.from('analyses').insert(a);
  if (error) throw error;
}

export async function fetchAnalyses(limit = 50): Promise<Analysis[]> {
  const { data, error } = await supabase
    .from('analyses')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Analysis[];
}

export async function deleteAnalysis(id: string): Promise<void> {
  const { error } = await supabase.from('analyses').delete().eq('id', id);
  if (error) throw error;
}

export interface DashboardStats {
  totalImages: number;
  totalVideos: number;
  realDetections: number;
  fakeDetections: number;
  avgConfidence: number;
}

export function computeStats(analyses: Analysis[]): DashboardStats {
  const totalImages = analyses.filter((a) => a.media_type === 'image').length;
  const totalVideos = analyses.filter((a) => a.media_type === 'video').length;
  const realDetections = analyses.filter((a) => a.verdict === 'REAL').length;
  const fakeDetections = analyses.filter((a) => a.verdict === 'FAKE').length;
  const avgConfidence =
    analyses.length === 0
      ? 0
      : analyses.reduce((s, a) => s + a.confidence, 0) / analyses.length;
  return { totalImages, totalVideos, realDetections, fakeDetections, avgConfidence };
}
