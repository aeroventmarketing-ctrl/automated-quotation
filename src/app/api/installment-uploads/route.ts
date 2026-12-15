import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole } from "@/lib/workflow-roles";
import { uploadToStorage, signedUrl } from "@/lib/storage";
import { canKeepInstallments, canSeeInstallments } from "@/lib/installments";

export const runtime = "nodejs";
export const maxDuration = 30;

async function who() {
  const user = await getCurrentUser();
  if (!user) return null;
  const roles = await getWorkflowRoles();
  return {
    admin: isAdmin(user),
    paymentApprover: userHasWorkflowRole(roles, user.id, "payment_approver"),
    accounting: userHasWorkflowRole(roles, user.id, "accounting"),
  };
}

/**
 * Upload a photo of an installment plan's post-dated cheque (lib/installments).
 * Stored under installments/<planId>/…; the caller records it on the month with
 * `attachInstallmentPhotos`. The Payment Approver and the admin.
 */
export async function POST(req: NextRequest) {
  const w = await who();
  if (!w) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canKeepInstallments(w)) return NextResponse.json({ error: "Only the Payment Approver or an admin can attach cheque photos." }, { status: 403 });
  const form = await req.formData();
  const file = form.get("file") as File | null;
  const planId = String(form.get("planId") ?? "");
  if (!file || !/^[A-Za-z0-9-]{8,64}$/.test(planId)) return NextResponse.json({ error: "file and planId are required" }, { status: 400 });
  try {
    const ext = (file.name.split(".").pop() || "bin").replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "bin";
    const path = `installments/${planId}/${Date.now()}-${Math.round(performance.now())}.${ext}`;
    await uploadToStorage(path, new Uint8Array(await file.arrayBuffer()), file.type);
    return NextResponse.json({ path, name: file.name, uploadedAt: new Date().toISOString() });
  } catch (err) {
    console.error("installment upload error", err);
    return NextResponse.json({ error: `Upload failed: ${err instanceof Error ? err.message : String(err)}` }, { status: 502 });
  }
}

/** GET ?path=… → a short-lived signed URL. Those who can see the plans; installments/ only. */
export async function GET(req: NextRequest) {
  const w = await who();
  if (!w) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!canSeeInstallments(w)) return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  const path = req.nextUrl.searchParams.get("path");
  if (!path || !path.startsWith("installments/") || path.includes("..")) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const download = req.nextUrl.searchParams.get("download") !== null ? (req.nextUrl.searchParams.get("name") ?? true) : undefined;
  try {
    return NextResponse.redirect(await signedUrl(path, 120, download));
  } catch (err) {
    console.error("installment download error", err);
    return NextResponse.json({ error: "Could not open the file." }, { status: 502 });
  }
}
