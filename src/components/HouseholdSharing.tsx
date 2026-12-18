import { Cloud, Copy, Link2, RefreshCw } from "lucide-react";
import { useState } from "react";
import { useHref, useSearchParams } from "react-router";
import { useHousehold } from "../hooks/household";
import { Button, Confirm, Sheet } from "./ui";

export default function HouseholdSharing() {
  const { shared, notify } = useHousehold();
  const [params, setParams] = useSearchParams();
  const [code, setCode] = useState(params.get("invitation") ?? "");
  const [confirming, setConfirming] = useState<"disconnect" | "join">();
  const [invite, setInvite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const settingsHref = useHref("/parametres");
  const token = code.toLowerCase().trim().replace(/[-\s]/g, "");
  const inviteUrl = invite ? new URL(`${settingsHref}?invitation=${invite}`, window.location.href).href : "";

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError("");
    try { await operation(); }
    catch (failure) {
      setError(failure instanceof Error ? failure.message : "Le foyer est inaccessible. Réessayez dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  const title = <h2><Cloud size={20} /> Foyer partagé</h2>;
  if (!shared.available) {
    return <section className="surface settings-block data-settings">{title}
      <p className="muted">La synchronisation en ligne n’est pas encore configurée.</p>
    </section>;
  }

  const status = shared.connection === "offline" ? "Hors connexion"
    : shared.connection === "error" ? "Synchronisation à réessayer"
    : shared.dirty || shared.connection === "syncing" ? "Modifications en attente"
    : "À jour";

  return <section className="surface settings-block data-settings">
    {title}
    {shared.link ? <>
      <p className="muted">Les courses, les repas et les rappels sont partagés avec les appareils reliés à ce foyer.</p>
      <p className="muted" role="status">{status}</p>
      <div className="share-actions">
        <Button onClick={() => void run(async () => setInvite(await shared.invite()))} disabled={busy}><Link2 size={17} /> Inviter un téléphone</Button>
        <Button variant="secondary" onClick={() => void shared.sync()} disabled={busy}><RefreshCw size={17} /> Synchroniser</Button>
        <Button variant="secondary" onClick={() => setConfirming("disconnect")} disabled={busy}>Délier cet appareil</Button>
      </div>
    </> : <>
      <p className="muted">Créez un foyer partagé depuis le téléphone qui contient les listes à conserver, puis invitez le second téléphone.</p>
      <div className="share-actions">
        <Button disabled={busy} onClick={() => void run(async () => {
          await shared.bind();
          notify("Foyer partagé activé");
        })}>Créer un foyer partagé</Button>
      </div>
      <form className="form" onSubmit={event => {
        event.preventDefault();
        if (/^[0-9a-f]{32}$/.test(token)) setConfirming("join");
        else setError("Vérifiez le code d’invitation.");
      }}>
        <label>Code d’invitation<input autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={64}
          value={code} onChange={event => setCode(event.target.value)} placeholder="Code du premier téléphone" /></label>
        <Button variant="secondary" type="submit" disabled={busy}>Rejoindre le foyer</Button>
      </form>
    </>}
    {error && <p className="sync-error" role="alert">{error}</p>}
    {invite && <Sheet title="Inviter un téléphone" onClose={() => setInvite("")}>
      <div className="form">
        <p className="muted">L’invitation est valable 20 minutes et peut être utilisée une fois.</p>
        <label>Lien d’invitation<input readOnly value={inviteUrl} onFocus={event => event.target.select()} /></label>
        <label>Code d’invitation<input readOnly value={invite} onFocus={event => event.target.select()} /></label>
        <Button onClick={() => {
          void navigator.clipboard.writeText(inviteUrl).then(() => notify("Lien copié")).catch(() => {
            const field = document.querySelector<HTMLInputElement>("dialog input[readonly]");
            field?.focus();
            field?.select();
          });
        }}><Copy size={16} /> Copier le lien</Button>
      </div>
    </Sheet>}
    {confirming === "join" && <Confirm title="Rejoindre le foyer partagé ?" action="Rejoindre" onClose={() => setConfirming(undefined)} onConfirm={() => {
      setConfirming(undefined);
      void run(async () => {
        await shared.bind(token);
        setParams({}, { replace: true });
        notify("Foyer partagé rejoint");
      });
    }}>Les données partagées remplaceront les listes, les repas et les rappels actuels sur cet appareil.</Confirm>}
    {confirming === "disconnect" && <Confirm title="Délier cet appareil ?" action="Délier" onClose={() => setConfirming(undefined)} onConfirm={() => {
      setConfirming(undefined);
      void run(async () => {
        await shared.disconnect();
        notify("Appareil délié du foyer");
      });
    }}>Cet appareil conserve sa copie des données et cesse de recevoir les mises à jour du foyer.</Confirm>}
  </section>;
}
