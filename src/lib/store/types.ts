import type { CollectionItem, CollectionName, MediaItem, SiteSettings } from "../types";

export type ItemInput<C extends CollectionName> = Omit<CollectionItem<C>, "id" | "createdAt" | "updatedAt" | "order">;

export interface ContentStore {
  kind: "supabase" | "local" | "static";
  writable: boolean;
  getSettings(): Promise<SiteSettings>;
  saveSettings(s: SiteSettings): Promise<void>;
  list<C extends CollectionName>(c: C, opts?: { includeUnpublished?: boolean }): Promise<CollectionItem<C>[]>;
  get<C extends CollectionName>(c: C, id: string): Promise<CollectionItem<C> | null>;
  create<C extends CollectionName>(c: C, input: ItemInput<C>): Promise<CollectionItem<C>>;
  update<C extends CollectionName>(c: C, id: string, input: Partial<ItemInput<C>>): Promise<CollectionItem<C>>;
  remove(c: CollectionName, id: string): Promise<void>;
  reorder(c: CollectionName, ids: string[]): Promise<void>;
  listMedia(): Promise<MediaItem[]>;
  deleteMedia(key: string): Promise<void>;
}
