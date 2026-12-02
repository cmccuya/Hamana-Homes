const PROFILE_KEY = "hamana-portal";
const TOKEN_KEY = "hamana-portal-token";

export type Household = {
  name: string;
  blockLot: string;
  email: string;
  phone?: string;
  street?: string;
  role?: "admin" | "resident";
};

function readKept(key: string) {
  const saved = localStorage.getItem(key);
  if (saved) return saved;
  const older = sessionStorage.getItem(key);
  if (older) localStorage.setItem(key, older);
  return older;
}

export function readHousehold(): Household | null {
  try {
    const raw = readKept(PROFILE_KEY);
    const token = readKept(TOKEN_KEY);
    if (!raw || !token) return null;
    const parsed = JSON.parse(raw) as Partial<Household>;
    if (!parsed.name || !parsed.blockLot || !parsed.email) return null;
    return {
      name: parsed.name,
      blockLot: parsed.blockLot,
      email: parsed.email,
      phone: parsed.phone || "",
      street: parsed.street || "",
      role: parsed.role,
    };
  } catch {
    return null;
  }
}

export function rememberHousehold(household: Household) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(household));
}

export function rememberToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function forgetHousehold() {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(PROFILE_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}

export function authHeader(): Record<string, string> {
  const token = readKept(TOKEN_KEY);
  return token ? { authorization: `Bearer ${token}` } : {};
}

export function portalApi(path: string) {
  const base = process.env.NEXT_PUBLIC_RSVP_URL;
  if (!base) return "";
  return new URL(path, base).href;
}
