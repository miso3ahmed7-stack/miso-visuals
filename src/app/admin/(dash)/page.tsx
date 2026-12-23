import SettingsForm from "@/components/admin/SettingsForm";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
export default async function Page() {
  await requireAdmin();
  return <SettingsForm initial={await getStore().getSettings()} />;
}
