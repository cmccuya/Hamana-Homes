"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertBell, syncAlerts } from "@/components/alert-bell";
import { portalApi, rememberHousehold, rememberToken } from "@/lib/portal-session";

export type { Household } from "@/lib/portal-session";
export { authHeader, forgetHousehold, portalApi, readHousehold, rememberHousehold, rememberToken } from "@/lib/portal-session";

export function Gate() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function enter(event: FormEvent) {
    event.preventDefault();
    const address = email.trim().toLowerCase();
    if (!address || !password) {
      setError("Enter your email and password.");
      return;
    }
    const url = portalApi("/auth/login");
    if (!url) {
      setError("The gate is not connected yet.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: address, password }),
      });
      const body = (await response.json()) as {
        token?: string;
        name?: string;
        blockLot?: string;
        email?: string;
        phone?: string;
        street?: string;
        role?: "admin" | "resident";
        error?: string;
      };
      if (!response.ok || !body.token || !body.name || !body.blockLot) {
        setError(body.error || "That email or password does not match an account.");
        return;
      }
      rememberToken(body.token);
      rememberHousehold({
        name: body.name,
        blockLot: body.blockLot,
        email: body.email || address,
        phone: body.phone || "",
        street: body.street || "",
        role: body.role || "resident",
      });
      await syncAlerts();
      router.push("/dashboard");
    } catch {
      setError("The gate could not be reached. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="portal gate">
      <section className="gate-yard" aria-hidden="true">
        <p className="gate-mark">The village gate</p>
        <h1>Hamana Homes</h1>
        <p>Sto. Rosario, Magalang, Pampanga</p>
        <div className="gate-arch">
          <span />
          <i />
          <i />
        </div>
      </section>
      <section className="gate-card">
        <p className="eyebrow">Resident account</p>
        <h2>Come in, neighbor.</h2>
        <p className="lede">Only a household with an account can open the notice board.</p>
        <form onSubmit={enter}>
          <label>
            Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" />
          </label>
          <label>
            Password
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
          </label>
          {error ? <p className="gate-error">{error}</p> : null}
          <button type="submit" disabled={pending}>{pending ? "Checking…" : "Sign in"}</button>
        </form>
        <p className="gate-switch">
          New here? <Link href="/register">Ask for an account</Link>
        </p>
        <AlertBell signedIn={false} />
      </section>
    </main>
  );
}
