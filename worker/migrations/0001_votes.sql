CREATE TABLE votes (
  user_id INTEGER NOT NULL,
  cloud TEXT NOT NULL,
  value INTEGER NOT NULL CHECK (value IN (1, -1)),
  PRIMARY KEY (user_id, cloud)
) WITHOUT ROWID;

CREATE INDEX votes_by_cloud ON votes (cloud, value);
