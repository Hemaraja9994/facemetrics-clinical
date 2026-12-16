-- FaceMetrics Clinical – initial schema (Cloudflare D1 / SQLite)
-- Pseudonymous by design: no patient names, phone numbers or hospital IDs are stored.
-- The link between pseudonym and real identity is kept OUTSIDE this system (hospital records).

CREATE TABLE users (
  email TEXT PRIMARY KEY,
  display_name TEXT,
  role TEXT NOT NULL CHECK (role IN ('admin', 'surgeon', 'staff')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE subjects (
  id TEXT PRIMARY KEY,                   -- pseudonym, e.g. FM-7K2Q9D
  age_years INTEGER,
  sex TEXT CHECK (sex IN ('M', 'F', 'other', 'unspecified')),
  ancestry_region TEXT,                  -- voluntary; e.g. "South India"
  family_origin_region TEXT,             -- voluntary
  skin_tone TEXT,                        -- e.g. Fitzpatrick I–VI
  previous_surgery TEXT,
  trauma TEXT,
  medical_history TEXT,
  consent_photography INTEGER NOT NULL DEFAULT 0,
  consent_research INTEGER NOT NULL DEFAULT 0,
  consent_publication INTEGER NOT NULL DEFAULT 0,
  consent_recorded_by TEXT,
  consent_at TEXT,
  retention_until TEXT,                  -- ISO date after which data is due for deletion review
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL REFERENCES subjects(id),
  module TEXT NOT NULL,
  timepoint TEXT NOT NULL,               -- 'pre', 'pod1', 'pod3', 'pod7', 'm1', 'm3', 'm6', 'm12', custom
  days_from_surgery INTEGER,
  procedure TEXT,
  indication TEXT,
  notes TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_sessions_subject ON sessions(subject_id);

CREATE TABLE images (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  view TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  mime TEXT NOT NULL,
  captured_at TEXT NOT NULL,
  quality_json TEXT,                     -- QualityReport
  quality_passed INTEGER NOT NULL,
  override_reason TEXT,                  -- required when quality_passed = 0
  camera_json TEXT,                      -- device / track settings (no location)
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  deleted_at TEXT
);
CREATE INDEX idx_images_session ON images(session_id);

CREATE TABLE landmark_sets (
  id TEXT PRIMARY KEY,
  image_id TEXT NOT NULL REFERENCES images(id),
  parent_id TEXT,                        -- previous version (clinician correction chain)
  source TEXT NOT NULL,                  -- 'auto' | 'clinician'
  model_version TEXT,
  mapping_version TEXT,
  confidence_method TEXT,
  landmarks_json TEXT NOT NULL,
  reason TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_lms_image ON landmark_sets(image_id);

CREATE TABLE measurement_sets (
  id TEXT PRIMARY KEY,
  image_id TEXT NOT NULL REFERENCES images(id),
  landmark_set_id TEXT NOT NULL REFERENCES landmark_sets(id),
  module TEXT NOT NULL,
  protocol_version TEXT NOT NULL,
  calibration_json TEXT NOT NULL,
  results_json TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_ms_image ON measurement_sets(image_id);

CREATE TABLE findings (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  key TEXT NOT NULL,
  value TEXT,
  entered_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_findings_session ON findings(session_id);

-- Append-only audit trail (application never updates or deletes rows here)
CREATE TABLE audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  detail_json TEXT
);
CREATE INDEX idx_audit_entity ON audit_log(entity_type, entity_id);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit_log is append-only'); END;
