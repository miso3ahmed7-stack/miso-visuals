import Link from "next/link";
import { notFound } from "next/navigation";
import ItemList from "@/components/admin/ItemList";
import { btnCls, PageHeader } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
export default async function Page({ params }: { params: Promise<{ collection: string }> }) {
  await requireAdmin();
  const { collection: c } = await params;
  if (c !== "projects" && c !== "comparisons") notFound();
  const items = (await getStore().list(c, { includeUnpublished: true })).map(({ id, title, published }) => ({ id, title, published }));
  return (
    <>
      <PageHeader title={c === "projects" ? "Projects" : "Before & After"}><Link href={`/admin/${c}/new`} className={btnCls()}>Add new</Link></PageHeader>
      <ItemList collection={c} items={items} />
    </>
  );
}
