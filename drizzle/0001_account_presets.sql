CREATE TABLE IF NOT EXISTS account_presets (
  owner_id TEXT NOT NULL,
  tool TEXT NOT NULL,
  id TEXT NOT NULL,
  name TEXT COLLATE NOCASE NOT NULL,
  settings TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (owner_id, tool, id),
  UNIQUE (owner_id, tool, name)
);
