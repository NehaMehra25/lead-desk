import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb, migrate } from '../server/db.js';

test('migration restores existing notes into content column', () => {
  const db = openDb();
  const dir = mkdtempSync(join(tmpdir(), 'lead-desk-migrations-'));

  try {
    db.exec(`
      CREATE TABLE notes (
        id INTEGER PRIMARY KEY,
        body TEXT,
        content TEXT
      )
    `);

    db.prepare(`
      INSERT INTO notes (body, content)
      VALUES (?, ?)
    `).run('Old note text', null);

    db.prepare(`
      INSERT INTO notes (body, content)
      VALUES (?, ?)
    `).run('Another old note', 'Existing content');

    const migrationPath = fileURLToPath(
      new URL('../server/migrations/004_backfill_note_content.sql', import.meta.url)
    );

    writeFileSync(
      join(dir, '004_backfill_note_content.sql'),
      readFileSync(migrationPath, 'utf8')
    );

    migrate(db, dir);

const notes = db.prepare(
  'SELECT id, content FROM notes ORDER BY id'
).all().map(row => ({
  id: row.id,
  content: row.content
}));
    assert.deepEqual(notes, [
      { id: 1, content: 'Old note text' },
      { id: 2, content: 'Existing content' }
    ]);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});