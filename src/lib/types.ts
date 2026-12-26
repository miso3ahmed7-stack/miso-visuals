export type Project = {
  id: string; title: string; description: string; category: string; year: string;
  coverUrl: string; posterUrl: string; instagramUrl: string; videoUrl: string;
  featured: boolean; published: boolean; order: number; createdAt: string; updatedAt: string;
};
export type Comparison = {
  id: string; title: string; description: string; beforeLabel: string; afterLabel: string;
  instagramUrl: string; videoUrl: string; posterUrl: string;
  beforeVideoUrl: string; afterVideoUrl: string; beforePosterUrl: string; afterPosterUrl: string;
  published: boolean; order: number; createdAt: string; updatedAt: string;
};
export type Listed = { id: string; title: string; description: string };
/** A headline number, shown with a plus: "103+ Clients". */
export type Stat = { id: string; value: number; label: string };
export type SiteSettings = {
  brand: string; ownerName: string; role: string;
  hero: { eyebrow: string; statementLine1: string; statementLine2: string; subtitle: string };
  intro: { label: string; text: string };
  about: { heading: string; paragraphs: string[]; imageUrl: string; imageAlt: string };
  services: Listed[];
  team: { line1: string; line2: string; text: string; roles: Listed[]; stats: Stat[] };
  process: Listed[];
  contact: {
    headlineLine1: string; headlineLine2: string; instagramHandle: string; instagramUrl: string;
    phone: string; phoneIntl: string; whatsappText: string; note: string;
  };
  footer: { tagline: string; note: string };
  seo: { title: string; description: string; ogImageUrl: string };
};
export type SiteContent = { settings: SiteSettings; projects: Project[]; comparisons: Comparison[] };
export type CollectionName = "projects" | "comparisons";
export type CollectionItem<C extends CollectionName> = C extends "projects" ? Project : Comparison;
export type MediaItem = { key: string; url: string; name: string; size: number; contentType: string; createdAt: string };
