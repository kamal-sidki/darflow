import { CookingPot } from "lucide-react";
import type { FoodPhoto } from "../types";

export function MealPhoto({ photo, className = "" }: { photo?: FoodPhoto; className?: string }) {
  if (!photo) return <span className={`meal-placeholder ${className}`} aria-hidden="true"><CookingPot size={24} /></span>;
  return <img className={`meal-photo ${className}`} src={`${import.meta.env.BASE_URL}media/${photo}.jpg`} alt="" />;
}
