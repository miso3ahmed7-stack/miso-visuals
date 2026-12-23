"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteMediaAction, type ActionState } from "@/app/admin/actions";
import type { MediaItem } from "@/lib/types";
import { btnCls, Notice } from "./ui";
import { uploadFile } from "./upload";

export default function MediaLibrary({ items }: { items: (MediaItem & { used: boolean })[] }) {
  const router = useRouter();
  const [state, setState] = useState<ActionState>({ ok: true, message: "" });
  const [progress, setProgress] = useState<number | null>(null);
  const [confirm, setConfirm] = useState("");
  const [busy, start] = useTransition();
  const add = async (files: FileList | null) => {
    try {
      for (const f of files ?? []) { setProgress(0); await uploadFile(f, setProgress); }
      setState({ ok: true, message: "Uploaded." });
    } catch (e) { setState({ ok: false, message: (e as Error).message }); }
    setProgress(null);
    router.refresh();
  };
  return (
    <div className="space-y-6">
      <label className={btnCls()}>
        {progress === null ? "Upload files" : `Uploading ${Math.round(progress * 100)}%`}
        <input type="file" multiple accept="image/*,video/*" className="sr-only" disabled={progress !== null} onChange={(e) => void add(e.target.files)} />
      </label>
      <Notice state={state} />
      {!items.length && <p className="text-mute">No uploads yet.</p>}
      <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((m) => (
          <li key={m.key} className="overflow-hidden rounded-md border border-line bg-coal">
            {m.contentType.startsWith("video")
              ? <video src={m.url} className="aspect-square w-full bg-ink object-contain" preload="metadata" muted controls />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={m.url} alt="" className="aspect-square w-full bg-ink object-contain" loading="lazy" />}
            <div className="space-y-3 p-3 text-sm">
              <p className="truncate" title={m.name}>{m.name}</p>
              <p className="text-dim">{(m.size / 1048576).toFixed(1)} MB{m.used && ", in use"}</p>
              <button type="button" className={btnCls("danger")} disabled={busy} onClick={() => confirm === m.key ? start(async () => { setState(await deleteMediaAction(m.key)); setConfirm(""); }) : setConfirm(m.key)}>
                {confirm === m.key ? (m.used ? "In use. Delete anyway" : "Delete for good") : "Delete"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
