import { BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { useHousehold } from "../hooks/household";
import { pushRequest } from "../services/supabaseSync";
import { Button } from "./ui";

interface Device {
  worker: ServiceWorkerRegistration;
  key: string;
  subscription: PushSubscription | null;
  registered: boolean;
}

function publicKey(key: string) {
  const bytes = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
  return Uint8Array.from(bytes, letter => letter.charCodeAt(0));
}

export default function PushSettings() {
  const { shared, notify } = useHousehold();
  const [device, setDevice] = useState<Device>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [check, setCheck] = useState(0);
  const supported = import.meta.env.PROD && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const linked = Boolean(shared.link);

  useEffect(() => {
    if (!linked || !supported) return;
    let current = true;
    void (async () => {
      const worker = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
      if (!worker?.active) throw new Error("Rechargez DarFlow pour terminer l’installation des notifications.");
      const subscription = await worker.pushManager.getSubscription();
      const info = await pushRequest<{ publicKey: string; registered: boolean }>({ action: "info", endpoint: subscription?.endpoint });
      if (current) {
        setDevice({ worker, key: info.publicKey, subscription, registered: info.registered });
        setError("");
      }
    })().catch((failure: unknown) => {
      if (current) setError(failure instanceof Error ? failure.message : "Notifications indisponibles.");
    });
    return () => { current = false; };
  }, [linked, shared.link?.householdId, supported, check]);

  function run(operation: () => Promise<void>) {
    setError("");
    setBusy(true);
    void operation().catch((failure: unknown) => {
      setError(Notification.permission === "denied"
        ? "Autorisez les notifications dans les réglages de votre téléphone."
        : failure instanceof Error ? failure.message : "Impossible de modifier les notifications.");
    }).finally(() => setBusy(false));
  }

  const active = Boolean(linked && device?.registered && device.subscription && supported && Notification.permission === "granted");
  return <section className="surface settings-block data-settings">
    <h2><BellRing size={20} /> Notifications sur ce téléphone</h2>
    <p className="muted">Recevez « À ramener ce soir » et les rappels du foyer même quand DarFlow est fermé.</p>
    {!linked ? <p className="muted">Reliez ce téléphone à votre foyer partagé pour activer les notifications.</p>
      : !supported ? <p className="muted">Sur iPhone, ajoutez DarFlow à l’écran d’accueil, puis ouvrez l’icône installée.</p>
      : <>
        <p className="muted" role="status">{active ? "Activées sur cet appareil" : "Désactivées sur cet appareil"}</p>
        {device && <div className="share-actions">
          {active && device.subscription ? <>
            <Button onClick={() => run(async () => {
              await pushRequest({ action: "test", endpoint: device.subscription?.endpoint });
              notify("Notification de test envoyée");
            })} disabled={busy}>Envoyer un test</Button>
            <Button variant="secondary" onClick={() => run(async () => {
              await pushRequest({ action: "remove", endpoint: device.subscription?.endpoint });
              setDevice({ ...device, registered: false });
              await device.subscription?.unsubscribe();
              setDevice({ ...device, subscription: null, registered: false });
            })} disabled={busy}>Désactiver</Button>
          </> : <Button onClick={() => run(async () => {
            const subscription = device.subscription ?? await device.worker.pushManager.subscribe({
              userVisibleOnly: true, applicationServerKey: publicKey(device.key),
            });
            setDevice({ ...device, subscription });
            await pushRequest({ action: "register", subscription: subscription.toJSON(), zone: Intl.DateTimeFormat().resolvedOptions().timeZone });
            setDevice({ ...device, subscription, registered: true });
            notify("Notifications activées");
          })} disabled={busy}>Activer les notifications</Button>}
        </div>}
        {error && <p className="sync-error" role="alert">{error}</p>}
        {!device && error && <Button variant="secondary" onClick={() => setCheck(value => value + 1)}>Réessayer</Button>}
      </>}
  </section>;
}
