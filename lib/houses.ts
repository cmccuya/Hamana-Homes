export type House = {
  id: string;
  x: number;
  y: number;
  street: string;
  block: string;
  lot: string;
  name: string;
  phone: string;
  note: string;
  updatedAt: string;
};

const DB_NAME = "hamana-houses";
const STORE = "houses";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function loadHouses(): Promise<House[]> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readonly");
  const request = tx.objectStore(STORE).getAll();
  const rows = await new Promise<House[]>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as House[]);
    request.onerror = () => reject(request.error);
  });
  await transactionDone(tx);
  db.close();
  return rows.map((row) => ({ ...row, street: row.street || "" })).sort(compareHouses);
}

export async function saveHouse(house: House): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put(house);
  await transactionDone(tx);
  db.close();
}

export async function deleteHouse(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await transactionDone(tx);
  db.close();
}

export async function replaceHouses(houses: House[]): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  const store = tx.objectStore(STORE);
  store.clear();
  houses.forEach((house) => store.put(house));
  await transactionDone(tx);
  db.close();
}

export function housePlace(house: Pick<House, "block" | "lot">) {
  if (house.block && house.lot) return `${house.block}-${house.lot}`;
  return house.block || house.lot || "";
}

export function houseTitle(house: House) {
  const place = housePlace(house);
  if (house.name && place) return `${house.name} · ${place}`;
  return house.name || place || "House";
}

export function compareHouses(a: House, b: House) {
  const block = rank(a.block) - rank(b.block);
  if (block) return block;
  const lot = rank(a.lot) - rank(b.lot);
  if (lot) return lot;
  return a.lot.localeCompare(b.lot) || a.name.localeCompare(b.name);
}

export function houseMatches(house: House, query: string) {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return false;
  const place = housePlace(house).toLowerCase();
  const words = `${house.street} ${house.block} ${house.lot} ${house.name} ${house.phone} ${house.note} block ${house.block} lot ${house.lot} ${place}`.toLowerCase();
  if (words.includes(q)) return true;
  const numbers = q.match(/\d+/g) ?? [];
  if (numbers.length >= 2) {
    return digits(house.block) === numbers[0] && digits(house.lot) === numbers[1];
  }
  return false;
}

export function housesFromFile(value: unknown): House[] {
  if (!Array.isArray(value)) throw new Error("That file is not a house list.");
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new Error("That file is not a house list.");
    const row = item as Record<string, unknown>;
    const x = Number(row.x);
    const y = Number(row.y);
    if (typeof row.id !== "string" || !row.id) throw new Error("That file is not a house list.");
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > 1 || y > 1) {
      throw new Error("That file is not a house list.");
    }
    return {
      id: row.id,
      x,
      y,
      street: text(row.street),
      block: text(row.block),
      lot: text(row.lot),
      name: text(row.name),
      phone: text(row.phone),
      note: text(row.note),
      updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
    };
  });
}

function rank(value: string) {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}

function digits(value: string) {
  return (value.match(/\d+/) ?? [""])[0];
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}
