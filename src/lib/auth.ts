import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { getBackendKind, localConfig, sessionSecret, supabaseConfig } from "./config";

/**
 * Credentials are checked by Supabase Auth (plus an e-mail allow-list) or against
 * ADMIN_PASSWORD. Either way the browser gets a short-lived, HMAC-signed, httpOnly cookie.
 */
const COOKIE = "mv_admin";
const TTL = 12 * 60 * 60;

const sha = (s: string) => createHash("sha256").update(s).digest();
const same = (a: string, b: string) => timingSafeEqual(sha(a), sha(b));

/** Changing the password, secret or backend signs every session out. */
function key() {
  const secret = sessionSecret();
  if (!secret) return null;
  return `${secret}:${getBackendKind()}:${localConfig()?.password ?? ""}`;
}
const sign = (payload: string, k: string) => createHmac("sha256", k).update(payload).digest("base64url");

export async function getAdmin(): Promise<{ email: string } | null> {
  const k = key();
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!k || !raw || getBackendKind() === "static") return null;
  const [payload, mac] = raw.split(".");
  if (!payload || !mac || !same(mac, sign(payload, k))) return null;
  try {
    const { email, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof exp !== "number" || exp < Date.now() / 1000) return null;
    const sb = supabaseConfig();
    if (sb && !sb.adminEmails.includes(email)) return null;
    return { email };
  } catch {
    return null;
  }
}

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

const attempts = new Map<string, { n: number; reset: number }>();
async function limited() {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (attempts.size > 5000) attempts.clear();
  const a = attempts.get(ip);
  if (!a || a.reset < now) {
    attempts.set(ip, { n: 1, reset: now + 10 * 60_000 });
    return false;
  }
  return ++a.n > 8;
}

export async function signIn(email: string, password: string): Promise<string | null> {
  if (await limited()) return "Too many attempts. Try again in 10 minutes.";
  const sb = supabaseConfig();
  const local = localConfig();
  let who = "admin";
  if (sb) {
    const client = createClient(sb.url, sb.anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    const mail = data.user?.email?.toLowerCase();
    if (error || !mail || !sb.adminEmails.includes(mail)) return "Wrong email or password.";
    who = mail;
  } else if (!local || !same(password, local.password)) return "Wrong password.";

  const payload = Buffer.from(JSON.stringify({ email: who, exp: Math.floor(Date.now() / 1000) + TTL })).toString("base64url");
  (await cookies()).set(COOKIE, `${payload}.${sign(payload, key()!)}`, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production" && process.env.ALLOW_HTTP_ADMIN !== "1", path: "/", maxAge: TTL,
  });
  return null;
}

export async function signOut() {
  (await cookies()).delete(COOKIE);
}

/** For route handlers, which don't get the Origin check that server actions have. */
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return !!origin && new URL(origin).host === host;
  } catch {
    return false;
  }
}
