"use client";

import { useActionState, useState } from "react";
import { saveSettingsAction, type ActionState } from "@/app/admin/actions";
import type { SiteSettings } from "@/lib/types";
import MediaField from "./MediaField";
import { btnCls, Card, Field, Notice, SubmitButton, TextArea, TextInput } from "./ui";

type Listed = { id: string; title: string; description: string };

export default function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [s, setS] = useState(initial);
  const [state, action] = useActionState<ActionState, FormData>(saveSettingsAction, { ok: false, message: "" });
  const f = state.fields ?? {};

  // Typed shallow setters for nested groups.
  const set = <K extends keyof SiteSettings>(k: K, v: SiteSettings[K]) => setS((p) => ({ ...p, [k]: v }));
  const setIn = <K extends "hero" | "intro" | "team" | "about" | "contact" | "footer" | "seo">(k: K, field: keyof SiteSettings[K], v: string) =>
    setS((p) => ({ ...p, [k]: { ...p[k], [field]: v } }));

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="payload" value={JSON.stringify(s)} />
      <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b border-line bg-ink/90 px-4 py-3 backdrop-blur md:-mx-10 md:px-10">
        <p className="label text-mute">Website content</p>
        <SubmitButton>Save & publish</SubmitButton>
      </div>
      <Notice state={state} />
      {f.services && <p className="text-sm text-err">{f.services}</p>}
      {f.process && <p className="text-sm text-err">{f.process}</p>}

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Identity">
          <Field label="Brand" htmlFor="brand" hint="The underscore is rendered in the accent colour.">
            <TextInput id="brand" value={s.brand} onChange={(e) => set("brand", e.target.value)} />
          </Field>
          <Field label="Name" htmlFor="ownerName" error={f.ownerName}>
            <TextInput id="ownerName" value={s.ownerName} onChange={(e) => set("ownerName", e.target.value)} invalid={!!f.ownerName} />
          </Field>
          <Field label="Title / role" htmlFor="role" hint="Use “&” to split it across the hero, e.g. VIDEO EDITOR & MOTION DESIGNER.">
            <TextInput id="role" value={s.role} onChange={(e) => set("role", e.target.value)} />
          </Field>
        </Card>

        <Card title="Hero">
          <Field label="Small intro line" htmlFor="eyebrow">
            <TextInput id="eyebrow" value={s.hero.eyebrow} onChange={(e) => setIn("hero", "eyebrow", e.target.value)} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Statement — line 1" htmlFor="st1">
              <TextInput id="st1" value={s.hero.statementLine1} onChange={(e) => setIn("hero", "statementLine1", e.target.value)} />
            </Field>
            <Field label="Statement — line 2" htmlFor="st2">
              <TextInput id="st2" value={s.hero.statementLine2} onChange={(e) => setIn("hero", "statementLine2", e.target.value)} />
            </Field>
          </div>
          <Field label="Subtitle" htmlFor="subtitle">
            <TextArea id="subtitle" rows={3} value={s.hero.subtitle} onChange={(e) => setIn("hero", "subtitle", e.target.value)} />
          </Field>
        </Card>

        <Card title="Introduction">
          <Field label="Label" htmlFor="introLabel">
            <TextInput id="introLabel" value={s.intro.label} onChange={(e) => setIn("intro", "label", e.target.value)} />
          </Field>
          <Field label="Statement" htmlFor="introText" hint="Wrap words in *asterisks* to set them in the italic serif.">
            <TextArea id="introText" rows={5} value={s.intro.text} onChange={(e) => setIn("intro", "text", e.target.value)} />
          </Field>
        </Card>

        <Card title="About">
          <Field label="Heading" htmlFor="aboutHeading" hint="*Asterisks* for italic accents.">
            <TextArea id="aboutHeading" rows={2} value={s.about.heading} onChange={(e) => setIn("about", "heading", e.target.value)} />
          </Field>
          {s.about.paragraphs.map((p, i) => (
            <Field key={i} label={`Paragraph ${i + 1}`} htmlFor={`ap${i}`}>
              <div className="flex gap-2">
                <TextArea
                  id={`ap${i}`}
                  rows={3}
                  value={p}
                  onChange={(e) => set("about", { ...s.about, paragraphs: s.about.paragraphs.map((x, j) => (j === i ? e.target.value : x)) })}
                />
                <button
                  type="button"
                  className="h-10 w-10 shrink-0 text-dim hover:text-err"
                  aria-label={`Remove paragraph ${i + 1}`}
                  onClick={() => set("about", { ...s.about, paragraphs: s.about.paragraphs.filter((_, j) => j !== i) })}
                >
                  ✕
                </button>
              </div>
            </Field>
          ))}
          <button type="button" className={btnCls("ghost")} onClick={() => set("about", { ...s.about, paragraphs: [...s.about.paragraphs, ""] })}>
            + Add paragraph
          </button>
          <AboutImage s={s} setS={setS} error={f["about.imageUrl"]} />
        </Card>

        <ListEditor
          title="Services"
          items={s.services}
          onChange={(items) => set("services", items)}
          prefix="svc"
        />
        <Card title="Team">
          <Field label="Headline, line 1" htmlFor="t1"><TextInput id="t1" value={s.team.line1} onChange={(e) => setIn("team", "line1", e.target.value)} /></Field>
          <Field label="Headline, line 2" htmlFor="t2"><TextInput id="t2" value={s.team.line2} onChange={(e) => setIn("team", "line2", e.target.value)} /></Field>
          <Field label="Text" htmlFor="tt"><TextArea id="tt" rows={2} value={s.team.text} onChange={(e) => setIn("team", "text", e.target.value)} /></Field>
          {s.team.stats.map((x, i) => {
            const edit = (patch: Partial<typeof x>) => set("team", { ...s.team, stats: s.team.stats.map((y, j) => (j === i ? { ...y, ...patch } : y)) });
            return (
              <div key={x.id} className="grid gap-5 sm:grid-cols-2">
                <Field label={`Number ${i + 1}`} htmlFor={`sv${i}`} hint="Shown with a plus sign. Set to 0 to hide it."><TextInput id={`sv${i}`} inputMode="numeric" value={String(x.value)} onChange={(e) => edit({ value: Number(e.target.value.replace(/\D/g, "")) })} /></Field>
                <Field label="Label" htmlFor={`sl${i}`}><TextInput id={`sl${i}`} value={x.label} onChange={(e) => edit({ label: e.target.value })} /></Field>
              </div>
            );
          })}
        </Card>
        <ListEditor title="Team disciplines" items={s.team.roles} onChange={(roles) => set("team", { ...s.team, roles })} prefix="r" max={5} />
        <ListEditor title="Creative process" items={s.process} onChange={(items) => set("process", items)} prefix="p" max={8} />

        <Card title="Contact">
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Headline — line 1" htmlFor="h1">
              <TextInput id="h1" value={s.contact.headlineLine1} onChange={(e) => setIn("contact", "headlineLine1", e.target.value)} />
            </Field>
            <Field label="Headline — line 2" htmlFor="h2" hint="The last word is set in the accent italic.">
              <TextInput id="h2" value={s.contact.headlineLine2} onChange={(e) => setIn("contact", "headlineLine2", e.target.value)} />
            </Field>
            <Field label="Instagram handle" htmlFor="igh">
              <TextInput id="igh" value={s.contact.instagramHandle} onChange={(e) => setIn("contact", "instagramHandle", e.target.value)} />
            </Field>
            <Field label="Instagram URL" htmlFor="igu" error={f["contact.instagramUrl"]}>
              <TextInput id="igu" value={s.contact.instagramUrl} onChange={(e) => setIn("contact", "instagramUrl", e.target.value)} invalid={!!f["contact.instagramUrl"]} />
            </Field>
            <Field label="Phone (as displayed)" htmlFor="ph">
              <TextInput id="ph" value={s.contact.phone} onChange={(e) => setIn("contact", "phone", e.target.value)} />
            </Field>
            <Field label="WhatsApp number (international)" htmlFor="phi" error={f["contact.phoneIntl"]} hint="e.g. +201286669302">
              <TextInput id="phi" value={s.contact.phoneIntl} onChange={(e) => setIn("contact", "phoneIntl", e.target.value)} invalid={!!f["contact.phoneIntl"]} />
            </Field>
          </div>
          <Field label="WhatsApp first message" htmlFor="wat" hint="Already typed when a visitor opens the chat. Leave empty for none.">
            <TextArea id="wat" rows={2} value={s.contact.whatsappText} onChange={(e) => setIn("contact", "whatsappText", e.target.value)} />
          </Field>
          <Field label="Supporting note" htmlFor="cnote">
            <TextArea id="cnote" rows={2} value={s.contact.note} onChange={(e) => setIn("contact", "note", e.target.value)} />
          </Field>
        </Card>

        <Card title="Footer & SEO">
          <Field label="Footer tagline (also the marquee)" htmlFor="ft">
            <TextInput id="ft" value={s.footer.tagline} onChange={(e) => setIn("footer", "tagline", e.target.value)} />
          </Field>
          <Field label="Footer note" htmlFor="fn">
            <TextInput id="fn" value={s.footer.note} onChange={(e) => setIn("footer", "note", e.target.value)} />
          </Field>
          <Field label="Page title" htmlFor="seot">
            <TextInput id="seot" value={s.seo.title} onChange={(e) => setIn("seo", "title", e.target.value)} />
          </Field>
          <Field label="Meta description" htmlFor="seod">
            <TextArea id="seod" rows={3} value={s.seo.description} onChange={(e) => setIn("seo", "description", e.target.value)} />
          </Field>
          <SeoImage s={s} setS={setS} error={f["seo.ogImageUrl"]} />
        </Card>
      </div>
    </form>
  );
}

function AboutImage({ s, setS, error }: { s: SiteSettings; setS: React.Dispatch<React.SetStateAction<SiteSettings>>; error?: string }) {
  return (
    <div className="space-y-5">
      <MediaField
        name="aboutImageUrl"
        kind="image"
        label="Portrait (optional)"
        defaultValue={s.about.imageUrl}
        error={error}
        hint="A PNG or WebP with a transparent background stands in the light. A JPG gets a frame. Empty shows a monogram."
        onValueChange={(v) => setS((p) => ({ ...p, about: { ...p.about, imageUrl: v } }))}
      />
      <Field label="Portrait alt text" htmlFor="alt">
        <TextInput id="alt" value={s.about.imageAlt} onChange={(e) => setS((p) => ({ ...p, about: { ...p.about, imageAlt: e.target.value } }))} />
      </Field>
    </div>
  );
}

function SeoImage({ s, setS, error }: { s: SiteSettings; setS: React.Dispatch<React.SetStateAction<SiteSettings>>; error?: string }) {
  return (
    <MediaField
      name="ogImageUrl"
      kind="image"
      label="Social share image (optional)"
      defaultValue={s.seo.ogImageUrl}
      error={error}
      hint="1200×630. Leave empty to use the generated MISO_VISUALS card."
      onValueChange={(v) => setS((p) => ({ ...p, seo: { ...p.seo, ogImageUrl: v } }))}
    />
  );
}

function ListEditor({ title, items, onChange, prefix, max = 20 }: { title: string; items: Listed[]; onChange: (v: Listed[]) => void; prefix: string; max?: number }) {
  const update = (i: number, patch: Partial<Listed>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = items.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <Card title={title}>
      <ol className="space-y-4">
        {items.map((it, i) => (
          <li key={it.id} className="border border-line bg-ink p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="label text-mute">{String(i + 1).padStart(2, "0")}</span>
              <div className="flex items-center gap-1 text-mute">
                <button type="button" className="h-8 w-8 hover:text-bone disabled:opacity-20" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${it.title} up`}>
                  ↑
                </button>
                <button type="button" className="h-8 w-8 hover:text-bone disabled:opacity-20" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${it.title} down`}>
                  ↓
                </button>
                <button type="button" className="h-8 w-8 hover:text-err" onClick={() => onChange(items.filter((_, j) => j !== i))} aria-label={`Remove ${it.title}`}>
                  ✕
                </button>
              </div>
            </div>
            <div className="space-y-3">
              <TextInput aria-label={`${title} ${i + 1} title`} value={it.title} onChange={(e) => update(i, { title: e.target.value })} placeholder="Title" />
              <TextArea aria-label={`${title} ${i + 1} description`} rows={2} value={it.description} onChange={(e) => update(i, { description: e.target.value })} placeholder="Short description" className="min-h-0" />
            </div>
          </li>
        ))}
      </ol>
      {items.length < max && (
        <button
          type="button"
          className={btnCls("ghost")}
          onClick={() => onChange([...items, { id: `${prefix}-${Date.now().toString(36)}`, title: "", description: "" }])}
        >
          + Add
        </button>
      )}
    </Card>
  );
}
