"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { logActivity } from "@/lib/activity-log";
import { joMonitoringAccess, loadJoRemarks, putJoRemarks, putJoView } from "@/lib/jo-monitoring-data";
import { coerceJoView, type JoView } from "@/lib/jo-monitoring";

/** Set (or clear, with empty text) the Remarks of one job order on the monitoring list. */
export async function saveJoRemark(quotationId: string, joKey: string, text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const [user, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!user || !joMonitoringAccess(user, roles)) return { ok: false, error: "Only admins, the Plant Manager and Engineers can edit Job Order Monitoring remarks." };
  const id = String(quotationId ?? "");
  const key = String(joKey ?? "").trim().slice(0, 60);
  if (!id || !key) return { ok: false, error: "Missing job order." };
  const value = String(text ?? "").trim().slice(0, 500);
  const remarks = await loadJoRemarks(id);
  if (value) remarks[key] = { text: value, byName: user.name, at: new Date().toISOString() };
  else delete remarks[key];
  await putJoRemarks(id, remarks);
  await logActivity(user, {
    action: value ? "jo_remark_set" : "jo_remark_cleared",
    category: "order",
    summary: value ? `Job Order Monitoring — ${key}: ${value}` : `Job Order Monitoring — ${key}: remark cleared`,
    entity: "quotation",
    entityId: id,
    href: "/job-orders",
  }).catch(() => {});
  revalidatePath("/job-orders");
  return { ok: true };
}

/** Remember this user's arrangement, order / direction, grouping and filters. */
export async function saveJoView(view: JoView): Promise<{ ok: true } | { ok: false; error: string }> {
  const [user, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!user || !joMonitoringAccess(user, roles)) return { ok: false, error: "Not allowed." };
  await putJoView(user.id, coerceJoView(view));
  return { ok: true };
}
