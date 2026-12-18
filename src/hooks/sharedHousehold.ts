import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { HouseholdState } from "../services/household";
import { mergeHouseholds, sameHousehold, sharedSnapshot } from "../services/mergeHousehold";
import { sharedHousehold, syncConfigured } from "../services/supabaseSync";

type Connection = "ready" | "syncing" | "offline" | "error";
type Store = (next: HouseholdState) => void;

export function useSharedHousehold(state: HouseholdState, latest: RefObject<HouseholdState>, store: Store) {
  const [connection, setConnection] = useState<Connection>("ready");
  const active = useRef(false);
  const action = useRef(false);
  const dirty = state.link && !sameHousehold(state.link.baseline, sharedSnapshot(state.data));

  const sync = useCallback(async () => {
    const current = latest.current;
    if (!syncConfigured || !current.link || active.current || action.current) return;
    if (!navigator.onLine) { setConnection("offline"); return; }
    active.current = true;
    try {
      const before = sharedSnapshot(current.data);
      for (let attempt = 0; attempt < 4; attempt++) {
        const remote = await sharedHousehold.read();
        if (!remote || remote.id !== current.link.householdId) throw new Error("Lien du foyer indisponible");
        const merged = mergeHouseholds(current.link.baseline, before, remote.snapshot);
        const saved = sameHousehold(merged, remote.snapshot) ? remote : await sharedHousehold.write(remote, merged);
        if (!saved) continue;

        const after = latest.current;
        if (action.current || after.link?.householdId !== saved.id || after.link.baseline !== current.link.baseline) return;
        const currentData = mergeHouseholds(before, sharedSnapshot(after.data), saved.snapshot);
        const changed = !sameHousehold(after.link.baseline, saved.snapshot);
        if (changed || !sameHousehold(sharedSnapshot(after.data), currentData)) {
          store({
            data: { ...currentData, dismissed: after.data.dismissed },
            link: { householdId: saved.id, baseline: saved.snapshot, syncedAt: new Date().toISOString() },
          });
        }
        setConnection("ready");
        return;
      }
      setConnection("error");
    } catch {
      setConnection(navigator.onLine ? "error" : "offline");
    } finally {
      active.current = false;
    }
  }, [latest, store]);

  useEffect(() => {
    if (!state.link) return;
    const refresh = () => { if (!document.hidden) void sync(); };
    const offline = () => setConnection("offline");
    const timer = window.setInterval(refresh, 8000);
    const initial = window.setTimeout(refresh, 0);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", offline);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", offline);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [state.link?.householdId, sync]);

  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => void sync(), 450);
    return () => window.clearTimeout(timer);
  }, [dirty, state.data, sync]);

  async function bind(invitation?: string) {
    if (action.current) return;
    action.current = true;
    setConnection("syncing");
    try {
      const initial = sharedSnapshot(latest.current.data);
      const remote = invitation ? await sharedHousehold.join(invitation) : await sharedHousehold.create(initial);
      if (!remote) throw new Error("Cette invitation est invalide ou a expiré.");
      const current = latest.current;
      const data = mergeHouseholds(initial, sharedSnapshot(current.data), remote.snapshot);
      store({
        data: { ...data, dismissed: invitation ? [] : current.data.dismissed },
        link: { householdId: remote.id, baseline: remote.snapshot, syncedAt: new Date().toISOString() },
      });
      setConnection("ready");
    } catch (error) {
      setConnection(navigator.onLine ? "error" : "offline");
      throw error;
    } finally {
      action.current = false;
    }
  }

  async function disconnect() {
    if (action.current || active.current) throw new Error("Attendez la fin de la synchronisation.");
    action.current = true;
    try {
      await sharedHousehold.leave();
      store({ data: latest.current.data });
      setConnection("ready");
    } finally {
      action.current = false;
    }
  }

  return {
    available: syncConfigured,
    link: state.link,
    connection,
    dirty: Boolean(dirty),
    sync,
    bind,
    disconnect,
    invite: sharedHousehold.invite,
  };
}
