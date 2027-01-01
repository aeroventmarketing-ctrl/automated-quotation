/** Job Order Monitoring's read (lib/jo-monitoring). Server-only. */
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { isAdmin, type getCurrentUser } from "@/lib/auth";
import { userHasWorkflowRole, type getWorkflowRoles } from "@/lib/workflow-roles";
import { readOrderWorkflow } from "@/lib/order-workflow";
import { saleFromClassification, isSaleConfirmed } from "@/lib/sale";
import { saleRecognitionDate } from "@/lib/department-pnl";
import { slimClassificationByOrder, withSlimClassification, CONFIRMED_SALE } from "@/lib/slim-classification";
import { isClientRestricted, CLIENT_HIDDEN } from "@/lib/client-visibility";
import { JO_MONITOR_PREFIX, JO_VIEW_PREFIX, coerceJoView, type JoView, canViewJoMonitoring, coerceJoRemarks, jobOrderRows, sortJoRows, type JoMonitorRow, type JoRemark } from "@/lib/jo-monitoring";

type User = Awaited<ReturnType<typeof getCurrentUser>>;
type Roles = Awaited<ReturnType<typeof getWorkflowRoles>>;

export function joMonitoringAccess(user: User, roles: Roles): boolean {
  if (!user) return false;
  return canViewJoMonitoring({ admin: isAdmin(user), plantManager: userHasWorkflowRole(roles, user.id, "plant_manager"), engineer: user.role === "ENGINEER" });
}

export async function loadJoRemarks(quotationId: string): Promise<Record<string, JoRemark>> {
  const row = await prisma.appSetting.findUnique({ where: { key: JO_MONITOR_PREFIX + quotationId } });
  return coerceJoRemarks(row?.value);
}

export async function putJoRemarks(quotationId: string, remarks: Record<string, JoRemark>): Promise<void> {
  const key = JO_MONITOR_PREFIX + quotationId;
  if (!Object.keys(remarks).length) {
    await prisma.appSetting.deleteMany({ where: { key } });
    return;
  }
  const value = remarks as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}

/** Every job order on every paid order, newest order first. */
export async function loadJoMonitoring(viewer: User, roles: Roles): Promise<JoMonitorRow[]> {
  const [quotes, slim, remarkRows, restricted] = await Promise.all([
    prisma.quotation.findMany({
      where: CONFIRMED_SALE,
      select: {
        id: true, quoteNumber: true, createdAt: true,
        inquiry: { select: { customer: { select: { company: true } } } },
        items: { select: { qty: true, descriptionSnapshot: true, specsSnapshot: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    slimClassificationByOrder(),
    prisma.appSetting.findMany({ where: { key: { startsWith: JO_MONITOR_PREFIX } } }),
    isClientRestricted(viewer, roles),
  ]);
  const remarksBy = new Map(remarkRows.map((r) => [r.key.slice(JO_MONITOR_PREFIX.length), coerceJoRemarks(r.value)] as const));
  const rows: JoMonitorRow[] = [];
  for (const row of quotes) {
    const q = withSlimClassification(row, slim);
    const sale = saleFromClassification(q.classification);
    if (!sale || !isSaleConfirmed(sale)) continue;
    const wf = readOrderWorkflow(q.classification);
    const sold = saleRecognitionDate(sale) ?? q.createdAt;
    rows.push(
      ...jobOrderRows({
        quotationId: q.id,
        company: restricted ? CLIENT_HIDDEN : q.inquiry.customer.company,
        orderNo: q.quoteNumber,
        sortKey: new Date(sold).toISOString(),
        items: q.items,
        wf,
        remarks: remarksBy.get(q.id) ?? {},
      }),
    );
  }
  return sortJoRows(rows);
}

/** The viewer's saved arrangement, grouping and filters (default: by Fans & Blowers JO, ascending, grouped). */
export async function loadJoView(userId: string): Promise<JoView> {
  const row = await prisma.appSetting.findUnique({ where: { key: JO_VIEW_PREFIX + userId } }).catch(() => null);
  return coerceJoView(row?.value);
}

export async function putJoView(userId: string, view: JoView): Promise<void> {
  const key = JO_VIEW_PREFIX + userId;
  const value = view as unknown as Prisma.InputJsonValue;
  await prisma.appSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
}
