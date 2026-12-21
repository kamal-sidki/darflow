import type { SharedHousehold } from "./mergeHousehold";
import type { SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const syncConfigured = Boolean(url && key?.startsWith("sb_publishable_"));

export interface RemoteHousehold {
  id: string;
  revision: number;
  snapshot: SharedHousehold;
}

let clientPromise: Promise<SupabaseClient> | undefined;

function client() {
  if (!syncConfigured || !url || !key) throw new Error("Synchronisation indisponible.");
  const endpoint = url;
  const publishableKey = key;
  clientPromise ??= import("@supabase/supabase-js").then(({ createClient }) => createClient(endpoint, publishableKey, {
    auth: { detectSessionInUrl: false },
  })).catch((error: unknown) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}

async function call<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  const api = await client();
  const { data, error } = await api.rpc(name, args);
  if (error) throw error;
  return data as T;
}

async function connectDevice() {
  const api = await client();
  const current = await api.auth.getSession();
  if (current.error) throw current.error;
  if (!current.data.session) {
    const { error } = await api.auth.signInAnonymously();
    if (error) throw error;
  }
}

export const sharedHousehold = {
  async create(snapshot: SharedHousehold) {
    await connectDevice();
    return call<RemoteHousehold>("darflow_create", { initial_snapshot: snapshot });
  },
  async join(invitation: string) {
    await connectDevice();
    return call<RemoteHousehold | null>("darflow_join", { invitation });
  },
  read: () => call<RemoteHousehold | null>("darflow_read"),
  write: (remote: RemoteHousehold, snapshot: SharedHousehold) => call<RemoteHousehold | null>("darflow_write", {
    house_id: remote.id, previous_revision: remote.revision, next_snapshot: snapshot,
  }),
  invite: () => call<string>("darflow_invite"),
  leave: () => call<null>("darflow_leave"),
};

export async function pushRequest<T>(body: Record<string, unknown>): Promise<T> {
  const api = await client();
  const { data, error } = await api.functions.invoke<T>("darflow-push", { body });
  if (error) {
    const response = error.context;
    const payload = response instanceof Response ? await response.json().catch(() => null) : null;
    throw new Error(typeof payload?.error === "string" ? payload.error : "Le service de notifications est indisponible.");
  }
  return data as T;
}
