
-- Restore existing notes into the new content column.
UPDATE notes
SET content = body
WHERE content IS NULL
  AND body IS NOT NULL;
