import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { asc, eq } from "drizzle-orm";
import * as schema from "./schema";

const eventShape = z.object({
  id: z.number(),
  title: z.string(),
  date: z.string(),
  time: z.string().nullable(),
  location: z.string().nullable(),
  repeat: z.enum(["none", "daily"]),
});

const todoShape = z.object({
  id: z.number(),
  title: z.string(),
  dueDate: z.string().nullable(),
  done: z.boolean(),
});

const countdownShape = z.object({
  id: z.number(),
  title: z.string(),
  targetDate: z.string(),
  note: z.string().nullable(),
});

const reminderShape = z.object({
  id: z.number(),
  title: z.string(),
  date: z.string(),
  time: z.string().nullable(),
  note: z.string().nullable(),
  done: z.boolean(),
});

const dateField = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "日期格式需為 YYYY-MM-DD");
const timeField = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "時間格式需為 HH:MM");

// Optional starter events, seeded once into a brand-new calendar via
// seedInitialEvents (seed_key makes it idempotent). Empty by default:
// add your own entries here, e.g.
// { seedKey: "example", title: "範例行程", date: "2027-01-01",
//   time: null, location: null, repeat: "none" }
const SEED_EVENTS: Array<{
  seedKey: string;
  title: string;
  date: string;
  time: string | null;
  location: string | null;
  repeat: "none" | "daily";
}> = [];

export const Actions = {
  listEvents: defineAction({
    description: "列出所有行程（含每日重複行程的起始日），依日期與時間排序。",
    request: z.object({}),
    response: z.object({ events: z.array(eventShape) }),
    async handler(ctx) {
      const rows = await ctx
        .db<typeof schema>()
        .select()
        .from(schema.events)
        .orderBy(asc(schema.events.date), asc(schema.events.time), asc(schema.events.id));
      return {
        events: rows.map((row) => ({
          id: row.id,
          title: row.title,
          date: row.date,
          time: row.time,
          location: row.location,
          repeat: row.repeat,
        })),
      };
    },
  }),

  addEvent: defineAction({
    description: "新增一筆行程；repeat 為 daily 時每天都出現。",
    request: z.object({
      title: z.string().trim().min(1, "請輸入行程名稱").max(120),
      date: dateField,
      time: timeField.nullable().default(null),
      location: z.string().trim().max(120).nullable().default(null),
      repeat: z.enum(["none", "daily"]).default("none"),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.events)
        .values({
          title: args.title,
          date: args.date,
          time: args.time,
          location: args.location || null,
          repeat: args.repeat,
        })
        .returning();
      if (!inserted) throw new Error("新增行程失敗，請再試一次");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateEvent: defineAction({
    description: "編輯一筆既有行程的名稱、日期、時間、地點與重複方式。",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1, "請輸入行程名稱").max(120),
      date: dateField,
      time: timeField.nullable().default(null),
      location: z.string().trim().max(120).nullable().default(null),
      repeat: z.enum(["none", "daily"]).default("none"),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.events)
        .set({
          title: args.title,
          date: args.date,
          time: args.time,
          location: args.location || null,
          repeat: args.repeat,
        })
        .where(eq(schema.events.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  deleteEvent: defineAction({
    description: "刪除一筆行程；每日重複行程會整組刪除。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.events)
        .where(eq(schema.events.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: deleted.length > 0 };
    },
  }),

  listExtras: defineAction({
    description: "列出所有 To Do、倒數與提醒。",
    request: z.object({}),
    response: z.object({
      todos: z.array(todoShape),
      countdowns: z.array(countdownShape),
      reminders: z.array(reminderShape),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [todoRows, countdownRows, reminderRows] = await Promise.all([
        db.select().from(schema.todos).orderBy(asc(schema.todos.id)),
        db
          .select()
          .from(schema.countdowns)
          .orderBy(asc(schema.countdowns.targetDate), asc(schema.countdowns.id)),
        db
          .select()
          .from(schema.reminders)
          .orderBy(asc(schema.reminders.date), asc(schema.reminders.time), asc(schema.reminders.id)),
      ]);
      return {
        todos: todoRows.map((row) => ({
          id: row.id,
          title: row.title,
          dueDate: row.dueDate,
          done: row.done,
        })),
        countdowns: countdownRows.map((row) => ({
          id: row.id,
          title: row.title,
          targetDate: row.targetDate,
          note: row.note,
        })),
        reminders: reminderRows.map((row) => ({
          id: row.id,
          title: row.title,
          date: row.date,
          time: row.time,
          note: row.note,
          done: row.done,
        })),
      };
    },
  }),

  addTodo: defineAction({
    description: "新增一筆 To Do，可選擇到期日。",
    request: z.object({
      title: z.string().trim().min(1, "請輸入待辦事項").max(120),
      dueDate: dateField.nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.todos)
        .values({ title: args.title, dueDate: args.dueDate })
        .returning();
      if (!inserted) throw new Error("新增 To Do 失敗，請再試一次");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  toggleTodo: defineAction({
    description: "切換一筆 To Do 的完成狀態。",
    request: z.object({ id: z.number().int().positive(), done: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.todos)
        .set({ done: args.done })
        .where(eq(schema.todos.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  updateTodo: defineAction({
    description: "編輯一筆既有 To Do 的內容與到期日。",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1, "請輸入待辦事項").max(120),
      dueDate: dateField.nullable().default(null),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.todos)
        .set({ title: args.title, dueDate: args.dueDate })
        .where(eq(schema.todos.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  deleteTodo: defineAction({
    description: "刪除一筆 To Do。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.todos)
        .where(eq(schema.todos.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: deleted.length > 0 };
    },
  }),

  addCountdown: defineAction({
    description: "新增一個倒數目標日。",
    request: z.object({
      title: z.string().trim().min(1, "請輸入倒數名稱").max(120),
      targetDate: dateField,
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.countdowns)
        .values({
          title: args.title,
          targetDate: args.targetDate,
          note: args.note || null,
        })
        .returning();
      if (!inserted) throw new Error("新增倒數失敗，請再試一次");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateCountdown: defineAction({
    description: "編輯一個既有倒數的名稱、目標日期與備註。",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1, "請輸入倒數名稱").max(120),
      targetDate: dateField,
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.countdowns)
        .set({ title: args.title, targetDate: args.targetDate, note: args.note || null })
        .where(eq(schema.countdowns.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  deleteCountdown: defineAction({
    description: "刪除一個倒數。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.countdowns)
        .where(eq(schema.countdowns.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: deleted.length > 0 };
    },
  }),

  addReminder: defineAction({
    description: "新增一筆提醒，可設定日期與時間。",
    request: z.object({
      title: z.string().trim().min(1, "請輸入提醒內容").max(120),
      date: dateField,
      time: timeField.nullable().default(null),
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const [inserted] = await db
        .insert(schema.reminders)
        .values({
          title: args.title,
          date: args.date,
          time: args.time,
          note: args.note || null,
        })
        .returning();
      if (!inserted) throw new Error("新增提醒失敗，請再試一次");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  toggleReminder: defineAction({
    description: "切換一筆提醒的完成狀態。",
    request: z.object({ id: z.number().int().positive(), done: z.boolean() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.reminders)
        .set({ done: args.done })
        .where(eq(schema.reminders.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  updateReminder: defineAction({
    description: "編輯一筆既有提醒的內容、日期、時間與備註。",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1, "請輸入提醒內容").max(120),
      date: dateField,
      time: timeField.nullable().default(null),
      note: z.string().trim().max(120).nullable().default(null),
    }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const updated = await db
        .update(schema.reminders)
        .set({
          title: args.title,
          date: args.date,
          time: args.time,
          note: args.note || null,
        })
        .where(eq(schema.reminders.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: updated.length > 0 };
    },
  }),

  deleteReminder: defineAction({
    description: "刪除一筆提醒。",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const deleted = await db
        .delete(schema.reminders)
        .where(eq(schema.reminders.id, args.id))
        .returning();
      ctx.invalidateQueries();
      return { ok: deleted.length > 0 };
    },
  }),

  seedInitialEvents: defineAction({
    description: "首次開啟時放入 SEED_EVENTS 設定的起始行程（只會放入一次）。",
    request: z.object({}),
    response: z.object({ inserted: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db.select().from(schema.events);
      const have = new Set(existing.map((row) => row.seedKey).filter(Boolean));
      const missing = SEED_EVENTS.filter((event) => !have.has(event.seedKey));
      // Only seed into a brand-new calendar; never refill one in use.
      if (existing.length > 0 || missing.length === 0) {
        return { inserted: 0 };
      }
      await db.insert(schema.events).values(missing);
      ctx.invalidateQueries();
      return { inserted: missing.length };
    },
  }),
} satisfies ActionsModule;
