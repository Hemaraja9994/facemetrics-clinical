-- Commercial upgrade: counselling records, extra questionnaires, consent language,
-- guardian fields, local-only photo storage, and research consent history.

ALTER TABLE subjects ADD COLUMN consent_language TEXT;
ALTER TABLE subjects ADD COLUMN guardian_name TEXT;
ALTER TABLE subjects ADD COLUMN guardian_relation TEXT;
ALTER TABLE subjects ADD COLUMN guardian_consent INTEGER NOT NULL DEFAULT 0;

ALTER TABLE images ADD COLUMN storage TEXT NOT NULL DEFAULT 'cloud';

CREATE TABLE IF NOT EXISTS counselling_records (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  session_id TEXT NOT NULL REFERENCES sessions(id),
  kind TEXT NOT NULL CHECK (kind IN ('simulator', 'dynamic')),
  version INTEGER NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  data_json TEXT NOT NULL,
  preview_key TEXT,
  include_in_report INTEGER NOT NULL DEFAULT 0,
  follow_up_on TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_counselling_session ON counselling_records(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_counselling_subject ON counselling_records(subject_id, created_at);

-- Recreate photo_consents so research can be recorded in the same history.
CREATE TABLE IF NOT EXISTS photo_consents_new (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  scope TEXT NOT NULL CHECK (scope IN ('clinical', 'teaching', 'publication', 'research')),
  status TEXT NOT NULL CHECK (status IN ('given', 'declined', 'withdrawn')),
  signed_on TEXT,
  form_ref TEXT,
  note TEXT,
  recorded_by TEXT NOT NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO photo_consents_new SELECT id, subject_id, scope, status, signed_on, form_ref, note, recorded_by, recorded_at FROM photo_consents;
DROP TABLE photo_consents;
ALTER TABLE photo_consents_new RENAME TO photo_consents;
CREATE INDEX IF NOT EXISTS idx_photo_consents_subject ON photo_consents(subject_id, scope, recorded_at);

-- Recreate prom_responses so SCHNOS and FOE can be stored (FACE-Q remains excluded).
CREATE TABLE IF NOT EXISTS prom_responses_new (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  instrument TEXT NOT NULL CHECK (instrument IN ('NOSE', 'ROE', 'SCHNOS', 'FOE')),
  answers_json TEXT NOT NULL,
  score REAL NOT NULL,
  completed_by TEXT NOT NULL CHECK (completed_by IN ('patient', 'clinician_read_aloud')),
  language TEXT,
  entered_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
INSERT INTO prom_responses_new SELECT id, session_id, subject_id, instrument, answers_json, score, completed_by, language, entered_by, created_at, deleted_at FROM prom_responses;
DROP TABLE prom_responses;
ALTER TABLE prom_responses_new RENAME TO prom_responses;
CREATE INDEX IF NOT EXISTS idx_prom_subject ON prom_responses(subject_id, instrument, created_at);
