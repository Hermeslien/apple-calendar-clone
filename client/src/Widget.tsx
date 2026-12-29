// Home-screen widget, modeled on the iOS Calendar month widget: a white
// square with the month in red, today's lunar date beside it, the whole
// month as a grid, weekends dimmed, and today in a solid red circle.
// Days carrying an event, To Do, countdown, or reminder get a short red
// underline, like the system widget marks busy days. The date is read
// fresh on every render (and re-read every half minute while open), so
// the grid rolls over by itself at midnight; the host also refreshes
// the widget every 15 minutes (see space.json).
// Rendered by main.tsx when the host opens the page with `#hatch_view=widget`.
// No controls: tapping the widget opens the Space, where everything is edited.

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { dayInfo } from "./lunar";
import { WidgetFrame, useWidgetSize } from "./widget-kit";

type CalEvent = ApiResponse<typeof api, "listEvents">["events"][number];

const WEEK_LETTERS = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_SHORT = ["日", "一", "二", "三", "四", "五", "六"];

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function parseKey(key: string): Date {
  return new Date(`${key}T00:00:00`);
}
function addDays(d: Date, n: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + n);
  return next;
}
function daysUntil(key: string, todayKey: string): number {
  return Math.round((parseKey(key).getTime() - parseKey(todayKey).getTime()) / 86_400_000);
}
function relativeDay(key: string, todayKey: string): string {
  const diff = daysUntil(key, todayKey);
  if (diff === 0) return "今天";
  if (diff === 1) return "明天";
  if (diff > 1) return `${diff} 天後`;
  return `${-diff} 天前`;
}

// Lunar date in the form the system widget shows: 冬月廿一, 正月初一,
// 閏六月初一. Computed from the built-in table in lunar.ts, never from
// the platform's Intl Chinese calendar (unusable on the user's iPhone).
function lunarLabel(date: Date): string | null {
  return dayInfo(date)?.lunarFull ?? null;
}

interface Upcoming {
  key: string;
  title: string;
  date: string;
  time: string | null;
  color: string;
}

export function Widget() {
  return (
    <WidgetFrame surface>
      <WidgetBody />
    </WidgetFrame>
  );
}

function WidgetBody() {
  const size = useWidgetSize();
  // Re-read the clock so an open widget rolls to the new day at midnight.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const today = now;
  const todayKey = toKey(today);
  const nowTime = `${pad(today.getHours())}:${pad(today.getMinutes())}`;

  const eventsQuery = useQuery({ queryKey: ["events"], queryFn: () => api.listEvents({}) });
  const extrasQuery = useQuery({ queryKey: ["extras"], queryFn: () => api.listExtras({}) });
  const events = eventsQuery.data?.events ?? [];
  const todos = extrasQuery.data?.todos ?? [];
  const countdowns = extrasQuery.data?.countdowns ?? [];
  const reminders = extrasQuery.data?.reminders ?? [];
  const loading = eventsQuery.isLoading || extrasQuery.isLoading;
  const failed = eventsQuery.isError && extrasQuery.isError;

  // Days that carry something get the red underline. Daily repeats are
  // left out: underlining every day would say nothing.
  const marked = new Set<string>();
  for (const e of events) if (e.repeat === "none") marked.add(e.date);
  for (const t of todos) if (!t.done && t.dueDate) marked.add(t.dueDate);
  for (const c of countdowns) marked.add(c.targetDate);
  for (const r of reminders) if (!r.done) marked.add(r.date);

  // Everything coming up, soonest first: events (daily repeats roll to
  // their next occurrence), open reminders, countdown targets.
  const upcoming: Upcoming[] = [
    ...events.flatMap((e: CalEvent): Upcoming[] => {
      if (e.repeat === "daily") {
        const date = e.time === null || e.time >= nowTime ? todayKey : toKey(addDays(today, 1));
        return [{ key: `event-${e.id}`, title: e.title, date, time: e.time, color: "var(--accent-bright)" }];
      }
      return e.date >= todayKey
        ? [{ key: `event-${e.id}`, title: e.title, date: e.date, time: e.time, color: "var(--accent-bright)" }]
        : [];
    }),
    ...reminders
      .filter((r) => !r.done && r.date >= todayKey)
      .map((r): Upcoming => ({
        key: `reminder-${r.id}`,
        title: r.title,
        date: r.date,
        time: r.time,
        color: "var(--reminder-bright)",
      })),
    ...countdowns
      .filter((c) => c.targetDate >= todayKey)
      .map((c): Upcoming => ({
        key: `countdown-${c.id}`,
        title: c.title,
        date: c.targetDate,
        time: null,
        color: "var(--countdown-bright)",
      })),
  ].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    if (a.time === b.time) return a.title.localeCompare(b.title);
    if (a.time === null) return -1;
    if (b.time === null) return 1;
    return a.time < b.time ? -1 : 1;
  });

  const monthGrid = (scale: MonthScale) => (
    <MonthGrid today={today} todayKey={todayKey} marked={marked} scale={scale} />
  );

  // Square sizes are the month grid alone, exactly like the system
  // widget: half the home screen wide, the whole month inside.
  if (size === "small" || size === "watch") {
    return <div className="h-full min-h-0">{monthGrid("square")}</div>;
  }
  if (size === "watch_round") {
    return <div className="h-full min-h-0">{monthGrid("round")}</div>;
  }

  const upcomingList = (count: number, wrapTitle: boolean) => (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-[var(--dim)]">接下來</p>
      {loading ? (
        <p className="mt-2 text-sm font-medium text-[var(--dim)]">載入中…</p>
      ) : failed ? (
        <p className="mt-2 text-sm font-medium text-[var(--dim)]">暫時讀不到行程，點開日曆看看</p>
      ) : upcoming.length === 0 ? (
        <p className="mt-2 text-sm font-medium text-[var(--dim)]">接下來沒有行程</p>
      ) : (
        <ul className="mt-0.5">
          {upcoming.slice(0, count).map((item, i) => (
            <li
              key={item.key}
              className={`flex items-start gap-2.5 py-1 ${i > 0 ? "hairline-t" : ""}`}
            >
              <span
                className="mt-[7px] h-2 w-2 shrink-0 rounded-full"
                style={{ background: item.color }}
              />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm leading-[1.15] font-medium text-[var(--text)] ${wrapTitle ? "line-clamp-2" : "truncate"}`}>
                  {item.title}
                </span>
                <span className="block text-xs leading-[1.15] font-medium text-[var(--dim)] tabular-nums">
                  {relativeDay(item.date, todayKey)}
                  {item.time
                    ? ` · ${item.time}`
                    : daysUntil(item.date, todayKey) > 1
                      ? ` · ${parseKey(item.date).getMonth() + 1}/${parseKey(item.date).getDate()}（週${WEEKDAY_SHORT[parseKey(item.date).getDay()] ?? ""}）`
                      : ""}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (size === "medium") {
    // Wide and short: the square month grid on the left at the same
    // height as the square widget, what's next on the right.
    return (
      <div className="flex h-full min-h-0 gap-4">
        <div className="min-h-0 w-[46%] shrink-0">{monthGrid("square")}</div>
        <div className="flex min-w-0 flex-1 flex-col justify-center pr-2">{upcomingList(2, true)}</div>
      </div>
    );
  }

  // Large: the month grid larger on top, what's next underneath.
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-[2.7]">{monthGrid("large")}</div>
      <div className="hairline-t mt-2 min-h-0 flex-[2.3] px-3 pt-2">{upcomingList(3, false)}</div>
    </div>
  );
}

type MonthScale = "square" | "large" | "round";

const SCALE: Record<
  MonthScale,
  { header: number; weekday: number; date: number; circleMax: number; padX: string }
> = {
  // The square widget from the screenshot: ~168px box, header inset
  // about 20px from the edge once the frame margin is counted.
  square: { header: 15, weekday: 11.5, date: 13, circleMax: 22, padX: "px-2" },
  large: { header: 20, weekday: 13, date: 17.5, circleMax: 32, padX: "px-3" },
  round: { header: 13, weekday: 11, date: 11.5, circleMax: 18, padX: "px-0" },
};

function MonthGrid({
  today,
  todayKey,
  marked,
  scale,
}: {
  today: Date;
  todayKey: string;
  marked: Set<string>;
  scale: MonthScale;
}) {
  const s = SCALE[scale];
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  const rows = cellCount / 7;
  const lunar = lunarLabel(today);
  // Weekends sit back in grey, as in the system widget.
  const weekendColor = "color-mix(in srgb, var(--faint) 55%, var(--dim))";

  return (
    <div
      className={`flex h-full min-h-0 flex-col ${s.padX}`}
      role="img"
      aria-label={`${year} 年 ${month + 1} 月 ${today.getDate()} 日${lunar ? `，農曆${lunar}` : ""}`}
    >
      <p
        className="flex items-baseline gap-1.5 leading-tight whitespace-nowrap"
        style={{ fontSize: s.header }}
      >
        <span className="font-semibold text-[var(--accent)]">{month + 1}月</span>
        {lunar ? (
          <>
            <span
              className="h-[0.95em] w-px shrink-0 self-center bg-[var(--faint)]"
              aria-hidden="true"
            />
            <span className="font-medium text-[var(--dim)]">{lunar}</span>
          </>
        ) : null}
      </p>

      <div className="mt-1 grid grid-cols-7" aria-hidden="true">
        {WEEK_LETTERS.map((letter, i) => (
          <span
            key={letter}
            className="text-center leading-snug font-medium"
            style={{
              fontSize: s.weekday,
              color: i === 0 || i === 6 ? weekendColor : "var(--text)",
            }}
          >
            {letter}
          </span>
        ))}
      </div>

      <div
        className="grid min-h-0 flex-1 grid-cols-7"
        style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {Array.from({ length: cellCount }, (_, i) => {
          const day = i - firstWeekday + 1;
          if (day < 1 || day > daysInMonth) return <span key={i} />;
          const key = `${year}-${pad(month + 1)}-${pad(day)}`;
          const isToday = key === todayKey;
          const isWeekend = i % 7 === 0 || i % 7 === 6;
          return (
            <span key={i} className="relative flex items-center justify-center">
              <span
                className="flex aspect-square h-full items-center justify-center rounded-full leading-none tabular-nums"
                style={{
                  maxHeight: s.circleMax,
                  fontSize: s.date,
                  fontWeight: isToday || !isWeekend ? 600 : 500,
                  color: isToday
                    ? "#ffffff"
                    : isWeekend
                      ? weekendColor
                      : "var(--text)",
                  background: isToday ? "var(--accent-bright)" : undefined,
                }}
              >
                {day}
              </span>
              {marked.has(key) && !isToday ? (
                <span
                  className="absolute bottom-0 h-[2px] w-3 rounded-full"
                  style={{ background: "var(--accent-bright)" }}
                />
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}
