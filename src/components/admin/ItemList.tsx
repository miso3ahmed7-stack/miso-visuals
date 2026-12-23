"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteItemAction, reorderAction, togglePublishedAction, type ActionState } from "@/app/admin/actions";
import type { CollectionName } from "@/lib/types";
import { btnCls, Notice } from "./ui";

type Row = { id: string; title: string; published: boolean };
export default function ItemList({ collection, items }: { collection: CollectionName; items: Row[] }) {
  const [state, setState] = useState<ActionState>({ ok: true, message: "" });
  const [confirm, setConfirm] = useState("");
  const [busy, start] = useTransition();
  const run = (fn: () => Promise<ActionState>) => start(async () => { setState(await fn()); setConfirm(""); });
  const move = (i: number, d: number) => {
    const ids = items.map((x) => x.id);
    [ids[i], ids[i + d]] = [ids[i + d], ids[i]];
    run(() => reorderAction(collection, ids));
  };
  return (
    <div className="space-y-4" aria-busy={busy}>
      <Notice state={state} />
      {!items.length && <p className="text-mute">Nothing here yet.</p>}
      <ol className="divide-y divide-line rounded-md border border-line bg-coal">
        {items.map((it, i) => (
          <li key={it.id} className="flex flex-wrap items-center gap-3 p-4">
            <Link href={`/admin/${collection}/${it.id}`} className="min-w-40 flex-1 font-semibold hover:text-rec">{it.title}{!it.published && <span className="ml-3 text-sm font-normal text-dim">Hidden</span>}</Link>
            <button type="button" className={btnCls("ghost")} disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${it.title} up`}>↑</button>
            <button type="button" className={btnCls("ghost")} disabled={busy || i === items.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${it.title} down`}>↓</button>
            <button type="button" className={btnCls("ghost")} disabled={busy} onClick={() => run(() => togglePublishedAction(collection, it.id, !it.published))}>{it.published ? "Hide" : "Publish"}</button>
            {confirm === it.id
              ? <button type="button" className={btnCls("danger")} disabled={busy} onClick={() => run(() => deleteItemAction(collection, it.id))}>Delete for good</button>
              : <button type="button" className={btnCls("danger")} disabled={busy} onClick={() => setConfirm(it.id)} aria-label={`Delete ${it.title}`}>Delete</button>}
          </li>
        ))}
      </ol>
    </div>
  );
}
