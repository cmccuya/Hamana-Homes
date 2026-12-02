self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  const title = data.title || "Hamana Homes";
  const body = data.body || "A new update is posted.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: new URL("map/icon-192.png", self.registration.scope).href,
      badge: new URL("map/icon-192.png", self.registration.scope).href,
      tag: "hamana-update",
      renotify: true,
      data: { url: new URL("dashboard/", self.registration.scope).href },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = event.notification.data?.url || new URL("dashboard/", self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const open = clients.find((client) => client.url.startsWith(self.registration.scope));
      if (open) return open.focus();
      return self.clients.openWindow(target);
    }),
  );
});
