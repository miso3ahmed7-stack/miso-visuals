"use client";
import { useId, useState } from "react";
import { Field, TextInput, btnCls } from "./ui";
import { uploadFile } from "./upload";

type Props = { name: string; kind: "image" | "video"; label: string; defaultValue: string; hint?: string; error?: string; onValueChange: (v: string) => void };

export default function MediaField({ name, kind, label, defaultValue, hint, error, onValueChange }: Props) {
  const id = useId();
  const [value, setValue] = useState(defaultValue);
  const [progress, setProgress] = useState<number | null>(null);
  const [fail, setFail] = useState("");
  const set = (v: string) => { setValue(v); onValueChange(v); };
  const pick = async (file?: File) => {
    if (!file) return;
    setFail("");
    setProgress(0);
    try { set(await uploadFile(file, setProgress)); } catch (e) { setFail((e as Error).message); }
    setProgress(null);
  };
  return (
    <Field label={label} htmlFor={id} hint={hint} error={fail || error}>
      <div className="flex gap-2">
        <TextInput id={id} name={name} value={value} onChange={(e) => set(e.target.value)} placeholder="https://… or upload" invalid={!!(fail || error)} />
        <label className={`${btnCls("ghost")} shrink-0 focus-within:border-rec`}>
          {progress === null ? "Upload" : `${Math.round(progress * 100)}%`}
          <input type="file" className="sr-only" accept={`${kind}/*`} disabled={progress !== null} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {kind === "image" && value && !error && <img src={value} alt="" className="mt-3 max-h-36 rounded border border-line" />}
    </Field>
  );
}
