import { BriefcaseBusiness, ChevronLeft, ChevronRight, Coffee, CookingPot, Cookie, Heart, Moon, Pencil, Plus, Sun, Utensils } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, Empty, IconButton, PageTitle, Sheet } from "../../components/ui";
import { MealPhoto } from "../../components/MealPhoto";
import { photoFor } from "../../data/demo";
import { useHousehold } from "../../hooks/household";
import { slots, type MealIdea, type MealSlot } from "../../types";
import { addDays, formatDate, id, longDate, shortDate, weekStart } from "../../utils/dates";

const icons = { breakfast: Coffee, lunch: Sun, snack: Cookie, dinner: Moon, lunchbox: BriefcaseBusiness };
const slotKeys = Object.keys(slots) as MealSlot[];
const normalize = (name: string) => name.trim().toLocaleLowerCase("fr");

function MealEditor({ date, initialSlot, onClose }: { date: string; initialSlot: MealSlot; onClose: () => void }) {
  const { data, upsert, remove, notify } = useHousehold();
  const [slot, setSlot] = useState(initialSlot);
  const existing = data.meals.find(item => item.date === date && item.slot === slot);
  const [name, setName] = useState(existing?.name ?? "");
  const ideas = data.ideas.slice().sort((a, b) => Number(b.favorite) - Number(a.favorite));
  const history = [...new Map(data.meals.filter(meal => meal.date <= date && meal.id !== existing?.id)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(meal => [normalize(meal.name), meal])).values()].reverse();
  return <Sheet title={existing ? "Modifier le repas" : "Planifier un repas"} onClose={onClose}>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      const trimmed = name.trim();
      if (!trimmed) return;
      const known = [...ideas, ...history].find(item => normalize(item.name) === normalize(trimmed));
      upsert("meals", { id: existing?.id ?? id(), name: trimmed, date, slot, photo: known?.photo ?? photoFor(trimmed) });
      notify("Repas enregistré");
      onClose();
    }}>
      <label>Moment du repas<select value={slot} onChange={event => {
        const next = event.target.value as MealSlot;
        setSlot(next);
        setName(data.meals.find(item => item.date === date && item.slot === next)?.name ?? "");
      }}>{slotKeys.map(key => <option key={key} value={key}>{slots[key]}</option>)}</select></label>
      <label>Nom du repas<input value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Tajine de poulet" required maxLength={100} data-autofocus /></label>
      {(ideas.length > 0 || history.length > 0) && <div className="form-columns">
        {ideas.length > 0 && <label>Choisir une idée<select value="" onChange={event => { if (event.target.value) setName(event.target.value); }}>
          <option value="">Vos idées et favoris</option>{ideas.map(item => <option key={item.id} value={item.name}>{item.favorite ? "♥ " : ""}{item.name}</option>)}
        </select></label>}
        {history.length > 0 && <label>Réutiliser un repas<select value="" onChange={event => { if (event.target.value) setName(event.target.value); }}>
          <option value="">Repas précédents</option>{history.map(item => <option key={item.id}>{item.name}</option>)}
        </select></label>}
      </div>}
      <div className="sheet-actions">
        {existing && <Button variant="danger" onClick={() => { remove("meals", existing.id); notify("Repas supprimé"); onClose(); }}>Supprimer</Button>}
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  </Sheet>;
}

function RecipeIdeas({ onClose }: { onClose: () => void }) {
  const { data, upsert, remove, notify } = useHousehold();
  const [editing, setEditing] = useState<MealIdea>();
  const [name, setName] = useState("");
  const [favoriteOnly, setFavoriteOnly] = useState(false);
  const items = data.ideas.filter(idea => !favoriteOnly || idea.favorite);

  if (editing) return <Sheet title="Modifier l’idée de repas" onClose={onClose}>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) return;
      if (data.ideas.some(item => item.id !== editing.id && normalize(item.name) === normalize(name))) {
        notify("Cette idée existe déjà");
        return;
      }
      upsert("ideas", { ...editing, name: name.trim(), photo: photoFor(name) });
      setEditing(undefined);
    }}>
      <label>Nom<input value={name} onChange={event => setName(event.target.value)} maxLength={100} required data-autofocus /></label>
      <div className="sheet-actions">
        <Button variant="secondary" onClick={() => setEditing(undefined)}>Retour</Button>
        <Button variant="danger" onClick={() => { remove("ideas", editing.id); setEditing(undefined); }}>Supprimer</Button>
        <Button type="submit">Enregistrer</Button>
      </div>
    </form>
  </Sheet>;

  return <Sheet title="Idées et favoris" onClose={onClose}>
    <div className="segments" aria-label="Filtrer les idées">
      <button type="button" aria-pressed={!favoriteOnly} onClick={() => setFavoriteOnly(false)}>Toutes</button>
      <button type="button" aria-pressed={favoriteOnly} onClick={() => setFavoriteOnly(true)}>Favoris</button>
    </div>
    {items.length ? <ul className="item-list">
      {items.map(item => <li className="item-row" key={item.id}>
        <div className="item-copy"><strong>{item.name}</strong></div>
        <IconButton icon={Heart} label={`${item.favorite ? "Retirer des favoris" : "Ajouter aux favoris"} : ${item.name}`}
          aria-pressed={item.favorite} onClick={() => upsert("ideas", { ...item, favorite: !item.favorite })} />
        <IconButton icon={Pencil} label={`Modifier l’idée ${item.name}`} onClick={() => { setEditing(item); setName(item.name); }} />
      </li>)}
    </ul> : <Empty icon={Heart} title="Aucun repas dans cette liste" />}
  </Sheet>;
}

export default function Meals() {
  const { data, today, upsert, notify } = useHousehold();
  const [params, setParams] = useSearchParams();
  const dayParam = params.get("jour");
  const day = dayParam && /^\d{4}-\d{2}-\d{2}$/.test(dayParam) && !Number.isNaN(Date.parse(dayParam)) ? dayParam : today;
  const start = weekStart(day);
  const week = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const planned = data.meals.filter(item => item.date === day);
  const menuDate = longDate(day);
  const slotParam = params.get("repas") as MealSlot | null;
  const editing = slotParam && slotKeys.includes(slotParam) ? slotParam : null;
  const [showIdeas, setShowIdeas] = useState(false);
  const chooseDay = (date: string) => setParams({ jour: date });
  const edit = (slot: MealSlot) => setParams({ jour: day, repas: slot });
  const firstEmpty = slotKeys.find(slot => !planned.some(item => item.slot === slot)) ?? "dinner";

  return <div className="feature-page">
    <PageTitle icon={Utensils} title="Repas" description="Composez vos menus, du petit-déjeuner à la lunch box."
      action="Planifier un repas" onAction={() => edit(firstEmpty)} />
    <section className="surface calendar" aria-label="Planning hebdomadaire">
      <div className="calendar-top">
        <IconButton icon={ChevronLeft} label="Semaine précédente" onClick={() => chooseDay(addDays(day, -7))} />
        <strong>{shortDate(start)} – {shortDate(addDays(start, 6))} {formatDate(start, { year: "numeric" })}</strong>
        <IconButton icon={ChevronRight} label="Semaine suivante" onClick={() => chooseDay(addDays(day, 7))} />
      </div>
      <div className="calendar-days">{week.map(date => <button key={date} type="button" aria-label={longDate(date)} aria-pressed={date === day} onClick={() => chooseDay(date)}>
        <span>{formatDate(date, { weekday: "short" }).replace(".", "")}</span><strong>{formatDate(date, { day: "numeric" })}</strong>
        <i aria-hidden="true" className={data.meals.some(item => item.date === date) ? "has-meal" : ""} />
      </button>)}</div>
    </section>
    <div className="meal-toolbar list-heading spaced">
      <h2>{day === today ? "Menu du jour" : menuDate.charAt(0).toLocaleUpperCase("fr") + menuDate.slice(1)}</h2>
      <div>
        {day !== today && <Button variant="secondary" onClick={() => chooseDay(today)}>Aujourd’hui</Button>}
        <Button variant="secondary" onClick={() => setShowIdeas(true)}><Heart size={17} /> Idées et favoris</Button>
      </div>
    </div>
    <div className="meal-plan">
      {slotKeys.map(slot => {
        const meal = planned.find(item => item.slot === slot);
        const idea = meal && data.ideas.find(item => normalize(item.name) === normalize(meal.name));
        const Icon = icons[slot] ?? CookingPot;
        return <article key={slot} className={`surface meal-slot ${meal ? "has-content" : ""}`}>
          {meal && <MealPhoto photo={meal.photo} />}
          <div className="meal-slot-body">
            <h3><Icon size={17} /> {slots[slot]}</h3>
            <p>{meal?.name ?? "À planifier"}</p>
            <div className="meal-slot-actions">
              {meal && <IconButton icon={Heart} label={`${idea?.favorite ? "Retirer des favoris" : "Ajouter aux favoris"} : ${meal.name}`}
                aria-pressed={idea?.favorite ?? false} onClick={() => {
                  upsert("ideas", idea ? { ...idea, favorite: !idea.favorite } : { id: id(), name: meal.name, photo: meal.photo, favorite: true });
                  notify(idea?.favorite ? "Repas retiré des favoris" : "Repas ajouté aux favoris");
                }} />}
              <IconButton icon={meal ? Pencil : Plus} label={meal ? `Modifier ${meal.name}` : `Ajouter un repas · ${slots[slot]}`} onClick={() => edit(slot)} />
            </div>
          </div>
        </article>;
      })}
    </div>
    {editing && <MealEditor key={`${day}:${editing}`} date={day} initialSlot={editing} onClose={() => chooseDay(day)} />}
    {showIdeas && <RecipeIdeas onClose={() => setShowIdeas(false)} />}
  </div>;
}
