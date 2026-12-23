CREATE TABLE IF NOT EXISTS smart_preset_recovery (
  owner_id TEXT NOT NULL,
  legacy_id TEXT NOT NULL,
  PRIMARY KEY (owner_id, legacy_id)
);
