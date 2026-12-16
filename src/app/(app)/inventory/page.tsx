import Link from "next/link";
import { AwaitingDeliveryPanel } from "./awaiting-delivery-panel";
import { canConfirmHold, isAwaitingRef, isShortDeliveryLeftover, poRefOfAwaiting } from "@/lib/awaiting-delivery";
import { ShoppingCart, History, ScrollText } from "lucide-react";
import { prisma } from "@/lib/db";
import { reservationRequesters } from "@/lib/reservation-requester";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { inventoryAccess } from "@/lib/catalogue-access";
import { holdDeptsFor } from "@/lib/awaiting-delivery-data";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getStockLocations } from "@/lib/stock-locations";
import { InventoryManager } from "./inventory-manager";
import { DuplicateItemsPanel } from "./duplicate-items-panel";
import { STOCK_ACTION_LABEL, nextStockActionSlot, type StockActionView } from "@/lib/stock-action";
import { StockTransfers } from "./stock-transfers";
import { isProductionHead, isPurchaserRole, coerceStockDoc, isOfficeTransfer, nextOfficeTransferApprover, type StockTransferView } from "@/lib/stock-transfer";
import { getApproverDirectory } from "@/lib/approver-directory";
import { ArrowLeftRight } from "lucide-react";
import { stockAvailable, stockStatus, stockValue } from "@/lib/stock-figures";

export const dynamic = "force-dynamic";

export default async function InventoryPage() {
  const [viewer, assignments, locations] = await Promise.all([getCurrentUser(), getWorkflowRoles(), getStockLocations()]);
  const a = inventoryAccess(viewer, assignments);
  // Every rule these names carry now lives in `lib/catalogue-access.ts`, asserted
  // for every role at once in `catalogue-access.test.ts`. Keeping them inline
  // here is what let a run of correct-looking changes shut the Payment Approver
  // out of the page they approve on.
  const {
    canView, canManageItems, canCreateItems, canDeleteItems, canProposeEdit, canScan, canEditStockRecord,
    showPrices, showSellPrice, showHeaderTools, pendingFirst, chainNote, canViewApprovalHistory,
  } = a;
  const admin = isAdmin(viewer);
  const isSales = viewer?.role === "SALES";
  const editPrices = a.canEditPrices;
  const viewerPriceOwner = a.isPriceOwner;
  const has = (role: WorkflowRoleKey) => viewer != null && userHasWorkflowRole(assignments, viewer.id, role);
  // The Stock-transfers card is wider than the item actions — it includes the
  // Plant Manager, who moves stock between locations without editing items.
  const canManage = a.canManageTransfers;

  if (!canView) {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="text-sm text-muted-foreground">You don&apos;t have access to inventory. Ask an admin for the Warehouse role.</p>
      </div>
    );
  }

  let items: Awaited<ReturnType<typeof loadItems>> = [];
  let tableMissing = false;
  try {
    items = await loadItems();
  } catch {
    tableMissing = true;
  }

  // Pending double-handshake stock actions (edit / adjust / reserve / transfer),
  // grouped per item, with per-viewer approval flags.
  const viewerWarehouse = admin || has("warehouse");
  const viewerPurchaser = admin || has("purchaser");
  const pendingByItem: Record<string, StockActionView[]> = {};
  try {
    const actions = await prisma.stockAction.findMany({ where: { status: "PENDING" }, orderBy: { proposedAt: "desc" } });
    for (const a of actions) {
      const proof = a.kind === "TRANSFER" ? coerceStockDoc((a.payload as { proof?: unknown } | null)?.proof) : null;
      // Whose signature is next — one function decides it for every surface.
      const nextSlot = nextStockActionSlot(a.proposedRole, a.warehouseAt, a.purchaserAt, a.approverAt);
      (pendingByItem[a.stockItemId] ??= []).push({
        id: a.id, stockItemId: a.stockItemId, itemName: a.itemName, kind: a.kind,
        kindLabel: STOCK_ACTION_LABEL[a.kind], summary: a.summary, status: a.status, proof,
        proposedByName: a.proposedByName, proposedAt: a.proposedAt.toISOString(),
        proposedRole: a.proposedRole,
        warehouseByName: a.warehouseByName, warehouseAt: a.warehouseAt?.toISOString() ?? null,
        purchaserByName: a.purchaserByName, purchaserAt: a.purchaserAt?.toISOString() ?? null,
        approverByName: a.approverByName, approverAt: a.approverAt?.toISOString() ?? null,
        nextSlot,
        canApproveNext:
          nextSlot === "warehouse" ? viewerWarehouse : nextSlot === "purchaser" ? viewerPurchaser : nextSlot === "approver" ? viewerPriceOwner : false,
        canReject: viewerWarehouse || viewerPurchaser || viewerPriceOwner,
      });
    }
  } catch {
    // StockAction table not migrated yet — no pending actions.
  }

  // Stock transfers — viewer capabilities per row.
  const viewerIsProdHead = admin || (viewer != null && isProductionHead(assignments, viewer.id));
  const viewerIsPurchaser = admin || has("purchaser");
  // Office-chain roles.
  const viewerIsPlant = admin || has("plant_manager");
  const viewerIsWarehouse = admin || has("warehouse");
  const viewerIsLogistics = admin || has("logistics");
  const viewerIsSales = admin || viewer?.role === "SALES";
  // Who must act next on each office transfer — designation + assigned names —
  // for the flashing "awaiting approval" badge (the office-receipt step is Sales
  // OR the Purchaser, so pull both sets of names).
  const [approverDir, salesUsers] = await Promise.all([
    getApproverDirectory().catch(() => null),
    prisma.user.findMany({ where: { role: "SALES" }, select: { name: true }, orderBy: { name: "asc" } }).catch(() => [] as { name: string }[]),
  ]);
  const salesNames = salesUsers.map((u) => u.name).filter(Boolean);

  let transfers: StockTransferView[] = [];
  let transfersMissing = false;
  try {
    const rows = await prisma.stockTransfer.findMany({ orderBy: { initiatedAt: "desc" }, take: 100 });
    transfers = rows.map((t) => ({
      id: t.id,
      itemName: t.itemName,
      unit: t.unit,
      qty: Number(t.qty),
      fromLocation: t.fromLocation,
      toLocation: t.toLocation,
      status: t.status,
      note: t.note,
      proof: coerceStockDoc(t.proof),
      initiatedByName: t.initiatedByName,
      initiatedAt: t.initiatedAt.toISOString(),
      prodHeadByName: t.prodHeadByName,
      prodHeadAt: t.prodHeadAt?.toISOString() ?? null,
      purchaserByName: t.purchaserByName,
      purchaserAt: t.purchaserAt?.toISOString() ?? null,
      receivedAt: t.receivedAt?.toISOString() ?? null,
      cancelledByName: t.cancelledByName,
      cancelledAt: t.cancelledAt?.toISOString() ?? null,
      isOffice: isOfficeTransfer(t.toLocation),
      approvedByName: t.approvedByName,
      approvedAt: t.approvedAt?.toISOString() ?? null,
      releasedByName: t.releasedByName,
      releasedAt: t.releasedAt?.toISOString() ?? null,
      deliveredByName: t.deliveredByName,
      deliveredAt: t.deliveredAt?.toISOString() ?? null,
      receivedByName: t.receivedByName,
      canConfirmProdHead: viewerIsProdHead,
      canConfirmPurchaser: viewerIsPurchaser,
      canApprove: viewerIsPlant,
      canRelease: viewerIsWarehouse,
      canDeliver: viewerIsLogistics,
      canReceive: viewerIsSales || viewerIsPurchaser,
      canUpload: canManage || viewerIsProdHead || viewerIsPurchaser || viewerIsLogistics,
      canCancel: canManage,
      nextApprover:
        approverDir && isOfficeTransfer(t.toLocation)
          ? nextOfficeTransferApprover(t.status, approverDir, salesNames)
          : null,
    }));
  } catch {
    transfersMissing = true;
  }

  const lowCount = items.filter((i) => i.status === "low").length;
  const outCount = items.filter((i) => i.status === "out").length;
  // Admin duplicate-items tool: group active items whose names match once
  // punctuation/spacing is ignored (e.g. "G.I BOLT 5/16 X 1" ≡ "GI BOLT 5/16 X 1").
  const dupeGroups = admin
    ? (() => {
        const canon = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
        const by = new Map<string, typeof items>();
        for (const it of items) {
          // Key on name AND location: the same item stocked in two locations
          // (multi-location) is not a duplicate — only same-name, same-location
          // rows are flagged for merging.
          const k = canon(it.name);
          if (!k) continue;
          const key = `${k}||${canon(it.location ?? "")}`;
          const arr = by.get(key) ?? [];
          arr.push(it);
          by.set(key, arr);
        }
        return [...by.values()]
          .filter((g) => g.length > 1)
          .map((g) => g.map((it) => ({ id: it.id, name: it.name, sku: it.sku, qty: it.quantity, unit: it.unit, sellPrice: it.sellPrice, unitCost: it.unitCost })));
      })()
    : [];
  const stockValue = Math.round(items.reduce((a, i) => a + i.value, 0) * 100) / 100;
  const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

  // Bought stock not usable yet (lib/awaiting-delivery), and who may press
  // Delivered on each line: the Warehouseman / admin all of them; the Motor
  // Controller head the lines Motor Controller requested (`confirmDeliveryDepts`).
  const awaitingHolds = items.flatMap((i) =>
    i.reservations
      .filter((r) => isAwaitingRef(r.forRef))
      .map((r) => ({ id: r.id, itemId: i.id, itemName: i.name, sku: i.sku, unit: i.unit, qty: r.qty, poRef: poRefOfAwaiting(r.forRef), since: r.createdAt, leftover: isShortDeliveryLeftover(r.note), forRef: r.forRef })),
  );
  const awaitingDepts =
    Array.isArray(a.confirmDeliveryDepts) && a.confirmDeliveryDepts.length > 0
      ? await holdDeptsFor(awaitingHolds.map((h) => ({ id: h.id, forRef: h.forRef, stockItemId: h.itemId }))).catch(() => new Map<string, string[]>())
      : new Map<string, string[]>();
  const tiles: { label: string; value: string; href?: string }[] = [
    { label: "Items", value: String(items.length) },
    // Low / out tiles drill into the item list, filtered to that status.
    { label: "Low stock", value: String(lowCount), href: lowCount > 0 ? "/inventory?status=low#inv-items" : undefined },
    { label: "Out of stock", value: String(outCount), href: outCount > 0 ? "/inventory?status=out#inv-items" : undefined },
    // Stock value is a money figure — only shown to price-authorized viewers.
    ...(showPrices ? [{ label: "Stock value", value: peso(stockValue) }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Inventory</h1>
          <p className="text-sm text-muted-foreground">{isSales ? "Stock on hand, availability and selling price — read-only." : "Warehouse stock on hand, with receive / issue / adjust and a movement ledger."}</p>
        </div>
        <div className="flex flex-wrap gap-2">
            {/* Stock movements for everyone here; price movements for those who
                see prices on this page — the history page applies the same flags. */}
            <Link href="/inventory/history" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
              <ScrollText className="h-4 w-4" />
              {showPrices ? "Stock & price history" : "Stock history"}
            </Link>
            {/* Where a request goes once its last signature lands — the pending
                card on the row only exists while it is still waiting. */}
            {canViewApprovalHistory && (
              <Link href="/inventory/approvals" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
                <History className="h-4 w-4" />
                Approval history
              </Link>
            )}
            {/* MRF releases that never came out of stock (lib/mrf-release-audit). */}
            {admin && (
              <Link href="/inventory/release-audit" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
                Release audit
              </Link>
            )}
            {showHeaderTools && (<>
            <Link href="/inventory/labels" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
              Labels
            </Link>
            <Link href="/inventory/reorder" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
              <ShoppingCart className="h-4 w-4" />
              Reorder{lowCount + outCount > 0 ? ` (${lowCount + outCount})` : ""}
            </Link>
            </>)}
        </div>
      </div>

      {tableMissing ? (
        <Card><CardContent className="py-8 text-center text-sm text-muted-foreground">
          The inventory tables aren&apos;t set up yet. Run migration 0008 in Supabase, then add stock items here.
        </CardContent></Card>
      ) : (
        <>
          <div className={`grid grid-cols-2 gap-3 ${showPrices ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
            {tiles.map((t) => {
              const card = (
                <Card className={t.href ? "h-full transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md" : ""}>
                  <CardHeader className="pb-1"><CardTitle className="text-xs uppercase text-muted-foreground">{t.label}</CardTitle></CardHeader>
                  <CardContent><div className="text-2xl font-bold tabular-nums">{t.value}</div></CardContent>
                </Card>
              );
              return t.href ? <Link key={t.label} href={t.href} className="block">{card}</Link> : <div key={t.label}>{card}</div>;
            })}
          </div>
          {admin && dupeGroups.length > 0 && <DuplicateItemsPanel groups={dupeGroups} />}

          <AwaitingDeliveryPanel
            holds={awaitingHolds.map((h) => ({ ...h, canConfirm: canConfirmHold(a.confirmDeliveryDepts, awaitingDepts.get(h.id) ?? []) }))}
            canRemove={a.canRemoveUndelivered}
          />

          <Card id="inv-items" className="scroll-mt-20">
            <CardContent className="pt-6">
              <InventoryManager items={items} canManage={canManageItems} canProposeEdit={canProposeEdit} chainNote={chainNote} pendingFirst={pendingFirst} admin={admin} canDelete={canDeleteItems} canScan={canScan} canCreate={canCreateItems} canTransferFiles={viewerPriceOwner} locations={locations} showPrices={showPrices} showSellPrice={showSellPrice} canEditPrices={editPrices} canEditStockRecord={canEditStockRecord} pendingByItem={pendingByItem} />
            </CardContent>
          </Card>

          {!isSales && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm"><ArrowLeftRight className="h-4 w-4 text-muted-foreground" /> Stock transfers</CardTitle>
            </CardHeader>
            <CardContent>
              <StockTransfers
                transfers={transfers}
                missing={transfersMissing}
                admin={admin}
                canRequest={viewerIsPurchaser}
                stockOptions={items
                  .filter((i) => (i.location ?? "").trim().toLowerCase() !== "office")
                  .map((i) => ({ id: i.id, name: i.name, location: i.location ?? "", unit: i.unit, available: i.available }))}
              />
            </CardContent>
          </Card>
          )}
        </>
      )}
    </div>
  );
}

async function loadItems() {
  const [list, reservations, appliedReserves] = await Promise.all([
    prisma.stockItem.findMany({ where: { active: true }, orderBy: [{ name: "asc" }] }),
    prisma.stockReservation.findMany({ where: { active: true }, orderBy: { createdAt: "asc" } }),
    // The Reserve requests that created them — to name who ASKED (lib/reservation-requester).
    prisma.stockAction
      .findMany({
        where: { kind: "RESERVE", status: "APPLIED" },
        select: { stockItemId: true, payload: true, proposedByName: true, approverByName: true, purchaserByName: true, warehouseByName: true, appliedAt: true },
      })
      .catch(() => []),
  ]);
  const requesters = reservationRequesters(
    reservations.map((r) => ({ id: r.id, stockItemId: r.stockItemId, qty: Number(r.qty), forRef: r.forRef, byName: r.byName, createdAt: r.createdAt })),
    appliedReserves.map((a) => {
      const p = (a.payload ?? {}) as { qty?: unknown; forRef?: unknown };
      return {
        stockItemId: a.stockItemId,
        qty: Number(p.qty) || 0,
        forRef: typeof p.forRef === "string" ? p.forRef : "",
        proposedByName: a.proposedByName,
        approvedByName: a.approverByName ?? a.purchaserByName ?? a.warehouseByName ?? null,
        appliedAt: a.appliedAt,
      };
    }),
  );
  const byItem = new Map<string, { id: string; qty: number; forRef: string; note: string | null; byName: string; approvedByName: string | null; createdAt: string; validUntil: string | null }[]>();
  for (const r of reservations) {
    const arr = byItem.get(r.stockItemId) ?? [];
    const who = requesters.get(r.id);
    arr.push({ id: r.id, qty: Number(r.qty), forRef: r.forRef, note: r.note, byName: who?.requestedBy ?? r.byName, approvedByName: who?.approvedBy ?? null, createdAt: r.createdAt.toISOString(), validUntil: r.validUntil ? r.validUntil.toISOString() : null });
    byItem.set(r.stockItemId, arr);
  }
  return list.map((i) => {
    const quantity = Number(i.quantity);
    const reorderLevel = Number(i.reorderLevel);
    const unitCost = Number(i.unitCost);
    const sellPrice = Number(i.sellPrice);
    const resv = byItem.get(i.id) ?? [];
    const reserved = Math.round(resv.reduce((a, r) => a + r.qty, 0) * 1000) / 1000;
    // Bought stock held until the Warehouseman's Receive (lib/awaiting-delivery).
    const awaiting = Math.round(resv.filter((r) => isAwaitingRef(r.forRef)).reduce((a, r) => a + r.qty, 0) * 1000) / 1000;
    // Shared with the edit panel's live preview — see lib/stock-figures.
    const available = stockAvailable(quantity, reserved);
    const status = stockStatus(quantity, reorderLevel);
    return {
      id: i.id,
      sku: i.sku,
      barcode: i.barcode,
      name: i.name,
      unit: i.unit,
      category: i.category,
      location: i.location,
      quantity,
      reorderLevel,
      unitCost,
      sellPrice,
      value: stockValue(quantity, unitCost),
      reserved,
      available,
      awaiting,
      reservations: resv,
      status,
    };
  });
}
