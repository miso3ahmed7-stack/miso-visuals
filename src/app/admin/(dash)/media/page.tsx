import MediaLibrary from "@/components/admin/MediaLibrary";
import { PageHeader } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
export default async function Page() {
  await requireAdmin();
  const s = getStore();
  const [media, ...content] = await Promise.all([s.listMedia(), s.getSettings(), s.list("projects", { includeUnpublished: true }), s.list("comparisons", { includeUnpublished: true })]);
  const all = JSON.stringify(content);
  return (
    <>
      <PageHeader title="Media" />
      <MediaLibrary items={media.map((m) => ({ ...m, used: all.includes(m.url) }))} />
    </>
  );
}
