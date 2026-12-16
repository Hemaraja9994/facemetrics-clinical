-- Reliability studies: blinded repeat landmark placement by several raters (inter-rater) and by the
-- same rater after a gap (intra-rater). The app also creates these on first use (src/lib/server/schema.ts).

CREATE TABLE IF NOT EXISTS reliability_studies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  module TEXT NOT NULL,
  view TEXT NOT NULL,
  min_gap_days INTEGER NOT NULL DEFAULT 14,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  closed_at TEXT
);

CREATE TABLE IF NOT EXISTS reliability_items (
  id TEXT PRIMARY KEY,
  study_id TEXT NOT NULL REFERENCES reliability_studies(id),
  image_id TEXT NOT NULL REFERENCES images(id),
  code TEXT NOT NULL,
  added_by TEXT NOT NULL,
  added_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (study_id, image_id)
);

CREATE TABLE IF NOT EXISTS reliability_ratings (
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
);
CREATE INDEX IF NOT EXISTS idx_rel_ratings_study ON reliability_ratings(study_id, rater_email, round);
