import Link from "next/link";
import { logoutAction } from "../actions";
import { btnCls } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/auth";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const links = [["/admin", "Content"], ["/admin/projects", "Projects"], ["/admin/comparisons", "Before & After"], ["/admin/media", "Media"]];
  return (
    <div className="min-h-svh">
      <header className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line px-4 py-3 md:px-10">
        <nav className="flex flex-1 flex-wrap gap-x-6" aria-label="Admin">
          {links.map(([h, l]) => <Link key={h} href={h} className="py-2.5 font-semibold text-mute hover:text-rec">{l}</Link>)}
        </nav>
        <a href="/" target="_blank" className={btnCls("ghost")}>View site</a>
        <form action={logoutAction}><button className={btnCls("ghost")}>Sign out</button></form>
      </header>
      <main className="px-4 py-8 md:px-10">{children}</main>
    </div>
  );
}
