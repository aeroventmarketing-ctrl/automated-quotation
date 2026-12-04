/**
 * Who earns the commission on an order once its client's account was
 * transferred to another salesperson.
 *
 * The owner, on the client profile: *"give authority to Engineer to transfer
 * account to other salesperson. Once transferred to new sales, new sales can
 * have the commission once sales is closed, full payment is made by client."*
 * Clarified: an order of that client **fully paid on or after the transfer** pays
 * the salesperson holding the account then — even one the previous salesperson
 * confirmed; an order fully paid **before** the transfer stays with whoever
 * prepared it. A client never transferred is untouched: the preparer earns it,
 * as always. Pure.
 */
export interface Assignment {
  userId: string;
  name: string;
  startedAt: string; // ISO
  endedAt: string | null; // ISO, or null while current
}

/** "2026-12-04" in Manila for an ISO timestamp. */
const manilaDay = (iso: string): string => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

/** Has this account ever been transferred (more than its first holder)? */
export const wasTransferred = (history: readonly Assignment[] | null | undefined): boolean => (history?.length ?? 0) >= 2;

/**
 * The payee: the preparer, unless the account was transferred and the order was
 * fully paid on or after the first transfer — then whoever held the account at
 * the end of the day it was fully paid (or holds it now, while it isn't yet).
 */
export function commissionPayee(
  preparer: { id: string; name: string },
  history: readonly Assignment[] | null | undefined,
  fullyPaidYMD: string | null,
): { id: string; name: string } {
  if (!history || !wasTransferred(history)) return preparer;
  const firstTransfer = manilaDay(history[1].startedAt);
  if (fullyPaidYMD && fullyPaidYMD < firstTransfer) return preparer;
  if (!fullyPaidYMD) {
    const now = [...history].reverse().find((h) => !h.endedAt);
    return now ? { id: now.userId, name: now.name } : preparer;
  }
  // The holder at the end of that day: the last assignment that began on or
  // before it and hadn't ended before it.
  const held = [...history].reverse().find((h) => manilaDay(h.startedAt) <= fullyPaidYMD && (!h.endedAt || manilaDay(h.endedAt) >= fullyPaidYMD));
  return held ? { id: held.userId, name: held.name } : preparer;
}
