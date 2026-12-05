/**
 * Who may transfer a client account to another salesperson (client profile →
 * Sales in-charge → Transfer). Pure.
 *
 * The admin and the current sales in-charge always could. The owner: *"give
 * authority to Engineer to transfer account to other salesperson"* — clarified:
 * **any Engineer, any client** (also one with no sales in-charge yet).
 */
export function canTransferAccount(v: { admin: boolean; engineer: boolean; isCurrentHolder: boolean }): boolean {
  return v.admin || v.engineer || v.isCurrentHolder;
}

/** Inquiry statuses still being worked — handed over with the account. */
export const OPEN_INQUIRY_STATUSES = ["NEW", "DRAFTING", "QUOTED", "SENT"] as const;

export interface HolderEntry {
  userId: string;
  name: string;
  startedAt: string;
  endedAt: string | null;
}

/**
 * The account's holder history with its FIRST holder in it.
 *
 * A client's account record can exist before anyone is assigned — saving a BIR
 * 2303, terms or a follow-up creates it with an empty history — and the profile
 * then shows the salesperson who raised the first inquiry as the in-charge. A
 * transfer of such an account started the history at the NEW holder, so the
 * original one was never recorded: the owner's PGA Green Global (Desiree Enigo →
 * Flor Gil) read "Flor Gil since Dec 4" alone, nothing was handed over, and the
 * commission rule saw no transfer. When the history starts after the first
 * inquiry, with someone else, that first holder is put back in front, ending
 * where the recorded history begins. Pure.
 */
export function withFirstHolder(
  history: readonly HolderEntry[],
  first: { userId: string; name: string; createdAt: string } | null | undefined,
): HolderEntry[] {
  if (!first) return [...history];
  if (history.length === 0) return [{ userId: first.userId, name: first.name, startedAt: first.createdAt, endedAt: null }];
  const head = history[0];
  if (head.userId === first.userId) return [...history];
  if (new Date(head.startedAt).getTime() <= new Date(first.createdAt).getTime()) return [...history];
  return [{ userId: first.userId, name: first.name, startedAt: first.createdAt, endedAt: head.startedAt }, ...history];
}
