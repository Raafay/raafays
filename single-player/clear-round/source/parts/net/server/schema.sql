-- Everything the server keeps. Running it twice does no harm.
-- Every horse on the ranking: its show name, the phone that owns it, the code that moves it to another phone, and how it looks. The owner and
-- the code are scrambled. `key` is the name with everything that can look the same taken out, so no two are alike.
CREATE TABLE IF NOT EXISTS horses (id TEXT PRIMARY KEY, key TEXT NOT NULL UNIQUE, name TEXT NOT NULL, owner TEXT NOT NULL, code TEXT NOT NULL, look TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS horses_owner ON horses (owner);
-- The ranking: the best score of each horse for all time (board 0) and for each week (the number of the week). `log` is the ride itself, fence by fence, so any score can be looked into.
CREATE TABLE IF NOT EXISTS scores (board INTEGER NOT NULL, horse TEXT NOT NULL, points INTEGER NOT NULL, ms INTEGER NOT NULL, fence INTEGER NOT NULL, at INTEGER NOT NULL, ride TEXT NOT NULL, log TEXT NOT NULL, PRIMARY KEY (board, horse)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS scores_order ON scores (board, -points, ms, at, horse);
-- How many horses are on each board, so they are not counted every time.
CREATE TABLE IF NOT EXISTS boards (board INTEGER PRIMARY KEY, n INTEGER NOT NULL);
-- Tickets that have been handed in. Each one counts once.
CREATE TABLE IF NOT EXISTS used (ticket TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;
-- The shortest time each part of each course could take, worked out once. `made` is the version of the server that worked it out, so a change to the course designer starts afresh.
CREATE TABLE IF NOT EXISTS pars (made TEXT NOT NULL, seed INTEGER NOT NULL, round INTEGER NOT NULL, par TEXT NOT NULL, PRIMARY KEY (made, seed, round)) WITHOUT ROWID;
-- How often something has been tried today, to slow down guessing.
CREATE TABLE IF NOT EXISTS tries (who TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL) WITHOUT ROWID;
-- How many messages the rides have sent each day, to stay inside what Cloudflare gives away.
CREATE TABLE IF NOT EXISTS usage (day TEXT PRIMARY KEY, messages INTEGER NOT NULL) WITHOUT ROWID;
