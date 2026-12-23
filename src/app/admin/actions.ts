"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin, signIn, signOut } from "@/lib/auth";
import { getStore } from "@/lib/store";
import type { ItemInput } from "@/lib/store/types";
import type { CollectionName } from "@/lib/types";
import { parseComparison, parseProject, parseSettings, ValidationError } from "@/lib/validate";

export type ActionState = { ok: boolean; message: string; fields?: Record<string, string> };

/** Every write goes through here: checks the session, reports the truth, refreshes the site. */
async function write(fn: () => Promise<unknown>, done: string): Promise<ActionState> {
  await requireAdmin();
  try {
    await fn();
  } catch (e) {
    if (e instanceof ValidationError) return { ok: false, message: "Not saved. Check the highlighted fields.", fields: e.fields };
    console.error("[admin]", e);
    return { ok: false, message: `Not saved. ${(e as Error).message}` };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: done };
}
function col(c: string): CollectionName {
  if (c !== "projects" && c !== "comparisons") throw new Error("Unknown collection.");
  return c;
}

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  const error = await signIn(String(form.get("email") ?? "").trim().toLowerCase(), String(form.get("password") ?? ""));
  if (error) return { ok: false, message: error };
  redirect("/admin");
}
export async function logoutAction() {
  await signOut();
  redirect("/admin/login");
}
export async function saveSettingsAction(_: ActionState, form: FormData): Promise<ActionState> {
  return write(async () => getStore().saveSettings(parseSettings(JSON.parse(String(form.get("payload"))))), "Saved and live on the site.");
}
export async function saveItemAction(c: CollectionName, id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const res = await write(async () => {
    const input = (col(c) === "projects" ? parseProject(form) : parseComparison(form)) as ItemInput<typeof c>;
    await (id ? getStore().update(c, id, input) : getStore().create(c, input));
  }, "Saved and live on the site.");
  if (res.ok && !id) redirect(`/admin/${c}`);
  return res;
}
export async function deleteItemAction(c: CollectionName, id: string) {
  return write(async () => getStore().remove(col(c), String(id)), "Deleted.");
}
export async function togglePublishedAction(c: CollectionName, id: string, published: boolean) {
  return write(async () => getStore().update(col(c), String(id), { published: published === true }), published ? "Published." : "Hidden from the site.");
}
export async function reorderAction(c: CollectionName, ids: string[]) {
  return write(async () => {
    if (!Array.isArray(ids) || ids.some((x) => typeof x !== "string")) throw new Error("Bad order.");
    await getStore().reorder(col(c), ids);
  }, "Order saved.");
}
export async function deleteMediaAction(key: string) {
  return write(async () => getStore().deleteMedia(String(key)), "File deleted.");
}
