/**
 * Who asked for a reservation — not who approved it.
 *
 * The owner, 2026-12-16, on the Reserved stock list: *"Reserved by Joemel not by
 * Rey Gil or Reyjellan Gil, both are approver only. Show the name of requestor."*
 * A reservation proposed through the approval chain was stamped with the name of
 * whoever applied it — the last approver. New ones now carry the proposer
 * (stock-action-actions `applyAction`); this recovers the proposer for those
 * stamped before, from the APPLIED Reserve request that created each one: same
 * item, same "for", same quantity, applied within a few minutes of the
 * reservation's creation.
 */

export interface ResvRow { id: string; stockItemId: string; qty: number; forRef: string; byName: string; createdAt: Date }
export interface AppliedReserve {
  stockItemId: string;
  qty: number;
  forRef: string;
  proposedByName: string;
  approvedByName: string | null; // whoever signed last
  appliedAt: Date | null;
}

const WINDOW_MS = 5 * 60 * 1000;
const key = (stockItemId: string, forRef: string, qty: number) => `${stockItemId}|${forRef.trim().toLowerCase()}|${Math.round(qty * 1000)}`;

/** reservation id → { requestedBy, approvedBy } for the reservations a Reserve request created. */
export function reservationRequesters(rows: ResvRow[], applied: AppliedReserve[]): Map<string, { requestedBy: string; approvedBy: string | null }> {
  const pool = new Map<string, AppliedReserve[]>();
  for (const a of applied) {
    if (!a.appliedAt) continue;
    const k = key(a.stockItemId, a.forRef, a.qty);
    (pool.get(k) ?? pool.set(k, []).get(k)!).push(a);
  }
  const out = new Map<string, { requestedBy: string; approvedBy: string | null }>();
  for (const r of [...rows].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())) {
    const cands = pool.get(key(r.stockItemId, r.forRef, r.qty));
    if (!cands?.length) continue;
    let best = -1;
    let bestGap = Infinity;
    cands.forEach((a, i) => {
      const gap = Math.abs(a.appliedAt!.getTime() - r.createdAt.getTime());
      if (gap <= WINDOW_MS && gap < bestGap) { best = i; bestGap = gap; }
    });
    if (best < 0) continue;
    const [a] = cands.splice(best, 1); // one request makes one reservation
    out.set(r.id, { requestedBy: a.proposedByName, approvedBy: a.approvedByName && a.approvedByName !== a.proposedByName ? a.approvedByName : null });
  }
  return out;
}
