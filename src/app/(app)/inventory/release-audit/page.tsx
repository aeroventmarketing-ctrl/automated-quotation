import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { readOrderWorkflow, requisitionDeptLabel } from "@/lib/order-workflow";
import { buildCatalogueSkuIndex } from "@/lib/pr-item-skus";
import { skuFor } from "@/lib/item-sku";
import { auditMrfReleases } from "@/lib/mrf-release-audit";
import { ReleaseAuditTable } from "./release-audit-table";

export const dynamic = "force-dynamic";

/**
 * Release audit — MRF releases that took nothing (or too little) out of stock,
 * and lines counted twice (lib/mrf-release-audit). Admin only.
 */
export default async function ReleaseAuditPage() {
  const user = await getCurrentUser();
  if (!isAdmin(user)) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Release audit</h1>
        <p className="text-sm text-muted-foreground">Admins only.</p>
      </div>
    );
  }
  const [orders, movements, stock, index] = await Promise.all([
    prisma.$queryRaw<{ id: string; quoteNumber: string; mrfs: unknown }[]>`
      select "id", "quoteNumber", "classification" #> '{workflow,materialRequests}' as "mrfs"
      from "Quotation"
      where jsonb_typeof("classification" #> '{workflow,materialRequests}') = 'array'
        and jsonb_array_length("classification" #> '{workflow,materialRequests}') > 0
    `,
    prisma.stockMovement.findMany({ where: { reason: { startsWith: "MRF #" } }, select: { id: true, stockItemId: true, kind: true, delta: true, reason: true } }),
    prisma.stockItem.findMany({ select: { id: true, name: true, sku: true, unit: true, location: true, quantity: true, active: true } }),
    buildCatalogueSkuIndex(),
  ]);
  const mrfs = orders.flatMap((o) =>
    readOrderWorkflow({ workflow: { materialRequests: o.mrfs } }).materialRequests.map((m) => ({
      quotationId: o.id,
      quoteNumber: o.quoteNumber,
      mrfId: m.id,
      formNo: m.formNo,
      dept: m.dept,
      deptLabel: requisitionDeptLabel(m.dept),
      status: m.status,
      releasedAt: m.releasedAt,
      items: m.items,
    })),
  );
  const rows = auditMrfReleases(
    mrfs,
    movements.map((m) => ({ ...m, kind: String(m.kind), delta: Number(m.delta) })),
    stock.map((s) => ({ ...s, quantity: s.active ? Number(s.quantity) : 0 })),
    (d) => skuFor(d, index),
  );

  return (
    <div className="space-y-4">
      <div>
        <Link href="/inventory" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"><ChevronLeft className="h-4 w-4" /> Inventory</Link>
        <h1 className="text-2xl font-bold">Release audit</h1>
        <p className="text-sm text-muted-foreground">
          Materials released to a department (Release to requestor) that were never fully taken out of stock — the release ran before the goods were
          in stock, and used to deduct nothing without a word. <b>Fix</b> posts the missing deduction (recorded as the release, in the item&apos;s history)
          and puts a line counted twice back to its own quantity. Releases of items not in stock are now refused, so this list only shrinks.
        </p>
      </div>
      <ReleaseAuditTable rows={rows} />
    </div>
  );
}
