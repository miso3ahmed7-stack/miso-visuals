import type { ReactNode } from "react";

export function btnCls(kind: "primary" | "ghost" | "danger" = "primary") {
  const base = "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 ";
  return base + { primary: "border-rec bg-rec text-ink hover:bg-bone", ghost: "border-line text-bone hover:border-rec hover:text-rec", danger: "border-line text-err hover:border-err" }[kind];
}
export function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
      <h1 className="font-(family-name:--f-display) text-3xl font-extrabold">{title}</h1>
      {children}
    </header>
  );
}
export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="space-y-5 rounded-md border border-line bg-coal p-5 md:p-6">
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}
