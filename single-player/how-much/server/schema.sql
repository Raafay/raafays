-- Everything the How Much?! server needs, for setting up from nothing.
-- The prices themselves are not written down here on purpose. This code is public, so anybody could read them.
-- They live only in the database: five rows for each day in `items`.

-- One thing to price. `clue` and `about` are all a player sees before they guess. Everything else waits until the guess is in.
-- `pence` is the real price. `src` is where the photo comes from and `kept` says the server has its own copy of it.
-- `standin` is 1 when the photo shows one like it, not the very one that was sold.
CREATE TABLE IF NOT EXISTS items (
  day TEXT NOT NULL, i INTEGER NOT NULL,
  clue TEXT NOT NULL, about TEXT NOT NULL,
  pence INTEGER NOT NULL, name TEXT NOT NULL, fact TEXT NOT NULL, source TEXT NOT NULL, link TEXT NOT NULL,
  photo TEXT NOT NULL, src TEXT NOT NULL, crop TEXT NOT NULL DEFAULT '50% 50%', credit TEXT NOT NULL, page TEXT NOT NULL, standin INTEGER NOT NULL DEFAULT 0, kept INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, i)
) WITHOUT ROWID;

-- One person's go at one day. `who` is a scrambled form of a random number kept on their phone, and nothing else about them is stored.
-- `step` is how many they have finished, `shown` is when the one in front of them appeared (0 if none is), `done` is when they finished all five.
CREATE TABLE IF NOT EXISTS plays (
  day TEXT NOT NULL, who TEXT NOT NULL, code TEXT NOT NULL UNIQUE,
  step INTEGER NOT NULL DEFAULT 0, shown INTEGER NOT NULL DEFAULT 0, guesses TEXT NOT NULL DEFAULT '[]', points TEXT NOT NULL DEFAULT '[]', total INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, who)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS plays_done ON plays (day, done, total);
