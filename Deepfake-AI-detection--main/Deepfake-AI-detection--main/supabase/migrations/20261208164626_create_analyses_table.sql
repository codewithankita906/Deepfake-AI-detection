/*
# Create analyses table for DeepFakeShield AI

1. New Tables
- `analyses` — one row per media analysis performed through the app
  - `id` (uuid, primary key)
  - `media_type` (text, 'image' or 'video')
  - `file_name` (text, original uploaded file name)
  - `verdict` (text, 'REAL' or 'FAKE')
  - `confidence` (numeric, model confidence in the verdict, 0-100)
  - `real_frames` (integer, frames classified REAL; null for images)
  - `fake_frames` (integer, frames classified FAKE; null for images)
  - `frame_results` (jsonb, per-frame results for videos; null for images)
  - `created_at` (timestamptz, defaults to now)
2. Security
- Enable RLS on `analyses`.
- This is a single-tenant app with no sign-in: all data is intentionally shared,
  so anon + authenticated get full CRUD scoped to the public data.
- Grant SELECT/INSERT/DELETE to anon + authenticated for the Data API.
*/

CREATE TABLE IF NOT EXISTS analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  file_name text NOT NULL,
  verdict text NOT NULL CHECK (verdict IN ('REAL', 'FAKE')),
  confidence numeric NOT NULL CHECK (confidence >= 0 AND confidence <= 100),
  real_frames integer,
  fake_frames integer,
  frame_results jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE analyses ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON analyses TO anon, authenticated;

DROP POLICY IF EXISTS "Public can view analyses" ON analyses;
CREATE POLICY "Public can view analyses" ON analyses
FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public can add analyses" ON analyses;
CREATE POLICY "Public can add analyses" ON analyses
FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Public can delete analyses" ON analyses;
CREATE POLICY "Public can delete analyses" ON analyses
FOR DELETE TO anon, authenticated USING (true);
