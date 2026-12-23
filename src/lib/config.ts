import "server-only";
import path from "node:path";

const env = (k: string) => process.env[k]?.trim() ?? "";

export function sessionSecret() {
  const s = env("ADMIN_SESSION_SECRET");
  return s.length >= 32 ? s : null;
}

export function supabaseConfig() {
  const url = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  const adminEmails = env("ADMIN_EMAILS").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  if (!url || !anonKey || !serviceKey || !adminEmails.length || !sessionSecret()) return null;
  return { url, anonKey, serviceKey, adminEmails, bucket: env("SUPABASE_BUCKET") || "media" };
}

export function localConfig() {
  const password = env("ADMIN_PASSWORD");
  if (password.length < 10 || !sessionSecret()) return null;
  const dir = path.resolve(env("CONTENT_DIR") || "data");
  return { password, dir, file: path.join(dir, "content.json"), uploadsDir: path.join(dir, "uploads") };
}

export type BackendKind = "supabase" | "local" | "static";
export function getBackendKind(): BackendKind {
  return supabaseConfig() ? "supabase" : localConfig() ? "local" : "static";
}

export const siteUrl = () => {
  const u = env("NEXT_PUBLIC_SITE_URL") || (env("VERCEL_PROJECT_PRODUCTION_URL") && `https://${env("VERCEL_PROJECT_PRODUCTION_URL")}`);
  return (u || "http://localhost:3000").replace(/\/$/, "");
};
