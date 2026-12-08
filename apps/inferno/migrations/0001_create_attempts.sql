-- One row per Inferno attempt.
CREATE TABLE attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  -- The day of the attempt, YYYY-MM-DD.
  attempted_on TEXT    NOT NULL,
  -- The wave you died on (or 69 for a completion).
  wave        INTEGER NOT NULL CHECK (wave BETWEEN 1 AND 69),
  -- 1 when Zuk died and the cape dropped.
  completed   INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  -- JSON array of short "what went wrong" tags, e.g. ["Blob", "Missed prayer flick"].
  tags        TEXT    NOT NULL DEFAULT '[]',
  notes       TEXT    NOT NULL DEFAULT '',
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX attempts_by_date ON attempts (attempted_on, id);
