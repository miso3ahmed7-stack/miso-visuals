import type { Metadata } from "next";
import Link from "next/link";
import Slate from "@/components/site/Slate";
import "./(site)/site.css";

export const metadata: Metadata = { title: "Page not found | MISO_VISUALS", robots: { index: false } };

/** A link that leads nowhere gets a slate of its own. */
export default function NotFound() {
  return (
    <div className="site lost">
      <picture className="hall">
        <source media="(max-width: 860px)" srcSet="/set/hall-tall.webp" />
        <img src="/set/hall-wide.webp" alt="" />
      </picture>
      <main>
        <Slate kind="Page not found" when="Cut" code="00:00:04:04" take={404} ready />
        <div>
          <h1>This page was cut.</h1>
          <p>The link is old or mistyped. Everything else is where it should be.</p>
          <Link className="btn btn-lit" href="/">Back to the site</Link>
        </div>
      </main>
    </div>
  );
}
