// Import the legacy uniform-only presets once per authenticated owner.
// Preserve the original rows; the ledger prevents deleted imports from resurrecting.
export async function recoverLegacySmartPresets(db, owner) {
  if (!db || !owner) return;
  const pending = await db.prepare(`
    SELECT s.id FROM smart_presets s
    WHERE s.owner_id = ? AND NOT EXISTS (
      SELECT 1 FROM smart_preset_recovery r WHERE r.owner_id = s.owner_id AND r.legacy_id = s.id
    ) LIMIT 1
  `).bind(owner).first();
  if (!pending) return;
  await db.batch([
    db.prepare(`
      INSERT INTO account_presets (owner_id, tool, id, name, settings, updated_at)
      SELECT s.owner_id, 'smart', s.id,
        CASE WHEN EXISTS (
          SELECT 1 FROM account_presets a WHERE a.owner_id = s.owner_id AND a.tool = 'smart' AND a.name = s.name
        ) THEN substr(s.name, 1, 17) || '（旧版 ' || s.id || '）' ELSE s.name END,
        json_object('legacyUniformOnly', json('true'), 'uniform', json(s.settings)), s.created_at
      FROM smart_presets s
      WHERE s.owner_id = ? AND NOT EXISTS (
        SELECT 1 FROM smart_preset_recovery r WHERE r.owner_id = s.owner_id AND r.legacy_id = s.id
      )
      ON CONFLICT DO NOTHING
    `).bind(owner),
    db.prepare(`
      INSERT INTO smart_preset_recovery (owner_id, legacy_id)
      SELECT s.owner_id, s.id FROM smart_presets s
      WHERE s.owner_id = ? AND EXISTS (
        SELECT 1 FROM account_presets a WHERE a.owner_id = s.owner_id AND a.tool = 'smart' AND a.id = s.id
      )
      ON CONFLICT DO NOTHING
    `).bind(owner),
  ]);
}
