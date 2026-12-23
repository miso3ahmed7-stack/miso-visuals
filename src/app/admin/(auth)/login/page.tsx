import { redirect } from "next/navigation";
import LoginForm from "@/components/admin/LoginForm";
import { getAdmin } from "@/lib/auth";
import { getBackendKind } from "@/lib/config";

export default async function Login() {
  const kind = getBackendKind();
  if (await getAdmin()) redirect("/admin");
  return (
    <main className="grid min-h-svh place-items-center p-5" style={{ background: "radial-gradient(90% 60% at 50% 110%, #0b8f45, #032313 45%, #010302 80%)" }}>
      <div className="w-full max-w-md space-y-6 rounded-md border border-line bg-ink p-7">
        <h1 className="font-(family-name:--f-display) text-2xl font-extrabold">MISO_VISUALS admin</h1>
        {kind === "static" ? (
          <div className="space-y-4 text-mute">
            <p>The dashboard is switched off because no backend is configured. The public site keeps working with its built-in content.</p>
            <p>To turn it on, set the variables described in <code className="text-bone">.env.example</code>, either Supabase or a password on your own server, and restart.</p>
          </div>
        ) : <LoginForm withEmail={kind === "supabase"} />}
      </div>
    </main>
  );
}
