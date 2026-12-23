"use client";
import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";
import { btnCls } from "./styles";

export { btnCls, Card } from "./styles";

const inputCls = (invalid?: boolean) =>
  `w-full rounded border bg-ink px-3 py-2.5 text-base text-bone placeholder:text-dim focus:border-rec focus:outline-none ${invalid ? "border-err" : "border-line"}`;

export function Field({ label, htmlFor, hint, error, children }: { label: string; htmlFor?: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="label mb-1.5 block text-mute">{label}</label>
      {children}
      {error ? <p className="mt-1.5 text-sm text-err" role="alert">{error}</p> : hint && <p className="mt-1.5 text-sm text-dim">{hint}</p>}
    </div>
  );
}
export const TextInput = ({ invalid, className = "", ...p }: ComponentProps<"input"> & { invalid?: boolean }) => (
  <input {...p} aria-invalid={invalid || undefined} className={`${inputCls(invalid)} ${className}`} />
);
export const TextArea = ({ className = "", ...p }: ComponentProps<"textarea">) => <textarea {...p} className={`${inputCls()} min-h-20 ${className}`} />;

export function SubmitButton({ children, disabled }: { children: ReactNode; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return <button type="submit" className={btnCls()} disabled={pending || disabled}>{pending ? "Saving…" : children}</button>;
}
export function Notice({ state }: { state: ActionState }) {
  if (!state.message) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={`rounded border px-4 py-3 text-sm ${state.ok ? "border-rec text-rec" : "border-err text-err"}`}>{state.message}</p>
  );
}
