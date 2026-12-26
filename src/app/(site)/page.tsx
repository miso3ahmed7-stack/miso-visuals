import type { Metadata } from "next";
import Atmosphere from "@/components/site/Atmosphere";
import { TheCut, Viewer } from "@/components/site/Compare";
import { hasSplit, whatsappUrl } from "@/lib/media";
import CutTo from "@/components/site/CutTo";
import EditMark from "@/components/site/EditMark";
import Guide from "@/components/site/Guide";
import Hero from "@/components/site/Hero";
import Index from "@/components/site/Index";
import MotionToggle from "@/components/site/MotionToggle";
import Nav from "@/components/site/Nav";
import Process from "@/components/site/Process";
import Reveals from "@/components/site/Reveals";
import { About, Contact, Services } from "@/components/site/Sections";
import SmoothScroll from "@/components/site/SmoothScroll";
import Team from "@/components/site/Team";
import Work from "@/components/site/Work";
import Worlds from "@/components/site/Worlds";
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
  const links = ["#process", "#services", "#team", "#about", "#contact", ...(projects.length ? ["#work"] : []), ...(comparisons.length ? ["#before-after"] : [])];
  const ld = {
    "@context": "https://schema.org", "@type": "ProfessionalService", name: s.brand, description: s.seo.description, founder: { "@type": "Person", name: s.ownerName, jobTitle: s.role },
    url: siteUrl(), telephone: s.contact.phoneIntl, sameAs: [s.contact.instagramUrl], knowsAbout: s.services.map((x) => x.title),
  };
  return (
    <div className="site">
      <script dangerouslySetInnerHTML={{ __html: `var d=document.documentElement.dataset;d.js="";try{var m=localStorage.getItem("mv:motion");if(m)d.motion=m}catch(e){}` }} />
      <a className="skip" href="#work">Skip to work</a>
      <Atmosphere />
      <Nav brand={s.brand} links={links} whatsapp={whatsappUrl(s.contact)} />
      <div className="motion-hint"><MotionToggle /></div>
      <main>
        <Hero s={s} />
        <Worlds />
        <Work projects={ordered} />
        <Index projects={ordered} instagramUrl={s.contact.instagramUrl} />
        {comparisons.length > 0 && <><TheCut item={comparisons.find(hasSplit)} /><Viewer items={comparisons} /></>}
        <Services s={s} />
        <Team s={s} />
        <Process steps={s.process} />
        <About s={s} />
        <Contact s={s} />
      </main>
      <SmoothScroll />
      <EditMark />
      <CutTo />
      <Reveals />
      <Guide />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </div>
  );
}
