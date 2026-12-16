import { describe, it, expect } from "vitest";
import { buildPurchaseChainRow, buildPurchaseTrail, isAutoRaisedBoughtIn, isBoughtInRequest, BOUGHT_IN_REQUEST_NOTE, type PurchaseRequestLike } from "./purchase-chain-row";
import type { PRStatus } from "./purchasing";

/**
 * The row is where a rule becomes a button. `checkReadableAt` is asserted for
 * every status in `voucher-check.test.ts`; this asserts that the row actually
 * *carries* that answer to the screen — the gap the role harness exists to
 * catch, and the one a green rule test cannot.
 */
const pr = (status: PRStatus): PurchaseRequestLike => ({
  id: "pr1",
  dept: null,
  items: [],
  note: null,
  status,
  po: { supplier: { company: "TKL STEEL CORPORATION" }, lines: [], ewtPct: 1 },
  voucherCheckDocs: [{ path: "purchases/pr1/c.jpg", name: "c.jpg", uploadedAt: "", uploadedByName: "M" }],
  createdByName: "M",
  createdAt: new Date("2026-09-01"),
  decidedByName: null, decidedAt: null,
  voucherByName: null, voucherAt: null,
  purchasedByName: null, purchasedAt: null,
  checkedByName: null, checkedAt: null,
  receivedByName: null, receivedAt: null,
  plantApprovedByName: null, plantApprovedAt: null,
});

const row = (status: PRStatus, opts: { admin: boolean; canAttachCheck: boolean; paymentApprover?: boolean; accounting?: boolean }) =>
  buildPurchaseChainRow(pr(status), {
    canManagePO: false,
    namesForRole: () => [],
    canAct: () => false,
    admin: opts.admin,
    canAttachCheck: opts.canAttachCheck,
    paymentApprover: opts.paymentApprover,
    accounting: opts.accounting,
    givesTerms: () => true,
  });

describe("the check flags the row hands to the screen", () => {
  /**
   * The owner: *"AI check reading not functioning please check."* Two checks on
   * COMPLETED POs, unread, with no Re-read button — because reading shared the
   * attach window. Their answer: *"Admin may re-read anytime."*
   */
  it("hands an admin and the Payment Approver all three controls on a completed PO", () => {
    // *"allow admin and payment approver to attach copy of check"* — asked after
    // a wrongly-read photo was deleted off a completed PO with no way to put
    // the right one back.
    for (const opts of [{ admin: true, canAttachCheck: true }, { admin: false, paymentApprover: true, canAttachCheck: true }]) {
      const r = row("COMPLETED", opts);
      expect(r.canAttachCheck, JSON.stringify(opts)).toBe(true);
      expect(r.canReadCheck, JSON.stringify(opts)).toBe(true);
      expect(r.canRemoveCheck, JSON.stringify(opts)).toBe(true);
    }
  });

  it("gives Accounting attach and re-read on a completed PO, but not delete", () => {
    // *"Attach only, not delete."* Putting the right photo on is a correction;
    // taking the only copy off a finished PO is the destructive half.
    const acct = row("COMPLETED", { admin: false, accounting: true, canAttachCheck: true });
    expect(acct.canAttachCheck).toBe(true);
    expect(acct.canReadCheck).toBe(true);
    expect(acct.canRemoveCheck).toBe(false);
  });

  it("gives a role the check rules do not name nothing at all on a completed PO", () => {
    const other = row("COMPLETED", { admin: false, canAttachCheck: true });
    expect(other.canAttachCheck).toBe(false);
    expect(other.canReadCheck).toBe(false);
    expect(other.canRemoveCheck).toBe(false);
  });

  it("still gives both to the people who could always attach, while the PO is live", () => {
    for (const status of ["VOUCHER_SIGNED", "CASH_RELEASED", "PURCHASED", "RECEIVED"] as PRStatus[]) {
      const r = row(status, { admin: false, canAttachCheck: true });
      expect(r.canAttachCheck, status).toBe(true);
      expect(r.canReadCheck, status).toBe(true);
      expect(r.canRemoveCheck, status).toBe(true);
    }
  });

  /**
   * The owner: *"In AI reading allow 3 tries in every row or every attachment.
   * Update and check all roles that is allowed to 3 tries AI reading.
   * Admin/payment approved still allowed unlimited number of tries."*
   *
   * Every role at once, so a change to one cell is a change to a table someone
   * has to read.
   */
  it("counts everyone's AI reads except the two who sign for the money", () => {
    const WHO: Array<[string, Parameters<typeof row>[1], boolean]> = [
      ["Admin", { admin: true, canAttachCheck: true }, true],
      ["Payment Approver", { admin: false, paymentApprover: true, canAttachCheck: true }, true],
      // The role the limit is actually for — they attach and read checks daily.
      ["Accounting", { admin: false, accounting: true, canAttachCheck: true }, false],
      ["anyone else", { admin: false, canAttachCheck: true }, false],
      // …and someone who cannot read a check at all is not "unlimited", whatever
      // else is true of them.
      ["a role the check rules don't name", { admin: false, canAttachCheck: false }, false],
    ];
    for (const [label, opts, unlimited] of WHO) {
      expect(row("CASH_RELEASED", opts).unlimitedCheckReads, label).toBe(unlimited);
      // It is a property of the PERSON, not of where the PO has got to.
      expect(row("COMPLETED", opts).unlimitedCheckReads, label).toBe(unlimited);
    }
  });

  it("gives neither to someone whose ROLE cannot touch a check, admin flag or not", () => {
    // The role gate comes first: being an admin of the workflow chain is not the
    // same as being one of Accounting / Payment Approver / admin.
    const r = row("COMPLETED", { admin: true, canAttachCheck: false });
    expect(r.canReadCheck).toBe(false);
    expect(r.canRemoveCheck).toBe(false);
    expect(r.canAttachCheck).toBe(false);
  });
});

/**
 * Paid in cash, carried to the PO row.
 *
 * The owner: *"once cash tick box is clicked … put a notification in row of PO
 * number colored in green stating that the PO is paid in cash."* The tick is
 * recorded on Check Monitoring; this is the row that has to carry it back to
 * the purchasing screen, so the PO stops being nagged for a check that is never
 * coming.
 */
describe("a PO settled in cash", () => {
  it("carries the payment through to the row", () => {
    const row = buildPurchaseChainRow(
      { ...pr("COMPLETED"), cashPayment: { on: "2026-09-23", byName: "Admin Ana", at: "2026-09-23T03:00:00.000Z" } },
      { canManagePO: false, namesForRole: () => [], canAct: () => false },
    );
    expect(row.cashPaid).toEqual({ on: "2026-09-23", byName: "Admin Ana", at: "2026-09-23T03:00:00.000Z" });
  });

  it("is null on every ordinary PO", () => {
    const row = buildPurchaseChainRow(pr("COMPLETED"), {
      canManagePO: false, namesForRole: () => [], canAct: () => false,
    });
    expect(row.cashPaid).toBeNull();
  });

  /**
   * A stored value the coercion refuses — a date it cannot use — must read as
   * "not paid in cash" rather than as a payment with a blank date. A green badge
   * dated nothing is worse than no badge.
   */
  it("refuses a malformed payment rather than half-showing it", () => {
    const row = buildPurchaseChainRow(
      { ...pr("COMPLETED"), cashPayment: { on: "23/09/2026", byName: "Admin Ana" } },
      { canManagePO: false, namesForRole: () => [], canAct: () => false },
    );
    expect(row.cashPaid).toBeNull();
  });

  /** Callers that never select the column still build a row. */
  it("copes with the field simply not being selected", () => {
    const { cashPayment: _drop, ...without } = { ...pr("COMPLETED"), cashPayment: undefined };
    const row = buildPurchaseChainRow(without, {
      canManagePO: false, namesForRole: () => [], canAct: () => false,
    });
    expect(row.cashPaid).toBeNull();
  });
});

describe("the requisition the system raises when a bought-in order's payment is cleared", () => {
  const auto = { kind: "department", dept: "office", note: "Bought-in items for order 2026 - AFBM00003874S" };
  it("is recognised; an ordinary department or MRF requisition is not", () => {
    expect(isAutoRaisedBoughtIn(auto)).toBe(true);
    expect(isAutoRaisedBoughtIn({ ...auto, note: "Need GI sheets" })).toBe(false);
    expect(isAutoRaisedBoughtIn({ ...auto, dept: "duct" })).toBe(false);
    expect(isAutoRaisedBoughtIn({ ...auto, kind: "order" })).toBe(false);
  });
  it("its trail says it was raised automatically, not 'Requested … (Requestor)'", () => {
    const trail = buildPurchaseTrail({ ...pr("APPROVED"), ...auto, createdByName: "Reyjellan Gil" });
    expect(trail[0]).toMatch(/^Raised automatically when the payment was cleared — Reyjellan Gil \(cleared by\)/);
    expect(trail.join(" ")).not.toContain("Requestor");
    expect(buildPurchaseTrail({ ...pr("APPROVED"), createdByName: "Sam" })[0]).toMatch(/^Requested — Sam \(Requestor\)/);
  });
});

/**
 * The owner: *"System must not automatically request any material."* The
 * Purchaser now requests a bought-in order's items (`requestBoughtInItems`).
 */
describe("the bought-in request the Purchaser raises", () => {
  const manual = { kind: "department", dept: "office", note: `${BOUGHT_IN_REQUEST_NOTE} 2026 - AFBM00003963J` };
  it("is a bought-in request, but not an automatic one", () => {
    expect(isBoughtInRequest(manual)).toBe(true);
    expect(isAutoRaisedBoughtIn(manual)).toBe(false);
    expect(isBoughtInRequest({ kind: "department", dept: "office", note: "Bought-in items for order X" })).toBe(true);
    expect(isBoughtInRequest({ kind: "department", dept: "office", note: "Need GI sheets" })).toBe(false);
  });
  it("its trail names the Purchaser who requested it; the card reads 'Bought-in items — awaiting purchase approval'", () => {
    const trail = buildPurchaseTrail({ ...pr("APPROVED"), ...manual, createdByName: "Allan Ramos" });
    expect(trail[0]).toMatch(/^Bought-in items requested — Allan Ramos \(Purchaser\)/);
    expect(trail.join(" ")).not.toContain("Raised automatically");
    const row = buildPurchaseChainRow({ ...pr("APPROVED"), ...manual }, { canManagePO: false, namesForRole: () => [], canAct: () => false });
    expect(row.boughtInRequest).toBe(true);
    expect(row.autoRaised).toBe(false);
  });
});

/**
 * The owner, on MRF #0780: "In requested - Joemel Jamero, Joemel is one of the
 * approver. Show the name of the requestor of Motor Controller department."
 */
describe("a request escalated from an MRF", () => {
  const mrf = { byName: "Richard Ralph Martinez", at: "2026-12-15T06:30:00.000Z", deptLabel: "Motor Controller", formNo: "0780" };
  it("names the MRF's requestor, then who sent it to purchasing", () => {
    const trail = buildPurchaseTrail({ ...pr("APPROVED"), mrfId: "m1", createdByName: "Joemel Jamero" }, mrf);
    expect(trail[0]).toMatch(/^Requested — Richard Ralph Martinez \(Motor Controller · MRF #0780\) · /);
    expect(trail[1]).toMatch(/^Sent to purchasing — Joemel Jamero · /);
    expect(trail.join(" ")).not.toContain("Joemel Jamero (Requestor)");
  });
  it("no separate line when the requestor sent it on themselves; unchanged without an MRF", () => {
    const own = buildPurchaseTrail({ ...pr("APPROVED"), mrfId: "m1", createdByName: "Richard Ralph Martinez" }, mrf);
    expect(own.join(" ")).not.toContain("Sent to purchasing");
    expect(buildPurchaseTrail({ ...pr("APPROVED"), createdByName: "Sam" }, null)[0]).toMatch(/^Requested — Sam \(Requestor\)/);
  });
  it("the chain row carries it through", () => {
    const row = buildPurchaseChainRow({ ...pr("APPROVED"), mrfId: "m1", createdByName: "Joemel Jamero" }, { mrfRequester: mrf, canManagePO: false, namesForRole: () => [], canAct: () => false });
    expect(row.trail[0]).toContain("Richard Ralph Martinez");
  });
});
