/**
 * Builds the row shape the PurchasingChain component renders, from a stored
 * PurchaseRequest. Shared by the per-order Phase 3 box (read-only monitoring)
 * and the central Purchasing workspace (where the purchaser processes them).
 */
import { coercePurchaseOrder, poLinesFromPRItems, poLineAmount, poHasEwt, type POLine, type PurchaseOrder } from "@/lib/purchase-order";
import { purchaseStepsFrom, isPoApproved, effectiveStepRole, isDeptRequisition, statusBucket, PR_STATUS_LABEL, priorPurchaseStatuses, type PRStatus } from "@/lib/purchasing";
import {
  coercePurchaseReturns,
  hasUnresolvedReturn,
  canRaiseReturnAt,
  nextReturnStage,
  returnStageDef,
  RETURN_STAGES,
  returnStageIndex,
  type ReturnStage,
} from "@/lib/purchase-returns";
import { coerceReconciliation, reconcileTotals, vatFactor, isReconciled, canReconcileAt, type ReconcileStatus, type ReconcileVatMode } from "@/lib/purchase-reconcile";
import { coerceCheckDocs, checkAttachableAt, checkReadableAt, checkRemovableAt, hasUnlimitedCheckReads, canApproveCheckDiscrepancy, type CheckDoc } from "@/lib/voucher-check";
import { coerceCashPayment, type CashPayment } from "@/lib/cash-payment";
import { canSetPurchaseDue } from "@/lib/job-order-due";
import type { SupplierPayment } from "@/lib/supplier-payments";
import { round2 } from "@/lib/quote";
import { workflowRoleLabel, type WorkflowRoleKey } from "@/lib/workflow-roles";
import { requisitionDeptLabel } from "@/lib/order-workflow";
import { formatDateTime } from "@/lib/utils";
import { readSentBack } from "@/lib/po-edit-access";
import { canReceiveEarly, readEarlyReceive } from "@/lib/early-receive";
import { poMemberIds } from "@/lib/purchase-batch";

export interface PurchaseActionOpt {
  key: string;
  label: string;
  canAct: boolean;
  roleLabel: string;
}

/** A supplier return, formatted for display. */
export interface PurchaseReturnView {
  id: string;
  items: string;
  reason: string;
  raised: string; // "Name (Role) · date/time"
  stage: ReturnStage; // current lifecycle stage
  stageLabel: string; // label for the current stage
  done: boolean; // plant-manager approved — return complete
  // The next step to advance, or null once approved.
  awaiting: {
    toStage: ReturnStage;
    role: string; // WorkflowRoleKey that owns the step
    roleLabel: string;
    advanceLabel: string;
    requiresProof: boolean;
  } | null;
  timeline: { label: string; stamp: string }[]; // completed stages, in order
  resolved: string | null; // final approval stamp, or null while in progress
  proof: { path: string; name: string }[]; // proof the item was replaced
}

/** One reconciled line: PO expected (VAT-adjusted) vs actual paid. */
export interface ReconcileLineView {
  description: string;
  qty: string;
  poAmount: number; // PO gross line amount as priced
  expected: number; // poAmount × VAT factor (what should be paid)
  actualAmount: number; // actual paid, per the receipt
  variance: number; // expected − actual
}

/** Voucher reconciliation, formatted for display. */
export interface PurchaseReconcileView {
  vatMode: ReconcileVatMode;
  // PO lines for seeding the record form (description, qty, expected PO amount).
  poLines: { description: string; qty: string; unit: string; poAmount: number }[];
  // Recorded per-line actuals (null until the purchaser records them).
  lines: ReconcileLineView[] | null;
  voucherAmount: number; // expected total (Σ PO amount × VAT factor)
  actualSpent: number | null; // Σ actual paid, or null until recorded
  variance: number; // voucher − spent
  status: ReconcileStatus | null; // null until recorded
  receipts: { path: string; name: string }[];
  recorded: string | null; // "Name (Role) · date/time"
  escalated: string | null; // accounting informed the approver
  approved: string | null; // approver authorised the discrepancy
  settled: string | null; // settlement stamp, or null
  note: string | null;
  aiVerified: boolean; // figures were AI-read from the uploaded receipt (vs typed by hand)
  aiReads: number; // AI receipt reads used (against the per-voucher limit)
  aiReadEscalated: string | null; // accounting informed the approver the AI limit was hit
  voucherNo: string | null; // printed cash-voucher number covering this request (if any)
  invoiceNumber: string | null; // supplier sales-invoice / OR number read off the receipt
}

export function buildReconcileView(pr: PurchaseRequestLike): PurchaseReconcileView {
  const r = coerceReconciliation(pr.reconciliation);
  const po = coercePurchaseOrder(pr.po);
  const poLines = (po?.lines ?? []).map((l) => ({ description: l.description, qty: l.qty, unit: l.unit, poAmount: poLineAmount(l) }));
  // Until the purchaser records the reconciliation, default the VAT mode from the
  // PO: a PO with no EWT is a VAT-exclusive purchase; one that withholds EWT
  // (by percent or a flat amount) is VAT-inclusive.
  const vatMode = r.vatMode ?? (po && !poHasEwt(po) ? "exclusive" : "inclusive");
  const factor = vatFactor(vatMode);
  const recorded = isReconciled(r);

  let lines: ReconcileLineView[] | null = null;
  let voucherAmount: number;
  let actualSpent: number | null = null;
  let variance = 0;
  let status: ReconcileStatus | null = null;

  if (recorded) {
    const t = reconcileTotals(r.lines!, vatMode);
    lines = r.lines!.map((l) => {
      const expected = round2(l.poAmount * factor);
      return { description: l.description, qty: l.qty, poAmount: l.poAmount, expected, actualAmount: l.actualAmount, variance: round2(expected - l.actualAmount) };
    });
    voucherAmount = t.voucher;
    actualSpent = t.actual;
    variance = t.variance;
    status = t.status;
  } else {
    voucherAmount = round2(poLines.reduce((a, l) => a + l.poAmount, 0) * factor);
  }

  return {
    vatMode,
    poLines,
    lines,
    voucherAmount,
    actualSpent,
    variance,
    status,
    receipts: (r.receipts ?? []).map((d) => ({ path: d.path, name: d.name })),
    recorded: r.recordedAt ? `${r.recordedByName}${r.recordedRole ? ` (${r.recordedRole})` : ""} · ${formatDateTime(new Date(r.recordedAt))}` : null,
    escalated: stampLabel(r.escalation),
    approved: stampLabel(r.approval),
    settled: stampLabel(r.settled),
    note: r.note ?? null,
    // Backfill legacy AI auto-records (which tagged the note "(AI)") as verified.
    aiVerified: r.aiVerified ?? (r.note?.includes("(AI)") ?? false),
    aiReads: r.aiReadCount ?? 0,
    aiReadEscalated: stampLabel(r.aiReadEscalation),
    voucherNo: null, // set by the page from the printed-voucher records
    invoiceNumber: r.invoiceNumber ?? null,
  };
}

function stampLabel(s: { byName: string; role: string; at: string; note?: string } | undefined): string | null {
  if (!s?.at) return null;
  return `${s.byName}${s.role ? ` (${s.role})` : ""} · ${formatDateTime(new Date(s.at))}${s.note ? ` · ${s.note}` : ""}`;
}

export interface PurchaseChainRow {
  id: string;
  kind?: string | null;
  /** Requisition department key — routes stock issuing (Plant vs Office). */
  dept?: string | null;
  deptLabel: string;
  mrfNo?: string | null;
  items: string[];
  /**
   * The catalogue code recorded for each line when it was composed, aligned BY
   * INDEX with `items`. Empty where the line matched nothing, and empty for
   * every request raised before 0059 — both fall back to the text matcher.
   */
  itemSkus: string[];
  note?: string | null;
  status: PRStatus;
  statusLabel: string;
  variant: "secondary" | "warning" | "success" | "destructive";
  trail: string[];
  actions: PurchaseActionOpt[];
  po: PurchaseOrder | null;
  poDefaultLines: POLine[];
  canManagePO: boolean;
  canCancel?: boolean;
  canDelete?: boolean;
  returns: PurchaseReturnView[];
  canRaiseReturn: boolean;
  /** Which return-lifecycle roles the viewer holds (purchaser/logistics/warehouse/plant_manager). */
  returnAdvanceRoles: string[];
  returnAdmin: boolean;
  reconcile: PurchaseReconcileView;
  canRecordReconcile: boolean;
  canSettleReconcile: boolean;
  canEscalateReconcile: boolean;
  canApproveReconcile: boolean;
  /** Photos of the check issued for this PO's voucher. */
  checkDocs: CheckDoc[];
  /**
   * Set when this PO was settled in CASH, from Check Monitoring's tickbox — so
   * the PO row says so instead of nagging for a check that is never coming.
   *
   * Null for almost every PO. Read from `PurchaseRequest.cashPayment`.
   */
  cashPaid: CashPayment | null;
  /** The PO's supplier gives us terms — so this PO is paid by check. */
  supplierGivesTerms: boolean;
  /** Accounting / Payment Approver / admin may attach or remove the check photo. */
  canAttachCheck: boolean;
  /**
   * …and may run the AI read. Wider than attaching: an admin may re-read at any
   * stage, including a completed PO, because reading only fills in what the
   * photo says. See `checkReadableAt`.
   */
  canReadCheck: boolean;
  /**
   * …and their reads are not counted against the per-photo allowance — the
   * owner's *"Admin/payment approved still allowed unlimited number of tries."*
   */
  unlimitedCheckReads: boolean;
  /**
   * …and may ACCEPT what the read disagreed about, or correct a misread figure —
   * the owner's *"add an option for admin/payment approver to approve or edit the
   * discrepancy."*
   *
   * Not tied to the attach window the way the three flags around it are: a
   * discrepancy on a COMPLETED PO is exactly the kind that still needs answering,
   * and a check whose figures nobody may correct once the PO closes is how two
   * TKL checks ended up stranded unreadable.
   */
  canApproveCheckIssue: boolean;
  /** …and may DELETE the photo. Admin-wide, like reading — see `checkRemovableAt`. */
  canRemoveCheck: boolean;
  /** The due date of purchase (YYYY-MM-DD), if one has been set. */
  purchaseDueAt: string | null;
  /** May this viewer set or clear it — see `canSetPurchaseDue`. */
  canSetPurchaseDue: boolean;
  canOverride: boolean; // admin escape hatch — roll the chain back
  priorStatuses: { key: string; label: string }[];
  // A warehouse/material requisition — the Plant Manager approves the request
  // itself (step 16), so approve/reject don't wait for a Purchase Order.
  isDept: boolean;
  /** Raised by the system when a bought-in order's payment was cleared — see `isAutoRaisedBoughtIn`. */
  autoRaised?: boolean;
  /** A bought-in request (the Purchaser's or an automatic one) — see `isBoughtInRequest`. */
  boughtInRequest?: boolean;
  /** Payments made to the supplier against this PO — attached by the page (migration 0061). */
  supplierPayments?: SupplierPayment[];
  // The Purchaser may reject a still-pending request (in the pending bucket:
  // PENDING_APPROVAL, or a dept MRF approved by the Plant Manager but not yet
  // purchase-approved). Rendered as a Reject button on the interactive chain.
  canPurchaserReject: boolean;
  // The request is fully approved and now at the PO-preparation stage (APPROVED &
  // out of the pending bucket) — the point at which "Create Purchase Order" and
  // "Split (multi-supplier)" are offered. Hidden while the request is still pending.
  canPreparePO: boolean;
  // The Approver has approved the raised PO (chainLog.approve_po). For a dept
  // requisition this is what moves it from "pending" to "approved".
  poApproved: boolean;
  /**
   * Goods arrived early and the Warehouseman received them (lib/early-receive):
   * the PO's other steps carry on; the Plant Manager's approval completes it.
   */
  earlyReceived?: { byName: string; at: string } | null;
  /** The viewer may press "Goods arrived — Receive now" on this (single) request. */
  canReceiveEarly?: boolean;
}

/** The PurchaseRequest fields the builder reads (subset of the Prisma row). */
export interface PurchaseRequestLike {
  id: string;
  kind?: string | null;
  /** Optional, so callers that don't select it still compile. */
  quotationId?: string | null;
  mrfId?: string | null;
  dept: string | null;
  items: unknown;
  /** `PurchaseRequest.itemSkus` — optional, so callers that don't select it still compile. */
  itemSkus?: unknown;
  note: string | null;
  status: string;
  po: unknown;
  voucherCheckDocs?: unknown;
  /** `PurchaseRequest.cashPayment` — optional, so callers that don't select it still compile. */
  cashPayment?: unknown;
  createdByName: string;
  createdAt: Date;
  decidedByName: string | null;
  decidedAt: Date | null;
  voucherByName: string | null;
  voucherAt: Date | null;
  purchasedByName: string | null;
  purchasedAt: Date | null;
  checkedByName: string | null;
  checkedAt: Date | null;
  receivedByName: string | null;
  receivedAt: Date | null;
  plantApprovedByName: string | null;
  plantApprovedAt: Date | null;
  chainLog?: unknown;
  returns?: unknown;
  reconciliation?: unknown;
  /** When this purchase has to be made by. See `setPurchaseDue`. */
  purchaseDueAt?: Date | null;
}

/** Format a request's supplier returns (with their lifecycle) for display. */
export function buildReturnViews(pr: PurchaseRequestLike): PurchaseReturnView[] {
  return coercePurchaseReturns(pr.returns).map((r) => {
    const curIdx = returnStageIndex(r.stage);
    const done = r.stage === "approved";
    const next = nextReturnStage(r.stage);
    // Completed stages, in order, with who did each + when.
    const timeline = RETURN_STAGES.filter((s) => returnStageIndex(s.key) <= curIdx).map((s) => {
      const st = r.stamps[s.key];
      return {
        label: s.label,
        stamp: st ? `${st.byName}${st.role ? ` (${st.role})` : ""} · ${formatDateTime(new Date(st.at))}` : "",
      };
    });
    return {
      id: r.id,
      items: r.items,
      reason: r.reason,
      raised: `${r.raisedByName}${r.raisedRole ? ` (${r.raisedRole})` : ""} · ${formatDateTime(r.raisedAt ? new Date(r.raisedAt) : undefined)}`,
      stage: r.stage,
      stageLabel: returnStageDef(r.stage).label,
      done,
      awaiting: next && next.role
        ? {
            toStage: next.key,
            role: next.role,
            roleLabel: workflowRoleLabel(next.role),
            advanceLabel: next.advanceLabel,
            requiresProof: !!next.requiresProof,
          }
        : null,
      timeline,
      resolved: r.resolvedAt
        ? `Approved by plant manager — ${r.resolvedByName}${r.resolvedRole ? ` (${r.resolvedRole})` : ""} · ${formatDateTime(new Date(r.resolvedAt))}${r.resolutionNote ? ` · ${r.resolutionNote}` : ""}`
        : null,
      proof: (r.proof ?? []).map((d) => ({ path: d.path, name: d.name })),
    };
  });
}

interface ChainLogEntry { byName?: string; at?: string; role?: string }
export function coerceChainLog(v: unknown): Record<string, ChainLogEntry> {
  if (!v || typeof v !== "object") return {};
  const out: Record<string, ChainLogEntry> = {};
  for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
    if (e && typeof e === "object") {
      const o = e as Record<string, unknown>;
      out[k] = {
        byName: typeof o.byName === "string" ? o.byName : undefined,
        at: typeof o.at === "string" ? o.at : undefined,
        role: typeof o.role === "string" ? o.role : undefined,
      };
    }
  }
  return out;
}

/**
 * The full role-stamped chain trail for a purchase request, in order. Each entry
 * carries the actor's name, their title (designation), and the date & time.
 */
/**
 * The requisition the system raises by itself when payment is cleared on a
 * bought-in order (`autoRaiseBoughtInRequisition`): Office, kind "department",
 * note "Bought-in items for order …". Nobody requested it and no Plant Manager
 * approved it — it is created already approved, under the name of whoever
 * cleared the payment. The owner, on 3874S: *"Admin or payment approver did not
 * request this."* So the card must not say "Requestor" or "Plant Manager
 * approved" for it.
 */
export function isAutoRaisedBoughtIn(pr: { kind?: string | null; dept?: string | null; note?: string | null }): boolean {
  return pr.kind === "department" && pr.dept === "office" && (pr.note ?? "").startsWith("Bought-in items for order");
}

/**
 * The note on a bought-in request the PURCHASER raised (`requestBoughtInItems`)
 * — since the owner's *"System must not automatically request any material"*.
 * Deliberately not the auto-raised prefix above.
 */
export const BOUGHT_IN_REQUEST_NOTE = "Bought-in items requested for order";

/**
 * Either kind of bought-in request — the Purchaser's, or an old automatic one.
 * Both are filed past the Plant Manager, so neither should read "Plant Manager
 * approved".
 */
export function isBoughtInRequest(pr: { kind?: string | null; dept?: string | null; note?: string | null }): boolean {
  return isAutoRaisedBoughtIn(pr)
    || (pr.kind === "department" && pr.dept === "office" && (pr.note ?? "").startsWith(BOUGHT_IN_REQUEST_NOTE));
}

/**
 * An amount change at Voucher ready sent this PO back to the Payment Approver
 * (lib/po-edit-access). Its line sits before the PO approval it now awaits.
 */
/** "Goods arrived — received into stock early — Willy Ho (Warehouseman) · …", until the PO completes. */
function earlyReceiveLine(chainLog: unknown, warehouse: string, completed: boolean): string | null {
  const e = readEarlyReceive(chainLog);
  if (!e) return null;
  return `Goods arrived — received into stock early${completed ? "" : " (the remaining steps carry on)"} — ${e.byName} (${warehouse}) · ${formatDateTime(new Date(e.at))}`;
}

function sentBackLine(chainLog: unknown): string | null {
  const s = readSentBack(chainLog);
  if (!s) return null;
  const peso = (n: number) => `₱${n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `Amount changed ${peso(s.from)} → ${peso(s.to)} after the voucher was prepared — sent back to the Payment Approver — ${s.byName} (${s.role || "Purchaser"}) · ${formatDateTime(s.at ? new Date(s.at) : undefined)}`;
}

/**
 * The person who raised the MRF a purchase request was escalated from — the
 * owner, on MRF #0780: *"In requested - Joemel Jamero, Joemel is one of the
 * approver. Show the name of the requestor of Motor Controller department."* The
 * request row itself is created by whoever sent the MRF to purchasing (usually the
 * Warehouseman), so its `createdByName` is not the requestor.
 */
export interface MrfRequester { byName: string; at: string; deptLabel: string; formNo: string }

export function buildPurchaseTrail(pr: PurchaseRequestLike, mrf?: MrfRequester | null): string[] {
  const status = pr.status as PRStatus;
  const log = coerceChainLog(pr.chainLog);
  const stamp = (label: string, title: string, who?: string | null, at?: Date | null) =>
    who ? `${label} — ${who} (${title}) · ${formatDateTime(at ?? undefined)}` : null;
  const lstamp = (label: string, title: string, key: string) => {
    const e = log[key];
    // Prefer the role stamped on the entry (e.g. a Purchaser reject) over the
    // step's default designation.
    return e?.byName ? `${label} — ${e.byName} (${e.role ?? title}) · ${formatDateTime(e.at ? new Date(e.at) : undefined)}` : null;
  };
  const approver = workflowRoleLabel("payment_approver");
  const acct = workflowRoleLabel("accounting");
  const purchaser = workflowRoleLabel("purchaser");
  const logistics = workflowRoleLabel("logistics");
  const warehouse = workflowRoleLabel("warehouse");
  const plant = workflowRoleLabel("plant_manager");
  // Department / material requisitions are approved/rejected by the Plant Manager
  // (the MRF approval); the Approver then approves the raised PO (approve_po).
  const decider = isDeptRequisition(pr) ? plant : approver;
  // A rejection at the PO stage (reject_po) means the first decision was an
  // approval — so the decided-by line stays "Approved" and the rejection shows
  // as its own line below.
  const rejectedAtPo = !!log["reject_po"];
  const rejectEntry = log["reject"];
  const firstLabel = status === "REJECTED" && !rejectedAtPo ? "Rejected" : "Approved";
  // A PENDING reject records who / what-role in chainLog.reject — use it so a
  // Purchaser reject shows as the Purchaser, not the default approving role.
  const firstLine =
    status === "REJECTED" && !rejectedAtPo && rejectEntry?.byName
      ? `Rejected — ${rejectEntry.byName} (${rejectEntry.role ?? decider}) · ${formatDateTime(rejectEntry.at ? new Date(rejectEntry.at) : undefined)}`
      : stamp(firstLabel, decider, pr.decidedByName, pr.decidedAt);
  return [
    isAutoRaisedBoughtIn(pr)
      ? stamp("Raised automatically when the payment was cleared", "cleared by", pr.createdByName, pr.createdAt)
      : isBoughtInRequest(pr)
        ? stamp("Bought-in items requested", purchaser, pr.createdByName, pr.createdAt)
        : mrf?.byName
          ? `Requested — ${mrf.byName} (${mrf.deptLabel} · MRF #${mrf.formNo}) · ${formatDateTime(mrf.at ? new Date(mrf.at) : undefined)}`
          : stamp("Requested", "Requestor", pr.createdByName, pr.createdAt),
    // …and who passed it on to purchasing, when that was someone else.
    mrf?.byName && pr.createdByName && pr.createdByName !== mrf.byName
      ? `Sent to purchasing — ${pr.createdByName} · ${formatDateTime(pr.createdAt ?? undefined)}`
      : null,
    firstLine,
    sentBackLine(pr.chainLog),
    lstamp("Purchase order approved", approver, "approve_po"),
    lstamp("Purchase order rejected", approver, "reject_po"),
    stamp("Voucher & checks prepared", acct, pr.voucherByName, pr.voucherAt),
    lstamp("Check & voucher signed", approver, "sign"),
    lstamp("Cash released", approver, "release_cash"),
    lstamp("Cash & check to Purchaser", acct, "hand_purchaser"),
    lstamp("Cash & check received", purchaser, "confirm_cash"),
    lstamp("Tasks distributed to Logistics", purchaser, "assign_tasks"),
    lstamp("Cash received by Logistics Head", logistics, "logistics_confirm"),
    stamp("Item bought", purchaser, pr.purchasedByName, pr.purchasedAt),
    stamp("Item checked & approved", purchaser, pr.checkedByName, pr.checkedAt),
    lstamp("Delivered to Warehouseman", logistics, "deliver"),
    lstamp("Warehouseman received & approved", warehouse, "warehouse_approve"),
    stamp("Plant Manager final approval", plant, pr.plantApprovedByName, pr.plantApprovedAt),
    earlyReceiveLine(pr.chainLog, warehouse, !!pr.receivedByName),
    stamp("Received & added to stock", warehouse, pr.receivedByName, pr.receivedAt),
  ].filter((s): s is string => s !== null);
}

function prVariant(s: PRStatus): PurchaseChainRow["variant"] {
  return s === "PENDING_APPROVAL" ? "secondary" : s === "REJECTED" ? "destructive" : s === "COMPLETED" ? "success" : "warning";
}

export function buildPurchaseChainRow(
  pr: PurchaseRequestLike,
  ctx: {
    mrfNo?: string | null;
    /** Who raised the MRF this request came from — named as the requestor. */
    mrfRequester?: MrfRequester | null;
    canManagePO: boolean;
    canCancel?: boolean;
    canDelete?: boolean;
    namesForRole: (role: WorkflowRoleKey) => string[];
    canAct: (role: WorkflowRoleKey) => boolean;
    admin?: boolean;
    voucherNo?: string | null;
    /** Accounting / Payment Approver / admin — may attach the check photo. */
    canAttachCheck?: boolean;
    /**
     * The viewer is the Payment Approver. With `admin`, this is the pair whose
     * reach over a check outlives the Budgeted window — see `CheckActor`.
     */
    paymentApprover?: boolean;
    /** …and whether they hold the Accounting role. Part of the same `CheckActor`. */
    accounting?: boolean;
    /** Does this PO's supplier give us terms? Looked up by company name. */
    givesTerms?: (company: string | undefined) => boolean;
    /**
     * May the viewer receive THIS PO into stock (Receive & Add Stock, Goods
     * arrived — Receive now)? Defaults to holding the Warehouse role; the
     * Motor Controller head gets it on Motor Controller POs
     * (lib/purchase-receive-access).
     */
    receiveAllowed?: boolean;
  },
): PurchaseChainRow {
  const mayReceive = ctx.receiveAllowed ?? ctx.canAct("warehouse");
  const status = pr.status as PRStatus;
  const checkActor = { admin: ctx.admin, paymentApprover: ctx.paymentApprover, accounting: ctx.accounting };
  const prItems = Array.isArray(pr.items) ? (pr.items as string[]) : [];
  const prSkus = Array.isArray(pr.itemSkus) ? (pr.itemSkus as unknown[]).map((v) => String(v ?? "")) : [];
  const trail = buildPurchaseTrail(pr, ctx.mrfRequester);
  const returns = buildReturnViews(pr);
  // Inspectors (purchaser / warehouse / plant manager) can flag a return; the
  // purchaser or warehouse can mark the replacement received.
  const canRaiseReturn =
    canRaiseReturnAt(status) && (ctx.canAct("purchaser") || ctx.canAct("warehouse") || ctx.canAct("plant_manager"));
  // Which lifecycle roles the viewer holds — each owns its own stage of the
  // supplier-return handshake (advance gating is re-checked server-side).
  const returnAdvanceRoles = (["purchaser", "logistics", "warehouse", "plant_manager"] as WorkflowRoleKey[]).filter((r) =>
    ctx.canAct(r),
  );
  // Voucher reconciliation: the purchaser records the spend once bought;
  // accounting or the purchaser settle any change / overspend.
  const reconcile = { ...buildReconcileView(pr), voucherNo: ctx.voucherNo ?? null };
  // Purchaser/accounting record it; the approver may also edit figures.
  const canRecordReconcile = canReconcileAt(status) && (ctx.canAct("purchaser") || ctx.canAct("accounting") || ctx.canAct("payment_approver"));
  const canSettleReconcile = ctx.canAct("accounting") || ctx.canAct("purchaser");
  // Discrepancy authorisation: accounting/purchaser escalate; the approver approves.
  const canEscalateReconcile = ctx.canAct("accounting") || ctx.canAct("purchaser");
  const canApproveReconcile = ctx.canAct("payment_approver");
  const isDept = isDeptRequisition(pr);
  const poApproved = isPoApproved(pr.chainLog);
  const actions = purchaseStepsFrom(status, isDept, poApproved).map((step) => {
    const role = effectiveStepRole(step, isDept);
    const names = ctx.namesForRole(role);
    return {
      key: step.key,
      label: step.label,
      roleLabel: `${workflowRoleLabel(role)}${names.length ? ` (${names.join(", ")})` : ""}`,
      canAct: step.key === "receive" ? mayReceive : ctx.canAct(role),
    };
  });
  return {
    id: pr.id,
    kind: pr.kind ?? null,
    dept: pr.dept ?? null,
    deptLabel: requisitionDeptLabel(pr.dept),
    mrfNo: ctx.mrfNo ?? null,
    items: prItems,
    itemSkus: prSkus,
    note: pr.note,
    status,
    statusLabel: PR_STATUS_LABEL[status],
    variant: prVariant(status),
    trail,
    actions,
    po: coercePurchaseOrder(pr.po),
    poDefaultLines: poLinesFromPRItems(prItems, prSkus),
    canManagePO: ctx.canManagePO,
    canCancel: ctx.canCancel ?? false,
    canDelete: ctx.canDelete ?? false,
    returns,
    canRaiseReturn,
    returnAdvanceRoles,
    returnAdmin: ctx.admin ?? false,
    reconcile,
    canRecordReconcile,
    canSettleReconcile,
    canEscalateReconcile,
    canApproveReconcile,
    checkDocs: coerceCheckDocs(pr.voucherCheckDocs),
    cashPaid: coerceCashPayment(pr.cashPayment),
    supplierGivesTerms: ctx.givesTerms?.(coercePurchaseOrder(pr.po)?.supplier.company) ?? false,
    // The role may attach one AND this PO is in the window where a check can be
    // attached (Budgeted, not yet completed) — see `checkAttachableAt`. Applied
    // here so every screen that renders a chain row inherits the same answer.
    canAttachCheck: (ctx.canAttachCheck ?? false) && checkAttachableAt(status, { isDept, poApproved }, checkActor),
    canReadCheck: (ctx.canAttachCheck ?? false) && checkReadableAt(status, { isDept, poApproved }, checkActor),
    unlimitedCheckReads: hasUnlimitedCheckReads(checkActor),
    canApproveCheckIssue: canApproveCheckDiscrepancy(checkActor),
    canRemoveCheck: (ctx.canAttachCheck ?? false) && checkRemovableAt(status, { isDept, poApproved }, checkActor),
    purchaseDueAt: pr.purchaseDueAt ? pr.purchaseDueAt.toISOString().slice(0, 10) : null,
    canSetPurchaseDue: canSetPurchaseDue({ admin: ctx.admin, purchaser: ctx.canAct("purchaser"), paymentApprover: ctx.paymentApprover }),
    canOverride: ctx.admin ?? false,
    priorStatuses: ctx.admin ? priorPurchaseStatuses(status).map((s) => ({ key: s, label: PR_STATUS_LABEL[s] })) : [],
    isDept,
    autoRaised: isAutoRaisedBoughtIn(pr),
    boughtInRequest: isBoughtInRequest(pr),
    canPurchaserReject: ctx.canAct("purchaser") && statusBucket(status, { isDept, poApproved }) === "pending",
    // PO prep opens once the request is approved (out of the pending bucket) and
    // still at APPROVED — before the voucher. Keeps Create-PO / Split off pending.
    canPreparePO: status === "APPROVED" && statusBucket(status, { isDept, poApproved }) === "approved",
    poApproved,
    earlyReceived: readEarlyReceive(pr.chainLog),
    // A combined PO's member is received from its batch card, not here.
    canReceiveEarly: poMemberIds(pr.po).length === 0 && canReceiveEarly({ ...pr, quotationId: pr.quotationId ?? null }, mayReceive),
  };
}
