/**
 * Runs in the browser's background to show Fixfolio's alerts, even when no page
 * is open. The messages come from supabase/functions/send-phone-alerts. It never
 * touches page loads, so it can't serve anything old.
 */
self.addEventListener("push", (event) => {
  let alert = {};
  try {
    alert = event.data.json();
  } catch {
    // Browsers insist that something is shown, so an unreadable message still says where to look.
  }
  event.waitUntil(self.registration.showNotification(alert.title || "Fixfolio", {
    body: alert.body || "Something at home needs your attention.",
    icon: "/alert-icon.png",
    badge: "/alert-badge.png",
    data: { url: alert.url || "/notifications" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const wanted = new URL(event.notification.data?.url ?? "/notifications", self.location.origin);
  const url = wanted.origin === self.location.origin ? wanted.href : `${self.location.origin}/notifications`;
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window" });
    // Not a page where something may be half typed: a new one opens instead.
    const page = pages.find((client) => !/\/(new|edit|scan)$/.test(new URL(client.url).pathname));
    if (!page) return self.clients.openWindow(url);
    try {
      await page.focus();
      await page.navigate(url);
    } catch {
      await self.clients.openWindow(url);
    }
  })());
});
