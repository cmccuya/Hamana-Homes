"use client";

import { useEffect, useState } from "react";
import { authHeader, portalApi } from "@/lib/portal-session";

export function AlertBell({ signedIn, blockLot }: { signedIn: boolean; blockLot?: string }) {
  const [state, setState] = useState<"unknown" | "on" | "off" | "blocked" | "missing">("unknown");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const block = (blockLot || "").match(/\d+/)?.[0] || "";

  useEffect(() => {
    if (!("Notification" in window)) {
      setState("missing");
      return;
    }
    if (Notification.permission !== "granted") {
      setState(Notification.permission === "denied" ? "blocked" : "off");
      return;
    }
    let live = true;
    subscribe()
      .then(() => {
        if (live) setState("on");
      })
      .catch((error) => {
        if (!live) return;
        setState("missing");
        setNote(alertProblem(error));
      });
    return () => {
      live = false;
    };
  }, [signedIn, blockLot]);

  async function enable() {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setNote("This phone cannot take alerts yet.");
      return;
    }
    setPending(true);
    setNote("");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState("blocked");
        setNote("Alerts stay off until this phone allows them.");
        return;
      }
      await subscribe();
      setState("on");
      setNote(signedIn ? "This phone will be pinged for your block." : "This phone will be pinged for every update.");
    } catch (error) {
      setState("missing");
      setNote(alertProblem(error));
    } finally {
      setPending(false);
    }
  }

  const copy = signedIn
    ? `Signed in${block ? ` on block ${block}` : ""}. This phone is pinged for that block, and for updates meant for every block.`
    : "Not signed in. This phone is pinged for every update.";

  return (
    <section className="alert-card">
      <p className="eyebrow">Phone alerts</p>
      <p>{copy}</p>
      <p className="alert-help">On iPhone, add Hamana Homes to the Home Screen first, then turn alerts on.</p>
      {state === "on" ? (
        <p className="alert-on">Alerts are on for this phone.</p>
      ) : (
        <button type="button" onClick={enable} disabled={pending}>
          {pending ? "Turning on…" : "Turn on alerts"}
        </button>
      )}
      {note ? <p className="alert-help">{note}</p> : null}
    </section>
  );
}

export async function syncAlerts() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  const registration = await navigator.serviceWorker.getRegistration(scope());
  const existing = registration ? await registration.pushManager.getSubscription() : null;
  if (!existing) return;
  await storeSubscription(existing);
}

async function subscribe() {
  const registration = await navigator.serviceWorker.register(script(), { scope: scope() });
  const ready = await navigator.serviceWorker.ready;
  const current = (registration || ready).pushManager;
  const existing = await current.getSubscription();
  const subscription =
    existing ||
    (await current.subscribe({
      userVisibleOnly: true,
      applicationServerKey: await serverKey(),
    }));
  await storeSubscription(subscription);
}

async function storeSubscription(subscription: PushSubscription) {
  const url = portalApi("/push/subscribe");
  if (!url) throw new Error("Alerts are not connected yet.");
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", ...authHeader() },
    body: JSON.stringify(subscription.toJSON()),
  });
  if (!response.ok) throw new Error("Alerts could not be saved for this phone.");
}

async function serverKey() {
  const url = portalApi("/push/key");
  if (!url) throw new Error("Alerts are not connected yet.");
  const response = await fetch(url);
  const body = (await response.json()) as { publicKey?: string; error?: string };
  if (!response.ok || !body.publicKey) throw new Error(body.error || "Alerts are not connected yet.");
  return bytesFromB64Url(body.publicKey);
}

function alertProblem(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (/push service/i.test(message)) {
    return "This browser cannot take alerts. On your phone, add Hamana Homes to the Home Screen and turn alerts on there.";
  }
  return message || "Alerts could not be turned on.";
}

function scope() {
  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  return `${base}/`;
}

function script() {
  return `${scope()}alerts-sw.js`;
}

function bytesFromB64Url(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) out[index] = binary.charCodeAt(index);
  return out;
}
