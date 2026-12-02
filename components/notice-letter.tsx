"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authHeader, portalApi, readHousehold } from "@/components/portal-gate";
import type { Post } from "@/components/portal-desk";

function letterParts(body: string) {
  return body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const lines = part.split("\n").map((line) => line.trim()).filter(Boolean);
      if (lines.length && lines.every((line) => line.startsWith("- "))) {
        return { kind: "list" as const, lines: lines.map((line) => line.slice(2)) };
      }
      return { kind: "text" as const, lines };
    });
}

export function NoticeLetter() {
  const router = useRouter();
  const params = useSearchParams();
  const id = (params.get("id") || "").trim();
  const [post, setPost] = useState<Post | null>(null);
  const [missing, setMissing] = useState("");

  useEffect(() => {
    const saved = readHousehold();
    const url = portalApi("/board");
    if (!saved || !url) {
      router.replace("/login");
      return;
    }
    fetch(url, { headers: authHeader() })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        const body = (await response.json()) as { posts?: Post[] };
        const found = (body.posts || []).find((item) => item.id === id);
        if (!found) {
          setMissing("This notice is not on your board.");
          return;
        }
        setPost(found);
      })
      .catch(() => setMissing("The notice could not be opened."));
  }, [id, router]);

  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const paper = post?.file ? `${base}/${post.file}` : "";

  return (
    <main className="portal household-file">
      <article className="letter circular">
        <p className="back-top">
          <Link href="/dashboard">Back</Link>
        </p>
        <p className="eyebrow">{post?.tag || "Notice"}</p>
        <h1>{post?.title || (missing ? "Notice" : "Opening the notice.")}</h1>
        {post ? (
          <p className="circular-meta">
            {[post.when, post.blocks ? `Blocks ${post.blocks}` : ""].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        {missing ? <p>{missing}</p> : null}
        {post
          ? letterParts(post.body).map((part) =>
              part.kind === "list" ? (
                <ul key={part.lines.join("|")}>
                  {part.lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              ) : (
                <p key={part.lines.join(" ")}>
                  {part.lines.map((line, index) => (
                    <span key={`${index}-${line}`}>
                      {index ? <br /> : null}
                      {line}
                    </span>
                  ))}
                </p>
              ),
            )
          : null}
        {paper ? (
          <p>
            <a href={paper}>Open the original circular</a>
          </p>
        ) : null}
        <p className="gate-switch">
          <Link href="/dashboard">Back to the village</Link>
        </p>
      </article>
    </main>
  );
}
