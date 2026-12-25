import type { Metadata } from "next";
import Atmosphere from "@/components/site/Atmosphere";
import { TheCut, Viewer } from "@/components/site/Compare";
import { hasSplit } from "@/lib/media";
import EditMark from "@/components/site/EditMark";
import Hero from "@/components/site/Hero";
import MotionToggle from "@/components/site/MotionToggle";
import Nav from "@/components/site/Nav";
import Process from "@/components/site/Process";
import { About, Contact, Services } from "@/components/site/Sections";
import SmoothScroll from "@/components/site/SmoothScroll";
import Work from "@/components/site/Work";
import { siteUrl } from "@/lib/config";
import { getSiteContent } from "@/lib/store";
import "./site.css";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSiteContent();
  const images = s.seo.ogImageUrl ? [s.seo.ogImageUrl] : undefined;
  return {
    title: s.seo.title,
    description: s.seo.description,
    alternates: { canonical: "/" },
    openGraph: { title: s.seo.title, description: s.seo.description, url: "/", siteName: s.brand, type: "website", ...(images && { images }) },
    twitter: { card: "summary_large_image", title: s.seo.title, description: s.seo.description, ...(images && { images }) },
  };
}

export default async function Page() {
  const { settings: s, projects, comparisons } = await getSiteContent();
  const ordered = [...projects.filter((p) => p.featured), ...projects.filter((p) => !p.featured)];
  const links = ["#process", "#services", "#about", "#contact", ...(projects.length ? ["#work"] : []), ...(comparisons.length ? ["#before-after"] : [])];
  const ld = {
    "@context": "https://schema.org", "@type": "Person", name: s.ownerName, alternateName: s.brand, jobTitle: s.role,
    url: siteUrl(), telephone: s.contact.phoneIntl, sameAs: [s.contact.instagramUrl], knowsAbout: s.services.map((x) => x.title),
  };
  return (
    <div className="site">
      <script dangerouslySetInnerHTML={{ __html: `try{var m=localStorage.getItem("mv:motion");if(m)document.documentElement.dataset.motion=m}catch(e){}` }} />
      <a className="skip" href="#work">Skip to work</a>
      <Atmosphere />
      <div className="opening" aria-hidden="true"><i /></div>
      <Nav brand={s.brand} links={links} />
      <div className="motion-hint"><MotionToggle /></div>
      <main>
        <Hero s={s} />
        <Work projects={ordered} instagramUrl={s.contact.instagramUrl} />
        {comparisons.length > 0 && <><TheCut item={comparisons.find(hasSplit)} /><Viewer items={comparisons} /></>}
        <Process steps={s.process} />
        <Services s={s} />
        <About s={s} />
        <Contact s={s} />
      </main>
      <SmoothScroll />
      <EditMark />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </div>
  );
}
