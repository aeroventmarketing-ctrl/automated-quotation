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
