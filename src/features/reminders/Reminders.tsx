import { Bell, CalendarDays, Check, Clock3, Pencil, Repeat2 } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import { Button, CheckToggle, Confirm, Empty, IconButton, PageTitle, Sheet } from "../../components/ui";
import { useHousehold } from "../../hooks/household";
import { repeats, type Reminder, type Repeat } from "../../types";
import { bySchedule, id, nextOccurrence, shortDate } from "../../utils/dates";

function ReminderEditor({ existing, onClose }: { existing?: Reminder; onClose: () => void }) {
  const { today, upsert, remove, notify } = useHousehold();
  const [name, setName] = useState(existing?.name ?? "");
  const [date, setDate] = useState(existing?.date ?? today);
  const [time, setTime] = useState(existing?.time ?? "");
  const [repeat, setRepeat] = useState<Repeat>(existing?.repeat ?? "none");
  const [confirm, setConfirm] = useState(false);

  if (confirm && existing) return <Confirm title="Supprimer ce rappel ?" action="Supprimer" onClose={() => setConfirm(false)} onConfirm={() => {
    remove("reminders", existing.id);
    notify("Rappel supprimé");
    onClose();
  }}>{existing.name}</Confirm>;

  return <Sheet title={existing ? "Modifier le rappel" : "Nouveau rappel"} onClose={onClose}>
    <form className="form" onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) return;
      upsert("reminders", {
        ...existing, id: existing?.id ?? id(), name: name.trim(), date, time, repeat, completed: existing?.completed ?? false,
        dayOfMonth: existing?.date === date && existing.repeat === repeat ? existing.dayOfMonth : undefined,
      });
      notify(existing ? "Rappel enregistré" : "Rappel ajouté");
      onClose();
    }}>
      <label>À ne pas oublier<input value={name} onChange={event => setName(event.target.value)} placeholder="Ex. Changer les draps" maxLength={140} required data-autofocus /></label>
      <div className="form-columns">
        <label>Date<input type="date" value={date} onChange={event => setDate(event.target.value)} required /></label>
        <label>Heure <small>facultative</small><input type="time" value={time} onChange={event => setTime(event.target.value)} /></label>
      </div>
      <label>Répétition<select value={repeat} onChange={event => setRepeat(event.target.value as Repeat)}>
        {Object.entries(repeats).map(([key, label]) => <option value={key} key={key}>{label}</option>)}
      </select></label>
      <div className="sheet-actions">
        {existing && <Button variant="danger" onClick={() => setConfirm(true)}>Supprimer</Button>}
        <Button type="submit">{existing ? "Enregistrer" : "Ajouter"}</Button>
      </div>
    </form>
  </Sheet>;
}

export default function Reminders() {
  const { data, today, change, notify } = useHousehold();
  const [params, setParams] = useSearchParams();
  const editing = data.reminders.find(item => item.id === params.get("modifier"));
  const ordered = data.reminders.slice().sort(bySchedule);
  const groups = [
    { title: "Aujourd’hui", icon: Clock3, items: ordered.filter(item => !item.completed && item.date <= today), empty: "Tout est à jour pour aujourd’hui" },
    { title: "À venir", icon: CalendarDays, items: ordered.filter(item => !item.completed && item.date > today), empty: "Aucun rappel à venir" },
    { title: "Terminés", icon: Check, items: ordered.filter(item => item.completed).reverse(), empty: "Aucun rappel terminé" },
  ];

  const toggle = (item: Reminder) => {
    const next = item.completed ? undefined : nextOccurrence(item, today);
    change(current => {
      const reminders = current.reminders.map(entry => entry.id === item.id ? { ...entry, completed: !item.completed } : entry);
      const hasSuccessor = reminders.some(entry => entry.previousId === item.id);
      if (item.completed) return { ...current, reminders: reminders.filter(entry => entry.previousId !== item.id || entry.completed) };
      return { ...current, reminders: next && !hasSuccessor ? [...reminders, next] : reminders };
    });
    notify(item.completed ? "Rappel rouvert" : "Rappel terminé");
  };

  return <div className="feature-page">
    <PageTitle icon={Bell} title="Rappels" description="Gardez en tête les choses qui comptent pour votre foyer."
      action="Créer un rappel" onAction={() => setParams({ ajout: "1" })} />
    {groups.map(({ title, icon: Icon, items, empty }) => <section className="reminder-section" key={title}>
      <div className="list-heading"><h2><Icon size={19} /> {title}</h2><span>{items.length}</span></div>
      {items.length ? <ul className="surface item-list">{items.map(item => <li className={`item-row ${item.completed ? "item-checked" : ""}`} key={item.id}>
        <CheckToggle checked={item.completed} label={`${item.completed ? "Rouvrir" : "Terminer"} : ${item.name}`} onToggle={() => toggle(item)} />
        <div className="item-copy"><strong>{item.name}</strong>
          <small className="reminder-meta">
            {item.date < today && !item.completed ? `En retard · ${shortDate(item.date)}` : shortDate(item.date)}
            {item.time && <span><Clock3 size={13} />{item.time}</span>}
            {item.repeat !== "none" && <span><Repeat2 size={14} />{repeats[item.repeat]}</span>}
          </small>
        </div>
        <IconButton icon={Pencil} label={`Modifier : ${item.name}`} onClick={() => setParams({ modifier: item.id })} />
      </li>)}</ul> : <Empty icon={Icon} title={empty} />}
    </section>)}
    {(editing || params.has("ajout")) && <ReminderEditor key={editing?.id ?? "new"} existing={editing} onClose={() => setParams({}, { replace: true })} />}
  </div>;
}
