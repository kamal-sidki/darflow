self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data?.json() ?? {}; } catch { payload = {}; }
  const content = {
    bring: { title: "À ramener ce soir", body: "Un besoin du foyer vous attend." },
    reminder: { title: "Rappel du foyer", body: "Un rappel est prévu aujourd’hui." },
    test: { title: "DarFlow", body: "Les notifications fonctionnent sur ce téléphone." },
  }[payload.kind] ?? { title: payload.title || "DarFlow", body: payload.body || "Le foyer a été mis à jour." };
  event.waitUntil(self.registration.showNotification(content.title, {
    body: content.body, icon: "./icon-192.png", badge: "./icon-192.png", tag: payload.tag || undefined,
    data: { url: "./" },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(windows => {
    const existing = windows.find(client => "focus" in client);
    return existing ? existing.focus() : clients.openWindow(event.notification.data?.url || "./");
  }));
});
