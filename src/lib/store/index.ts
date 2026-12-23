import "server-only";
import { getBackendKind } from "../config";
import { DEFAULT_COMPARISONS, DEFAULT_PROJECTS, DEFAULT_SETTINGS } from "../defaults";
import type { SiteContent } from "../types";
import { localStore } from "./local";
import { staticStore } from "./static";
import { supabaseStore } from "./supabase";

export function getStore() {
  return { supabase: supabaseStore, local: localStore, static: staticStore }[getBackendKind()];
}

/** Public read. A backend outage must never take the portfolio down. */
export async function getSiteContent(): Promise<SiteContent> {
  try {
    const s = getStore();
    const [settings, projects, comparisons] = await Promise.all([s.getSettings(), s.list("projects"), s.list("comparisons")]);
    return { settings, projects, comparisons };
  } catch (err) {
    console.error("[content] falling back to defaults:", err);
    return { settings: DEFAULT_SETTINGS, projects: DEFAULT_PROJECTS, comparisons: DEFAULT_COMPARISONS };
  }
}
