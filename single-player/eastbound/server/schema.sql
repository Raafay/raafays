-- Everything the server needs, for setting up from nothing. A server that already has the first three lines only needs upgrade.sql.
CREATE TABLE IF NOT EXISTS best (game TEXT NOT NULL, week TEXT NOT NULL, id TEXT NOT NULL, name TEXT NOT NULL, points INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (game, week, id)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS best_points ON best (game, week, points DESC, at);
CREATE TABLE IF NOT EXISTS used (ticket TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID;

-- Which phone owns each plate. The owner and the code are kept scrambled.
CREATE TABLE IF NOT EXISTS road_plates (plate TEXT PRIMARY KEY, owner TEXT NOT NULL, code TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS road_plates_owner ON road_plates (owner);
-- How far each ride has got: steps taken, legs done, riding time so far in thousandths of a second, when it began and last moved on.
CREATE TABLE IF NOT EXISTS road_rides (ride TEXT PRIMARY KEY, owner TEXT NOT NULL, plate TEXT, road TEXT NOT NULL, bike TEXT NOT NULL, step INTEGER NOT NULL, leg INTEGER NOT NULL, ms INTEGER NOT NULL, began INTEGER NOT NULL, at INTEGER NOT NULL, seal TEXT NOT NULL, notes TEXT NOT NULL) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS road_rides_owner ON road_rides (owner);
-- The ranking: each plate's best time on each road, for all time and for each week.
CREATE TABLE IF NOT EXISTS road_times (road TEXT NOT NULL, week TEXT NOT NULL, plate TEXT NOT NULL, bike TEXT NOT NULL, ms INTEGER NOT NULL, at INTEGER NOT NULL, ride TEXT NOT NULL, PRIMARY KEY (road, week, plate)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS road_times_order ON road_times (road, week, ms, at, plate);
-- High scores: each plate's best on each road, for all time and for each week.
CREATE TABLE IF NOT EXISTS road_scores (road TEXT NOT NULL, week TEXT NOT NULL, plate TEXT NOT NULL, bike TEXT NOT NULL, points INTEGER NOT NULL, metres INTEGER NOT NULL, at INTEGER NOT NULL, ride TEXT NOT NULL, PRIMARY KEY (road, week, plate)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS road_scores_order ON road_scores (road, week, -points, at, plate);
-- How often something has been tried today, to slow down guessing.
CREATE TABLE IF NOT EXISTS road_tries (who TEXT PRIMARY KEY, n INTEGER NOT NULL, since INTEGER NOT NULL) WITHOUT ROWID;
