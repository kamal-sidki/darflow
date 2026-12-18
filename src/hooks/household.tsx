import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { householdRepository, storageKey } from "../services/household";
import type { HouseholdData } from "../types";
import { dateKey } from "../utils/dates";
import { emptyHousehold } from "../data/demo";

type Collection = "products" | "bring" | "meals" | "ideas" | "reminders";
type Changes = (data: HouseholdData) => HouseholdData;

interface HouseholdContextValue {
  data: HouseholdData;
  now: Date;
  today: string;
  notice: string;
  notify(message: string): void;
  change(update: Changes): void;
  upsert<K extends Collection>(key: K, item: HouseholdData[K][number]): void;
  remove(key: Collection, itemId: string): void;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(() => {
    try { return householdRepository.load(); } catch { return emptyHousehold(); }
  });
  const [notice, notify] = useState("");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    try { householdRepository.save(data); }
    catch { notify("Le stockage local est indisponible."); }
  }, [data]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue) setData(householdRepository.load());
    };
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 15_000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => notify(""), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const change = useCallback((update: Changes) => setData(update), []);
  const upsert: HouseholdContextValue["upsert"] = (key, item) => change(current => {
    const items = current[key];
    return {
      ...current,
      [key]: items.some(existing => existing.id === item.id)
        ? items.map(existing => existing.id === item.id ? item : existing)
        : [...items, item],
    };
  });
  const remove: HouseholdContextValue["remove"] = (key, itemId) => change(current => ({
    ...current, [key]: current[key].filter(item => item.id !== itemId),
  }));

  return <HouseholdContext.Provider value={{ data, now, today: dateKey(now), change, upsert, remove, notice, notify }}>{children}</HouseholdContext.Provider>;
}

export function useHousehold() {
  const value = useContext(HouseholdContext);
  if (!value) throw new Error("HouseholdProvider is required");
  return value;
}
