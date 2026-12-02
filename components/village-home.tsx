import Link from "next/link";
import { event } from "@/lib/event";

export function VillageHome() {
  return (
    <main className="portal gate">
      <section className="gate-yard" aria-hidden="true">
        <p className="gate-mark">Sto. Rosario, Magalang</p>
        <h1>Hamana Homes</h1>
        <p>Pampanga</p>
        <div className="gate-arch">
          <span />
          <i />
          <i />
        </div>
      </section>
      <section className="gate-card">
        <p className="eyebrow">The village</p>
        <h2>Welcome home.</h2>
        <p className="lede">Notices, your household, and the club house live here.</p>
        <div className="landing-actions">
          <Link className="enter" href="/login">
            Sign in
          </Link>
          <Link href="/register">Ask for an account</Link>
        </div>
        <article className="landing-party">
          <p className="eyebrow">{event.dateValue}</p>
          <h3>{event.title}</h3>
          <p>
            {event.dateTime} at the {event.place}.
          </p>
          <Link href="/party">Open the invitation</Link>
        </article>
      </section>
    </main>
  );
}
