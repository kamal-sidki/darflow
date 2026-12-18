import { ArrowRight, Bell, BriefcaseBusiness, CalendarDays, ChevronRight, Clock3, Plus, ShoppingBag, ShoppingBasket, Sun, Utensils } from "lucide-react";
import { Link } from "react-router";
import { useHousehold } from "../hooks/household";
import { bySchedule, longDate, shortDate } from "../utils/dates";
import { CheckToggle, Empty, SectionLink } from "../components/ui";
import { MealPhoto } from "../components/MealPhoto";
import { slots, type MealSlot } from "../types";

const mealOrder: MealSlot[] = ["breakfast", "lunch", "snack", "dinner"];

export default function Home() {
  const { data, today, upsert } = useHousehold();
  const names = [data.settings.firstName, data.settings.secondName].filter(Boolean).join(" et ");
  const shopping = data.products.filter(product => product.list === "today" && !product.checked);
  const bring = data.bring.filter(item => !item.checked && item.date <= today);
  const meals = mealOrder.flatMap(slot => data.meals.filter(meal => meal.slot === slot && meal.date === today));
  const lunchbox = data.meals.find(meal => meal.slot === "lunchbox" && meal.date === today);
  const reminders = data.reminders.filter(item => !item.completed).sort(bySchedule).slice(0, 2);
  const bringTime = data.settings.bringTime || data.settings.returnTime;

  return <div className="home">
    <section className="welcome" aria-labelledby="welcome-title">
      <div className="greeting-date"><Sun size={16} /><span>{longDate(today)}</span></div>
      <h1 id="welcome-title">Bonjour{names ? `, ${names}` : ""}<span> !</span></h1>
      <p>Voici ce qui vous attend aujourd’hui à la maison.</p>
    </section>

    <section className="market-hero" aria-labelledby="bring-title">
      <div className="market-art" aria-hidden="true" />
      <div className="market-content">
        <div className="market-meta"><ShoppingBag size={17} /> <span>Sur le chemin du retour</span></div>
        <h2 id="bring-title">À ramener ce soir</h2>
        <div className="market-summary">
          <span>{bring.length ? `${bring.length} ${bring.length === 1 ? "produit à acheter" : "produits à acheter"}` : "Votre liste est à jour"}</span>
          {bringTime && data.settings.bringAlerts && <span className="market-time"><Clock3 size={14} /> {bringTime.replace(":", " h ")}</span>}
        </div>
        {bring.length > 0 && <ul className="market-chips">{bring.slice(0, 3).map(item => <li key={item.id}>{item.name}</li>)}</ul>}
        <div className="market-actions">
          <Link className="market-link" to="/a-ramener">Voir la liste <ArrowRight size={17} /></Link>
          <Link className="market-add" to="/a-ramener?ajout=1" aria-label="Ajouter à ramener" title="Ajouter à ramener"><Plus size={20} /></Link>
        </div>
      </div>
    </section>

    <div className="dashboard-grid">
      <section className="dashboard-section meals-overview">
        <div className="section-heading"><h2><Utensils size={20} /> Repas du jour</h2><SectionLink to="/repas">Planning</SectionLink></div>
        {meals.length ? <div className="home-meals">
          {meals.map(meal => <Link className="home-meal surface" key={meal.id} to={`/repas?jour=${today}&repas=${meal.slot}`}>
            <MealPhoto photo={meal.photo} />
            <div className="home-meal-copy"><span>{slots[meal.slot]}</span><h3>{meal.name}</h3></div>
          </Link>)}
        </div> : <Empty icon={Utensils} title="Le menu reste à composer"><Link to={`/repas?jour=${today}`}>Planifier un repas</Link></Empty>}
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><h2><ShoppingBasket size={21} /> Courses du jour</h2><SectionLink to="/courses">Tout voir</SectionLink></div>
        {shopping.length ? <div className="surface home-shopping">
          <div className="shopping-meta">{shopping.length} {shopping.length === 1 ? "produit restant" : "produits restants"}</div>
          <ul>{shopping.slice(0, 3).map(item => <li key={item.id}>
            <CheckToggle label={`Acheter ${item.name}`} checked={item.checked} onToggle={() => upsert("products", { ...item, checked: true })} />
            <span>{item.name}</span><small>{item.quantity}</small>
          </li>)}</ul>
        </div> : <Empty icon={ShoppingBasket} title="Vous êtes à jour"><Link to="/courses?ajout=1">Ajouter un produit</Link></Empty>}
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><h2><BriefcaseBusiness size={20} /> Lunch box de demain</h2></div>
        {lunchbox ? <Link className="surface lunch-card" to={`/repas?jour=${today}&repas=lunchbox`}>
          <MealPhoto photo={lunchbox.photo} />
          <strong>{lunchbox.name}</strong><ChevronRight size={17} />
        </Link> : <Empty icon={BriefcaseBusiness} title="Lunch box à prévoir"><Link to={`/repas?jour=${today}&repas=lunchbox`}>Choisir un repas</Link></Empty>}
      </section>

      <section className="dashboard-section">
        <div className="section-heading"><h2><Bell size={20} /> Prochains rappels</h2><SectionLink to="/rappels">Tout voir</SectionLink></div>
        {reminders.length ? <ul className="surface home-reminders">{reminders.map(item =>
          <li key={item.id}><Link to={`/rappels?modifier=${item.id}`}><span className="mini-icon"><CalendarDays size={17} /></span>
            <div><strong>{item.name}</strong><small>{item.date === today ? "Aujourd’hui" : shortDate(item.date)}{item.time && ` · ${item.time}`}</small></div><ChevronRight size={16} /></Link></li>,
        )}</ul> : <Empty icon={Bell} title="Tout est à jour" />}
      </section>
    </div>

    <section className="quick-actions" aria-label="Actions rapides">
      <Link to="/courses?ajout=1"><Plus size={17} /> Ajouter aux courses</Link>
      <Link to="/rappels?ajout=1"><Plus size={17} /> Créer un rappel</Link>
    </section>
  </div>;
}
