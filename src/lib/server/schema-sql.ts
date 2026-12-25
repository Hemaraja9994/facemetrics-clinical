/**
 * Tables added for clinical records, uploads and sign-off (migration 0006).
 * Kept here as well so the app can create them itself if the deploy did not run migrations.
 * Every statement is idempotent.
 */
export const CLINICAL_SCHEMA: string[] = [
  `CREATE TABLE IF NOT EXISTS clinical_records (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    session_id TEXT REFERENCES sessions(id),
    kind TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_clinical_subject ON clinical_records(subject_id, kind, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_clinical_session ON clinical_records(session_id, kind, created_at)`,
  `CREATE TABLE IF NOT EXISTS attachments (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    session_id TEXT REFERENCES sessions(id),
    storage_key TEXT NOT NULL,
    file_name TEXT NOT NULL,
    mime TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    sha256 TEXT NOT NULL,
    extracted_text TEXT,
    extraction_method TEXT,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    deleted_at TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_attachments_subject ON attachments(subject_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS clinician_profiles (
    email TEXT PRIMARY KEY REFERENCES users(email),
    full_name TEXT,
    designation TEXT,
    qualifications TEXT,
    registration_no TEXT,
    institution TEXT,
    signature_png TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS signoffs (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    report_hash TEXT NOT NULL,
    signer_email TEXT NOT NULL,
    signer_name TEXT NOT NULL,
    signer_role TEXT NOT NULL,
    designation TEXT,
    registration_no TEXT,
    statement TEXT NOT NULL,
    signed_at TEXT NOT NULL DEFAULT (datetime('now')),
    revoked_at TEXT,
    revoked_reason TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_signoffs_session ON signoffs(session_id, signed_at)`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_by TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE TABLE IF NOT EXISTS ai_drafts (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES sessions(id),
    kind TEXT NOT NULL,
    model TEXT NOT NULL,
    mode TEXT NOT NULL,
    input_hash TEXT NOT NULL,
    output_json TEXT NOT NULL,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    accepted_record_id TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS idx_ai_drafts_session ON ai_drafts(session_id, created_at)`,
  `CREATE TABLE IF NOT EXISTS reliability_studies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    module TEXT NOT NULL,
    view TEXT NOT NULL,
    min_gap_days INTEGER NOT NULL DEFAULT 14,
    created_by TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    closed_at TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS reliability_items (
    id TEXT PRIMARY KEY,
    study_id TEXT NOT NULL REFERENCES reliability_studies(id),
    image_id TEXT NOT NULL REFERENCES images(id),
    code TEXT NOT NULL,
    added_by TEXT NOT NULL,
    added_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (study_id, image_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reliability_ratings (
    id TEXT PRIMARY KEY,
    study_id TEXT NOT NULL REFERENCES reliability_studies(id),
    item_id TEXT NOT NULL REFERENCES reliability_items(id),
    rater_email TEXT NOT NULL,
    round INTEGER NOT NULL CHECK (round IN (1, 2)),
    landmarks_json TEXT NOT NULL,
    calibration_json TEXT NOT NULL,
    results_json TEXT NOT NULL,
    protocol_version TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (item_id, rater_email, round)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_rel_ratings_study ON reliability_ratings(study_id, rater_email, round)`,
  `CREATE TABLE IF NOT EXISTS prom_responses (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_prom_subject ON prom_responses(subject_id, instrument, created_at)`,
  `CREATE TABLE IF NOT EXISTS photo_consents (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES subjects(id),
    scope TEXT NOT NULL CHECK (scope IN ('clinical', 'teaching', 'publication', 'research')),
    status TEXT NOT NULL CHECK (status IN ('given', 'declined', 'withdrawn')),
    signed_on TEXT,
    form_ref TEXT,
    note TEXT,
    recorded_by TEXT NOT NULL,
    recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`,
  `CREATE INDEX IF NOT EXISTS idx_photo_consents_subject ON photo_consents(subject_id, scope, recorded_at)`,
  `CREATE TABLE IF NOT EXISTS counselling_records (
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_counselling_session ON counselling_records(session_id, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_counselling_subject ON counselling_records(subject_id, created_at)`,
];

/** Columns added after the first deploy. Each statement is ignored when the column already exists. */
export const UPGRADE_COLUMNS: string[] = [
  "ALTER TABLE subjects ADD COLUMN consent_language TEXT",
  "ALTER TABLE subjects ADD COLUMN guardian_name TEXT",
  "ALTER TABLE subjects ADD COLUMN guardian_relation TEXT",
  "ALTER TABLE subjects ADD COLUMN guardian_consent INTEGER NOT NULL DEFAULT 0",
  "ALTER TABLE images ADD COLUMN storage TEXT NOT NULL DEFAULT 'cloud'",
];

