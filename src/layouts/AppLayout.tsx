import { Bell, House, Leaf, Settings, ShoppingBasket, ShoppingBag, Utensils, X } from "lucide-react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { useHousehold } from "../hooks/household";
import { bySchedule, localTime } from "../utils/dates";
import { IconButton } from "../components/ui";

const nav = [
  { to: "/", label: "Accueil", icon: House },
  { to: "/courses", label: "Courses", icon: ShoppingBasket },
  { to: "/repas", label: "Repas", icon: Utensils },
  { to: "/rappels", label: "Rappels", icon: Bell },
];

function Alerts() {
  const { data, today, now, change } = useHousehold();
  const time = localTime(now);
  const bringTime = data.settings.bringTime || data.settings.returnTime;
  const bringCount = data.bring.filter(item => !item.checked && item.date <= today).length;
  const bringKey = `bring:${today}`;
  const bringDue = data.settings.bringAlerts && bringTime && time >= bringTime && bringCount > 0 && !data.dismissed.includes(bringKey);
  const task = data.settings.taskAlerts && data.reminders.filter(item =>
    !item.completed && item.date <= today && (item.date < today || !item.time || item.time <= time) &&
    !data.dismissed.includes(`task:${today}:${item.id}`),
  ).sort(bySchedule)[0];
  if (!bringDue && !task) return null;
  const key = bringDue ? bringKey : `task:${today}:${task && task.id}`;
  return <aside className="alert-banner" aria-live="polite">
    {bringDue ? <ShoppingBag size={18} /> : <Bell size={18} />}
    <Link to={bringDue ? "/a-ramener" : "/rappels"}>
      {bringDue ? `${bringCount} ${bringCount === 1 ? "produit à ramener" : "produits à ramener"} en rentrant` : task && task.name}
    </Link>
    <IconButton icon={X} label="Masquer ce rappel pour aujourd’hui" onClick={() =>
      change(current => ({ ...current, dismissed: [...current.dismissed.filter(item => item.includes(today)), key] }))} />
  </aside>;
}

export default function AppLayout() {
  const { data, notice } = useHousehold();
  const location = useLocation();
  const content = useRef<HTMLElement>(null);
  const [scrolledPath, setScrolledPath] = useState(location.pathname);
  useEffect(() => {
    if (scrolledPath !== location.pathname) {
      window.scrollTo(0, 0);
      setScrolledPath(location.pathname);
    }
  }, [location.pathname, scrolledPath]);

  return <>
    <a className="skip-link" href="#contenu" onClick={event => {
      event.preventDefault();
      content.current?.focus();
      content.current?.scrollIntoView();
    }}>Aller au contenu</a>
    <header className="topbar">
      <div className="topbar-inner">
        <Link className="wordmark" to="/" aria-label="DarFlow, accueil">
          <span className="brand-mark"><House size={21} strokeWidth={1.7} /><Leaf className="brand-leaf" size={11} strokeWidth={2} /></span>
          <span>Dar<span className="wordmark-accent">Flow</span><i /></span>
        </Link>
        <div className="topbar-tools">
          <span className="topbar-household">{data.settings.household}</span>
          <Link className="settings-link icon-button" to="/parametres" aria-label="Paramètres" title="Paramètres"><Settings size={20} /></Link>
        </div>
      </div>
    </header>
    <main id="contenu" className="main-wrap" ref={content} tabIndex={-1}>
      <Alerts />
      <motion.div key={location.pathname} initial={{ y: 4 }} animate={{ y: 0 }} transition={{ duration: 0.16 }}>
        <Outlet />
      </motion.div>
    </main>
    <nav className="bottom-nav" aria-label="Navigation principale">
      <div className="nav-inner">
        {nav.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end={to === "/"}>
          <span className="nav-icon"><Icon size={21} strokeWidth={1.85} /></span><span>{label}</span>
        </NavLink>)}
      </div>
    </nav>
    <div className="toast-region" role="status">{notice && <motion.div className="toast" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>{notice}</motion.div>}</div>
  </>;
}
