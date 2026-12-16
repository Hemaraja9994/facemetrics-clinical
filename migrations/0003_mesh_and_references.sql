-- Phase 2: store the full face mesh with automatic landmark sets (needed for regional
-- post-operative tracking) and clinician-entered population reference ranges.
ALTER TABLE landmark_sets ADD COLUMN mesh_json TEXT;

CREATE TABLE reference_ranges (
  id TEXT PRIMARY KEY,
  measurement_id TEXT NOT NULL,
  population TEXT NOT NULL,          -- e.g. "South India (Mangaluru), adults 18-30"
  sex TEXT NOT NULL CHECK (sex IN ('M', 'F', 'all')),
  mean REAL NOT NULL,
  sd REAL,
  unit TEXT NOT NULL CHECK (unit IN ('deg', 'ratio', 'mm', '%')),
  method TEXT NOT NULL,              -- e.g. "2D photogrammetry, profile photographs"
  n INTEGER,
  citation TEXT NOT NULL,
  doi TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_refs_measurement ON reference_ranges(measurement_id);
