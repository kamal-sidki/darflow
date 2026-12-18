export const lists = { today: "Aujourd’hui", week: "Semaine", month: "Mois" } as const;
export type ShoppingList = keyof typeof lists;
export const categories = ["Fruits et légumes", "Viandes et poissons", "Épicerie", "Produits laitiers", "Hygiène et entretien", "Autres"] as const;
export type Category = typeof categories[number];

export interface Product {
  id: string;
  name: string;
  quantity: string;
  category: Category | "";
  checked: boolean;
  list: ShoppingList;
}

export interface BringItem {
  id: string;
  name: string;
  quantity: string;
  checked: boolean;
  date: string;
}

export const slots = {
  breakfast: "Petit-déjeuner",
  lunch: "Déjeuner",
  snack: "Goûter",
  dinner: "Dîner",
  lunchbox: "Lunch box du lendemain",
} as const;
export type MealSlot = keyof typeof slots;
export type FoodPhoto = "harira" | "tajine" | "lunchbox";

export interface Meal {
  id: string;
  date: string;
  slot: MealSlot;
  name: string;
  photo?: FoodPhoto;
}

export interface MealIdea {
  id: string;
  name: string;
  favorite: boolean;
  photo?: FoodPhoto;
}

export const repeats = { none: "Une seule fois", daily: "Tous les jours", weekly: "Chaque semaine", monthly: "Chaque mois" } as const;
export type Repeat = keyof typeof repeats;

export interface Reminder {
  id: string;
  name: string;
  date: string;
  time: string;
  repeat: Repeat;
  completed: boolean;
  previousId?: string;
  dayOfMonth?: number;
}

export interface Settings {
  household: string;
  firstName: string;
  secondName: string;
  returnTime: string;
  bringTime: string;
  bringAlerts: boolean;
  taskAlerts: boolean;
}

export interface HouseholdData {
  products: Product[];
  bring: BringItem[];
  meals: Meal[];
  ideas: MealIdea[];
  reminders: Reminder[];
  settings: Settings;
  dismissed: string[];
}
