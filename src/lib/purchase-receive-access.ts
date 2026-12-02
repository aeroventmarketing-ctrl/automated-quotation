/**
 * Who may receive a purchase into stock — Receive & Add Stock, and Goods
 * arrived — Receive now (lib/early-receive) — and who sees the Purchasing tab
 * only for that.
 *
 * The owner, on the Inventory "Bought — in stock but not usable yet" list:
 * *"When warehouseman or motor controller head receives the delivered item in
 * purchasing tab … automatically remove it in the list without pressing the
 * delivered button."* Receiving already clears the list; what was missing is the
 * Motor Controller head. Clarified: they receive **Motor Controller POs only**
 * (the same department limit as Inventory's Delivered button, #643), on the
 * **Purchasing tab, showing only Motor Controller requests and POs**, with no
 * amounts or supplier names and no other buttons.
 *
 * Pure: the caller says which roles the viewer holds.
 */
export type ReceiveScope = "all" | readonly string[];

/** The Motor Controller department's key (order-workflow PRODUCTION_DEPTS). */
export const MOTOR_DEPT = "motor";

export function receiveScope(v: { admin: boolean; warehouse: boolean; motorHead: boolean }): ReceiveScope {
  if (v.admin || v.warehouse) return "all";
  return v.motorHead ? [MOTOR_DEPT] : [];
}

/**
 * May this viewer receive a PO whose requests are from `depts`? The Warehouseman
 * and the admin — any PO. A department head — only a PO every one of whose
 * requests is their department's (a combined PO shared with another department
 * stays with the Warehouseman).
 */
export function canReceivePo(scope: ReceiveScope, depts: readonly (string | null | undefined)[]): boolean {
  if (scope === "all") return true;
  return depts.length > 0 && depts.every((d) => !!d && scope.includes(d));
}

/**
 * The Purchasing tab narrowed to the viewer's own department — the Motor
 * Controller head who holds no purchasing role of their own. Null: the full tab
 * (or none, decided by the page's own roles).
 */
export function purchasingDeptOnly(v: { admin: boolean; chainRole: boolean; motorHead: boolean }): string | null {
  if (v.admin || v.chainRole) return null;
  return v.motorHead ? MOTOR_DEPT : null;
}
