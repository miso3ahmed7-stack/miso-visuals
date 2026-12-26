import { parseInstagram } from "./media";
import type { Comparison, Project, SiteSettings } from "./types";

export class ValidationError extends Error {
  constructor(public fields: Record<string, string>) {
    super(Object.values(fields)[0] ?? "Invalid input.");
  }
}

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v : v == null ? "" : String(v)).trim().slice(0, max);
const bool = (v: unknown) => v === true || v === "on" || v === "true" || v === "1";

function url(v: unknown, field: string, errors: Record<string, string>) {
  const s = str(v, 2048);
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  try {
    const u = new URL(s);
    if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
    return u.toString();
  } catch {
    errors[field] = "Enter a full URL starting with https://";
    return s;
  }
}

function instagram(v: unknown, field: string, errors: Record<string, string>) {
  const s = str(v, 2048);
  if (!s) return "";
  const ig = parseInstagram(s);
  if (!ig) {
    errors[field] = "Enter an Instagram post or reel URL (instagram.com/reel/…)";
    return s;
  }
  return ig.permalink; // strips tracking parameters
}

function fd(form: FormData | Record<string, unknown>, key: string) {
  return form instanceof FormData ? form.get(key) : form[key];
}

export function parseProject(form: FormData): Omit<Project, "id" | "createdAt" | "updatedAt" | "order"> {
  const e: Record<string, string> = {};
  const out = {
    title: str(fd(form, "title"), 140),
    description: str(fd(form, "description"), 1200),
    category: str(fd(form, "category"), 60),
    year: str(fd(form, "year"), 20),
    coverUrl: url(fd(form, "coverUrl"), "coverUrl", e),
    posterUrl: url(fd(form, "posterUrl"), "posterUrl", e),
    instagramUrl: instagram(fd(form, "instagramUrl"), "instagramUrl", e),
    videoUrl: url(fd(form, "videoUrl"), "videoUrl", e),
    featured: bool(fd(form, "featured")),
    published: bool(fd(form, "published")),
  };
  if (!out.title) e.title = "Title is required.";
  if (out.videoUrl && parseInstagram(out.videoUrl)) e.videoUrl = "Instagram links go in the Instagram field — this field is for direct video files, YouTube or Vimeo.";
  if (Object.keys(e).length) throw new ValidationError(e);
  return out;
}

export function parseComparison(form: FormData): Omit<Comparison, "id" | "createdAt" | "updatedAt" | "order"> {
  const e: Record<string, string> = {};
  const out = {
    title: str(fd(form, "title"), 140),
    description: str(fd(form, "description"), 1200),
    beforeLabel: str(fd(form, "beforeLabel"), 24) || "BEFORE",
    afterLabel: str(fd(form, "afterLabel"), 24) || "AFTER",
    instagramUrl: instagram(fd(form, "instagramUrl"), "instagramUrl", e),
    videoUrl: url(fd(form, "videoUrl"), "videoUrl", e),
    posterUrl: url(fd(form, "posterUrl"), "posterUrl", e),
    beforeVideoUrl: url(fd(form, "beforeVideoUrl"), "beforeVideoUrl", e),
    afterVideoUrl: url(fd(form, "afterVideoUrl"), "afterVideoUrl", e),
    beforePosterUrl: url(fd(form, "beforePosterUrl"), "beforePosterUrl", e),
    afterPosterUrl: url(fd(form, "afterPosterUrl"), "afterPosterUrl", e),
    published: bool(fd(form, "published")),
  };
  if (!out.title) e.title = "Title is required.";
  for (const k of ["videoUrl", "beforeVideoUrl", "afterVideoUrl"] as const) {
    if (out[k] && parseInstagram(out[k])) e[k] = "Instagram links go in the Instagram field.";
  }
  if (Object.keys(e).length) throw new ValidationError(e);
  return out;
}

/** Coerces an untrusted JSON payload into a well-formed SiteSettings. */
export function parseSettings(raw: unknown): SiteSettings {
  const r = (raw ?? {}) as Record<string, Record<string, unknown>> & Record<string, unknown>;
  const e: Record<string, string> = {};
  const obj = (k: string) => ((r[k] && typeof r[k] === "object" ? r[k] : {}) as Record<string, unknown>);
  const list = <T,>(v: unknown, map: (x: Record<string, unknown>, i: number) => T, max = 20) =>
    (Array.isArray(v) ? v : []).slice(0, max).map((x, i) => map((x ?? {}) as Record<string, unknown>, i));

  const hero = obj("hero");
  const intro = obj("intro");
  const about = obj("about");
  const team = obj("team");
  const contact = obj("contact");
  const footer = obj("footer");
  const seo = obj("seo");

  const settings: SiteSettings = {
    brand: str(r.brand, 40) || "MISO_VISUALS",
    ownerName: str(r.ownerName, 80),
    role: str(r.role, 120),
    hero: {
      eyebrow: str(hero.eyebrow, 120),
      statementLine1: str(hero.statementLine1, 80),
      statementLine2: str(hero.statementLine2, 80),
      subtitle: str(hero.subtitle, 300),
    },
    intro: { label: str(intro.label, 40), text: str(intro.text, 600) },
    about: {
      heading: str(about.heading, 240),
      paragraphs: (Array.isArray(about.paragraphs) ? about.paragraphs : []).map((p) => str(p, 1500)).filter(Boolean).slice(0, 8),
      imageUrl: url(about.imageUrl, "about.imageUrl", e),
      imageAlt: str(about.imageAlt, 160),
    },
    services: list(r.services, (s, i) => ({
      id: str(s.id, 60) || `svc-${Date.now()}-${i}`,
      title: str(s.title, 80),
      description: str(s.description, 400),
    })).filter((s) => s.title),
    team: {
      line1: str(team.line1, 60),
      line2: str(team.line2, 60),
      text: str(team.text, 400),
      roles: list(team.roles, (s, i) => ({ id: str(s.id, 60) || `r-${Date.now()}-${i}`, title: str(s.title, 60), description: str(s.description, 400) }), 5).filter((s) => s.title),
      stats: list(team.stats, (s, i) => ({ id: str(s.id, 60) || `s-${Date.now()}-${i}`, value: Math.min(9_999_999, Math.max(0, Math.round(Number(s.value) || 0))), label: str(s.label, 40) }), 4).filter((s) => s.label && s.value),
    },
    process: list(r.process, (s, i) => ({
      id: str(s.id, 60) || `p-${Date.now()}-${i}`,
      title: str(s.title, 60),
      description: str(s.description, 400),
    }), 8).filter((s) => s.title),
    contact: {
      headlineLine1: str(contact.headlineLine1, 120),
      headlineLine2: str(contact.headlineLine2, 120),
      instagramHandle: str(contact.instagramHandle, 60),
      instagramUrl: url(contact.instagramUrl, "contact.instagramUrl", e),
      phone: str(contact.phone, 40),
      phoneIntl: str(contact.phoneIntl, 40).replace(/[\s\-().]/g, ""),
      whatsappText: str(contact.whatsappText, 300),
      note: str(contact.note, 300),
    },
    footer: { tagline: str(footer.tagline, 120), note: str(footer.note, 300) },
    seo: {
      title: str(seo.title, 120),
      description: str(seo.description, 300),
      ogImageUrl: url(seo.ogImageUrl, "seo.ogImageUrl", e),
    },
  };
  if (!settings.ownerName) e.ownerName = "Name is required.";
  if (!settings.contact.instagramUrl) e["contact.instagramUrl"] = "Instagram URL is required.";
  if (!/^\+\d{6,16}$/.test(settings.contact.phoneIntl)) e["contact.phoneIntl"] = "Use international format, e.g. +201286669302";
  if (!settings.services.length) e.services = "Add at least one service.";
  if (!settings.process.length) e.process = "Add at least one process step.";
  if (Object.keys(e).length) throw new ValidationError(e);
  return settings;
}
