import { notFound } from "next/navigation";
import ItemForm from "@/components/admin/ItemForm";
import { PageHeader } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/auth";
import { emptyComparison, emptyProject } from "@/lib/defaults";
import { getStore } from "@/lib/store";
export default async function Page({ params }: { params: Promise<{ collection: string; id: string }> }) {
  await requireAdmin();
  const { collection: c, id } = await params;
  if (c !== "projects" && c !== "comparisons") notFound();
  const item = id === "new" ? (c === "projects" ? emptyProject() : emptyComparison()) : await getStore().get(c, id);
  if (!item) notFound();
  return (
    <>
      <PageHeader title={item.title || (c === "projects" ? "New project" : "New comparison")} />
      <ItemForm collection={c} item={item} />
    </>
  );
}
