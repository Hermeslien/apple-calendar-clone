import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const events = sqliteTable("events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  // Local calendar date, YYYY-MM-DD. For daily repeats this is the first day.
  date: text("date").notNull(),
  // Local wall-clock time, HH:MM; null means all-day / no set time.
  time: text("time"),
  location: text("location"),
  repeat: text("repeat", { enum: ["none", "daily"] })
    .notNull()
    .default("none"),
  // Set only on the starter rows handed over at build time, so seeding is
  // idempotent and never resurrects a row the user deleted.
  seedKey: text("seed_key").unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const todos = sqliteTable("todos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  // Optional due date, YYYY-MM-DD.
  dueDate: text("due_date"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const countdowns = sqliteTable("countdowns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  // Target date being counted down to, YYYY-MM-DD.
  targetDate: text("target_date").notNull(),
  note: text("note"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const reminders = sqliteTable("reminders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  // Local calendar date, YYYY-MM-DD.
  date: text("date").notNull(),
  // Local wall-clock time, HH:MM; null means no set time.
  time: text("time"),
  note: text("note"),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
