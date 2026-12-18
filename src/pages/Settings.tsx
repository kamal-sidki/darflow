import { ArrowLeft, Bell, Clock3, House, Settings as SettingsIcon, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button, Confirm, PageTitle } from "../components/ui";
import { emptyHousehold } from "../data/demo";
import { useHousehold } from "../hooks/household";

export default function Settings() {
  const { data, change, notify } = useHousehold();
  const [settings, setSettings] = useState(data.settings);
  const [reset, setReset] = useState(false);

  return <div className="feature-page">
    <Link className="back-link" to="/"><ArrowLeft size={16} /> Accueil</Link>
    <PageTitle icon={SettingsIcon} title="Paramètres" description="Personnalisez votre foyer et ses rappels." />
    <form className="settings-form" onSubmit={event => {
      event.preventDefault();
      const updated = { ...settings, household: settings.household.trim() || "Notre foyer", firstName: settings.firstName.trim(), secondName: settings.secondName.trim() };
      change(current => ({ ...current, settings: updated }));
      setSettings(updated);
      notify("Paramètres enregistrés");
    }}>
      <section className="surface settings-block form">
        <h2><House size={20} /> Mon foyer</h2>
        <label>Nom du foyer<input maxLength={50} value={settings.household} onChange={event => setSettings({ ...settings, household: event.target.value })} /></label>
        <div className="form-columns">
          <label>Premier prénom<input maxLength={40} value={settings.firstName} onChange={event => setSettings({ ...settings, firstName: event.target.value })} /></label>
          <label>Second prénom<input maxLength={40} value={settings.secondName} onChange={event => setSettings({ ...settings, secondName: event.target.value })} /></label>
        </div>
        <label><span className="inline-label"><Clock3 size={16} /> Heure habituelle de retour</span><input type="time" value={settings.returnTime} onChange={event => setSettings({ ...settings, returnTime: event.target.value })} /></label>
      </section>
      <section className="surface settings-block">
        <h2><Bell size={20} /> Rappels dans l’application</h2>
        <label className="setting-toggle"><span><strong>À ramener</strong><small>À l’heure choisie ou à votre heure de retour</small></span>
          <input type="checkbox" role="switch" checked={settings.bringAlerts} onChange={event => setSettings({ ...settings, bringAlerts: event.target.checked })} /></label>
        <label className="setting-toggle"><span><strong>Tâches et rendez-vous</strong><small>À la date et à l’heure de vos rappels</small></span>
          <input type="checkbox" role="switch" checked={settings.taskAlerts} onChange={event => setSettings({ ...settings, taskAlerts: event.target.checked })} /></label>
      </section>
      <div className="settings-actions"><Button type="submit">Enregistrer les paramètres</Button></div>
    </form>
    <section className="surface settings-block data-settings">
      <h2><Trash2 size={19} /> Données locales</h2>
      <p className="muted">Effacez les listes, repas, rappels et préférences de ce foyer sur cet appareil.</p>
      <Button variant="danger" onClick={() => setReset(true)}>Réinitialiser les données</Button>
    </section>
    {reset && <Confirm title="Réinitialiser le foyer ?" action="Tout effacer" onClose={() => setReset(false)} onConfirm={() => {
      const empty = emptyHousehold();
      change(() => empty);
      setSettings(empty.settings);
      setReset(false);
      notify("Foyer réinitialisé");
    }}>Toutes les données locales de DarFlow seront supprimées.</Confirm>}
  </div>;
}
