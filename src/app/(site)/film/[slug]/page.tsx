import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Screening from "@/components/site/Screening";
import { siteUrl } from "@/lib/config";
import { cutsOf, filmSlug, hasSplit, playable } from "@/lib/media";
import { getSiteContent } from "@/lib/store";
import "../../site.css";

export const revalidate = 3600;

/** One film with an address of its own, to be sent to somebody: it opens in the player, and closing it leads to the site. */
const find = async (slug: string) => {
  const { settings, projects, comparisons } = await getSiteContent();
  const ordered = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)], at = ordered.findIndex((p) => playable(p) && filmSlug(p) === slug);
  return { settings, ordered, at, film: ordered[at], raws: Object.fromEntries(comparisons.filter(hasSplit).map((c) => [c.afterVideoUrl, c.beforeVideoUrl])) };
};
type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const { projects } = await getSiteContent();
  return projects.filter(playable).map((p) => ({ slug: filmSlug(p) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params, { film, settings: s } = await find(slug);
  if (!film) return {};
  const cut = cutsOf(film.videoUrl), title = `${film.title} | ${s.brand}`, still = film.posterUrl || film.coverUrl;
  const images = cut ? [{ url: `/cards/${cut}.jpg`, width: 1200, height: 630, type: "image/jpeg", alt: `Frames from ${film.title}, raw and finished` }] : still ? [still] : undefined;
  return {
    title, description: film.description, alternates: { canonical: `/film/${slug}` },
    openGraph: { title, description: film.description, url: `/film/${slug}`, siteName: s.brand, type: "website", images },
    twitter: { card: "summary_large_image", title, description: film.description, images },
  };
}

export default async function Film({ params }: Props) {
  const { slug } = await params, { film, at, ordered, raws, settings: s } = await find(slug);
  if (!film) notFound();
  const still = film.posterUrl || film.coverUrl;
  const ld = still && film.videoUrl.startsWith("/") ? { "@context": "https://schema.org", "@type": "VideoObject", name: film.title, description: film.description, thumbnailUrl: new URL(still, siteUrl()).href, contentUrl: new URL(film.videoUrl, siteUrl()).href, uploadDate: film.createdAt } : null;
  return (
    <div className="site">
      <script dangerouslySetInnerHTML={{ __html: `var d=document.documentElement.dataset;d.js="";try{var m=localStorage.getItem("mv:motion");if(m)d.motion=m}catch(e){}` }} />
      <main className="film-page">
        <h1>{film.title}</h1>
        <p>{film.description}</p>
        <Link className="btn btn-lit" href="/">See all of {s.brand}</Link>
      </main>
      <Screening brand={s.brand} projects={ordered} raws={raws} start={at} home="/#work" />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
    </div>
  );
}
