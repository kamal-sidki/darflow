import type { HouseholdData, Reminder } from "../types";

export type SharedHousehold = Omit<HouseholdData, "dismissed">;

export function sharedSnapshot({ dismissed: _dismissed, ...shared }: HouseholdData): SharedHousehold {
  return shared;
}

function equalFields<T extends object>(a: T, b: T) {
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}

function applyChanges<T extends object>(base: T, local: T, remote: T): T {
  const next = { ...remote };
  const keys = new Set([...Object.keys(base), ...Object.keys(local)]) as Set<keyof T>;
  for (const key of keys) {
    if (base[key] === local[key]) continue;
    if (key in local) next[key] = local[key];
    else delete next[key];
  }
  return next;
}

const entryId = (item: { id: string }) => item.id;
const reminderId = (item: Reminder) => item.previousId ? `repeat:${item.previousId}` : `id:${item.id}`;

function mergeEntries<T extends { id: string }>(
  base: T[], local: T[], remote: T[], keyOf: (entry: T) => string = entryId,
): T[] {
  const localByKey = new Map(local.map(entry => [keyOf(entry), entry]));
  const merged = new Map(remote.map(entry => [keyOf(entry), entry]));
  const baseKeys = new Set<string>();
  for (const previous of base) {
    const key = keyOf(previous);
    baseKeys.add(key);
    const edited = localByKey.get(key);
    const latest = merged.get(key);
    if (!edited) merged.delete(key);
    else if (latest && !equalFields(previous, edited)) merged.set(key, applyChanges(previous, edited, latest));
  }
  for (const entry of local) {
    const key = keyOf(entry);
    if (!baseKeys.has(key)) merged.set(key, entry);
  }
  return [...merged.values()];
}

export function mergeHouseholds(base: SharedHousehold, local: SharedHousehold, remote: SharedHousehold): SharedHousehold {
  return {
    products: mergeEntries(base.products, local.products, remote.products),
    bring: mergeEntries(base.bring, local.bring, remote.bring),
    meals: mergeEntries(base.meals, local.meals, remote.meals, meal => `${meal.date}:${meal.slot}`),
    ideas: mergeEntries(base.ideas, local.ideas, remote.ideas),
    reminders: mergeEntries(base.reminders, local.reminders, remote.reminders, reminderId),
    settings: applyChanges(base.settings, local.settings, remote.settings),
  };
}

function equalEntries<T extends object>(a: T[], b: T[]) {
  return a.length === b.length && a.every((item, index) => {
    const other = b[index];
    return other !== undefined && equalFields(item, other);
  });
}

export function sameHousehold(a: SharedHousehold, b: SharedHousehold) {
  return equalFields(a.settings, b.settings)
    && equalEntries(a.products, b.products)
    && equalEntries(a.bring, b.bring)
    && equalEntries(a.meals, b.meals)
    && equalEntries(a.ideas, b.ideas)
    && equalEntries(a.reminders, b.reminders);
}
