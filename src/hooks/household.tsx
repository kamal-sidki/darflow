import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { householdRepository, storageKey, type HouseholdState } from "../services/household";
import type { HouseholdData } from "../types";
import { dateKey } from "../utils/dates";
import { emptyHousehold } from "../data/demo";
import { useSharedHousehold } from "./sharedHousehold";

type Collection = "products" | "bring" | "meals" | "ideas" | "reminders";
type Changes = (data: HouseholdData) => HouseholdData;

interface HouseholdContextValue {
  data: HouseholdData;
  now: Date;
  today: string;
  notice: string;
  shared: ReturnType<typeof useSharedHousehold>;
  notify(message: string): void;
  change(update: Changes): void;
  upsert<K extends Collection>(key: K, item: HouseholdData[K][number]): void;
  remove(key: Collection, itemId: string): void;
}

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(() => {
    try { return householdRepository.load(); } catch { return { data: emptyHousehold() }; }
  });
  const latest = useRef(state);
  const [notice, notify] = useState("");
  const [now, setNow] = useState(() => new Date());

  const store = useCallback((next: HouseholdState) => {
    latest.current = next;
    setState(next);
    try { householdRepository.save(next); }
    catch { notify("Le stockage local est indisponible."); }
  }, []);
  const shared = useSharedHousehold(state, latest, store);

  useEffect(() => { store(latest.current); }, [store]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey && event.newValue) {
        const next = householdRepository.load();
        latest.current = next;
        setState(next);
      }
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

  const change = useCallback((update: Changes) => {
    const previous = latest.current;
    const data = update(previous.data);
    if (data !== previous.data) store({ ...previous, data });
  }, [store]);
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

  return <HouseholdContext.Provider value={{ data: state.data, now, today: dateKey(now), change, upsert, remove, notice, notify, shared }}>{children}</HouseholdContext.Provider>;
}

export function useHousehold() {
  const value = useContext(HouseholdContext);
  if (!value) throw new Error("HouseholdProvider is required");
  return value;
}
