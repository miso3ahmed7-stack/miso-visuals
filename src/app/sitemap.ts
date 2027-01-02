import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/config";
import { filmSlug, playable } from "@/lib/media";
import { getSiteContent } from "@/lib/store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { projects } = await getSiteContent(), home = siteUrl();
  return [{ url: home, changeFrequency: "monthly", priority: 1 }, ...projects.filter(playable).map((p) => ({ url: `${home}/film/${filmSlug(p)}`, changeFrequency: "yearly" as const, priority: 0.7 }))];
}
