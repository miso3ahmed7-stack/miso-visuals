import type { Metadata } from "next";
import { Viewer } from "@/components/site/Compare";
import { hasSplit, whatsappUrl } from "@/lib/media";
import CutTo from "@/components/site/CutTo";
import Depth from "@/components/site/Depth";
import EditMark from "@/components/site/EditMark";
import Finale from "@/components/site/Finale";
import Guide from "@/components/site/Guide";
import Hero from "@/components/site/Hero";
import Index from "@/components/site/Index";
import MotionToggle from "@/components/site/MotionToggle";
import Nav from "@/components/site/Nav";
import Process from "@/components/site/Process";
import Reveals from "@/components/site/Reveals";
import { About, Contact, Foot } from "@/components/site/Sections";
import Screening from "@/components/site/Screening";
import Services from "@/components/site/Services";
import Remeasure from "@/components/site/Remeasure";
import Team from "@/components/site/Team";
import Work from "@/components/site/Work";
import Worlds from "@/components/site/Worlds";
import { siteUrl } from "@/lib/config";
import { getSiteContent } from "@/lib/store";
import "./site.css";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSiteContent();
  // What WhatsApp, Instagram and the rest show beside the link
  const images = [s.seo.ogImageUrl || { url: "/og.jpg", width: 1200, height: 630, type: "image/jpeg", alt: `${s.brand} as a lit sign in front of a wall of edited videos` }];
  return {
    title: s.seo.title,
    description: s.seo.description,
    alternates: { canonical: "/" },
    openGraph: { title: s.seo.title, description: s.seo.description, url: "/", siteName: s.brand, type: "website", images },
    twitter: { card: "summary_large_image", title: s.seo.title, description: s.seo.description, images },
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
      <Nav brand={s.brand} links={links} whatsapp={whatsappUrl(s.contact)} />
      <div className="motion-hint"><MotionToggle /></div>
      <main>
        <Hero s={s} />
        <Work projects={ordered} />
        <Index projects={ordered} instagramUrl={s.contact.instagramUrl} />
        {comparisons.length > 0 && <Viewer items={comparisons} videos={ordered.map((p) => p.videoUrl)} />}
        <Worlds />
        <Services s={s} />
        <Team s={s} />
        <Process steps={s.process} />
        <About s={s} />
        <Contact s={s} />
        <Finale brand={s.brand} line={s.footer.tagline}><a className="btn btn-lit" data-magnet="" href={whatsappUrl(s.contact)} target="_blank" rel="noopener noreferrer">Start a project</a></Finale>
        <Foot s={s} />
      </main>
      <Screening brand={s.brand} projects={ordered} raws={Object.fromEntries(comparisons.filter(hasSplit).map((c) => [c.afterVideoUrl, c.beforeVideoUrl]))} />
      <Remeasure />
      <Depth />
      <EditMark />
      <CutTo />
      <Reveals />
      <Guide />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </div>
  );
}
