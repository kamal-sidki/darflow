import { demoHousehold } from "../data/demo";
import type { HouseholdData } from "../types";
import type { SharedHousehold } from "./mergeHousehold";

export const storageKey = "darflow.household.v1";

export interface SharedLink {
  householdId: string;
  baseline: SharedHousehold;
  syncedAt: string;
}

export interface HouseholdState {
  data: HouseholdData;
  link?: SharedLink;
}

export interface HouseholdRepository {
  load(): HouseholdState;
  save(state: HouseholdState): void;
}

export const householdRepository: HouseholdRepository = {
  load() {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const { link, ...data } = JSON.parse(saved) as HouseholdData & { link?: SharedLink };
        if (data.settings && Array.isArray(data.products) && Array.isArray(data.bring) &&
            Array.isArray(data.meals) && Array.isArray(data.ideas) &&
            Array.isArray(data.reminders) && Array.isArray(data.dismissed)) return { data, link };
      } catch {
        // A damaged snapshot can be replaced by a fresh household.
      }
    }
    return { data: demoHousehold() };
  },
  save({ data, link }) {
    localStorage.setItem(storageKey, JSON.stringify({ ...data, link }));
  },
};
