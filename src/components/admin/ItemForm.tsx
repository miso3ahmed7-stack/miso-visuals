"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { saveItemAction, type ActionState } from "@/app/admin/actions";
import type { CollectionName, Comparison, Project } from "@/lib/types";
import MediaField from "./MediaField";
import { btnCls, Card, Field, Notice, SubmitButton, TextArea, TextInput } from "./ui";

type F = { k: string; label: string; hint?: string; as?: "area" | "image" | "video" };
const FIELDS: Record<CollectionName, { title: string; fields: F[] }[]> = {
  projects: [
    { title: "Details", fields: [{ k: "title", label: "Title" }, { k: "description", label: "Description", as: "area" }, { k: "category", label: "Category" }, { k: "year", label: "Year" }] },
    { title: "Media", fields: [
      { k: "instagramUrl", label: "Instagram post or reel URL", hint: "Plays through Instagram's official embed." },
      { k: "videoUrl", label: "Video", as: "video", hint: "Upload a file, or paste a YouTube, Vimeo or direct video link. Used instead of Instagram when set." },
      { k: "coverUrl", label: "Cover image", as: "image", hint: "Vertical 9:16 looks best. Empty shows a numbered slate." },
      { k: "posterUrl", label: "Video poster", as: "image" }] },
  ],
  comparisons: [
    { title: "Details", fields: [{ k: "title", label: "Title" }, { k: "description", label: "Description", as: "area" }, { k: "beforeLabel", label: "Before label" }, { k: "afterLabel", label: "After label" }] },
    { title: "Full reel", fields: [{ k: "instagramUrl", label: "Instagram post or reel URL" }, { k: "videoUrl", label: "Video", as: "video" }, { k: "posterUrl", label: "Video poster", as: "image" }] },
    { title: "Draggable split", fields: [
      { k: "beforeVideoUrl", label: "Before video", as: "video", hint: "Upload both videos at the same length and framing: they play in sync." },
      { k: "afterVideoUrl", label: "After video", as: "video" },
      { k: "beforePosterUrl", label: "Before still", as: "image", hint: "Two stills are enough if you have no split videos." },
      { k: "afterPosterUrl", label: "After still", as: "image" }] },
  ],
};

export default function ItemForm({ collection, item }: { collection: CollectionName; item: Project | Comparison }) {
  const [v, setV] = useState(item as unknown as Record<string, string | boolean>);
  const [state, action] = useActionState<ActionState, FormData>(saveItemAction.bind(null, collection, item.id), { ok: false, message: "" });
  const e = state.fields ?? {};
  const set = (k: string, x: string | boolean) => setV((p) => ({ ...p, [k]: x }));
  const check = (k: string, label: string) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-3">
      <input type="checkbox" name={k} checked={!!v[k]} onChange={(ev) => set(k, ev.target.checked)} className="h-5 w-5 accent-[#1fff7a]" /> {label}
    </label>
  );
  return (
    <form action={action} className="space-y-6">
      <Notice state={state} />
      <div className="grid items-start gap-6 xl:grid-cols-2">
        {FIELDS[collection].map((g) => (
          <Card key={g.title} title={g.title}>
            {g.fields.map((f) => {
              const val = String(v[f.k] ?? "");
              if (f.as === "image" || f.as === "video") return <MediaField key={f.k} name={f.k} kind={f.as} label={f.label} hint={f.hint} error={e[f.k]} defaultValue={val} onValueChange={(x) => set(f.k, x)} />;
              return (
                <Field key={f.k} label={f.label} htmlFor={f.k} hint={f.hint} error={e[f.k]}>
                  {f.as === "area"
                    ? <TextArea id={f.k} name={f.k} value={val} onChange={(ev) => set(f.k, ev.target.value)} />
                    : <TextInput id={f.k} name={f.k} value={val} onChange={(ev) => set(f.k, ev.target.value)} invalid={!!e[f.k]} />}
                </Field>
              );
            })}
          </Card>
        ))}
        <Card title="Visibility">
          {check("published", "Published on the site")}
          {collection === "projects" && check("featured", "Featured (shown first)")}
        </Card>
      </div>
      <div className="flex gap-3">
        <SubmitButton>{item.id ? "Save changes" : "Create"}</SubmitButton>
        <Link href={`/admin/${collection}`} className={btnCls("ghost")}>Cancel</Link>
      </div>
    </form>
  );
}
