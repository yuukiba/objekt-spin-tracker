CREATE TABLE IF NOT EXISTS rate_limits (
  ip TEXT NOT NULL,
  window_key INTEGER NOT NULL,
  count INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (ip, window_key)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(window_key);
