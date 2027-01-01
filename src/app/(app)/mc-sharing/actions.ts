"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { loadMcEntries, mcSharingAccess, putMcEntries } from "@/lib/mc-sharing-data";
import { MC_EDITABLE, MC_EDITABLE_LABEL, type McEditable } from "@/lib/mc-sharing";
import { JO_STATUS_LABEL } from "@/lib/jo-monitoring";

type Result = { ok: true } | { ok: false; error: string };

async function edit(quotationId: string, joKey: string, need: "view" | "pay" | "override", change: (e: Record<string, unknown>, byName: string) => void, summary: string): Promise<Result> {
  const [user, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  const a = mcSharingAccess(user, roles);
  const ok = need === "view" ? a.canView : need === "pay" ? a.canPay : a.canOverride;
  if (!user || !ok) return { ok: false, error: need === "pay" ? "Only admins and the Payment Approver can mark a share paid." : need === "override" ? "Only an admin can change these figures." : "Not allowed." };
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

/** Admin: set Order Amount / Materials / Labor / Revenue by hand (null = back to the computed figure). */
export async function overrideMcAmount(quotationId: string, joKey: string, field: McEditable, amount: number | null): Promise<Result> {
  if (!(MC_EDITABLE as readonly string[]).includes(field)) return { ok: false, error: "Unknown column." };
  if (amount != null && !(Number.isFinite(amount) && (field === "revenue" || amount >= 0))) return { ok: false, error: "Enter an amount of 0 or more." };
  const label = MC_EDITABLE_LABEL[field];
  return edit(quotationId, joKey, "override", (e, byName) => {
    e[field] = amount == null ? undefined : { amount: Math.round(amount * 100) / 100, byName, at: new Date().toISOString() };
  }, amount == null ? `${label} back to computed` : `${label} set to ${amount}`);
}

/** Admin: set the row's status (null = back to the order's workflow status). Finished or later counts. */
export async function overrideMcStatus(quotationId: string, joKey: string, status: string | null): Promise<Result> {
  if (status != null && !Object.prototype.hasOwnProperty.call(JO_STATUS_LABEL, status)) return { ok: false, error: "Unknown status." };
  return edit(quotationId, joKey, "override", (e, byName) => {
    e.status = status == null ? undefined : { value: status, byName, at: new Date().toISOString() };
  }, status == null ? "status back to the workflow's" : `status set to ${JO_STATUS_LABEL[status as keyof typeof JO_STATUS_LABEL]}`);
}
