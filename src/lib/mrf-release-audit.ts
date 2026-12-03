/**
 * Releases to a requestor that took nothing (or too little) out of stock.
 *
 * The owner, on MRF #0661: the 0.5 HP motor was *"received and confirmed and
 * released … but it is still showing in inventory"*. The release ran before the
 * motors were in stock and the old rule deducted only what was on hand — zero —
 * without a word; the motors then arrived and sat in stock as if never handed
 * over. That rule is gone (a release of what isn't in stock is refused). This
 * finds the ones it already left behind. Clarified: **an admin list with a
 * one-click fix**, which posts the missing deduction (as the release itself
 * would have) and corrects a line that was **counted twice** (the same item on
 * two lines of one MRF used to be credited the total on each line).
 *
 * Per MRF and item (by SKU):
 *   released = Σ over its bought lines of min(released qty, the line's qty)
 *   deducted = Σ "MRF #<no> released to …" stock movements on items with that
 *              SKU, less what an admin unrelease brought back ([undo:<id>])
 *   missing  = released − deducted
 *
 * Pure.
 */
import { readMrfMovement, undoneMovementId } from "@/lib/mrf-unrelease";

export interface AuditLine {
  description: string;
  qty: string;
  unit?: string;
  disposition?: string;
  issuedQty?: string;
}
export interface AuditMrf {
  quotationId: string;
  quoteNumber: string;
  mrfId: string;
  formNo: string;
  dept: string;
  deptLabel: string;
  status: string;
  releasedAt?: string;
  items: AuditLine[];
}
export interface AuditMovement {
  id: string;
  stockItemId: string;
  kind: string;
  delta: number;
  reason: string | null;
}
export interface AuditStock {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  location: string | null;
  quantity: number;
}

export interface AuditRow {
  quotationId: string;
  quoteNumber: string;
  mrfId: string;
  formNo: string;
  deptLabel: string;
  releasedAt: string | null;
  sku: string;
  itemName: string;
  unit: string;
  released: number;
  deducted: number;
  missing: number;
  /** Lines of this item recorded as released more than their own quantity (counted twice). */
  overCounted: number;
  /** On hand across the item's rows now — what a fix can take. */
  onHand: number;
}

const num = (s: string | number | undefined | null) => Number(s ?? 0) || 0;
const r3 = (n: number) => Math.round(n * 1000) / 1000;
const code = (s: string | null | undefined) => String(s ?? "").trim().toUpperCase();

/** One MRF's bought lines that went out, grouped by the item's SKU. */
export function releasedBySku(items: readonly AuditLine[], skuOf: (description: string) => string | null) {
  const out = new Map<string, { released: number; overCounted: number; description: string }>();
  for (const it of items) {
    if (it.disposition !== "purchase") continue;
    const got = num(it.issuedQty);
    if (!(got > 0)) continue;
    const sku = code(skuOf(it.description));
    if (!sku) continue; // no inventory item carries it — nothing could have been deducted
    const cur = out.get(sku) ?? { released: 0, overCounted: 0, description: it.description };
    cur.released = r3(cur.released + Math.min(got, num(it.qty)));
    if (got > num(it.qty)) cur.overCounted++;
    out.set(sku, cur);
  }
  return out;
}

/** Net taken out of stock by "MRF #<formNo> released to …" movements, per SKU. */
export function deductedBySku(formNo: string, movements: readonly AuditMovement[], skuOfItem: (stockItemId: string) => string) {
  const releases = movements.filter((m) => {
    const r = readMrfMovement(m.reason);
    return r != null && r.formNo === formNo && r.releasedTo != null && m.kind === "ISSUE";
  });
  const ids = new Set(releases.map((m) => m.id));
  const out = new Map<string, number>();
  for (const m of releases) {
    const sku = skuOfItem(m.stockItemId);
    if (sku) out.set(sku, r3((out.get(sku) ?? 0) - m.delta));
  }
  for (const m of movements) {
    const undone = undoneMovementId(m.reason);
    if (!undone || !ids.has(undone)) continue;
    const sku = skuOfItem(m.stockItemId);
    if (sku) out.set(sku, r3((out.get(sku) ?? 0) - m.delta)); // a return is +delta
  }
  return out;
}

/** Every MRF item released for more than left stock, or counted twice. */
export function auditMrfReleases(
  mrfs: readonly AuditMrf[],
  movements: readonly AuditMovement[],
  stock: readonly AuditStock[],
  skuOf: (description: string) => string | null,
): AuditRow[] {
  const skuById = new Map(stock.map((s) => [s.id, code(s.sku)]));
  const rows: AuditRow[] = [];
  for (const m of mrfs) {
    if (m.status === "cancelled") continue;
    const released = releasedBySku(m.items, skuOf);
    if (released.size === 0) continue;
    const deducted = deductedBySku(m.formNo, movements, (id) => skuById.get(id) ?? "");
    for (const [sku, r] of released) {
      const d = deducted.get(sku) ?? 0;
      const missing = r3(r.released - d);
      if (missing <= 0.0005 && r.overCounted === 0) continue;
      const items = stock.filter((s) => code(s.sku) === sku);
      rows.push({
        quotationId: m.quotationId,
        quoteNumber: m.quoteNumber,
        mrfId: m.mrfId,
        formNo: m.formNo,
        deptLabel: m.deptLabel,
        releasedAt: m.releasedAt ?? null,
        sku,
        itemName: items[0]?.name ?? r.description,
        unit: items[0]?.unit ?? "",
        released: r.released,
        deducted: d,
        missing: Math.max(0, missing),
        overCounted: r.overCounted,
        onHand: r3(items.reduce((a, s) => a + s.quantity, 0)),
      });
    }
  }
  return rows.sort((a, b) => a.formNo.localeCompare(b.formNo) || a.itemName.localeCompare(b.itemName));
}
