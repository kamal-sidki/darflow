import { demoHousehold } from "../data/demo";
import type { HouseholdData } from "../types";

export const storageKey = "darflow.household.v1";

export interface HouseholdRepository {
  load(): HouseholdData;
  save(data: HouseholdData): void;
}

export const householdRepository: HouseholdRepository = {
  load() {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const data = JSON.parse(saved) as HouseholdData;
        if (data.settings && Array.isArray(data.products) && Array.isArray(data.bring) &&
            Array.isArray(data.meals) && Array.isArray(data.ideas) &&
            Array.isArray(data.reminders) && Array.isArray(data.dismissed)) return data;
      } catch {
        // A damaged snapshot can be replaced by a fresh household.
      }
    }
    return demoHousehold();
  },
  save(data) {
    localStorage.setItem(storageKey, JSON.stringify(data));
  },
};
