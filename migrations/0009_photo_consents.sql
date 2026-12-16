-- Separate photo consents (clinical care, teaching, publication) with history. Append-only: the latest entry per scope counts.
CREATE TABLE IF NOT EXISTS photo_consents (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  scope TEXT NOT NULL CHECK (scope IN ('clinical', 'teaching', 'publication')),
  status TEXT NOT NULL CHECK (status IN ('given', 'declined', 'withdrawn')),
  signed_on TEXT,
  form_ref TEXT,
  note TEXT,
  recorded_by TEXT NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_photo_consents_subject ON photo_consents(subject_id, scope, recorded_at);
