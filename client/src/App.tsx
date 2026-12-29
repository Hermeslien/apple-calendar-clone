import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "@hatch/space-sdk/client";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { api, type ApiResponse } from "./api";
import { dayInfo, dayInfoLine } from "./lunar";

const FIELDS = actionFields<typeof Actions>();

type CalEvent = ApiResponse<typeof api, "listEvents">["events"][number];
type Todo = ApiResponse<typeof api, "listExtras">["todos"][number];
type Countdown = ApiResponse<typeof api, "listExtras">["countdowns"][number];
type Reminder = ApiResponse<typeof api, "listExtras">["reminders"][number];
type View = "day" | "week" | "month" | "year";
type Tab = "calendar" | "todo" | "countdown" | "reminder";
type ExtraTab = Exclude<Tab, "calendar">;

const WEEKDAY_LETTERS = ["日", "一", "二", "三", "四", "五", "六"];
const WEEKDAY_ZH = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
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
function addMonthsClamped(d: Date, n: number): Date {
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return target;
}
/** Sunday of the week containing d (Apple Calendar, zh-Hant). */
function weekStart(d: Date): Date {
  return addDays(d, -d.getDay());
}
function daysUntil(key: string, todayKey: string): number {
  return Math.round((parseKey(key).getTime() - parseKey(todayKey).getTime()) / 86_400_000);
}
function formatDateZh(key: string): string {
  const d = parseKey(key);
  return `${d.getMonth() + 1}月${d.getDate()}日（週${WEEKDAY_SHORT[d.getDay()] ?? ""}）`;
}
function relativeDayLabel(key: string, todayKey: string): string {
  const diff = daysUntil(key, todayKey);
  if (diff === 0) return "今天";
  if (diff === 1) return "明天";
  if (diff === -1) return "昨天";
  if (diff > 1) return `還有 ${diff} 天`;
  return `已過 ${-diff} 天`;
}
function eventsOn(events: CalEvent[], key: string): CalEvent[] {
  return events
    .filter((e) => e.repeat === "daily" || e.date === key)
    .sort((a, b) => {
      if (a.time === b.time) return a.id - b.id;
      if (a.time === null) return -1;
      if (b.time === null) return 1;
      return a.time < b.time ? -1 : 1;
    });
}

/* SF Symbols–style icons: thin rounded strokes. */
function IconPlus({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M12 4.5v15M4.5 12h15" />
    </svg>
  );
}
function IconChevron({ dir, className = "h-5 w-5" }: { dir: "left" | "right"; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={dir === "left" ? "M14.8 4.8 7.6 12l7.2 7.2" : "m9.2 4.8 7.2 7.2-7.2 7.2"} />
    </svg>
  );
}
function IconSearch({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="10.8" cy="10.8" r="6.8" />
      <path d="m16 16 4.6 4.6" />
    </svg>
  );
}
function IconCheck({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="m4.5 12.8 5 5 10-11.3" />
    </svg>
  );
}
function IconBell({ className = "h-[26px] w-[26px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M6.2 16.2v-4.9a5.8 5.8 0 0 1 11.6 0v4.9l1.4 2.8H4.8l1.4-2.8ZM10.1 21a2.1 2.1 0 0 0 3.8 0" />
    </svg>
  );
}
function IconList({ className = "h-[26px] w-[26px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M9.5 6h10M9.5 12h10M9.5 18h10" />
      <circle cx="5" cy="6" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="5" cy="12" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="5" cy="18" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IconCountdown({ className = "h-[26px] w-[26px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M5.5 4.5h13M7 4.5v3.2c0 2.6 1.7 3.9 3.4 5.1a7.4 7.4 0 0 1-3.4 6.7M17 4.5v3.2c0 2.6-1.7 3.9-3.4 5.1a7.4 7.4 0 0 0 3.4 6.7M5.5 19.5h13" />
    </svg>
  );
}
function IconInfo({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.2" />
      <circle cx="12" cy="7.8" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}
function IconRepeat({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M20 12a8 8 0 0 1-13.9 5.3M4 12a8 8 0 0 1 13.9-5.3M18.2 2.8v4h-4M5.8 21.2v-4h4" />
    </svg>
  );
}

interface EventSheetState {
  event: CalEvent | null;
  date: string;
  time: string;
}
interface ExtraSheetState {
  kind: ExtraTab;
  todo: Todo | null;
  countdown: Countdown | null;
  reminder: Reminder | null;
}

// Today's date key, kept live: rolls over at local midnight while the page
// stays open, and re-checks whenever the page returns to the foreground
// (timers are suspended while backgrounded, e.g. overnight on iOS).
function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState(() => toKey(new Date()));
  useEffect(() => {
    let timer: number | undefined;
    const refresh = () =>
      setTodayKey((prev) => {
        const next = toKey(new Date());
        return next === prev ? prev : next;
      });
    const scheduleMidnight = () => {
      const now = new Date();
      const midnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1,
      );
      timer = window.setTimeout(
        () => {
          refresh();
          scheduleMidnight();
        },
        Math.max(1000, midnight.getTime() - now.getTime()),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    scheduleMidnight();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);
  return todayKey;
}

export function App() {
  const queryClient = useQueryClient();
  const todayKey = useTodayKey();
  const today = parseKey(todayKey);
  const [tab, setTab] = useState<Tab>("calendar");
  const [view, setView] = useState<View>("month");
  const [selectedKey, setSelectedKey] = useState(todayKey);

  // When the date rolls over, follow it if the user was viewing "today";
  // a deliberately chosen other date stays put.
  const prevTodayRef = useRef(todayKey);
  useEffect(() => {
    const prev = prevTodayRef.current;
    if (prev === todayKey) return;
    prevTodayRef.current = todayKey;
    setSelectedKey((sel) => (sel === prev ? todayKey : sel));
  }, [todayKey]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [eventSheet, setEventSheet] = useState<EventSheetState | null>(null);
  const [extraSheet, setExtraSheet] = useState<ExtraSheetState | null>(null);
  const [notice, setNotice] = useState("");
  const timelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

  const eventsQuery = useQuery({ queryKey: ["events"], queryFn: () => api.listEvents({}) });
  const events = useMemo(() => eventsQuery.data?.events ?? [], [eventsQuery.data]);
  const extrasQuery = useQuery({ queryKey: ["extras"], queryFn: () => api.listExtras({}) });
  const todos = useMemo(() => extrasQuery.data?.todos ?? [], [extrasQuery.data]);
  const countdowns = useMemo(() => extrasQuery.data?.countdowns ?? [], [extrasQuery.data]);
  const reminders = useMemo(() => extrasQuery.data?.reminders ?? [], [extrasQuery.data]);

  const invalidateExtras = () => queryClient.invalidateQueries({ queryKey: ["extras"] });
  const toggleTodoMutation = useMutation({
    mutationFn: (todo: Todo) => api.toggleTodo({ id: todo.id, done: !todo.done }),
    onError: () => setNotice("更新失敗，請再試一次"),
    onSettled: invalidateExtras,
  });
  const toggleReminderMutation = useMutation({
    mutationFn: (reminder: Reminder) => api.toggleReminder({ id: reminder.id, done: !reminder.done }),
    onError: () => setNotice("更新失敗，請再試一次"),
    onSettled: invalidateExtras,
  });

  const selected = parseKey(selectedKey);
  const isToday = selectedKey === todayKey;

  const move = (dir: 1 | -1) => {
    const next =
      view === "day"
        ? addDays(selected, dir)
        : view === "week"
          ? addDays(selected, dir * 7)
          : view === "month"
            ? addMonthsClamped(selected, dir)
            : addMonthsClamped(selected, dir * 12);
    setSelectedKey(toKey(next));
  };
  const goToday = () => setSelectedKey(todayKey);
  const openNewEvent = (date = selectedKey, time = "") =>
    setEventSheet({ event: null, date, time });
  const openExtra = (kind: ExtraTab, item?: Todo | Countdown | Reminder) =>
    setExtraSheet({
      kind,
      todo: kind === "todo" ? ((item as Todo) ?? null) : null,
      countdown: kind === "countdown" ? ((item as Countdown) ?? null) : null,
      reminder: kind === "reminder" ? ((item as Reminder) ?? null) : null,
    });

  // Scroll the day timeline to the current hour (or 8:00) when entering it.
  useEffect(() => {
    if (tab !== "calendar" || view !== "day") return;
    const el = timelineRef.current;
    if (!el) return;
    const hour = isToday ? Math.max(0, new Date().getHours() - 1) : 7;
    const target = el.offsetTop + hour * 48 - 120;
    window.scrollTo({ top: Math.max(0, target) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, tab]);

  const hasItems = (key: string): boolean =>
    eventsOn(events, key).length > 0 ||
    todos.some((t) => !t.done && t.dueDate === key) ||
    countdowns.some((c) => c.targetDate === key) ||
    reminders.some((r) => !r.done && r.date === key);

  const sortedTodos = useMemo(
    () =>
      [...todos].sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.dueDate === b.dueDate) return a.id - b.id;
        if (a.dueDate === null) return 1;
        if (b.dueDate === null) return -1;
        return a.dueDate < b.dueDate ? -1 : 1;
      }),
    [todos],
  );
  const sortedReminders = useMemo(
    () =>
      [...reminders].sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        if (a.time === b.time) return a.id - b.id;
        if (a.time === null) return -1;
        if (b.time === null) return 1;
        return a.time < b.time ? -1 : 1;
      }),
    [reminders],
  );
  const countdownItems = useMemo(() => {
    const custom = countdowns.map((c) => ({
      key: `countdown-${c.id}`,
      countdown: c as Countdown | null,
      event: null as CalEvent | null,
      title: c.title,
      date: c.targetDate,
      note: c.note,
    }));
    const fromEvents = events
      .filter((e) => e.repeat === "none" && e.date >= todayKey)
      .map((e) => ({
        key: `event-${e.id}`,
        countdown: null as Countdown | null,
        event: e as CalEvent | null,
        title: e.title,
        date: e.date,
        note: e.location,
      }));
    return [...custom, ...fromEvents].sort((a, b) =>
      a.date === b.date ? a.title.localeCompare(b.title) : a.date < b.date ? -1 : 1,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdowns, events]);

  const openTodoCount = todos.filter((t) => !t.done).length;
  const openReminderCount = reminders.filter((r) => !r.done).length;

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return events
      .filter(
        (e) =>
          e.title.toLowerCase().includes(q) || (e.location ?? "").toLowerCase().includes(q),
      )
      .sort((a, b) => (a.date === b.date ? a.id - b.id : a.date < b.date ? -1 : 1));
  }, [events, query]);

  const largeTitle =
    view === "year"
      ? `${selected.getFullYear()}年`
      : view === "day"
        ? `${selected.getMonth() + 1}月${selected.getDate()}日`
        : `${selected.getMonth() + 1}月`;
  const selectedDayInfo = dayInfoLine(selected);
  const subtitle =
    view === "day"
      ? `${WEEKDAY_ZH[selected.getDay()]}${selectedDayInfo ? ` · ${selectedDayInfo}` : ""}`
      : view === "week"
        ? (() => {
            const start = weekStart(selected);
            const end = addDays(start, 6);
            return `${start.getMonth() + 1}月${start.getDate()}日 – ${end.getMonth() + 1}月${end.getDate()}日`;
          })()
        : null;
  const moveLabel =
    view === "day" ? "天" : view === "week" ? "週" : view === "month" ? "個月" : "年";

  return (
    <div className="min-h-dvh-safe bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <div className="mx-auto w-full max-w-xl">
        {tab === "calendar" ? (
          <>
            {/* Navigation bar */}
            <header className="sticky top-0 z-20 bg-[var(--navbar-bg)] backdrop-blur-xl">
              {searchOpen ? (
                <div className="flex items-center gap-3 px-4 pt-2 pb-2">
                  <label className="flex min-w-0 flex-1 items-center gap-1.5 rounded-[10px] bg-[var(--search-bg)] px-2.5 py-[7px] text-[var(--dim)]">
                    <IconSearch className="h-[18px] w-[18px] shrink-0" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="搜尋"
                      aria-label="搜尋行程"
                      autoFocus
                      className="min-w-0 flex-1 bg-transparent text-[17px] text-[var(--text)] outline-none placeholder:text-[var(--dim)]"
                    />
                    {query && (
                      <button
                        type="button"
                        aria-label="清除搜尋"
                        onClick={() => setQuery("")}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--faint)] text-[11px] font-bold text-white"
                      >
                        ✕
                      </button>
                    )}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      setQuery("");
                    }}
                    className="shrink-0 text-[17px] text-[var(--accent)]"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <>
                  <div className="relative flex h-11 items-center justify-between px-2">
                    {view === "year" ? (
                      <button
                        type="button"
                        onClick={goToday}
                        className="px-2 text-[17px] text-[var(--accent)]"
                      >
                        今天
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setView("year")}
                        aria-label={`回到 ${selected.getFullYear()} 年檢視`}
                        className="flex items-center gap-0.5 px-1 text-[17px] text-[var(--accent)]"
                      >
                        <IconChevron dir="left" className="h-[22px] w-[22px]" />
                        {selected.getFullYear()}年
                      </button>
                    )}
                    <div className="flex items-center">
                      <button
                        type="button"
                        aria-label="搜尋行程"
                        onClick={() => setSearchOpen(true)}
                        className="flex h-11 w-11 items-center justify-center text-[var(--accent)]"
                      >
                        <IconSearch />
                      </button>
                      <button
                        type="button"
                        aria-label="新增行程"
                        onClick={() => openNewEvent()}
                        className="flex h-11 w-11 items-center justify-center text-[var(--accent)]"
                      >
                        <IconPlus />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-end justify-between px-4 pt-1 pb-2">
                    <div>
                      <h1 className="text-[34px] leading-[1.1] font-bold tracking-tight">
                        {largeTitle}
                      </h1>
                      {subtitle && (
                        <p
                          className={`text-[15px] font-medium ${
                            view === "day" && isToday
                              ? "text-[var(--accent)]"
                              : "text-[var(--dim)]"
                          }`}
                        >
                          {subtitle}
                          {view === "day" && isToday ? " · 今天" : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center pb-1">
                      {!isToday && view !== "year" && (
                        <button
                          type="button"
                          onClick={goToday}
                          className="px-2 text-[17px] text-[var(--accent)]"
                        >
                          今天
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`上${moveLabel}`}
                        onClick={() => move(-1)}
                        className="flex h-10 w-9 items-center justify-center text-[var(--accent)]"
                      >
                        <IconChevron dir="left" />
                      </button>
                      <button
                        type="button"
                        aria-label={`下${moveLabel}`}
                        onClick={() => move(1)}
                        className="flex h-10 w-9 items-center justify-center text-[var(--accent)]"
                      >
                        <IconChevron dir="right" />
                      </button>
                    </div>
                  </div>
                  <div className="px-4 pb-3">
                    <div className="ios-segmented flex" role="tablist" aria-label="檢視方式">
                      {(
                        [
                          ["day", "日"],
                          ["week", "週"],
                          ["month", "月"],
                          ["year", "年"],
                        ] as [View, string][]
                      ).map(([v, label]) => (
                        <button
                          key={v}
                          type="button"
                          role="tab"
                          aria-selected={view === v}
                          onClick={() => setView(v)}
                          className={`flex-1 rounded-[7px] py-[5px] text-[13px] font-medium ${
                            view === v
                              ? "ios-segmented-thumb font-semibold text-[var(--text)]"
                              : "text-[var(--text)]"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </header>

            <main className="pb-32">
              {searchOpen ? (
                <SearchResults
                  query={query}
                  results={searchResults}
                  todayKey={todayKey}
                  onPick={(event) => {
                    setSearchOpen(false);
                    setQuery("");
                    setSelectedKey(event.date);
                    setEventSheet({ event, date: event.date, time: event.time ?? "" });
                  }}
                />
              ) : eventsQuery.isPending ? (
                <p className="px-4 py-16 text-center text-[15px] text-[var(--dim)]">載入中…</p>
              ) : eventsQuery.isError ? (
                <div className="px-4 py-16 text-center">
                  <p className="text-[17px] font-semibold">無法載入行程</p>
                  <button
                    type="button"
                    onClick={() => eventsQuery.refetch()}
                    className="mt-2 text-[17px] text-[var(--accent)]"
                  >
                    重新載入
                  </button>
                </div>
              ) : view === "year" ? (
                <YearView
                  year={selected.getFullYear()}
                  todayKey={todayKey}
                  onPickMonth={(month) => {
                    const isCurrent =
                      selected.getFullYear() === today.getFullYear() &&
                      month === today.getMonth();
                    setSelectedKey(
                      isCurrent
                        ? todayKey
                        : toKey(new Date(selected.getFullYear(), month, 1)),
                    );
                    setView("month");
                  }}
                />
              ) : view === "month" ? (
                <MonthView
                  selected={selected}
                  selectedKey={selectedKey}
                  todayKey={todayKey}
                  hasItems={hasItems}
                  onPick={setSelectedKey}
                  daySection={
                    <DaySection
                      dateKey={selectedKey}
                      todayKey={todayKey}
                      events={eventsOn(events, selectedKey)}
                      todos={todos.filter((t) => !t.done && t.dueDate === selectedKey)}
                      reminders={reminders.filter((r) => !r.done && r.date === selectedKey)}
                      countdowns={countdowns.filter((c) => c.targetDate === selectedKey)}
                      onEvent={(event) =>
                        setEventSheet({ event, date: selectedKey, time: event.time ?? "" })
                      }
                      onAdd={() => openNewEvent(selectedKey)}
                      onTab={setTab}
                    />
                  }
                />
              ) : view === "week" ? (
                <WeekView
                  selected={selected}
                  todayKey={todayKey}
                  events={events}
                  onPickDay={(key) => {
                    setSelectedKey(key);
                    setView("day");
                  }}
                  onEvent={(event, dateKey) =>
                    setEventSheet({ event, date: dateKey, time: event.time ?? "" })
                  }
                />
              ) : (
                <DayView
                  selected={selected}
                  selectedKey={selectedKey}
                  todayKey={todayKey}
                  events={eventsOn(events, selectedKey)}
                  timelineRef={timelineRef}
                  onPick={setSelectedKey}
                  onEvent={(event) =>
                    setEventSheet({ event, date: selectedKey, time: event.time ?? "" })
                  }
                  onAddAt={(time) => openNewEvent(selectedKey, time)}
                />
              )}
            </main>
          </>
        ) : (
          <ExtrasTab
            tab={tab}
            todayKey={todayKey}
            sortedTodos={sortedTodos}
            sortedReminders={sortedReminders}
            countdownItems={countdownItems}
            openTodoCount={openTodoCount}
            openReminderCount={openReminderCount}
            loading={extrasQuery.isPending}
            failed={extrasQuery.isError}
            onRetry={() => extrasQuery.refetch()}
            onToggleTodo={(todo) => toggleTodoMutation.mutate(todo)}
            onToggleReminder={(reminder) => toggleReminderMutation.mutate(reminder)}
            onOpen={openExtra}
            onOpenEvent={(event) =>
              setEventSheet({ event, date: event.date, time: event.time ?? "" })
            }
          />
        )}
      </div>

      {/* Tab bar */}
      <nav
        aria-label="主要分頁"
        className="hairline-t fixed inset-x-0 bottom-0 z-20 bg-[var(--tabbar-bg)] pb-safe backdrop-blur-xl"
      >
        <div className="mx-auto grid max-w-xl grid-cols-4 px-2">
          {(
            [
              ["calendar", "行事曆", "var(--accent)"],
              ["todo", "待辦事項", "var(--todo)"],
              ["countdown", "倒數", "var(--countdown)"],
              ["reminder", "提醒", "var(--reminder)"],
            ] as [Tab, string, string][]
          ).map(([t, label, color]) => {
            const badge =
              t === "todo" ? openTodoCount : t === "reminder" ? openReminderCount : 0;
            const todayIsHoliday =
              today.getDay() === 0 ||
              today.getDay() === 6 ||
              (dayInfo(today)?.isHoliday ?? false);
            return (
              <button
                key={t}
                type="button"
                aria-label={
                  t === "calendar"
                    ? `${label}，今天${WEEKDAY_ZH[today.getDay()]}${today.getDate()}日`
                    : badge > 0
                      ? `${label}，${badge} 項未完成`
                      : label
                }
                aria-pressed={tab === t}
                onClick={() => setTab(t)}
                className="flex flex-col items-center justify-end gap-[1px] pt-1.5 pb-1"
                style={{ color: tab === t ? color : "var(--faint)" }}
              >
                <span className="relative">
                  {t === "calendar" ? (
                    <span
                      aria-hidden="true"
                      className="flex h-[38px] w-[38px] flex-col items-center justify-center rounded-full border bg-[var(--surface)]"
                      style={{
                        borderColor: "var(--border)",
                        color: todayIsHoliday ? "var(--accent)" : "var(--text)",
                      }}
                    >
                      <span className="text-[9px] leading-[10px] font-medium">
                        週{WEEKDAY_LETTERS[today.getDay()]}
                      </span>
                      <span className="text-[15px] leading-[16px] font-bold tabular-nums">
                        {today.getDate()}
                      </span>
                    </span>
                  ) : t === "todo" ? (
                    <IconList />
                  ) : t === "countdown" ? (
                    <IconCountdown />
                  ) : (
                    <IconBell />
                  )}
                  {badge > 0 && (
                    <span className="absolute -top-1 -right-3 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--accent-bright)] px-1 text-[11px] font-semibold text-white tabular-nums">
                      {badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-tight font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {notice && (
        <p
          role="status"
          className="ios-fade fixed bottom-28 left-1/2 z-40 -translate-x-1/2 rounded-full bg-black/80 px-4 py-2 text-sm font-medium whitespace-nowrap text-white dark:bg-white/90 dark:text-black"
        >
          {notice}
        </p>
      )}

      {eventSheet && (
        <EventSheet
          key={eventSheet.event?.id ?? `new-${eventSheet.date}-${eventSheet.time}`}
          state={eventSheet}
          onClose={() => setEventSheet(null)}
          onSaved={(dateKey, isNew) => {
            setEventSheet(null);
            setSelectedKey(dateKey);
            setNotice(isNew ? "行程已新增" : "行程已更新");
          }}
          onDeleted={() => {
            setEventSheet(null);
            setNotice("行程已刪除");
          }}
        />
      )}
      {extraSheet && (
        <ExtraSheet
          key={`${extraSheet.kind}-${extraSheet.todo?.id ?? extraSheet.countdown?.id ?? extraSheet.reminder?.id ?? "new"}`}
          state={extraSheet}
          initialDate={selectedKey}
          onClose={() => setExtraSheet(null)}
          onSaved={(isNew) => {
            setExtraSheet(null);
            setNotice(
              extraSheet.kind === "todo"
                ? isNew
                  ? "待辦事項已新增"
                  : "待辦事項已更新"
                : extraSheet.kind === "countdown"
                  ? isNew
                    ? "倒數已新增"
                    : "倒數已更新"
                  : isNew
                    ? "提醒已新增"
                    : "提醒已更新",
            );
          }}
          onDeleted={() => {
            setExtraSheet(null);
            setNotice("已刪除");
          }}
        />
      )}
    </div>
  );
}

/* ---------- Calendar views ---------- */

/**
 * Lunar label under a date, Apple Calendar style: the lunar day
 * (廿一, 初二…), or the lunar month name with a red underline on 初一.
 * 12px so it stays clearly readable in the grid.
 */
function LunarCellLabel({
  date,
  color = "var(--text)",
  fontSize = 12,
}: {
  date: Date;
  color?: string;
  fontSize?: number;
}) {
  const info = dayInfo(date);
  return (
    <span
      aria-hidden="true"
      className="leading-[15px] whitespace-nowrap"
      style={{
        color,
        fontSize,
        borderBottom:
          info?.isLunarMonthStart && color !== "#ffffff"
            ? "1.5px solid var(--accent-bright)"
            : "1.5px solid transparent",
        paddingBottom: 1,
      }}
    >
      {info?.cellLabel ?? ""}
    </span>
  );
}

/** Light-blue capsule for a festival / solar term, as in Apple Calendar. */
function SpecialChip({ name, onPick }: { name: string; onPick: () => void }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-label={name}
      className="flex items-center gap-1 rounded-full py-[1px] pr-2.5 pl-[3px] text-[13px] leading-[17px] font-medium whitespace-nowrap"
      style={{ background: "var(--chip-bg)", color: "var(--chip-text)" }}
    >
      <span
        aria-hidden="true"
        className="flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full text-white"
        style={{ background: "var(--chip-star)" }}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-[10px] w-[10px]">
          <path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5l-5.9 3.1 1.2-6.5L2.5 9.5l6.6-.9z" />
        </svg>
      </span>
      {name}
    </button>
  );
}

function DateCircle({
  date,
  isToday,
  isSelected,
  dimmed,
  size = 36,
  fontSize = 20,
}: {
  date: Date;
  isToday: boolean;
  isSelected: boolean;
  dimmed?: boolean;
  size?: number;
  fontSize?: number;
}) {
  return (
    <span
      className="flex items-center justify-center rounded-full tabular-nums"
      style={{
        width: size,
        height: size,
        fontSize,
        fontWeight: isToday || isSelected ? 600 : 400,
        background: isToday
          ? "var(--accent-bright)"
          : isSelected
            ? "var(--selected-day)"
            : "transparent",
        color: isToday
          ? "#ffffff"
          : dimmed
            ? "var(--faint)"
            : "var(--text)",
      }}
    >
      {date.getDate()}
    </span>
  );
}

function MonthView({
  selected,
  selectedKey,
  todayKey,
  hasItems,
  onPick,
  daySection,
}: {
  selected: Date;
  selectedKey: string;
  todayKey: string;
  hasItems: (key: string) => boolean;
  onPick: (key: string) => void;
  daySection: ReactNode;
}) {
  const first = new Date(selected.getFullYear(), selected.getMonth(), 1);
  const start = weekStart(first);
  const daysInMonth = new Date(selected.getFullYear(), selected.getMonth() + 1, 0).getDate();
  const rows = Math.ceil((first.getDay() + daysInMonth) / 7);
  const weeks = Array.from({ length: rows }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
  );

  return (
    <div>
      <div className="hairline-b grid grid-cols-7 px-2">
        {WEEKDAY_LETTERS.map((letter, i) => (
          <span
            key={letter}
            className="pb-1 text-center text-[13px] font-medium"
            style={{ color: i === 0 || i === 6 ? "var(--faint)" : "var(--dim)" }}
          >
            {letter}
          </span>
        ))}
      </div>
      {weeks.map((week, w) => {
        const weekSpecials = week.map((date) => dayInfo(date)?.specials ?? []);
        const hasSpecials = weekSpecials.some((list) => list.length > 0);
        return (
          <div key={w} className={w > 0 ? "hairline-t" : ""}>
            <div className="grid grid-cols-7 px-2 pt-1">
              {week.map((date, col) => {
                const key = toKey(date);
                const inMonth = date.getMonth() === selected.getMonth();
                const isToday = key === todayKey;
                const isSelected = key === selectedKey;
                const isWeekend = col === 0 || col === 6;
                const info = dayInfoLine(date);
                const isHoliday = dayInfo(date)?.isHoliday ?? false;
                const dateColor = !inMonth
                  ? "var(--faint)"
                  : isHoliday
                    ? "var(--accent)"
                    : isWeekend
                      ? "var(--dim)"
                      : "var(--text)";
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onPick(key)}
                    aria-label={`${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日${info ? `，${info}` : ""}${isToday ? "，今天" : ""}${hasItems(key) ? "，有安排" : ""}`}
                    aria-pressed={isSelected}
                    className="flex items-start justify-center"
                  >
                    {isToday || isSelected ? (
                      <span
                        className="flex h-[44px] w-[44px] flex-col items-center justify-center rounded-full"
                        style={{
                          background: isToday
                            ? "var(--accent-bright)"
                            : "var(--selected-day)",
                          color: isToday
                            ? "#ffffff"
                            : isHoliday
                              ? "var(--accent)"
                              : "var(--text)",
                        }}
                      >
                        <span className="text-[18px] leading-[20px] font-bold tabular-nums">
                          {date.getDate()}
                        </span>
                        <LunarCellLabel
                          date={date}
                          color={
                            isToday
                              ? "#ffffff"
                              : isHoliday
                                ? "var(--accent)"
                                : "var(--text)"
                          }
                          fontSize={11}
                        />
                      </span>
                    ) : (
                      <span className="flex h-[44px] flex-col items-center justify-center">
                        <span
                          className="text-[19px] leading-[22px] font-semibold tabular-nums"
                          style={{ color: dateColor }}
                        >
                          {date.getDate()}
                        </span>
                        <LunarCellLabel date={date} color={dateColor} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {hasSpecials && (
              <div className="grid grid-cols-7 px-2 pt-0.5 pb-1">
                {week.map((date, col) => (
                  <span
                    key={toKey(date)}
                    className={`flex flex-col gap-1 ${col >= 5 ? "items-end" : "items-start"}`}
                  >
                    {(weekSpecials[col] ?? []).map((name) => (
                      <SpecialChip
                        key={name}
                        name={name}
                        onPick={() => onPick(toKey(date))}
                      />
                    ))}
                  </span>
                ))}
              </div>
            )}
            {!hasSpecials && <div className="pb-1" />}
          </div>
        );
      })}
      <div className="hairline-t">{daySection}</div>
    </div>
  );
}

function EventRow({
  event,
  dateKey,
  onOpen,
  showDate,
}: {
  event: CalEvent;
  dateKey: string;
  onOpen: () => void;
  showDate?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`行程：${event.title}，${formatDateZh(dateKey)}${event.time ? ` ${event.time}` : "，全天"}`}
      className="flex w-full items-stretch gap-3 px-4 py-2.5 text-left active:bg-[var(--secondary-surface)]"
    >
      <span className="w-[52px] shrink-0 pt-[1px] text-right">
        <span className="block text-[13px] font-medium text-[var(--dim)] tabular-nums">
          {event.time ?? "全天"}
        </span>
        {showDate && (
          <span className="block text-[12px] text-[var(--dim)] tabular-nums">
            {parseKey(dateKey).getMonth() + 1}/{parseKey(dateKey).getDate()}
          </span>
        )}
      </span>
      <span aria-hidden="true" className="w-[3.5px] shrink-0 rounded-full bg-[var(--accent-bright)]" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[15px] leading-snug font-semibold">
          <span className="truncate">{event.title}</span>
          {event.repeat === "daily" && (
            <span className="shrink-0 text-[var(--dim)]" aria-label="每天重複">
              <IconRepeat />
            </span>
          )}
        </span>
        {event.location && (
          <span className="mt-[1px] block truncate text-[13px] text-[var(--dim)]">
            {event.location}
          </span>
        )}
      </span>
    </button>
  );
}

function DaySection({
  dateKey,
  todayKey,
  events,
  todos,
  reminders,
  countdowns,
  onEvent,
  onAdd,
  onTab,
}: {
  dateKey: string;
  todayKey: string;
  events: CalEvent[];
  todos: Todo[];
  reminders: Reminder[];
  countdowns: Countdown[];
  onEvent: (event: CalEvent) => void;
  onAdd: () => void;
  onTab: (tab: Tab) => void;
}) {
  const date = parseKey(dateKey);
  const extras: { key: string; title: string; detail: string; color: string; tab: Tab }[] = [
    ...todos.map((t) => ({
      key: `todo-${t.id}`,
      title: t.title,
      detail: "待辦事項到期",
      color: "var(--todo-bright)",
      tab: "todo" as Tab,
    })),
    ...reminders.map((r) => ({
      key: `reminder-${r.id}`,
      title: r.title,
      detail: r.time ? `提醒 · ${r.time}` : "提醒",
      color: "var(--reminder-bright)",
      tab: "reminder" as Tab,
    })),
    ...countdowns.map((c) => ({
      key: `countdown-${c.id}`,
      title: c.title,
      detail: "倒數目標日",
      color: "var(--countdown-bright)",
      tab: "countdown" as Tab,
    })),
  ];
  return (
    <section aria-label={`${date.getMonth() + 1}月${date.getDate()}日的行程`}>
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <h2 className="text-[15px] font-semibold">
          {date.getMonth() + 1}月{date.getDate()}日 {WEEKDAY_ZH[date.getDay()]}
          {dateKey === todayKey && (
            <span className="ml-2 font-medium text-[var(--accent)]">今天</span>
          )}
          {dayInfoLine(date) && (
            <span className="ml-2 text-[13px] font-normal text-[var(--dim)]">
              {dayInfoLine(date)}
            </span>
          )}
        </h2>
        <button
          type="button"
          onClick={onAdd}
          aria-label="新增行程"
          className="flex h-9 w-9 items-center justify-center text-[var(--accent)]"
        >
          <IconPlus className="h-[22px] w-[22px]" />
        </button>
      </div>
      {events.length === 0 && extras.length === 0 ? (
        <p className="py-10 text-center text-[15px] text-[var(--dim)]">無行事曆</p>
      ) : (
        <div className="divide-y-[0.5px] divide-[var(--hairline)]">
          {events.map((event) => (
            <EventRow
              key={event.id}
              event={event}
              dateKey={dateKey}
              onOpen={() => onEvent(event)}
            />
          ))}
          {extras.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onTab(item.tab)}
              aria-label={`${item.detail}：${item.title}`}
              className="flex w-full items-stretch gap-3 px-4 py-2.5 text-left active:bg-[var(--secondary-surface)]"
            >
              <span className="w-[52px] shrink-0 pt-[1px] text-right text-[13px] font-medium text-[var(--dim)]">
                全天
              </span>
              <span
                aria-hidden="true"
                className="w-[3.5px] shrink-0 rounded-full"
                style={{ background: item.color }}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] leading-snug font-semibold">
                  {item.title}
                </span>
                <span className="mt-[1px] block text-[13px] text-[var(--dim)]">
                  {item.detail}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function WeekView({
  selected,
  todayKey,
  events,
  onPickDay,
  onEvent,
}: {
  selected: Date;
  todayKey: string;
  events: CalEvent[];
  onPickDay: (key: string) => void;
  onEvent: (event: CalEvent, dateKey: string) => void;
}) {
  const start = weekStart(selected);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return (
    <div>
      {days.map((date) => {
        const key = toKey(date);
        const dayEvents = eventsOn(events, key);
        const isToday = key === todayKey;
        return (
          <section key={key} aria-label={`${date.getMonth() + 1}月${date.getDate()}日`}>
            <button
              type="button"
              onClick={() => onPickDay(key)}
              aria-label={`查看 ${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAY_ZH[date.getDay()]}${isToday ? "，今天" : ""}`}
              className="hairline-b flex w-full items-center gap-2.5 bg-[var(--secondary-surface)] px-4 py-2 text-left"
            >
              <span
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-[16px] font-semibold tabular-nums"
                style={{
                  background: isToday ? "var(--accent-bright)" : "transparent",
                  color: isToday ? "#ffffff" : "var(--text)",
                }}
              >
                {date.getDate()}
              </span>
              <span
                className={`text-[15px] font-semibold ${isToday ? "text-[var(--accent)]" : ""}`}
              >
                {WEEKDAY_ZH[date.getDay()]}
                {isToday ? " · 今天" : ""}
              </span>
              <span className="ml-auto text-[13px] text-[var(--dim)] tabular-nums">
                {dayInfoLine(date) ?? `${date.getMonth() + 1}月`}
              </span>
            </button>
            {dayEvents.length === 0 ? (
              <p className="px-4 py-2.5 pl-[76px] text-[13px] text-[var(--dim)]">無行事曆</p>
            ) : (
              <div className="divide-y-[0.5px] divide-[var(--hairline)]">
                {dayEvents.map((event) => (
                  <EventRow
                    key={event.id}
                    event={event}
                    dateKey={key}
                    onOpen={() => onEvent(event, key)}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function DayView({
  selected,
  selectedKey,
  todayKey,
  events,
  timelineRef,
  onPick,
  onEvent,
  onAddAt,
}: {
  selected: Date;
  selectedKey: string;
  todayKey: string;
  events: CalEvent[];
  timelineRef: React.RefObject<HTMLDivElement | null>;
  onPick: (key: string) => void;
  onEvent: (event: CalEvent) => void;
  onAddAt: (time: string) => void;
}) {
  const start = weekStart(selected);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const allDay = events.filter((e) => e.time === null);
  const timed = events.filter((e) => e.time !== null);
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const hourHeight = 48;

  return (
    <div>
      {/* Week strip */}
      <div className="hairline-b grid grid-cols-7 px-2 pb-2">
        {week.map((date) => {
          const key = toKey(date);
          return (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              aria-label={`${date.getMonth() + 1}月${date.getDate()}日 ${WEEKDAY_ZH[date.getDay()]}${key === todayKey ? "，今天" : ""}`}
              aria-pressed={key === selectedKey}
              className="flex flex-col items-center gap-[3px] py-1"
            >
              <span
                className={`text-[11px] font-semibold tracking-wide ${
                  key === todayKey ? "text-[var(--accent)]" : "text-[var(--dim)]"
                }`}
              >
                週{WEEKDAY_LETTERS[date.getDay()]}
              </span>
              <DateCircle
                date={date}
                isToday={key === todayKey}
                isSelected={key === selectedKey}
                size={34}
                fontSize={17}
              />
              <LunarCellLabel date={date} />
            </button>
          );
        })}
      </div>

      {/* All-day */}
      {allDay.length > 0 && (
        <div className="hairline-b flex gap-3 px-4 py-2">
          <span className="w-[52px] shrink-0 pt-1 text-right text-[12px] font-medium text-[var(--dim)]">
            全天
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            {allDay.map((event) => (
              <button
                key={event.id}
                type="button"
                onClick={() => onEvent(event)}
                aria-label={`全天行程：${event.title}`}
                className="flex w-full items-center gap-2 rounded-md bg-[var(--accent-soft)] px-2.5 py-1.5 text-left"
              >
                <span aria-hidden="true" className="h-4 w-[3px] shrink-0 rounded-full bg-[var(--accent-bright)]" />
                <span className="truncate text-[13px] font-semibold">{event.title}</span>
                {event.repeat === "daily" && (
                  <span className="shrink-0 text-[var(--dim)]">
                    <IconRepeat />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Timeline */}
      <div ref={timelineRef} className="relative">
        {Array.from({ length: 24 }, (_, hour) => (
          <button
            key={hour}
            type="button"
            onClick={() => onAddAt(`${pad(hour)}:00`)}
            aria-label={`在 ${pad(hour)}:00 新增行程`}
            className="hairline-b flex w-full items-start text-left"
            style={{ height: hourHeight }}
          >
            <span className="w-[64px] shrink-0 -translate-y-[7px] pr-3 text-right text-[11px] font-medium text-[var(--dim)] tabular-nums">
              {hour === 0 ||
              (selectedKey === todayKey && Math.abs(hour * 60 - nowMinutes) < 24)
                ? ""
                : `${pad(hour)}:00`}
            </span>
            <span className="flex-1" />
          </button>
        ))}
        {timed.map((event, index) => {
          const [h = 0, m = 0] = (event.time ?? "0:00").split(":").map(Number);
          const top = ((h * 60 + m) / 60) * hourHeight;
          const sameStart = timed.filter((e) => e.time === event.time);
          const offset = sameStart.indexOf(event) * 10;
          return (
            <button
              key={event.id}
              type="button"
              onClick={() => onEvent(event)}
              aria-label={`行程：${event.title}，${event.time}`}
              className="absolute right-4 flex items-stretch gap-2 overflow-hidden rounded-md bg-[var(--accent-soft)] px-2 py-1 text-left"
              style={{
                top: top + 1,
                height: hourHeight - 3,
                left: 68 + offset,
                zIndex: index + 1,
              }}
            >
              <span aria-hidden="true" className="w-[3px] shrink-0 rounded-full bg-[var(--accent-bright)]" />
              <span className="min-w-0">
                <span className="block truncate text-[13px] leading-tight font-semibold">
                  {event.title}
                </span>
                <span className="block text-[12px] text-[var(--dim)] tabular-nums">
                  {event.time}
                  {event.location ? ` · ${event.location}` : ""}
                </span>
              </span>
            </button>
          );
        })}
        {selectedKey === todayKey && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
            style={{ top: (nowMinutes / 60) * hourHeight }}
          >
            <span className="w-[64px] shrink-0 pr-2 text-right text-[11px] font-semibold text-[var(--accent)] tabular-nums">
              {pad(now.getHours())}:{pad(now.getMinutes())}
            </span>
            <span className="h-[9px] w-[9px] shrink-0 -translate-x-[4px] rounded-full bg-[var(--accent-bright)]" />
            <span className="h-[1.5px] flex-1 bg-[var(--accent-bright)]" />
          </div>
        )}
      </div>
      {events.length === 0 && (
        <p className="py-6 text-center text-[15px] text-[var(--dim)]">
          無行事曆，點選時間即可新增
        </p>
      )}
    </div>
  );
}

function YearView({
  year,
  todayKey,
  onPickMonth,
}: {
  year: number;
  todayKey: string;
  onPickMonth: (month: number) => void;
}) {
  const today = parseKey(todayKey);
  return (
    <div className="grid grid-cols-3 gap-x-3 gap-y-7 px-4 pt-2 sm:gap-x-6">
      {Array.from({ length: 12 }, (_, month) => {
        const first = new Date(year, month, 1);
        const start = weekStart(first);
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const rows = Math.ceil((first.getDay() + daysInMonth) / 7);
        const isCurrentMonth = year === today.getFullYear() && month === today.getMonth();
        return (
          <button
            key={month}
            type="button"
            onClick={() => onPickMonth(month)}
            aria-label={`查看 ${year}年${month + 1}月`}
            className="text-left"
          >
            <span
              className={`block text-[17px] font-semibold ${
                isCurrentMonth ? "text-[var(--accent)]" : ""
              }`}
            >
              {month + 1}月
            </span>
            <span className="mt-1 grid grid-cols-7">
              {WEEKDAY_LETTERS.map((letter) => (
                <span
                  key={letter}
                  className="text-center text-[9px] font-semibold text-[var(--dim)]"
                >
                  {letter}
                </span>
              ))}
              {Array.from({ length: rows * 7 }, (_, i) => {
                const date = addDays(start, i);
                const inMonth = date.getMonth() === month;
                const isToday = toKey(date) === todayKey;
                return (
                  <span
                    key={i}
                    className="flex h-[19px] items-center justify-center text-[11px] tabular-nums"
                    style={{ visibility: inMonth ? "visible" : "hidden" }}
                  >
                    <span
                      className="flex h-[18px] w-[18px] items-center justify-center rounded-full"
                      style={{
                        background: isToday ? "var(--accent-bright)" : "transparent",
                        color: isToday ? "#ffffff" : "var(--text)",
                        fontWeight: isToday ? 600 : 400,
                      }}
                    >
                      {date.getDate()}
                    </span>
                  </span>
                );
              })}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SearchResults({
  query,
  results,
  todayKey,
  onPick,
}: {
  query: string;
  results: CalEvent[];
  todayKey: string;
  onPick: (event: CalEvent) => void;
}) {
  if (!query.trim()) {
    return (
      <p className="px-4 py-16 text-center text-[15px] text-[var(--dim)]">
        輸入關鍵字搜尋行程
      </p>
    );
  }
  if (results.length === 0) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-[20px] font-bold">無結果</p>
        <p className="mt-1 text-[15px] text-[var(--dim)]">找不到「{query.trim()}」相關行程</p>
      </div>
    );
  }
  return (
    <div>
      <p className="px-4 pt-3 pb-1 text-[13px] font-medium text-[var(--dim)]">
        {results.length} 筆結果
      </p>
      <div className="divide-y-[0.5px] divide-[var(--hairline)]">
        {results.map((event) => (
          <EventRow
            key={event.id}
            event={event}
            dateKey={event.date}
            showDate
            onOpen={() => onPick(event)}
          />
        ))}
      </div>
      <p className="sr-only">今天是 {formatDateZh(todayKey)}</p>
    </div>
  );
}

/* ---------- To Do / countdown / reminders (Reminders style) ---------- */

interface CountdownItem {
  key: string;
  countdown: Countdown | null;
  event: CalEvent | null;
  title: string;
  date: string;
  note: string | null;
}

const EXTRA_META: Record<
  ExtraTab,
  { title: string; color: string; bright: string; addLabel: string; empty: string }
> = {
  todo: {
    title: "待辦事項",
    color: "var(--todo)",
    bright: "var(--todo-bright)",
    addLabel: "新增待辦事項",
    empty: "無待辦事項",
  },
  countdown: {
    title: "倒數",
    color: "var(--countdown)",
    bright: "var(--countdown-bright)",
    addLabel: "新增倒數",
    empty: "無倒數",
  },
  reminder: {
    title: "提醒",
    color: "var(--reminder)",
    bright: "var(--reminder-bright)",
    addLabel: "新增提醒",
    empty: "無提醒",
  },
};

function ExtrasTab({
  tab,
  todayKey,
  sortedTodos,
  sortedReminders,
  countdownItems,
  openTodoCount,
  openReminderCount,
  loading,
  failed,
  onRetry,
  onToggleTodo,
  onToggleReminder,
  onOpen,
  onOpenEvent,
}: {
  tab: ExtraTab;
  todayKey: string;
  sortedTodos: Todo[];
  sortedReminders: Reminder[];
  countdownItems: CountdownItem[];
  openTodoCount: number;
  openReminderCount: number;
  loading: boolean;
  failed: boolean;
  onRetry: () => void;
  onToggleTodo: (todo: Todo) => void;
  onToggleReminder: (reminder: Reminder) => void;
  onOpen: (kind: ExtraTab, item?: Todo | Countdown | Reminder) => void;
  onOpenEvent: (event: CalEvent) => void;
}) {
  const meta = EXTRA_META[tab];
  const count =
    tab === "todo"
      ? openTodoCount
      : tab === "reminder"
        ? openReminderCount
        : countdownItems.filter((c) => c.date >= todayKey).length;

  return (
    <>
      <header className="sticky top-0 z-20 bg-[var(--navbar-bg)] backdrop-blur-xl">
        <div className="flex h-11 items-center justify-end px-2">
          <button
            type="button"
            aria-label={meta.addLabel}
            onClick={() => onOpen(tab)}
            className="flex h-11 w-11 items-center justify-center"
            style={{ color: meta.color }}
          >
            <IconPlus />
          </button>
        </div>
        <div className="flex items-end justify-between px-4 pb-2">
          <h1
            className="text-[34px] leading-[1.1] font-bold tracking-tight"
            style={{ color: meta.color }}
          >
            {meta.title}
          </h1>
          <span className="pb-1 text-[28px] leading-none font-light text-[var(--dim)] tabular-nums">
            {count}
          </span>
        </div>
      </header>

      <main className="pb-32">
        {loading ? (
          <p className="px-4 py-16 text-center text-[15px] text-[var(--dim)]">載入中…</p>
        ) : failed ? (
          <div className="px-4 py-16 text-center">
            <p className="text-[17px] font-semibold">無法載入</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-2 text-[17px]"
              style={{ color: meta.color }}
            >
              重新載入
            </button>
          </div>
        ) : tab === "todo" ? (
          sortedTodos.length === 0 ? (
            <EmptyState meta={meta} onAdd={() => onOpen("todo")} />
          ) : (
            <ul className="divide-y-[0.5px] divide-[var(--hairline)]">
              {sortedTodos.map((todo) => {
                const overdue = !todo.done && todo.dueDate !== null && todo.dueDate < todayKey;
                const dueToday = !todo.done && todo.dueDate === todayKey;
                return (
                  <li key={todo.id} className="flex items-center gap-3 pr-2 pl-4">
                    <button
                      type="button"
                      onClick={() => onToggleTodo(todo)}
                      aria-label={todo.done ? `取消完成：${todo.title}` : `標記完成：${todo.title}`}
                      aria-pressed={todo.done}
                      className="flex h-11 w-8 shrink-0 items-center justify-center"
                    >
                      <span
                        className="flex h-[24px] w-[24px] items-center justify-center rounded-full text-white"
                        style={{
                          border: todo.done ? "none" : `1.8px solid var(--faint)`,
                          background: todo.done ? meta.bright : "transparent",
                        }}
                      >
                        {todo.done && <IconCheck />}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpen("todo", todo)}
                      aria-label={`編輯待辦事項：${todo.title}`}
                      className="min-w-0 flex-1 py-2.5 text-left"
                    >
                      <span
                        className={`block text-[17px] leading-snug ${
                          todo.done ? "text-[var(--dim)]" : ""
                        }`}
                      >
                        {todo.title}
                      </span>
                      {todo.dueDate && (
                        <span
                          className="mt-[1px] block text-[13px] tabular-nums"
                          style={{
                            color: overdue
                              ? "var(--accent)"
                              : dueToday
                                ? meta.color
                                : "var(--dim)",
                          }}
                        >
                          {formatDateZh(todo.dueDate)} · {relativeDayLabel(todo.dueDate, todayKey)}
                          {overdue ? "，已逾期" : ""}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpen("todo", todo)}
                      aria-label={`待辦事項詳細資訊：${todo.title}`}
                      className="flex h-11 w-10 shrink-0 items-center justify-center text-[var(--faint)]"
                    >
                      <IconInfo />
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : tab === "reminder" ? (
          sortedReminders.length === 0 ? (
            <EmptyState meta={meta} onAdd={() => onOpen("reminder")} />
          ) : (
            <ul className="divide-y-[0.5px] divide-[var(--hairline)]">
              {sortedReminders.map((reminder) => {
                const overdue = !reminder.done && reminder.date < todayKey;
                const dueToday = !reminder.done && reminder.date === todayKey;
                return (
                  <li key={reminder.id} className="flex items-center gap-3 pr-2 pl-4">
                    <button
                      type="button"
                      onClick={() => onToggleReminder(reminder)}
                      aria-label={
                        reminder.done
                          ? `取消完成提醒：${reminder.title}`
                          : `標記提醒完成：${reminder.title}`
                      }
                      aria-pressed={reminder.done}
                      className="flex h-11 w-8 shrink-0 items-center justify-center"
                    >
                      <span
                        className="flex h-[24px] w-[24px] items-center justify-center rounded-full"
                        style={{
                          border: reminder.done ? "none" : `1.8px solid var(--faint)`,
                          background: reminder.done ? meta.bright : "transparent",
                          color: reminder.done ? "#ffffff" : meta.color,
                        }}
                      >
                        {reminder.done ? (
                          <IconCheck />
                        ) : (
                          <IconBell className="h-[15px] w-[15px]" />
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpen("reminder", reminder)}
                      aria-label={`編輯提醒：${reminder.title}`}
                      className="min-w-0 flex-1 py-2.5 text-left"
                    >
                      <span
                        className={`block text-[17px] leading-snug ${
                          reminder.done ? "text-[var(--dim)]" : ""
                        }`}
                      >
                        {reminder.title}
                      </span>
                      <span
                        className="mt-[1px] block text-[13px] tabular-nums"
                        style={{
                          color: overdue
                            ? "var(--accent)"
                            : dueToday
                              ? meta.color
                              : "var(--dim)",
                        }}
                      >
                        {formatDateZh(reminder.date)}
                        {reminder.time ? ` ${reminder.time}` : ""} ·{" "}
                        {relativeDayLabel(reminder.date, todayKey)}
                        {overdue ? "，已到期" : ""}
                      </span>
                      {reminder.note && (
                        <span className="block truncate text-[13px] text-[var(--dim)]">
                          {reminder.note}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpen("reminder", reminder)}
                      aria-label={`提醒詳細資訊：${reminder.title}`}
                      className="flex h-11 w-10 shrink-0 items-center justify-center text-[var(--faint)]"
                    >
                      <IconInfo />
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        ) : countdownItems.length === 0 ? (
          <EmptyState meta={meta} onAdd={() => onOpen("countdown")} />
        ) : (
          <ul className="divide-y-[0.5px] divide-[var(--hairline)]">
            {countdownItems.map((item) => {
              const diff = daysUntil(item.date, todayKey);
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => {
                      if (item.countdown) onOpen("countdown", item.countdown);
                      else if (item.event) onOpenEvent(item.event);
                    }}
                    aria-label={`倒數：${item.title}，${relativeDayLabel(item.date, todayKey)}`}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--secondary-surface)]"
                  >
                    <span
                      className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full"
                      style={{ background: "var(--countdown-soft)", color: meta.color }}
                    >
                      <IconCountdown className="h-[22px] w-[22px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[17px] leading-snug">
                        {item.title}
                        {item.event && (
                          <span className="ml-2 align-middle text-[12px] font-medium text-[var(--accent)]">
                            行程
                          </span>
                        )}
                      </span>
                      <span className="mt-[1px] block truncate text-[13px] text-[var(--dim)] tabular-nums">
                        {formatDateZh(item.date)}
                        {item.note ? ` · ${item.note}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      {diff === 0 ? (
                        <span
                          className="text-[20px] font-semibold"
                          style={{ color: meta.color }}
                        >
                          今天
                        </span>
                      ) : (
                        <>
                          <span
                            className="text-[28px] leading-none font-light tabular-nums"
                            style={{ color: diff > 0 ? meta.color : "var(--dim)" }}
                          >
                            {Math.abs(diff)}
                          </span>
                          <span className="ml-1 text-[13px] text-[var(--dim)]">
                            {diff > 0 ? "天後" : "天前"}
                          </span>
                        </>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {!loading && !failed && (
          <button
            type="button"
            onClick={() => onOpen(tab)}
            className="mt-2 flex items-center gap-2.5 px-4 py-3 text-[17px] font-semibold"
            style={{ color: meta.color }}
          >
            <span
              className="flex h-[24px] w-[24px] items-center justify-center rounded-full text-white"
              style={{ background: meta.bright }}
            >
              <IconPlus className="h-4 w-4" />
            </span>
            {meta.addLabel}
          </button>
        )}
      </main>
    </>
  );
}

function EmptyState({
  meta,
  onAdd,
}: {
  meta: (typeof EXTRA_META)[ExtraTab];
  onAdd: () => void;
}) {
  return (
    <div className="px-4 py-20 text-center">
      <p className="text-[20px] font-bold text-[var(--dim)]">{meta.empty}</p>
      <button
        type="button"
        onClick={onAdd}
        className="mt-2 text-[17px] font-medium"
        style={{ color: meta.color }}
      >
        {meta.addLabel}
      </button>
    </div>
  );
}

/* ---------- iOS sheets ---------- */

function SheetShell({
  title,
  actionLabel,
  actionDisabled,
  actionColor = "var(--accent)",
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  actionLabel: string;
  actionDisabled?: boolean;
  actionColor?: string;
  onClose: () => void;
  onSubmit: (event: FormEvent) => void;
  children: ReactNode;
}) {
  return (
    <div
      className="ios-fade fixed inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="ios-sheet flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-[12px] bg-[var(--grouped-bg)] pb-safe sm:rounded-[12px]"
      >
        <div className="relative flex h-[52px] shrink-0 items-center justify-between px-4">
          <span
            aria-hidden="true"
            className="absolute top-[6px] left-1/2 h-[5px] w-9 -translate-x-1/2 rounded-full bg-[var(--faint)] sm:hidden"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-w-[56px] text-left text-[17px]"
            style={{ color: actionColor }}
          >
            取消
          </button>
          <h2 className="absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold whitespace-nowrap">
            {title}
          </h2>
          <button
            type="submit"
            disabled={actionDisabled}
            className="min-w-[56px] text-right text-[17px] font-semibold disabled:font-normal disabled:text-[var(--faint)]"
            style={actionDisabled ? undefined : { color: actionColor }}
          >
            {actionLabel}
          </button>
        </div>
        <div className="overflow-y-auto px-4 pt-2 pb-8">{children}</div>
      </form>
    </div>
  );
}

function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200"
      style={{ background: checked ? "var(--green-bright)" : "var(--tertiary-surface)" }}
    >
      <span
        aria-hidden="true"
        className="absolute top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgba(0,0,0,0.25)] transition-all duration-200"
        style={{ left: checked ? 22 : 2 }}
      />
    </button>
  );
}

const sheetInputClass =
  "w-full bg-transparent text-[17px] outline-none placeholder:text-[var(--faint)]";
const pillInputClass =
  "rounded-md bg-[var(--tertiary-surface)] px-2.5 py-[5px] text-[15px] font-medium text-[var(--accent)] outline-none tabular-nums";

function DeleteGroup({
  label,
  confirmLabel,
  pending,
  onDelete,
}: {
  label: string;
  confirmLabel: string;
  pending: boolean;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <div className="ios-group mt-6">
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="w-full py-3 text-center text-[17px] text-[var(--accent)]"
        >
          {label}
        </button>
      </div>
    );
  }
  return (
    <div className="mt-6 space-y-2">
      <div className="ios-group">
        <p className="px-4 pt-3 pb-1 text-center text-[13px] text-[var(--dim)]">
          {confirmLabel}
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={onDelete}
          className="w-full py-3 text-center text-[17px] font-semibold text-[var(--accent)] disabled:opacity-50"
        >
          {pending ? "刪除中…" : label}
        </button>
      </div>
      <div className="ios-group">
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="w-full py-3 text-center text-[17px] font-semibold text-[var(--reminder)]"
        >
          取消
        </button>
      </div>
    </div>
  );
}

function EventSheet({
  state,
  onClose,
  onSaved,
  onDeleted,
}: {
  state: EventSheetState;
  onClose: () => void;
  onSaved: (dateKey: string, isNew: boolean) => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const existing = state.event;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [date, setDate] = useState(existing?.date ?? state.date);
  const [allDay, setAllDay] = useState(existing ? existing.time === null : state.time === "");
  const [time, setTime] = useState(existing?.time ?? (state.time || "09:00"));
  const [location, setLocation] = useState(existing?.location ?? "");
  const [daily, setDaily] = useState(existing?.repeat === "daily");
  const [error, setError] = useState("");

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title: title.trim(),
        date,
        time: allDay ? null : time || null,
        location: location.trim() || null,
        repeat: daily ? ("daily" as const) : ("none" as const),
      };
      if (existing) return await api.updateEvent({ id: existing.id, ...payload });
      return await api.addEvent(payload);
    },
    onSuccess: () => onSaved(date, !existing),
    onError: () => setError("儲存失敗，請再試一次"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: () => api.deleteEvent({ id: existing?.id ?? 0 }),
    onSuccess: onDeleted,
    onError: () => setError("刪除失敗，請再試一次"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["events"] }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("請輸入標題");
      return;
    }
    if (!date) {
      setError("請選擇日期");
      return;
    }
    setError("");
    saveMutation.mutate();
  };

  return (
    <SheetShell
      title={existing ? "編輯行程" : "新增行程"}
      actionLabel={saveMutation.isPending ? "儲存中…" : existing ? "儲存" : "加入"}
      actionDisabled={!title.trim() || saveMutation.isPending}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="ios-group">
        <div className="px-4 py-3">
          <input
            {...FIELDS.addEvent.title}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="標題"
            aria-label="行程標題"
            autoFocus={!existing}
            className={sheetInputClass}
          />
        </div>
        <div className="px-4 py-3">
          <input
            {...FIELDS.addEvent.location}
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="地點或備註"
            aria-label="地點或備註"
            className={sheetInputClass}
          />
        </div>
      </div>

      <div className="ios-group mt-6">
        <div className="flex min-h-[44px] items-center justify-between px-4 py-1.5">
          <span className="text-[17px]">全天</span>
          <Switch checked={allDay} onChange={setAllDay} label="全天" />
        </div>
        <div className="flex min-h-[44px] flex-wrap items-center gap-2 px-4 py-1.5">
          <span className="flex-1 text-[17px]">開始</span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="日期"
            className={pillInputClass}
          />
          {!allDay && (
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-label="時間"
              className={pillInputClass}
            />
          )}
        </div>
        <div className="flex min-h-[44px] items-center px-4 py-1.5">
          <label htmlFor="event-repeat" className="flex-1 text-[17px]">
            重複
          </label>
          <select
            id="event-repeat"
            value={daily ? "daily" : "none"}
            onChange={(e) => setDaily(e.target.value === "daily")}
            className="appearance-none bg-transparent pr-1 text-right text-[17px] text-[var(--dim)] outline-none"
          >
            <option value="none">永不</option>
            <option value="daily">每天</option>
          </select>
          <span className="text-[var(--faint)]" aria-hidden="true">
            <IconChevron dir="right" className="h-4 w-4" />
          </span>
        </div>
      </div>

      {error && (
        <p role="alert" className="px-1 pt-3 text-[13px] text-[var(--accent)]">
          {error}
        </p>
      )}

      {existing && (
        <DeleteGroup
          label="刪除行事曆"
          confirmLabel={
            existing.repeat === "daily"
              ? "這是每天重複的行程，刪除後將不再出現。"
              : "刪除後將無法復原。"
          }
          pending={deleteMutation.isPending}
          onDelete={() => deleteMutation.mutate()}
        />
      )}
    </SheetShell>
  );
}

function ExtraSheet({
  state,
  initialDate,
  onClose,
  onSaved,
  onDeleted,
}: {
  state: ExtraSheetState;
  initialDate: string;
  onClose: () => void;
  onSaved: (isNew: boolean) => void;
  onDeleted: () => void;
}) {
  const queryClient = useQueryClient();
  const { kind } = state;
  const meta = EXTRA_META[kind];
  const existing = state.todo ?? state.countdown ?? state.reminder;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [hasDate, setHasDate] = useState(
    kind === "todo" ? state.todo?.dueDate != null : true,
  );
  const [date, setDate] = useState(
    state.todo?.dueDate ?? state.countdown?.targetDate ?? state.reminder?.date ?? initialDate,
  );
  const [hasTime, setHasTime] = useState(state.reminder?.time != null);
  const [time, setTime] = useState(state.reminder?.time ?? "09:00");
  const [note, setNote] = useState(state.countdown?.note ?? state.reminder?.note ?? "");
  const [error, setError] = useState("");

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (kind === "todo") {
        const payload = { title: title.trim(), dueDate: hasDate ? date : null };
        if (state.todo) return await api.updateTodo({ id: state.todo.id, ...payload });
        return await api.addTodo(payload);
      }
      if (kind === "countdown") {
        const payload = { title: title.trim(), targetDate: date, note: note.trim() || null };
        if (state.countdown)
          return await api.updateCountdown({ id: state.countdown.id, ...payload });
        return await api.addCountdown(payload);
      }
      const payload = {
        title: title.trim(),
        date,
        time: hasTime ? time || null : null,
        note: note.trim() || null,
      };
      if (state.reminder) return await api.updateReminder({ id: state.reminder.id, ...payload });
      return await api.addReminder(payload);
    },
    onSuccess: () => onSaved(!existing),
    onError: () => setError("儲存失敗，請再試一次"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["extras"] }),
  });
  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (kind === "todo" && state.todo) return await api.deleteTodo({ id: state.todo.id });
      if (kind === "countdown" && state.countdown)
        return await api.deleteCountdown({ id: state.countdown.id });
      if (kind === "reminder" && state.reminder)
        return await api.deleteReminder({ id: state.reminder.id });
      return { ok: false };
    },
    onSuccess: onDeleted,
    onError: () => setError("刪除失敗，請再試一次"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["extras"] }),
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) {
      setError("請輸入標題");
      return;
    }
    if ((kind !== "todo" || hasDate) && !date) {
      setError("請選擇日期");
      return;
    }
    setError("");
    saveMutation.mutate();
  };

  const titlePlaceholder =
    kind === "todo" ? "待辦事項" : kind === "countdown" ? "倒數名稱" : "提醒內容";
  const deleteLabel =
    kind === "todo" ? "刪除待辦事項" : kind === "countdown" ? "刪除倒數" : "刪除提醒";

  return (
    <SheetShell
      title={existing ? `編輯${meta.title}` : meta.addLabel}
      actionLabel={saveMutation.isPending ? "儲存中…" : existing ? "儲存" : "加入"}
      actionDisabled={!title.trim() || saveMutation.isPending}
      actionColor={meta.color}
      onClose={onClose}
      onSubmit={submit}
    >
      <div className="ios-group">
        <div className="px-4 py-3">
          {kind === "todo" ? (
            <input
              {...FIELDS.addTodo.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={titlePlaceholder}
              aria-label={titlePlaceholder}
              autoFocus={!existing}
              className={sheetInputClass}
            />
          ) : kind === "countdown" ? (
            <input
              {...FIELDS.addCountdown.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={titlePlaceholder}
              aria-label={titlePlaceholder}
              autoFocus={!existing}
              className={sheetInputClass}
            />
          ) : (
            <input
              {...FIELDS.addReminder.title}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={titlePlaceholder}
              aria-label={titlePlaceholder}
              autoFocus={!existing}
              className={sheetInputClass}
            />
          )}
        </div>
        {kind !== "todo" && (
          <div className="px-4 py-3">
            {kind === "countdown" ? (
              <input
                {...FIELDS.addCountdown.note}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="備註"
                aria-label="備註"
                className={sheetInputClass}
              />
            ) : (
              <input
                {...FIELDS.addReminder.note}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="備註"
                aria-label="備註"
                className={sheetInputClass}
              />
            )}
          </div>
        )}
      </div>

      <div className="ios-group mt-6">
        {kind === "todo" && (
          <div className="flex min-h-[44px] items-center justify-between px-4 py-1.5">
            <span className="text-[17px]">日期</span>
            <Switch checked={hasDate} onChange={setHasDate} label="設定到期日" />
          </div>
        )}
        {(kind !== "todo" || hasDate) && (
          <div className="flex min-h-[44px] flex-wrap items-center gap-2 px-4 py-1.5">
            <span className="flex-1 text-[17px]">
              {kind === "todo" ? "到期日" : kind === "countdown" ? "目標日期" : "日期"}
            </span>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label={kind === "todo" ? "到期日" : kind === "countdown" ? "目標日期" : "日期"}
              className={pillInputClass}
              style={{ color: meta.color }}
            />
          </div>
        )}
        {kind === "reminder" && (
          <>
            <div className="flex min-h-[44px] items-center justify-between px-4 py-1.5">
              <span className="text-[17px]">時間</span>
              <Switch checked={hasTime} onChange={setHasTime} label="設定時間" />
            </div>
            {hasTime && (
              <div className="flex min-h-[44px] items-center gap-2 px-4 py-1.5">
                <span className="flex-1 text-[17px]">提醒時間</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  aria-label="提醒時間"
                  className={pillInputClass}
                  style={{ color: meta.color }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="px-1 pt-3 text-[13px] text-[var(--accent)]">
          {error}
        </p>
      )}

      {existing && (
        <DeleteGroup
          label={deleteLabel}
          confirmLabel="刪除後將無法復原。"
          pending={deleteMutation.isPending}
          onDelete={() => deleteMutation.mutate()}
        />
      )}
    </SheetShell>
  );
}
