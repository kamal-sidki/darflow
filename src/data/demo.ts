import type { FoodPhoto, HouseholdData, Meal, Settings } from "../types";
import { addDays, dateKey, id, weekStart } from "../utils/dates";

export const defaultSettings: Settings = {
  household: "Notre foyer", firstName: "Kamal", secondName: "Salma",
  returnTime: "18:00", bringTime: "", bringAlerts: true, taskAlerts: true,
};

export const photoFor = (name: string): FoodPhoto | undefined => ({
  "harira": "harira", "tajine de poulet": "tajine", "riz au poulet": "lunchbox",
})[name.trim().toLocaleLowerCase("fr")] as FoodPhoto | undefined;

export function emptyHousehold(): HouseholdData {
  return { products: [], bring: [], meals: [], ideas: [], reminders: [], settings: { ...defaultSettings, firstName: "", secondName: "" }, dismissed: [] };
}

export function demoHousehold(): HouseholdData {
  const today = dateKey();
  const tomorrow = addDays(today, 1);
  const makeMeal = (date: string, slot: Meal["slot"], name: string): Meal => ({ id: id(), date, slot, name, photo: photoFor(name) });
  return {
    settings: { ...defaultSettings },
    dismissed: [],
    bring: [
      { id: id(), name: "Pain frais", quantity: "2", checked: false, date: today },
      { id: id(), name: "Lait", quantity: "1 L", checked: false, date: today },
      { id: id(), name: "Œufs", quantity: "6", checked: false, date: today },
    ],
    products: [
      { id: id(), name: "Tomates", quantity: "1 kg", category: "Fruits et légumes", checked: false, list: "today" },
      { id: id(), name: "Citrons", quantity: "4", category: "Fruits et légumes", checked: false, list: "today" },
      { id: id(), name: "Yaourts nature", quantity: "4", category: "Produits laitiers", checked: false, list: "today" },
      { id: id(), name: "Menthe fraîche", quantity: "1 botte", category: "Fruits et légumes", checked: true, list: "today" },
      { id: id(), name: "Filets de sardines", quantity: "500 g", category: "Viandes et poissons", checked: false, list: "week" },
      { id: id(), name: "Huile d’olive", quantity: "1 L", category: "Épicerie", checked: false, list: "month" },
    ],
    meals: [
      makeMeal(today, "lunch", "Harira"), makeMeal(today, "dinner", "Tajine de poulet"), makeMeal(today, "lunchbox", "Riz au poulet"),
      makeMeal(addDays(weekStart(today), -2), "lunch", "Couscous"),
      makeMeal(tomorrow, "breakfast", "Msemen"), makeMeal(tomorrow, "dinner", "Poisson au four"),
    ],
    ideas: ["Tajine de poulet", "Couscous", "Harira", "Lentilles", "Poisson au four", "Poulet rôti", "Msemen", "Salade marocaine", "Omelette", "Riz au poulet"]
      .map((name, index) => ({ id: id(), name, photo: photoFor(name), favorite: index === 0 || index === 2 })),
    reminders: [
      { id: id(), name: "Payer la facture d’électricité", date: today, time: "19:00", repeat: "monthly", completed: false },
      { id: id(), name: "Changer les draps", date: tomorrow, time: "", repeat: "weekly", completed: false },
      { id: id(), name: "Préparer les affaires de demain", date: addDays(today, 2), time: "", repeat: "none", completed: false },
    ],
  };
}
