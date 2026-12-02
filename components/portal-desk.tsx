"use client";

import { FormEvent, useState } from "react";
import { authHeader, portalApi } from "@/components/portal-gate";

export type Post = {
  id: string;
  kind: "notice" | "event" | "paper";
  tag: string;
  title: string;
  when: string;
  summary: string;
  body: string;
  blocks: string;
  file: string;
};

export function noticeSummary(post: Post) {
  const written = (post.summary || "").trim();
  if (written) return written;
  const first = post.body.split(/(?<=[.!?])\s/)[0] || post.body;
  return first.length > 170 ? `${first.slice(0, 167).trimEnd()}…` : first;
}

const shelves: { id: Post["kind"]; label: string; hint: string }[] = [
  { id: "notice", label: "Notices", hint: "This goes on the notice board." },
  { id: "event", label: "Events", hint: "This goes on the events page." },
  { id: "paper", label: "Papers", hint: "This goes with the village papers." },
];

export function Desk({ posts, onChange }: { posts: Post[]; onChange: (posts: Post[]) => void }) {
  const [kind, setKind] = useState<Post["kind"]>("notice");
  const [editing, setEditing] = useState("");
  const [tag, setTag] = useState("");
  const [title, setTitle] = useState("");
  const [when, setWhen] = useState("");
  const [summary, setSummary] = useState("");
  const [message, setMessage] = useState("");
  const [blocks, setBlocks] = useState("");
  const [file, setFile] = useState("");
  const [pingAgain, setPingAgain] = useState(false);
  const [sent, setSent] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const shelf = shelves.find((item) => item.id === kind) || shelves[0];
  const visible = posts.filter((post) => post.kind === kind);

  function fill(post?: Post) {
    setEditing(post?.id || "");
    setTag(post?.tag || "");
    setTitle(post?.title || "");
    setWhen(post?.when || "");
    setSummary(post?.summary || "");
    setMessage(post?.body || "");
    setBlocks(post?.blocks || "");
    setFile(post?.file || "");
    setPingAgain(false);
    setSent("");
    setError("");
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !message.trim()) {
      setError("Add a title and a message.");
      return;
    }
    const url = portalApi("/admin/posts");
    if (!url) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", ...authHeader() },
        body: JSON.stringify({ id: editing, kind, tag, title, when, summary, body: message, blocks, file, ping: editing ? pingAgain : true }),
      });
      const body = (await response.json()) as { posts?: Post[]; error?: string; pinged?: number; alerts?: boolean };
      if (!response.ok || !body.posts) {
        setError(body.error || "The desk could not save that.");
        return;
      }
      onChange(body.posts);
      const ping = editing ? pingAgain : true;
      fill();
      setSent(
        ping
          ? body.alerts
            ? body.pinged
              ? `Pinged ${body.pinged} ${body.pinged === 1 ? "phone" : "phones"}.`
              : "Saved. No phones have alerts on yet."
            : "Saved. Phone alerts are not connected yet."
          : "Saved.",
      );
    } catch {
      setError("The desk could not be reached. Try again.");
    } finally {
      setPending(false);
    }
  }

  async function remove(post: Post) {
    if (!window.confirm(`Take down “${post.title}”?`)) return;
    const url = portalApi("/admin/posts");
    if (!url) return;
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...authHeader() },
      body: JSON.stringify({ action: "remove", id: post.id }),
    });
    if (!response.ok) return;
    const body = (await response.json()) as { posts?: Post[] };
    if (body.posts) onChange(body.posts);
    if (editing === post.id) fill();
  }

  return (
    <article className="letter">
      <p className="eyebrow">Desk</p>
      <h1>Post for the village.</h1>
      <div className="desk-tabs">
        {shelves.map((item) => (
          <button key={item.id} type="button" className={kind === item.id ? "on" : ""} onClick={() => { setKind(item.id); fill(); }}>
            {item.label}
          </button>
        ))}
      </div>
      <p className="lede">{shelf.hint}</p>
      <form className="composer" onSubmit={send}>
        <label>
          Label
          <input value={tag} onChange={(event) => setTag(event.target.value)} placeholder="Water" />
        </label>
        <label>
          Title
          <input value={title} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label>
          Date
          <input value={when} onChange={(event) => setWhen(event.target.value)} placeholder="Nov 30 – Dec 4" />
        </label>
        <label>
          Summary
          <textarea className="short" value={summary} onChange={(event) => setSummary(event.target.value)} placeholder="Water off 9:00 AM to 5:00 PM, December 1 to 4, for blocks 38 to 42." />
        </label>
        <p className="lede">The dashboard shows this short line. A tap opens the whole letter.</p>
        <label>
          Whole letter
          <textarea className="letter-box" value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <label>
          Blocks
          <input value={blocks} onChange={(event) => setBlocks(event.target.value)} placeholder="25, 26, 32" />
        </label>
        <p className="lede">Leave this blank to reach every block. Or list blocks, like 25, 26, 32. A signed-in phone only gets its own block. A phone that is not signed in gets every update.</p>
        {editing ? (
          <label className="check">
            <input type="checkbox" checked={pingAgain} onChange={(event) => setPingAgain(event.target.checked)} />
            Ping phones again
          </label>
        ) : (
          <p className="lede">Posting pings the phones that turned alerts on.</p>
        )}
        {error ? <p className="gate-error">{error}</p> : null}
        {sent ? <p className="alert-on">{sent}</p> : null}
        <div className="composer-actions">
          <button type="submit" disabled={pending}>{pending ? "Saving…" : editing ? "Save changes" : "Post"}</button>
          {editing ? (
            <button type="button" className="quiet" onClick={() => fill()}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
      {visible.length ? (
        <ul className="roster">
          {visible.map((post) => (
            <li key={post.id}>
              <div>
                <strong>{post.title}</strong>
                <p>
                  {[post.tag, post.when, post.blocks ? `Blocks ${post.blocks}` : "Every block"].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="composer-actions">
                <button type="button" className="quiet" onClick={() => { setKind(post.kind); fill(post); }}>
                  Edit
                </button>
                <button type="button" onClick={() => remove(post)}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing is posted here yet.</p>
      )}
    </article>
  );
}
