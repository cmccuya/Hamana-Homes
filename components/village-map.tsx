"use client";

import { ChangeEvent, CSSProperties, FormEvent, PointerEvent as ReactPointerEvent, useEffect, useMemo, useRef, useState } from "react";
import styles from "./village-map.module.css";
import { PLAN_H, PLAN_W, VillagePlan } from "./village-plan";
import {
  House,
  compareHouses,
  deleteHouse,
  houseMatches,
  housePlace,
  houseTitle,
  housesFromFile,
  loadHouses,
  replaceHouses,
  saveHouse,
} from "@/lib/houses";

type View = { x: number; y: number; scale: number };
type Point = { x: number; y: number };
type Draft = { id?: string; x: number; y: number };
type FormState = { street: string; block: string; lot: string; name: string; phone: string; note: string };

const EMPTY_FORM: FormState = { street: "", block: "", lot: "", name: "", phone: "", note: "" };
const MAX_ZOOM = 14;

export function VillageMap() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<View>({ x: 0, y: 0, scale: 1 });
  const sizeRef = useRef({ w: 0, h: 0 });
  const pointers = useRef(new Map<number, Point>());
  const origins = useRef(new Map<number, Point>());
  const pinchRef = useRef<{ dist: number; scale: number; cx: number; cy: number; tx: number; ty: number } | null>(null);
  const panRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null);
  const movedRef = useRef(false);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  const tapTimer = useRef<number | null>(null);

  const [view, setView] = useState<View>(viewRef.current);
  const [ready, setReady] = useState(false);
  const [houses, setHouses] = useState<House[]>([]);
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [moving, setMoving] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [error, setError] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [pendingFile, setPendingFile] = useState<House[] | null>(null);
  const [storageNote, setStorageNote] = useState("");

  const matches = useMemo(
    () => (query.trim() ? houses.filter((house) => houseMatches(house, query)).slice(0, 8) : []),
    [houses, query],
  );
  const closeEnough = ready && view.scale > fitScale() * 2.4;

  useEffect(() => {
    sizeRef.current = { w: PLAN_W, h: PLAN_H };
    setReady(true);
    requestAnimationFrame(() => showAll());
  }, []);

  useEffect(() => {
    let gone = false;
    loadHouses()
      .then((rows) => {
        if (!gone) setHouses(rows);
      })
      .catch(() => {
        if (!gone) setStorageNote("This phone could not open the saved houses.");
      });
    return () => {
      gone = true;
    };
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register(`${base}/map/sw.js`).catch(() => undefined);
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const factor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomFrom(event.clientX, event.clientY, viewRef.current, viewRef.current.scale * factor);
    };
    const onResize = () => {
      const next = clampView(viewRef.current);
      viewRef.current = next;
      setView(next);
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("resize", onResize);
    return () => {
      viewport.removeEventListener("wheel", onWheel);
      window.removeEventListener("resize", onResize);
      if (tapTimer.current) window.clearTimeout(tapTimer.current);
    };
  }, []);

  function commit(next: View) {
    const clamped = clampView(next);
    viewRef.current = clamped;
    setView(clamped);
  }

  function fitScale() {
    const viewport = viewportRef.current;
    const { w, h } = sizeRef.current;
    if (!viewport || !w || !h) return 1;
    return Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
  }

  function clampView(next: View): View {
    const viewport = viewportRef.current;
    const { w, h } = sizeRef.current;
    if (!viewport || !w || !h) return next;
    const fit = Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
    const scale = Math.min(Math.max(next.scale, fit), fit * MAX_ZOOM);
    const width = w * scale;
    const height = h * scale;
    const vw = viewport.clientWidth;
    const vh = viewport.clientHeight;
    const x = width <= vw ? (vw - width) / 2 : Math.min(0, Math.max(vw - width, next.x));
    const y = height <= vh ? (vh - height) / 2 : Math.min(0, Math.max(vh - height, next.y));
    return { x, y, scale };
  }

  function showAll() {
    const viewport = viewportRef.current;
    const { w, h } = sizeRef.current;
    if (!viewport || !w || !h) return;
    const scale = Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
    commit({ scale, x: (viewport.clientWidth - w * scale) / 2, y: (viewport.clientHeight - h * scale) / 2 });
  }

  function zoomFrom(clientX: number, clientY: number, origin: View, scale: number) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const ratio = scale / origin.scale;
    commit({ scale, x: px - (px - origin.x) * ratio, y: py - (py - origin.y) * ratio });
  }

  function zoomBy(factor: number) {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const rect = viewport.getBoundingClientRect();
    const origin = viewRef.current;
    zoomFrom(rect.left + rect.width / 2, rect.top + rect.height / 2, origin, origin.scale * factor);
  }

  function flyTo(house: House) {
    const viewport = viewportRef.current;
    const { w, h } = sizeRef.current;
    if (!viewport || !w || !h) return;
    const fit = Math.min(viewport.clientWidth / w, viewport.clientHeight / h);
    const scale = Math.min(fit * 6, fit * MAX_ZOOM);
    commit({
      scale,
      x: viewport.clientWidth / 2 - house.x * w * scale,
      y: viewport.clientHeight / 2 - house.y * h * scale,
    });
  }

  function openHouse(house: House) {
    setDraft({ id: house.id, x: house.x, y: house.y });
    setForm({
      street: house.street,
      block: house.block,
      lot: house.lot,
      name: house.name,
      phone: house.phone,
      note: house.note,
    });
    setMoving(false);
    setError("");
    setConfirmRemove(false);
    setListOpen(false);
    setQuery("");
    flyTo(house);
  }

  function closeSheet() {
    setDraft(null);
    setForm(EMPTY_FORM);
    setMoving(false);
    setError("");
    setConfirmRemove(false);
  }

  function placeAt(clientX: number, clientY: number) {
    const stage = viewportRef.current?.querySelector("[data-stage]") as HTMLElement | null;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    const x = (clientX - rect.left) / rect.width;
    const y = (clientY - rect.top) / rect.height;
    if (x < 0 || y < 0 || x > 1 || y > 1) return;

    const spot = readSpot(clientX, clientY);
    if (moving && draft?.id) {
      setDraft({ ...draft, x, y });
      setMoving(false);
      return;
    }
    if (draft?.id) return;
    if (draft) {
      setDraft({ x, y });
      if (spot.block) setForm((current) => ({ ...current, block: spot.block, street: spot.street || current.street }));
      return;
    }
    setForm({ ...EMPTY_FORM, block: spot.block, street: spot.street });
    setError("");
    setDraft({ x, y });
  }

  function handleTap(clientX: number, clientY: number) {
    const now = Date.now();
    const last = lastTap.current;
    const doubled = now - last.t < 280 && Math.hypot(clientX - last.x, clientY - last.y) < 24;
    lastTap.current = { t: now, x: clientX, y: clientY };
    if (tapTimer.current) window.clearTimeout(tapTimer.current);
    if (doubled) {
      zoomFrom(clientX, clientY, viewRef.current, viewRef.current.scale * 2);
      return;
    }
    tapTimer.current = window.setTimeout(() => placeAt(clientX, clientY), 280);
  }

  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = { x: event.clientX, y: event.clientY };
    pointers.current.set(event.pointerId, point);
    origins.current.set(event.pointerId, point);
    movedRef.current = false;
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchRef.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        scale: viewRef.current.scale,
        cx: (a.x + b.x) / 2,
        cy: (a.y + b.y) / 2,
        tx: viewRef.current.x,
        ty: viewRef.current.y,
      };
      panRef.current = null;
    } else {
      panRef.current = { x: event.clientX, y: event.clientY, tx: viewRef.current.x, ty: viewRef.current.y };
    }
  }

  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId)) return;
    const origin = origins.current.get(event.pointerId);
    if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8) movedRef.current = true;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

    const pinch = pinchRef.current;
    if (pinch && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      zoomFrom(pinch.cx, pinch.cy, { x: pinch.tx, y: pinch.ty, scale: pinch.scale }, pinch.scale * (dist / pinch.dist));
      return;
    }
    const pan = panRef.current;
    if (!pan || movedRef.current === false) return;
    commit({
      scale: viewRef.current.scale,
      x: pan.tx + (event.clientX - pan.x),
      y: pan.ty + (event.clientY - pan.y),
    });
  }

  function onPointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    const wasDown = pointers.current.has(event.pointerId);
    pointers.current.delete(event.pointerId);
    origins.current.delete(event.pointerId);
    if (pointers.current.size === 0) {
      pinchRef.current = null;
      panRef.current = null;
      if (wasDown && !movedRef.current) handleTap(event.clientX, event.clientY);
      return;
    }
    const remaining = [...pointers.current.values()][0];
    pinchRef.current = null;
    panRef.current = { x: remaining.x, y: remaining.y, tx: viewRef.current.x, ty: viewRef.current.y };
    movedRef.current = true;
  }

  async function onSave(event: FormEvent) {
    event.preventDefault();
    if (!draft) return;
    if (!form.block.trim() || !form.lot.trim()) {
      setError("Block and lot are needed so you can search for it.");
      return;
    }
    const house: House = {
      id: draft.id ?? crypto.randomUUID(),
      x: draft.x,
      y: draft.y,
      street: form.street.trim(),
      block: form.block.trim(),
      lot: form.lot.trim(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      note: form.note.trim(),
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveHouse(house);
    } catch {
      setError("This phone could not save that house.");
      return;
    }
    setHouses((current) => [...current.filter((item) => item.id !== house.id), house].sort(compareHouses));
    setDraft({ id: house.id, x: house.x, y: house.y });
    setError("");
    setMoving(false);
    setConfirmRemove(false);
  }

  async function onRemove() {
    if (!draft?.id) return;
    if (!confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    try {
      await deleteHouse(draft.id);
    } catch {
      setError("This phone could not remove that house.");
      return;
    }
    setHouses((current) => current.filter((item) => item.id !== draft.id));
    closeSheet();
  }

  function downloadCopy() {
    const blob = new Blob([JSON.stringify(houses, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "hamana-houses.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed = housesFromFile(JSON.parse(await file.text()));
      if (houses.length > 0) setPendingFile(parsed);
      else {
        await replaceHouses(parsed);
        setHouses([...parsed].sort(compareHouses));
      }
    } catch {
      setStorageNote("That file is not a house list.");
    }
  }

  async function confirmImport() {
    if (!pendingFile) return;
    try {
      await replaceHouses(pendingFile);
      setHouses([...pendingFile].sort(compareHouses));
      setPendingFile(null);
      setStorageNote("");
    } catch {
      setStorageNote("This phone could not load that file.");
    }
  }

  const savedSpots = houses.map((house) => (draft?.id === house.id ? { ...house, x: draft.x, y: draft.y } : house));

  return (
    <main className={styles.finder}>
      <div
        ref={viewportRef}
        className={styles.viewport}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div
          data-stage
          className={styles.stage}
          style={{
            width: PLAN_W,
            height: PLAN_H,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
          }}
        >
          <VillagePlan />
        </div>
        {savedSpots.map((house) => (
          <button
            key={house.id}
            type="button"
            className={`${styles.pin} ${draft?.id === house.id ? styles.pinOn : ""}`}
            style={pinStyle(house.x, house.y, view, sizeRef.current)}
            aria-label={houseTitle(house)}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => openHouse(houses.find((item) => item.id === house.id) ?? house)}
          >
            {closeEnough ? house.lot || house.block : ""}
          </button>
        ))}
        {draft && !draft.id ? (
          <span className={styles.draftPin} style={pinStyle(draft.x, draft.y, view, sizeRef.current)} aria-hidden>
            New
          </span>
        ) : null}
        {ready && houses.length === 0 && !draft ? (
          <p className={styles.hint}>Tap a block. The street fills in, then add the lot.</p>
        ) : null}
      </div>

      <form className={styles.bar} role="search" onSubmit={(event) => event.preventDefault()}>
        <input
          className={styles.search}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Name, street, block, or lot"
          aria-label="Search houses"
          autoComplete="off"
        />
        {matches.length > 0 ? (
          <ul className={styles.results}>
            {matches.map((house) => (
              <li key={house.id}>
                <button type="button" onClick={() => openHouse(house)}>
                  <strong>{house.name || housePlace(house) || "House"}</strong>
                  <span className={styles.place}>{[house.street, housePlace(house)].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </form>

      <div className={styles.tools}>
        <button type="button" className={styles.tool} onClick={() => zoomBy(1.4)} aria-label="Zoom in">+</button>
        <button type="button" className={styles.tool} onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out">−</button>
        <button type="button" className={styles.tool} onClick={showAll} aria-label="Show the whole map">All</button>
      </div>

      <button type="button" className={styles.listButton} onClick={() => { setListOpen(true); closeSheet(); }}>
        Houses{houses.length ? ` · ${houses.length}` : ""}
      </button>

      {draft && !listOpen ? (
        <form className={styles.sheet} onSubmit={onSave}>
          <h2>{draft.id ? "This house" : "New house"}</h2>
          <p className={styles.lede}>
            {moving ? "Tap the spot where this house sits." : "Street, block, and lot, plus anything that helps you find the gate."}
          </p>
          <label className={styles.field}>
            Street
            <input value={form.street} onChange={(event) => setForm({ ...form, street: event.currentTarget.value })} placeholder="Maui" />
          </label>
          <div className={styles.pair}>
            <label className={styles.field}>
              Block
              <input value={form.block} onChange={(event) => setForm({ ...form, block: event.currentTarget.value })} inputMode="numeric" placeholder="12" />
            </label>
            <label className={styles.field}>
              Lot
              <input value={form.lot} onChange={(event) => setForm({ ...form, lot: event.currentTarget.value })} placeholder="16" />
            </label>
          </div>
          <label className={styles.field}>
            Name
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.currentTarget.value })} autoComplete="name" />
          </label>
          <label className={styles.field}>
            Phone
            <input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.currentTarget.value })} type="tel" autoComplete="tel" />
          </label>
          <label className={styles.field}>
            Note
            <textarea value={form.note} onChange={(event) => setForm({ ...form, note: event.currentTarget.value })} placeholder="Green gate, ask for Ana" />
          </label>
          {error ? <p className={styles.error}>{error}</p> : null}
          <div className={styles.actions}>
            <button className={styles.primary} type="submit">Save house</button>
            <button className={styles.secondary} type="button" onClick={() => setMoving(true)}>Move pin</button>
            {draft.id ? (
              <button className={styles.quiet} type="button" onClick={onRemove}>
                {confirmRemove ? "Yes, remove" : "Remove"}
              </button>
            ) : null}
            <button className={styles.quiet} type="button" onClick={closeSheet}>Close</button>
          </div>
        </form>
      ) : null}

      {listOpen ? (
        <section className={styles.list}>
          <h2>Houses</h2>
          <p className={styles.lede}>
            On iPhone, open Share, then Add to Home Screen. On Android, choose Install app. Open this page once while online so the map stays available later. Download a copy before switching phones.
          </p>
          {houses.length === 0 ? <p className={styles.empty}>No houses yet. Tap the plan to add one.</p> : null}
          <ul className={styles.roster}>
            {houses.map((house) => (
              <li key={house.id}>
                <button type="button" onClick={() => openHouse(house)}>
                  <strong>{house.name || housePlace(house) || "House"}</strong>
                  <span className={styles.place}>{[house.street, house.name ? housePlace(house) : "", house.phone].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
          {storageNote ? <p className={styles.error}>{storageNote}</p> : null}
          {pendingFile ? (
            <div className={styles.actions}>
              <p className={styles.lede}>Replace the houses on this phone with the {pendingFile.length} in this file?</p>
              <button className={styles.primary} type="button" onClick={confirmImport}>Replace</button>
              <button className={styles.quiet} type="button" onClick={() => setPendingFile(null)}>Cancel</button>
            </div>
          ) : (
            <div className={styles.actions}>
              <button className={styles.secondary} type="button" onClick={downloadCopy} disabled={houses.length === 0}>
                Download a copy
              </button>
              <label className={`${styles.secondary} ${styles.file}`}>
                Load a file
                <input type="file" accept="application/json,.json" hidden onChange={onFile} />
              </label>
              <button className={styles.quiet} type="button" onClick={() => setListOpen(false)}>Close</button>
            </div>
          )}
        </section>
      ) : null}
    </main>
  );
}

function readSpot(clientX: number, clientY: number) {
  const hit = document.elementFromPoint(clientX, clientY);
  const blockNode = hit?.closest("[data-block]");
  const streetNode = hit?.closest("[data-street]");
  return {
    block: blockNode?.getAttribute("data-block") ?? "",
    street: blockNode?.getAttribute("data-street") || streetNode?.getAttribute("data-street") || "",
  };
}

function pinStyle(x: number, y: number, map: View, size: { w: number; h: number }): CSSProperties {
  return {
    left: map.x + x * size.w * map.scale,
    top: map.y + y * size.h * map.scale,
    transform: "translate(-50%, -50%)",
  };
}
