"use server";

import { revalidatePath } from "next/cache";
import { revalidateStockCatalogue } from "@/lib/stock-catalogue";
import { isAwaitingRef } from "@/lib/awaiting-delivery";
import { Prisma } from "@prisma/client";
import type { StockActionKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { getWorkflowRoles, userHasWorkflowRole, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { isCataloguePriceOwner } from "@/lib/price-authority";
import { logActivity } from "@/lib/activity-log";
import { isOfficeTransfer } from "@/lib/stock-transfer";
import {
  coerceStockDoc,
  nextStockActionSlot,
  stockActionComplete,
  STOCK_SLOT_LABEL,
  type AdjustPayload,
  type EditPayload,
  type ReservePayload,
  type TransferPayload,
} from "@/lib/stock-action";
import { planReservedCorrection, CORRECTION_REF } from "@/lib/reserved-correction";
import { logPriceChange } from "@/lib/inventory-history-data";
import { approvalSigners } from "@/lib/price-history";

/**
 * Result of a stock-action server action. We RETURN the reason on failure rather
 * than throw it: a thrown Server Action error has its message stripped in a
 * production build ("An error occurred in the Server Components render…"), so the
 * warehouse would never see why it failed (e.g. "Not enough stock"). A returned
 * value is serialized intact, so the caller re-throws it client-side to display.
 */
export type StockActionResult = { ok: true } | { ok: false; error: string };

const asResult = async (fn: () => Promise<void>): Promise<StockActionResult> => {
  try {
    await fn();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const peso = (n: number) => "₱" + new Intl.NumberFormat("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

interface Parties {
  admin: boolean;
  warehouse: boolean;
  purchaser: boolean;
  /** Owns the catalogue price — the Admin / Payment Approver. */
  priceOwner: boolean;
}
async function viewerParties(): Promise<{ user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>; p: Parties }> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const roles = await getWorkflowRoles();
  const admin = isAdmin(user);
  return {
    user,
    p: {
      admin,
      warehouse: admin || userHasWorkflowRole(roles, user.id, "warehouse" as WorkflowRoleKey),
      purchaser: admin || userHasWorkflowRole(roles, user.id, "purchaser" as WorkflowRoleKey),
      priceOwner: isCataloguePriceOwner(user, roles),
    },
  };
}

function summaryFor(kind: StockActionKind, item: { name: string; unit: string; quantity: unknown }, payload: unknown, reservedNow?: number): string {
  const on = Number(item.quantity as number);
  if (kind === "EDIT") {
    const d = payload as EditPayload;
    // The full-record fields only appear when they actually change, so an
    // ordinary price edit reads exactly as it always has.
    const extra = [
      d.name && d.name !== item.name ? `name → ${d.name}` : null,
      d.unit && d.unit !== item.unit ? `unit ${item.unit} → ${d.unit}` : null,
      d.quantity !== undefined && d.quantity !== on ? `on hand ${on} → ${d.quantity}` : null,
      d.reserved !== undefined && reservedNow !== undefined && d.reserved !== reservedNow ? `reserved ${reservedNow} → ${d.reserved}` : null,
    ].filter(Boolean);
    return `Edit ${item.name}: ${extra.length ? `${extra.join(", ")}, ` : ""}location ${d.location || "—"}, reorder ${d.reorderLevel}, unit cost ${peso(d.unitCost)}, sell ${peso(d.sellPrice)}, category ${d.category || "—"}`;
  }
  if (kind === "ADJUST") {
    const d = payload as AdjustPayload;
    const verb = d.kind === "RECEIPT" ? `Receive +${d.qty}` : d.kind === "ISSUE" ? `Issue −${d.qty}` : `Set to ${d.qty}`;
    return `${verb} ${item.unit} · ${item.name} (now ${on} ${item.unit})${d.reason ? ` · ${d.reason}` : ""}`;
  }
  if (kind === "RESERVE") {
    const d = payload as ReservePayload;
    return `Reserve ${d.qty} ${item.unit} · ${item.name} for ${d.forRef}${d.note ? ` · ${d.note}` : ""}${d.validUntil ? ` · valid until ${d.validUntil.slice(0, 10)}` : ""}`;
  }
  const d = payload as TransferPayload;
  return `Transfer ${d.qty} ${item.unit} · ${item.name} → ${d.toLocation}${d.note ? ` · ${d.note}` : ""}`;
}

/**
 * Propose a stock action — held pending until the signatures it needs are in.
 * Which ones those are, and in what order, is `nextStockActionSlot`: every kind
 * runs the owner's chain, and its length depends on who raised it.
 */
export async function proposeStockAction(kind: StockActionKind, stockItemId: string, payloadRaw: unknown): Promise<StockActionResult> {
  return asResult(() => doProposeStockAction(kind, stockItemId, payloadRaw));
}
async function doProposeStockAction(kind: StockActionKind, stockItemId: string, payloadRaw: unknown): Promise<void> {
  const { user, p } = await viewerParties();
  if (!(p.admin || p.warehouse || p.purchaser || p.priceOwner)) {
    throw new Error("Only the Warehouseman, Purchaser, Payment Approver or an admin can propose a stock action.");
  }
  const item = await prisma.stockItem.findUnique({ where: { id: stockItemId } });
  if (!item) throw new Error("Stock item not found");

  // Normalise + validate the payload per kind.
  let payload: unknown;
  if (kind === "EDIT") {
    const d = payloadRaw as EditPayload;
    const edit: EditPayload = {
      category: (d.category ?? "").trim() || null,
      location: (d.location ?? "").trim() || null,
      reorderLevel: Number(d.reorderLevel) || 0,
      unitCost: Number(d.unitCost) || 0,
      sellPrice: Number(d.sellPrice) || 0,
    };
    // The full record: name, unit, on hand, reserved. The owner's "admin and
    // payment approver only" — the same test `canEditStockRecord` draws the
    // fields from, so a request crafted by anyone else is refused here rather
    // than quietly dropped.
    const full = d.name !== undefined || d.unit !== undefined || d.quantity !== undefined || d.reserved !== undefined;
    if (full && !p.priceOwner) {
      throw new Error("Only an Admin or the Payment Approver can change the name, unit, on hand or reserved.");
    }
    if (d.name !== undefined) {
      const name = String(d.name).trim();
      if (!name) throw new Error("The item needs a name.");
      edit.name = name;
    }
    if (d.unit !== undefined) {
      const unit = String(d.unit).trim();
      if (!unit) throw new Error("The item needs a unit.");
      edit.unit = unit;
    }
    if (d.quantity !== undefined) {
      const q = Number(d.quantity);
      if (!Number.isFinite(q) || q < 0) throw new Error("On hand can't be negative.");
      edit.quantity = round3(q);
    }
    if (d.reserved !== undefined) {
      const r = Number(d.reserved);
      if (!Number.isFinite(r) || r < 0) throw new Error("Reserved can't be negative.");
      edit.reserved = round3(r);
    }
    payload = edit;
  } else if (kind === "ADJUST") {
    const d = payloadRaw as AdjustPayload;
    if (!["RECEIPT", "ISSUE", "ADJUSTMENT"].includes(d.kind)) throw new Error("Invalid adjustment type.");
    if (!(Number(d.qty) >= 0)) throw new Error("Enter a quantity.");
    payload = { kind: d.kind, qty: Number(d.qty), reason: (d.reason ?? "").trim() || null } satisfies AdjustPayload;
  } else if (kind === "RESERVE") {
    const d = payloadRaw as ReservePayload;
    if (!(Number(d.qty) > 0)) throw new Error("Enter a quantity.");
    if (!(d.forRef ?? "").trim()) throw new Error("Enter what it's reserved for.");
    // The owner: *"once quantity is zero, disallow reservation of item"* — refused
    // when it is proposed, not only when it would be approved: nothing on hand (or
    // nothing left unreserved) means there is nothing to set aside.
    const onHand = Number(item.quantity);
    if (!(onHand > 0)) throw new Error(`${item.name} has none on hand — it can't be reserved.`);
    const held = await prisma.stockReservation.aggregate({ where: { stockItemId, active: true }, _sum: { qty: true } });
    const available = round3(onHand - Number(held._sum.qty ?? 0));
    if (!(available > 0)) throw new Error(`All ${onHand} ${item.unit} of ${item.name} are already reserved — nothing left to reserve.`);
    if (Number(d.qty) > available) throw new Error(`Only ${available} ${item.unit} available to reserve.`);
    payload = { qty: Number(d.qty), forRef: d.forRef.trim(), note: (d.note ?? "").trim() || null, validUntil: (d.validUntil ?? "").trim() || null } satisfies ReservePayload;
  } else {
    const d = payloadRaw as TransferPayload;
    if (!(Number(d.qty) > 0)) throw new Error("Enter a quantity.");
    if (!(d.toLocation ?? "").trim()) throw new Error("Choose a destination location.");
    // Transfers to the Office use the 5-step Office chain (Purchaser requests it in
    // Stock Transfers), not the direct 2-party move.
    if (isOfficeTransfer(d.toLocation)) throw new Error("Use “Request transfer to Office” in Stock Transfers for Office transfers.");
    const proof = coerceStockDoc(d.proof);
    if (!proof) throw new Error("Upload the stock transfer form first.");
    payload = { qty: Number(d.qty), toLocation: d.toLocation.trim(), note: (d.note ?? "").trim() || null, proof } satisfies TransferPayload;
  }

  // The proposer fills exactly ONE slot — the one their designation answers for.
  // Filling every slot they could sign would let a single person (an admin holds
  // all three) push a change through alone, which is the opposite of the control.
  //
  // The price owner is read FIRST, and for every kind. `p.warehouse` and
  // `p.purchaser` are both true for an admin — they stand in for either party
  // when approving — so any other order files an admin's own request as somebody
  // else's and leaves it queueing for people who would only be signing on their
  // behalf.
  const proposedRole = p.priceOwner ? "approver" : p.warehouse ? "warehouse" : p.purchaser ? "purchaser" : "admin";
  const now = new Date();
  const warehouseAt = proposedRole === "warehouse" ? now : null;
  const purchaserAt = proposedRole === "purchaser" ? now : null;
  const approverAt = proposedRole === "approver" ? now : null;
  // Only a request raised by the price owner applies on the spot — they are the
  // final approver, so there is nobody left to wait for.
  const applyNow = stockActionComplete(proposedRole, warehouseAt, purchaserAt, approverAt);
  // The reserved total as it stands, so the history can say "reserved 3 → 1".
  let reservedNow: number | undefined;
  if (kind === "EDIT" && (payload as EditPayload).reserved !== undefined) {
    const agg = await prisma.stockReservation.aggregate({ where: { stockItemId, active: true }, _sum: { qty: true } });
    reservedNow = round3(Number(agg._sum.qty ?? 0));
  }
  const sum = summaryFor(kind, item, payload, reservedNow);
  await prisma.$transaction(async (tx) => {
    const created = await tx.stockAction.create({
      data: {
        stockItemId,
        itemName: item.name,
        kind,
        payload: payload as Prisma.InputJsonValue,
        summary: sum,
        proposedById: user.id,
        proposedByName: user.name,
        proposedRole,
        // The proposer's own handshake slot is filled by proposing.
        ...(warehouseAt ? { warehouseByName: user.name, warehouseAt } : {}),
        ...(purchaserAt ? { purchaserByName: user.name, purchaserAt } : {}),
        ...(approverAt ? { approverByName: user.name, approverAt } : {}),
        ...(applyNow ? { status: "APPLIED" as const, appliedAt: now } : {}),
      },
    });
    if (applyNow) await applyAction(tx, created, user.name);
  });
  await logActivity(user, {
    action: applyNow ? "inventory.action.applied" : "inventory.action.propose",
    category: "inventory",
    summary: `${applyNow ? "Stock action applied" : "Stock action proposed"} — ${sum}`,
    entity: "inventory",
    entityId: stockItemId,
    href: "/inventory",
  });
  revalidateStockCatalogue();
  revalidatePath("/inventory");
  revalidatePath("/my-dashboard");
}

/** Fill the viewer's handshake slot; when every slot is filled, apply the change. */
export async function approveStockAction(id: string): Promise<StockActionResult> {
  return asResult(() => doApproveStockAction(id));
}
async function doApproveStockAction(id: string): Promise<void> {
  const { user, p } = await viewerParties();
  let appliedSummary: string | null = null;
  await prisma.$transaction(async (tx) => {
    const a = await tx.stockAction.findUnique({ where: { id } });
    if (!a) throw new Error("Stock action not found");
    if (a.status !== "PENDING") throw new Error("This action is no longer pending.");
    const now = new Date();
    const data: Prisma.StockActionUpdateInput = {};
    let whAt: Date | null = a.warehouseAt;
    let puAt: Date | null = a.purchaserAt;
    let apAt: Date | null = a.approverAt;
    // One slot is open at a time, in order, and one click fills one slot —
    // somebody holding two designations signs twice, deliberately. The order
    // itself lives in `nextStockActionSlot`, so the screen and the server can
    // never disagree about whose turn it is.
    const slot = nextStockActionSlot(a.proposedRole, a.warehouseAt, a.purchaserAt, a.approverAt);
    if (slot == null) throw new Error("Every approval is already in.");
    const maySign = slot === "warehouse" ? p.warehouse : slot === "purchaser" ? p.purchaser : p.priceOwner;
    if (!maySign) throw new Error(`Waiting on the ${STOCK_SLOT_LABEL[slot]} — you can't sign this step.`);
    if (slot === "warehouse") {
      data.warehouseByName = user.name;
      data.warehouseAt = now;
      whAt = now;
    } else if (slot === "purchaser") {
      data.purchaserByName = user.name;
      data.purchaserAt = now;
      puAt = now;
    } else {
      data.approverByName = user.name;
      data.approverAt = now;
      apAt = now;
    }
    if (stockActionComplete(a.proposedRole, whAt, puAt, apAt)) {
      await applyAction(tx, a, user.name);
      data.status = "APPLIED";
      data.appliedAt = now;
      appliedSummary = a.summary;
    }
    await tx.stockAction.update({ where: { id }, data });
  });
  if (appliedSummary) {
    await logActivity(user, {
      action: "inventory.action.applied",
      category: "inventory",
      summary: `Stock action applied — ${appliedSummary}`,
      entity: "inventory",
      href: "/inventory",
    });
  }
  revalidateStockCatalogue();
  revalidatePath("/inventory");
  revalidatePath("/my-dashboard");
}

/** Reject a pending action (either party or an admin). */
export async function rejectStockAction(id: string, reason?: string): Promise<StockActionResult> {
  return asResult(() => doRejectStockAction(id, reason));
}
async function doRejectStockAction(id: string, reason?: string): Promise<void> {
  const { user, p } = await viewerParties();
  if (!(p.admin || p.warehouse || p.purchaser || p.priceOwner)) throw new Error("You can't reject this action.");
  await prisma.stockAction.update({
    where: { id },
    data: { status: "REJECTED", rejectedByName: user.name, rejectedAt: new Date(), rejectReason: (reason ?? "").trim() || null },
  });
  revalidateStockCatalogue();
  revalidatePath("/inventory");
  revalidatePath("/my-dashboard");
}

/** Apply the pending change to the real stock (called once both parties approve). */
async function applyAction(
  tx: Prisma.TransactionClient,
  a: {
    kind: StockActionKind; stockItemId: string; payload: unknown;
    id?: string; proposedByName?: string; warehouseByName?: string | null; purchaserByName?: string | null; approverByName?: string | null;
  },
  byName: string,
): Promise<void> {
  const item = await tx.stockItem.findUnique({ where: { id: a.stockItemId } });
  if (!item) throw new Error("Stock item no longer exists.");

  if (a.kind === "EDIT") {
    const d = a.payload as EditPayload;
    await tx.stockItem.update({
      where: { id: item.id },
      data: {
        category: d.category, location: d.location, reorderLevel: d.reorderLevel, unitCost: d.unitCost, sellPrice: d.sellPrice,
        ...(d.name ? { name: d.name } : {}),
        ...(d.unit ? { unit: d.unit } : {}),
      },
    });
    // Price movement: who asked, who signed. `byName` is whoever's signature
    // applied it — the last approver, or the price owner applying their own.
    const proposer = a.proposedByName ?? byName;
    const approvedBy = approvalSigners(proposer, [a.warehouseByName, a.purchaserByName, a.approverByName, byName]);
    await logPriceChange(tx, {
      item: { id: item.id, name: d.name || item.name, sku: item.sku },
      before: { unitCost: Number(item.unitCost), sellPrice: Number(item.sellPrice) },
      after: { unitCost: d.unitCost, sellPrice: d.sellPrice },
      source: approvedBy ? "approval" : "direct",
      byName: proposer,
      approvedByName: approvedBy,
      stockActionId: a.id ?? null,
    });

    // On hand, typed straight in. Still a MOVEMENT — "Set to", with who and
    // why — so the item's history explains the new figure instead of the
    // quantity simply being different tomorrow.
    if (d.quantity !== undefined) {
      const current = Number(item.quantity);
      const delta = round3(d.quantity - current);
      if (delta !== 0) {
        await tx.stockItem.update({ where: { id: item.id }, data: { quantity: d.quantity } });
        await tx.stockMovement.create({
          data: { stockItemId: item.id, kind: "ADJUSTMENT", delta, balanceAfter: d.quantity, reason: "Set on the item list (Edit)", byName },
        });
      }
    }

    // Reserved, typed straight in: a correction entry, never an overwrite —
    // the reservations are what tie stock to the orders holding it.
    if (d.reserved !== undefined) {
      const allActive = await tx.stockReservation.findMany({
        where: { stockItemId: item.id, active: true },
        select: { id: true, qty: true, forRef: true, createdAt: true, note: true },
      });
      // Bought stock awaiting the Warehouseman's Receive (lib/awaiting-delivery)
      // is part of the reserved figure but not the item list's to correct: only
      // Receive (or removing it as not delivered) may release it.
      const active = allActive.filter((r) => !isAwaitingRef(r.forRef));
      const heldForDelivery = allActive.filter((r) => isAwaitingRef(r.forRef)).reduce((a, r) => a + Number(r.qty), 0);
      const plan = planReservedCorrection(
        active.map((r) => ({ id: r.id, qty: Number(r.qty), forRef: r.forRef, createdAt: r.createdAt })),
        Math.max(0, Math.round((d.reserved - heldForDelivery) * 1000) / 1000),
      );
      const now = new Date();
      if (plan.add > 0) {
        await tx.stockReservation.create({
          data: { stockItemId: item.id, qty: plan.add, forRef: CORRECTION_REF, note: "Reserved figure set on the item list (Edit)", byName },
        });
      }
      if (plan.release.length) {
        await tx.stockReservation.updateMany({
          where: { id: { in: plan.release } },
          data: { active: false, releasedByName: byName, releasedAt: now },
        });
      }
      if (plan.reduce) {
        const r = active.find((x) => x.id === plan.reduce!.id);
        const stamp = `Reduced ${plan.reduce.from} → ${plan.reduce.to} by ${byName} (inventory correction, ${now.toISOString().slice(0, 10)})`;
        await tx.stockReservation.update({
          where: { id: plan.reduce.id },
          data: { qty: plan.reduce.to, note: r?.note ? `${r.note} · ${stamp}` : stamp },
        });
      }
    }
    return;
  }

  if (a.kind === "ADJUST") {
    const d = a.payload as AdjustPayload;
    const current = Number(item.quantity);
    let delta: number;
    if (d.kind === "RECEIPT") delta = d.qty;
    else if (d.kind === "ISSUE") {
      if (d.qty > current) throw new Error(`Not enough stock — only ${current} ${item.unit} on hand.`);
      delta = -d.qty;
    } else delta = d.qty - current;
    const balanceAfter = round3(current + delta);
    await tx.stockItem.update({ where: { id: item.id }, data: { quantity: balanceAfter } });
    await tx.stockMovement.create({ data: { stockItemId: item.id, kind: d.kind, delta, balanceAfter, reason: d.reason, byName } });
    return;
  }

  if (a.kind === "RESERVE") {
    const d = a.payload as ReservePayload;
    const agg = await tx.stockReservation.aggregate({ where: { stockItemId: item.id, active: true }, _sum: { qty: true } });
    const available = Number(item.quantity) - Number(agg._sum.qty ?? 0);
    if (d.qty > available) throw new Error(`Only ${available} ${item.unit} available to reserve.`);
    // Stamped with who ASKED for it, not who signed last — the owner: "Reserved by
    // Joemel not by Rey Gil or Reyjellan Gil, both are approver only."
    await tx.stockReservation.create({ data: { stockItemId: item.id, qty: d.qty, forRef: d.forRef, note: d.note, byName: a.proposedByName ?? byName, validUntil: d.validUntil ? new Date(d.validUntil) : null } });
    return;
  }

  // TRANSFER — issue from source (in transit); the existing transfer receipt
  // handshake still receives it into the destination.
  const d = a.payload as TransferPayload;
  const fromLocation = item.location?.trim() || "—";
  const toLocation = d.toLocation.trim();
  if (toLocation.toLowerCase() === fromLocation.toLowerCase()) throw new Error("Choose a different destination location.");
  const onHand = Number(item.quantity);
  const agg = await tx.stockReservation.aggregate({ where: { stockItemId: item.id, active: true }, _sum: { qty: true } });
  const available = onHand - Number(agg._sum.qty ?? 0);
  if (d.qty > available) throw new Error(`Only ${available} ${item.unit} available to transfer.`);
  const srcBalance = round3(onHand - d.qty);
  await tx.stockItem.update({ where: { id: item.id }, data: { quantity: srcBalance } });
  await tx.stockMovement.create({
    data: { stockItemId: item.id, kind: "ISSUE", delta: -d.qty, balanceAfter: srcBalance, reason: `Transfer to ${toLocation} (in transit)${d.note ? ` · ${d.note}` : ""}`, byName },
  });
  await tx.stockTransfer.create({
    data: {
      stockItemId: item.id, itemName: item.name, unit: item.unit, qty: d.qty, fromLocation, toLocation,
      note: d.note, proof: (d.proof ?? undefined) as Prisma.InputJsonValue | undefined, initiatedById: "", initiatedByName: byName,
    },
  });
}
