"use client";
import { useState } from "react";
import { whatsappUrl } from "@/lib/media";
import type { SiteSettings } from "@/lib/types";
import WhatsAppIcon from "./WhatsApp";

const KINDS = ["Brand or company film", "Social media campaign", "Motion graphics", "Product video", "Something else"];
const WHEN = ["This month", "In 1 to 3 months", "No fixed date"];

/** A short brief that writes the WhatsApp message for the client. Nothing is stored or sent from here. */
export default function Brief({ contact, brand }: { contact: SiteSettings["contact"]; brand: string }) {
  const [kind, setKind] = useState("");
  const [when, setWhen] = useState("");
  const [more, setMore] = useState("");
  const text = kind || when || more.trim()
    ? [`Hi ${brand}, I'd like to start a project.`, kind && `Project: ${kind}`, when && `Timing: ${when}`, more.trim() && `Details: ${more.trim()}`].filter(Boolean).join("\n")
    : contact.whatsappText;
  const choice = (name: string, label: string, list: string[], value: string, set: (v: string) => void) => (
    <fieldset>
      <legend>{label}</legend>
      <div className="chips">
        {list.map((x) => (
          <label key={x}><input type="radio" name={name} value={x} checked={value === x} onChange={() => set(x)} /><span>{x}</span></label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="brief" data-rise="">
      {choice("kind", "What are you making?", KINDS, kind, setKind)}
      {choice("when", "When do you need it?", WHEN, when, setWhen)}
      <label className="more"><span>Company, goal, links (optional)</span><textarea rows={2} maxLength={600} value={more} onChange={(e) => setMore(e.target.value)} data-lenis-prevent /></label>
      <a className="btn btn-lit brief-go" data-magnet="" href={whatsappUrl(contact, text)} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Send on WhatsApp</a>
    </div>
  );
}
