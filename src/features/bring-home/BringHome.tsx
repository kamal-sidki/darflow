import { ArrowLeft, Bell, CalendarArrowDown, Check, Pencil, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ItemEditor } from "../../components/ItemEditor";
import { Button, CheckToggle, Empty, IconButton, PageTitle, Sheet } from "../../components/ui";
import { useHousehold } from "../../hooks/household";
import type { BringItem } from "../../types";
import { addDays, id, shortDate } from "../../utils/dates";

export default function BringHome() {
  const { data, today, upsert, change, remove, notify } = useHousehold();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<BringItem>();
  const [timeOpen, setTimeOpen] = useState(false);
  const [time, setTime] = useState(data.settings.bringTime);
  const pending = data.bring.filter(item => !item.checked && item.date <= today);
  const later = data.bring.filter(item => !item.checked && item.date > today);
  const purchased = data.bring.filter(item => item.checked);
  const alertTime = data.settings.bringTime || data.settings.returnTime;
  const close = () => { setEditing(undefined); if (params.has("ajout")) setParams({}, { replace: true }); };
  const postpone = (item: BringItem) => {
    upsert("bring", { ...item, date: addDays(today, 1) });
    notify("Besoin reporté à demain");
    close();
  };

  const row = (item: BringItem) => <li className={`item-row ${item.checked ? "item-checked" : ""}`} key={item.id}>
    <CheckToggle checked={item.checked} label={`${item.checked ? "Décocher" : "Ramener"} ${item.name}`}
      onToggle={() => upsert("bring", { ...item, checked: !item.checked })} />
    <div className="item-copy"><strong>{item.name}</strong>{item.date > today && <small>{shortDate(item.date)}</small>}</div>
    {item.quantity && <span className="quantity">{item.quantity}</span>}
    {!item.checked && item.date <= today && <IconButton icon={CalendarArrowDown} label={`Reporter ${item.name} à demain`} onClick={() => postpone(item)} />}
    <IconButton icon={Pencil} label={`Modifier ${item.name}`} onClick={() => setEditing(item)} />
  </li>;

  return <div className="feature-page">
    <Link to="/" className="back-link"><ArrowLeft size={16} /> Accueil</Link>
    <PageTitle icon={ShoppingBag} title="À ramener" description="Les petites choses à prendre en rentrant."
      action="Ajouter un besoin" onAction={() => setParams({ ajout: "1" })} />
    <button className="inline-card sage" type="button" onClick={() => { setTime(data.settings.bringTime); setTimeOpen(true); }}>
      <span className="mini-icon"><Bell size={19} /></span>
      <div><strong>Rappel dans l’application</strong><small>{data.settings.bringAlerts && alertTime ? `Tous les jours à ${alertTime.replace(":", " h ")}` : "Désactivé"}</small></div>
      <Pencil size={17} />
    </button>
    <div className="list-heading spaced"><h2>Ce soir</h2><span>{pending.length} {pending.length === 1 ? "besoin restant" : "besoins restants"}</span></div>
    {pending.length ? <ul className="surface item-list">{pending.map(row)}</ul> :
      <Empty icon={ShoppingBag} title="Rien à ramener pour ce soir">Vous pouvez ajouter un besoin à tout moment.</Empty>}
    {later.length > 0 && <section className="list-section"><div className="list-heading"><h2><CalendarArrowDown size={19} /> Reportés</h2></div><ul className="surface item-list">{later.map(row)}</ul></section>}
    {purchased.length > 0 && <section className="list-section"><div className="list-heading"><h2><Check size={19} /> Achetés</h2></div><ul className="surface item-list">{purchased.map(row)}</ul></section>}
    {(editing || params.has("ajout")) && <ItemEditor key={editing?.id ?? "new"} title={editing ? "Modifier le besoin" : "Ajouter un besoin"} name={editing?.name} quantity={editing?.quantity}
      onClose={close} onSave={(name, quantity) => {
        upsert("bring", { id: editing?.id ?? id(), name, quantity, date: editing?.date ?? today, checked: editing?.checked ?? false });
        notify(editing ? "Besoin enregistré" : "Besoin ajouté");
        close();
      }} onDelete={editing && (() => { remove("bring", editing.id); notify("Besoin supprimé"); close(); })} />}
    {timeOpen && <Sheet title="Heure de rappel" onClose={() => setTimeOpen(false)}>
      <form className="form" onSubmit={event => {
        event.preventDefault();
        change(current => ({ ...current, settings: { ...current.settings, bringTime: time, bringAlerts: true } }));
        setTimeOpen(false);
        notify("Heure de rappel enregistrée");
      }}>
        <label>Heure personnalisée<input type="time" value={time} onChange={event => setTime(event.target.value)} /></label>
        <p className="muted">Sans heure personnalisée, DarFlow utilise votre heure de retour. Le rappel s’affiche dans l’application.</p>
        <div className="sheet-actions"><Button type="submit">Enregistrer</Button></div>
      </form>
    </Sheet>}
  </div>;
}
