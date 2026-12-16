-- Patient-reported outcome measures (NOSE, ROE) per session. Append-only: the latest row per instrument per session counts.
CREATE TABLE IF NOT EXISTS prom_responses (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  instrument TEXT NOT NULL CHECK (instrument IN ('NOSE', 'ROE')),
  answers_json TEXT NOT NULL,
  score REAL NOT NULL,
  completed_by TEXT NOT NULL CHECK (completed_by IN ('patient', 'clinician_read_aloud')),
  language TEXT,
  entered_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_prom_subject ON prom_responses(subject_id, instrument, created_at);
