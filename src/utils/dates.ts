import type { Reminder } from "../types";

export const id = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function dateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseDate(key: string) {
  return new Date(`${key}T12:00:00`);
}

export function addDays(key: string, days: number) {
  const date = parseDate(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function weekStart(key: string) {
  return addDays(key, -((parseDate(key).getDay() + 6) % 7));
}

export const formatDate = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("fr-MA", options).format(parseDate(key));

export const longDate = (key: string) => formatDate(key, { weekday: "long", day: "numeric", month: "long" });
export const shortDate = (key: string) => formatDate(key, { day: "numeric", month: "short" });
export const localTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
export const bySchedule = (a: Reminder, b: Reminder) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time);

export function nextOccurrence(reminder: Reminder, today: string): Reminder | undefined {
  if (reminder.repeat === "none") return;
  const original = parseDate(reminder.date);
  const dayOfMonth = reminder.dayOfMonth ?? original.getDate();
  let next = reminder.date;
  do {
    if (reminder.repeat === "monthly") {
      const month = parseDate(next);
      month.setDate(1);
      month.setMonth(month.getMonth() + 1);
      const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      month.setDate(Math.min(dayOfMonth, lastDay));
      next = dateKey(month);
    } else {
      next = addDays(next, reminder.repeat === "daily" ? 1 : 7);
    }
  } while (next <= today);
  return { ...reminder, id: id(), date: next, previousId: reminder.id, dayOfMonth, completed: false };
}
