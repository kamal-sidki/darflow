import webpush from "npm:web-push@3.6.7";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const publicKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const origin = "https://kamal-sidki.github.io";
const cors = {
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
};

interface Subscription {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}
interface VapidKeys { publicKey: string; privateKey: string }
interface Job {
  subscription: Subscription;
  kind: "bring" | "reminder" | "test" | "change";
  tag?: string;
  title?: string;
  body?: string;
}

class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const reply = (data: unknown, status = 200) => Response.json(data, { status, headers: cors });

async function rpc<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  const result = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  if (!result.ok) {
    if (result.status === 401 || result.status === 403) throw new RequestError(403, "Accès au foyer refusé.");
    if (result.status === 400) throw new RequestError(400, "Les réglages de notification sont invalides.");
    console.error("Push database request failed", name, result.status);
    throw new RequestError(503, "Le service de notifications est indisponible.");
  }
  return result.status === 204 ? null as T : await result.json();
}

async function keys() {
  return await rpc<VapidKeys | null>("darflow_push_keys") ??
    await rpc<VapidKeys>("darflow_push_keys", { new_keys: webpush.generateVAPIDKeys() });
}

function validEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const target = new URL(value);
    const host = target.hostname;
    return target.protocol === "https:" && !target.username && !target.password && !target.port && !target.hash
      && (host === "fcm.googleapis.com"
        || host === "updates.push.services.mozilla.com"
        || host === "web.push.apple.com" || host.endsWith(".web.push.apple.com")
        || host.endsWith(".notify.windows.com"));
  } catch {
    return false;
  }
}

function checkedSubscription(value: unknown): Subscription {
  const subscription = value as Partial<Subscription> | undefined;
  if (!validEndpoint(subscription?.endpoint) ||
      !/^[\w-]{87}$/.test(subscription?.keys?.p256dh ?? "") ||
      !/^[\w-]{22}$/.test(subscription?.keys?.auth ?? "")) {
    throw new RequestError(400, "Cet abonnement de notification est invalide.");
  }
  return { endpoint: subscription.endpoint, keys: subscription.keys! };
}

async function send(job: Job, vapid: VapidKeys) {
  const subscription = checkedSubscription(job.subscription);
  const request = webpush.generateRequestDetails(subscription, JSON.stringify({
    kind: job.kind, tag: job.tag, title: job.title, body: job.body,
  }), {
    TTL: 900, urgency: "normal", vapidDetails: { ...vapid, subject: `${origin}/darflow/` },
  });
  const response = await fetch(request.endpoint, {
    method: request.method, headers: request.headers as HeadersInit,
    body: request.body ? new Uint8Array(request.body) : undefined,
    redirect: "error", signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (response?.ok) return true;
  const expired = response?.status === 404 || response?.status === 410;
  console.warn("Push delivery declined", response?.status ?? "network error");
  if (expired || !response || response.status === 429 || response.status >= 500) {
    await rpc("darflow_push_failed", { device_endpoint: subscription.endpoint, event_key: job.tag ?? null, expired });
  }
  if (job.kind === "test" && expired) throw new RequestError(410, "L’abonnement a expiré. Désactivez puis réactivez les notifications.");
  return false;
}

async function userId(request: Request) {
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) throw new RequestError(401, "Connectez ce téléphone à votre foyer.");
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: publicKey, Authorization: authorization } });
  if (!response.ok) throw new RequestError(401, "Connectez ce téléphone à votre foyer.");
  return (await response.json()).id as string;
}

Deno.serve(async request => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return reply({ error: "Méthode indisponible." }, 405);
  try {
    const body = await request.json().catch(() => ({}));
    const action = body?.action;
    if (action === "dispatch") {
      const dispatch = request.headers.get("x-darflow-dispatch");
      if (!dispatch) throw new RequestError(403, "Accès refusé.");
      const [dueJobs, changeJobs] = await Promise.all([
        rpc<Job[]>("darflow_push_due", { dispatcher: dispatch }),
        rpc<Job[]>("darflow_push_events", { dispatcher: dispatch }),
      ]);
      const jobs = [...dueJobs, ...changeJobs];
      if (!jobs.length) return reply({ sent: 0 });
      const vapid = await keys();
      const deliveries = await Promise.allSettled(jobs.map(job => send(job, vapid)));
      return reply({ sent: deliveries.filter(item => item.status === "fulfilled" && item.value).length });
    }

    if (!["info", "register", "test", "remove"].includes(action)) throw new RequestError(400, "Action inconnue.");
    const member_id = await userId(request);
    const subscription = action === "register" ? checkedSubscription(body.subscription) : undefined;
    const endpoint = subscription?.endpoint ?? body.endpoint;
    if ((action !== "info" || endpoint !== undefined) && !validEndpoint(endpoint)) {
      throw new RequestError(400, "Cet abonnement de notification est invalide.");
    }
    const result = await rpc<boolean | Subscription | null>("darflow_push_device", {
      operation: action, member_id, device_endpoint: endpoint ?? null,
      device_subscription: subscription ?? null, device_zone: action === "register" ? body.zone : null,
    });
    if (action === "info") return reply({ publicKey: (await keys()).publicKey, registered: result });
    if (action === "test") {
      if (!result) throw new RequestError(429, "Vérifiez que les notifications sont activées ou patientez 15 secondes avant un nouvel essai.");
      if (!await send({ subscription: result as Subscription, kind: "test" }, await keys())) {
        throw new RequestError(503, "Le téléphone n’a pas accepté la notification de test.");
      }
    }
    return reply({ ok: true });
  } catch (error) {
    if (error instanceof RequestError) return reply({ error: error.message }, error.status);
    console.error("Push request failed", error instanceof Error ? error.name : "unknown");
    return reply({ error: "Le service de notifications est indisponible." }, 503);
  }
});
