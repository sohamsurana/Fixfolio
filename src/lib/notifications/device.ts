import { removePushDevice, savePushDevice } from "@/app/(app)/notifications/actions";

/** Alerts on this one device, through the browser's own push service. Only for the browser. */
export type DeviceState = "on" | "off" | "blocked" | "unsupported";

const isSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration("/");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export async function deviceState(): Promise<DeviceState> {
  if (!isSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  return Notification.permission === "granted" && (await currentSubscription()) ? "on" : "off";
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  const { ok } = await savePushDevice({ endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" });
  return ok;
}

/** Must start from a tap, because browsers only ask for permission then. */
export async function turnOnDevice(publicKey: string, welcome: { title: string; body: string }): Promise<DeviceState | "failed"> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  await navigator.serviceWorker.register("/alerts.js", { scope: "/" });
  const registration = await navigator.serviceWorker.ready;
  // One made for another key would be refused, so start afresh.
  await (await registration.pushManager.getSubscription())?.unsubscribe();
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  if (!(await save(subscription))) {
    await subscription.unsubscribe();
    return "failed";
  }
  // Shows at once what an alert looks like here, and that nothing on the device holds it back.
  await registration.showNotification(welcome.title, { body: welcome.body, icon: "/alert-icon.png", badge: "/alert-badge.png", data: { url: "/notifications" } });
  return "on";
}

export async function turnOffDevice(): Promise<DeviceState> {
  const subscription = await currentSubscription();
  if (subscription) {
    // Ending it here is what counts. If our copy stays behind, the push service refuses it and it is forgotten then.
    await subscription.unsubscribe();
    await removePushDevice(subscription.endpoint).catch(() => undefined);
  }
  return "off";
}

/** Logging out ends the alerts, so a device that has them on is linked to the new login. */
export async function keepDevice() {
  if ((await deviceState()) !== "on") return;
  const subscription = await currentSubscription();
  if (subscription) await save(subscription);
}
