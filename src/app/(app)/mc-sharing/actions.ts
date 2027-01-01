"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { loadMcEntries, mcSharingAccess, putMcEntries } from "@/lib/mc-sharing-data";

type Result = { ok: true } | { ok: false; error: string };

async function edit(quotationId: string, joKey: string, need: "view" | "pay" | "override", change: (e: Record<string, unknown>, byName: string) => void, summary: string): Promise<Result> {
  const [user, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  const a = mcSharingAccess(user, roles);
  const ok = need === "view" ? a.canView : need === "pay" ? a.canPay : a.canOverride;
  if (!user || !ok) return { ok: false, error: need === "pay" ? "Only admins and the Payment Approver can mark a share paid." : need === "override" ? "Only an admin can change the materials amount." : "Not allowed." };
  const id = String(quotationId ?? "");
  const key = String(joKey ?? "").trim().slice(0, 60);
  if (!id || !key) return { ok: false, error: "Missing job order." };
  const all = await loadMcEntries(id);
  const e = { ...(all[key] ?? {}) } as Record<string, unknown>;
  change(e, user.name);
  const clean = Object.fromEntries(Object.entries(e).filter(([, v]) => v != null));
  if (Object.keys(clean).length) all[key] = clean; else delete all[key];
  await putMcEntries(id, all);
  await logActivity(user, { action: "mc_share", category: "commission", summary: `MC Sharing — ${key}: ${summary}`, entity: "quotation", entityId: id, href: "/mc-sharing" }).catch(() => {});
  revalidatePath("/mc-sharing");
  revalidatePath("/my-dashboard");
  return { ok: true };
}

export async function markMcSharePaid(quotationId: string, joKey: string, paid: boolean, note: string): Promise<Result> {
  return edit(quotationId, joKey, "pay", (e, byName) => {
    e.paid = paid ? { byName, at: new Date().toISOString(), note: String(note ?? "").trim().slice(0, 200) } : undefined;
  }, paid ? "share marked paid" : "share marked unpaid");
}

export async function saveMcRemark(quotationId: string, joKey: string, text: string): Promise<Result> {
  const t = String(text ?? "").trim().slice(0, 500);
  return edit(quotationId, joKey, "view", (e, byName) => {
    e.remark = t ? { text: t, byName, at: new Date().toISOString() } : undefined;
  }, t ? `remark: ${t}` : "remark cleared");
}

/** Admin: set the materials amount by hand (null = back to the computed amount). */
export async function overrideMcMaterials(quotationId: string, joKey: string, amount: number | null): Promise<Result> {
  if (amount != null && !(Number.isFinite(amount) && amount >= 0)) return { ok: false, error: "Enter an amount of 0 or more." };
  return edit(quotationId, joKey, "override", (e, byName) => {
    e.materials = amount == null ? undefined : { amount: Math.round(amount * 100) / 100, byName, at: new Date().toISOString() };
  }, amount == null ? "materials back to computed" : `materials set to ${amount}`);
}
