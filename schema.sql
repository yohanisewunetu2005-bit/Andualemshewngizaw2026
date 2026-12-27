-- ============================================================================
-- Military Hospital – Trauma Preparedness Unit (TPU)
-- PostgreSQL Central Database Schema
-- Developed by Dr. Andualem Shewangizaw (MD) © 2026
-- ============================================================================

CREATE TABLE IF NOT EXISTS tpu_sync_records (
  id TEXT PRIMARY KEY,
  hospital_code TEXT NOT NULL DEFAULT 'MIL-HOSP-TPU-01',
  store_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tpu_sync_hosp_store
  ON tpu_sync_records (hospital_code, store_name);

CREATE INDEX IF NOT EXISTS idx_tpu_sync_updated
  ON tpu_sync_records (updated_at DESC);

-- Optional normalized reporting views derived from JSONB sync records
CREATE OR REPLACE VIEW v_staff_doctors AS
SELECT
  record_id AS id,
  hospital_code,
  payload->>'staffId' AS staff_id,
  payload->>'fullName' AS full_name,
  payload->>'specialty' AS specialty,
  payload->>'positionRank' AS position_rank,
  payload->>'supervisor' AS supervisor,
  payload->>'status' AS status,
  updated_at
FROM tpu_sync_records
WHERE store_name = 'staff' AND COALESCE((payload->>'deleted')::boolean, false) = false;

CREATE OR REPLACE VIEW v_attendance_register AS
SELECT
  record_id AS id,
  hospital_code,
  payload->>'doctorId' AS doctor_id,
  payload->>'date' AS duty_date,
  payload->>'status' AS attendance_status,
  payload->>'scheduledTime' AS scheduled_time,
  payload->>'arrivalTime' AS arrival_time,
  payload->>'departureTime' AS departure_time,
  payload->>'evaluatorName' AS evaluator_name,
  updated_at
FROM tpu_sync_records
WHERE store_name = 'attendance' AND COALESCE((payload->>'deleted')::boolean, false) = false;
