-- ============================================================================
-- 1-CLICK SUPABASE SETUP FOR GITHUB PAGES MULTI-SUPERVISOR SYNC
-- Paste this into Supabase Dashboard -> SQL Editor -> Run
-- Developed by Dr. Andualem Shewangizaw (MD) © 2026
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.tpu_sync_records (
  id TEXT PRIMARY KEY,
  hospital_code TEXT NOT NULL DEFAULT 'MIL-HOSP-TPU-01',
  store_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tpu_supabase_hosp
  ON public.tpu_sync_records (hospital_code);

-- Enable Row Level Security and allow authenticated/anon PWA sync by hospital_code
-- Note: For production military deployment, restrict via Supabase Auth JWT policies.
ALTER TABLE public.tpu_sync_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow TPU PWA Sync" ON public.tpu_sync_records;
CREATE POLICY "Allow TPU PWA Sync"
  ON public.tpu_sync_records
  FOR ALL
  USING (true)
  WITH CHECK (true);
