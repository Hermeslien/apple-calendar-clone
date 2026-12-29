DROP TABLE entry_details;
--> statement-breakpoint
DROP TABLE entries;
--> statement-breakpoint
CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT,
  location TEXT,
  repeat TEXT NOT NULL DEFAULT 'none',
  seed_key TEXT UNIQUE,
  created_at INTEGER NOT NULL
);
