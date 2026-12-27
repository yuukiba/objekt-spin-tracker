CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL DEFAULT '',
  accountId TEXT NOT NULL DEFAULT '',
  nickname TEXT DEFAULT '',
  objektCount INTEGER DEFAULT 0,
  device TEXT DEFAULT '',
  spinCount INTEGER DEFAULT 0,
  timerEnd TEXT,
  timerDuration INTEGER
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  accountId TEXT NOT NULL,
  time TEXT NOT NULL,
  result TEXT NOT NULL CHECK(result IN ('FCO', '碎', 'PCO')),
  hasPCO INTEGER DEFAULT 0,
  pcoPosition INTEGER,
  FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_records_accountId ON records(accountId);
CREATE INDEX IF NOT EXISTS idx_records_time ON records(time);
