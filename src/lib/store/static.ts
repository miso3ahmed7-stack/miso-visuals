import "server-only";
import { DEFAULT_COMPARISONS, DEFAULT_PROJECTS, DEFAULT_SETTINGS } from "../defaults";
import type { CollectionItem, CollectionName } from "../types";
import type { ContentStore } from "./types";

const readOnly = async (): Promise<never> => {
  throw new Error("No backend is configured, so nothing was saved.");
};
const data = { projects: DEFAULT_PROJECTS, comparisons: DEFAULT_COMPARISONS };

/** Used when no backend is configured: the site works, the admin refuses to pretend it saved. */
export const staticStore: ContentStore = {
  kind: "static",
  writable: false,
  getSettings: async () => DEFAULT_SETTINGS,
  list: async <C extends CollectionName>(c: C) => data[c] as CollectionItem<C>[],
  get: async <C extends CollectionName>(c: C, id: string) => ((data[c] as CollectionItem<C>[]).find((i) => i.id === id) ?? null),
  saveSettings: readOnly, create: readOnly, update: readOnly, remove: readOnly, reorder: readOnly, deleteMedia: readOnly,
  listMedia: async () => [],
};
