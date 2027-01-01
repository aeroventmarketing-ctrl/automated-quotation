/** MC Sharing's read (lib/mc-sharing). Server-only. */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAdmin, type getCurrentUser } from "@/lib/auth";
import { userHasWorkflowRole, type getWorkflowRoles } from "@/lib/workflow-roles";
import { readOrderWorkflow } from "@/lib/order-workflow";
import { saleFromClassification, isSaleConfirmed } from "@/lib/sale";
import { saleRecognitionDate, lineRouting } from "@/lib/department-pnl";
import { slimClassificationByOrder, withSlimClassification, CONFIRMED_SALE } from "@/lib/slim-classification";
import { formatMotorControllerJoNumber } from "@/lib/motor-controller-job-order";
import { coercePurchaseOrder, poLinesFromPRItems, poTotals } from "@/lib/purchase-order";
import { poMemberIds } from "@/lib/purchase-batch";
import { JO_STATUS_LABEL, joStatus, joYear, motorDetails, orderQcAndDelivery } from "@/lib/jo-monitoring";
import { MC_SHARE_PREFIX, canPayMcShare, canViewMcSharing, coerceMcShare, mcShareRows, type McShareEntry, type McShareRow } from "@/lib/mc-sharing";

type User = Awaited<ReturnType<typeof getCurrentUser>>;
type Roles = Awaited<ReturnType<typeof getWorkflowRoles>>;

export function mcSharingAccess(user: User, roles: Roles): { canView: boolean; canPay: boolean; canOverride: boolean } {
  if (!user) return { canView: false, canPay: false, canOverride: false };
  const admin = isAdmin(user);
  const paymentApprover = userHasWorkflowRole(roles, user.id, "payment_approver");
  return {
    canView: canViewMcSharing({ admin, paymentApprover, accounting: userHasWorkflowRole(roles, user.id, "accounting"), motorHead: userHasWorkflowRole(roles, user.id, "prod_head_motor") }),
    canPay: canPayMcShare({ admin, paymentApprover }),
    canOverride: admin,
  };
}

export async function loadMcEntries(quotationId: string): Promise<Record<string, McShareEntry>> {
  const row = await prisma.appSetting.findUnique({ where: { key: MC_SHARE_PREFIX + quotationId } });
  return coerceMcShare(row?.value);
}
export async function putMcEntries(quotationId: string, entries: Record<string, McShareEntry>): Promise<void> {
  const key = MC_SHARE_PREFIX + quotationId;
  if (!Object.keys(entries).length) {
    await prisma.appSetting.deleteMany({ where: { key } });
    return;
  }
  const value = entries as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/**
 * What one purchase request's PO cost. A combined PO carries every member's
 * lines, so a member is priced by its own lines (matched to the PO's by
 * description); when none match, its even share of the PO.
 */
export function prPoCost(pr: { id: string; items: unknown; po: unknown }): number {
  const po = coercePurchaseOrder(pr.po);
  if (!po) return 0;
  const members = poMemberIds(pr.po);
  if (members.length <= 1) return poTotals(po).total;
  const mine = poLinesFromPRItems(Array.isArray(pr.items) ? (pr.items as string[]) : []);
  let sum = 0;
  let matched = 0;
  for (const l of mine) {
    const hit = po.lines.find((p) => norm(p.description) === norm(l.description));
    if (!hit) continue;
    matched++;
    sum += (Number(l.qty) || Number(hit.qty) || 0) * (Number(hit.unitPrice) || 0);
  }
  return matched ? Math.round(sum * 100) / 100 : Math.round((poTotals(po).total / members.length) * 100) / 100;
}

/** Every Motor Controller job order on every paid order, with its share. */
export async function loadMcSharing(): Promise<McShareRow[]> {
  const [quotes, slim, entryRows] = await Promise.all([
    prisma.quotation.findMany({
      where: CONFIRMED_SALE,
      select: {
        id: true, quoteNumber: true, createdAt: true, discountPct: true,
        inquiry: { select: { customer: { select: { company: true } } } },
        items: { select: { qty: true, unitPrice: true, specsSnapshot: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    slimClassificationByOrder(),
    prisma.appSetting.findMany({ where: { key: { startsWith: MC_SHARE_PREFIX } } }),
  ]);
  const entriesBy = new Map(entryRows.map((r) => [r.key.slice(MC_SHARE_PREFIX.length), coerceMcShare(r.value)] as const));

  // First pass: the paid orders with an MC job order, and their MC MRFs.
  type Ord = { q: (typeof quotes)[number]; wf: ReturnType<typeof readOrderWorkflow>; sold: string; mrfIds: string[]; formNos: string[] };
  const orders: Ord[] = [];
  for (const row of quotes) {
    const q = withSlimClassification(row, slim);
    const sale = saleFromClassification(q.classification);
    if (!sale || !isSaleConfirmed(sale)) continue;
    const wf = readOrderWorkflow(q.classification);
    if (!wf.motorJobOrders.length) continue;
    const mrfs = wf.materialRequests.filter((m) => m.dept === "motor" && m.status !== "cancelled");
    orders.push({ q: row, wf, sold: new Date(saleRecognitionDate(sale) ?? q.createdAt).toISOString(), mrfIds: mrfs.map((m) => m.id), formNos: mrfs.map((m) => m.formNo) });
  }
  const allMrf = orders.flatMap((o) => o.mrfIds);
  const allForms = orders.flatMap((o) => o.formNos).filter(Boolean);
  // The MRFs' purchase requests (their POs), and what was issued to them from stock.
  const [prs, issues] = await Promise.all([
    allMrf.length
      ? prisma.purchaseRequest.findMany({
          where: { mrfId: { in: allMrf }, status: { notIn: ["REJECTED", "CANCELLED"] } },
          select: { id: true, mrfId: true, items: true, po: true },
        })
      : Promise.resolve([]),
    allForms.length
      ? prisma.stockMovement.findMany({
          // An issue straight from stock reads "MRF #0173"; a release of bought
          // materials reads "MRF #0173 released to …" — those are already in
          // the PO cost, so only the exact form is counted here.
          where: { kind: "ISSUE", reason: { in: allForms.map((f) => `MRF #${f}`) } },
          select: { delta: true, reason: true, stockItem: { select: { unitCost: true } } },
        })
      : Promise.resolve([]),
  ]);
  const poCostByMrf = new Map<string, number>();
  for (const pr of prs) if (pr.mrfId) poCostByMrf.set(pr.mrfId, (poCostByMrf.get(pr.mrfId) ?? 0) + prPoCost(pr));
  const stockByForm = new Map<string, number>();
  for (const m of issues) {
    const f = (m.reason ?? "").replace(/^MRF #/, "");
    stockByForm.set(f, (stockByForm.get(f) ?? 0) + Math.abs(Number(m.delta)) * Number(m.stockItem.unitCost));
  }

  const rows: McShareRow[] = [];
  const thisYear = new Date().getFullYear();
  for (const o of orders) {
    const { q, wf } = o;
    const disc = Number(q.discountPct) || 0;
    // As on the quotation: each MC line's price, less the quotation's discount.
    const quoteLines = q.items
      .filter((it) => lineRouting((it.specsSnapshot ?? {}) as Record<string, unknown>).dept === "motor")
      .map((it) => {
        const sp = (it.specsSnapshot ?? {}) as Record<string, unknown>;
        const t = (k: string) => (sp[k] == null ? "" : String(sp[k])).trim();
        return { starterType: t("drive") || t("starterType"), hp: t("motorHp"), voltage: t("motorVolts"), qty: it.qty > 0 ? it.qty : 1, unitAmount: Number(it.unitPrice) * (1 - disc / 100) };
      });
    const materials = o.mrfIds.reduce((a, id) => a + (poCostByMrf.get(id) ?? 0), 0) + o.formNos.reduce((a, f) => a + (stockByForm.get(f) ?? 0), 0);
    const phase5 = orderQcAndDelivery(wf);
    const status = joStatus(wf, "motor", phase5);
    rows.push(
      ...mcShareRows({
        quotationId: q.id,
        company: q.inquiry.customer.company,
        orderNo: q.quoteNumber,
        sortKey: o.sold,
        quoteLines,
        materials,
        entries: entriesBy.get(q.id) ?? {},
        jos: wf.motorJobOrders.map((jo, index) => {
          const joNumber = wf.mcJoBaseNo != null ? formatMotorControllerJoNumber(wf.mcJoBaseNo, wf.mcJoBaseYear ?? thisYear, index, wf.motorJobOrders.length) : "";
          return { joNumber, index, jo, details: motorDetails(jo), year: joYear(jo.date, joNumber), finished: status === "finished" || status === "qc_passed" || status === "delivered", statusLabel: JO_STATUS_LABEL[status] };
        }),
      }),
    );
  }
  // By JO number, an order's rows kept together (its job orders, then its total).
  const cmp = (a: string, b: string) => a.localeCompare(b, "en", { numeric: true });
  const firstJo = new Map<string, string>();
  for (const r of rows) if (r.kind !== "order" && !firstJo.has(r.quotationId)) firstJo.set(r.quotationId, r.joNumber || "~");
  const pos = new Map(rows.map((r, i) => [r.key, i] as const));
  return rows.sort((a, b) =>
    cmp(firstJo.get(a.quotationId) ?? "~", firstJo.get(b.quotationId) ?? "~") || cmp(a.orderNo, b.orderNo) || (pos.get(a.key)! - pos.get(b.key)!));
}
