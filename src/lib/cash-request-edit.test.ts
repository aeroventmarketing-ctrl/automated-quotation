import { describe, expect, it } from "vitest";
import { canEditCashDetails, coerceCashEditRecord, diffCashDetails, voucherNeedsReprint, type CashDetails } from "./cash-request-edit";
import type { CashRequestStatus } from "./cash-request";

const ADMIN = { admin: true, paymentApprover: false, accounting: false };
const PA = { admin: false, paymentApprover: true, accounting: false };
const ACCT = { admin: false, paymentApprover: false, accounting: true };
const OTHER = { admin: false, paymentApprover: false, accounting: false };

describe("who edits a cash request's details", () => {
  const grid: [CashRequestStatus, boolean, boolean, boolean, boolean][] = [
    // status            admin  PA     acct   other
    ["PENDING_APPROVAL", true, true, true, false],
    ["SUBMITTED", true, true, true, false],
    ["VOUCHER_READY", true, true, true, false],
    ["CASH_RELEASED", true, true, false, false],
    ["DISBURSED", true, true, false, false],
    ["RECEIVED", true, true, false, false],
    ["LIQUIDATED", true, true, false, false],
    ["SETTLED", true, false, false, false],
    ["REJECTED", true, false, false, false],
    ["CANCELLED", true, false, false, false],
  ];
  it.each(grid)("%s", (status, admin, pa, acct, other) => {
    expect([ADMIN, PA, ACCT, OTHER].map((w) => canEditCashDetails(w, status))).toEqual([admin, pa, acct, other]);
  });
});

const base: CashDetails = {
  purpose: "FUEL FOR PURCHASE - HINO/BOOM",
  categoryLabel: "Expense / operating",
  deptLabel: "Office",
  amount: 2000,
  lines: [{ description: "FUEL FOR PURCHASE - HINO/BOOM", amount: 2000 }],
  note: "",
};

describe("the edit history", () => {
  it("records only what changed, in display form", () => {
    const after = { ...base, amount: 2500, lines: [{ description: "Fuel", amount: 2500 }], note: "Toll added" };
    expect(diffCashDetails(base, after)).toEqual([
      { field: "amount", from: "₱2,000.00", to: "₱2,500.00" },
      { field: "lines", from: "FUEL FOR PURCHASE - HINO/BOOM ₱2,000.00", to: "Fuel ₱2,500.00" },
      { field: "note", from: "—", to: "Toll added" },
    ]);
    expect(diffCashDetails(base, { ...base })).toEqual([]);
  });

  it("reads a stored record, dropping junk", () => {
    expect(coerceCashEditRecord(null)).toEqual({ history: [], printedAt: null });
    const rec = coerceCashEditRecord({
      printedAt: "2026-12-15T03:00:00.000Z",
      history: [
        { at: "2026-12-15T04:00:00.000Z", byName: "Rey Gil", byRole: "Payment Approver", changes: [{ field: "amount", from: "₱1", to: "₱2" }, { field: "bogus", from: "a", to: "b" }] },
        { at: "", byName: "x", changes: [] },
        "junk",
      ],
    });
    expect(rec.history).toHaveLength(1);
    expect(rec.history[0].changes).toEqual([{ field: "amount", from: "₱1", to: "₱2" }]);
  });
});

describe("the printed voucher is out of date", () => {
  const voucherAt = "2026-12-15T02:29:00.000Z";
  const edit = (at: string, field: "amount" | "note" | "dept") => ({ at, byName: "Rey Gil", byRole: "Payment Approver", changes: [{ field, from: "a", to: "b" }] });

  it("after an amount / breakdown / purpose edit that came after the voucher", () => {
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "amount")], printedAt: null }, voucherAt, "VOUCHER_READY")).toBe(true);
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "amount")], printedAt: null }, voucherAt, "CASH_RELEASED")).toBe(true);
  });

  it("not once it is printed again, nor for edits the voucher doesn't carry", () => {
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "amount")], printedAt: "2026-12-15T03:05:00.000Z" }, voucherAt, "VOUCHER_READY")).toBe(false);
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "note")], printedAt: null }, voucherAt, "VOUCHER_READY")).toBe(false);
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "dept")], printedAt: null }, voucherAt, "VOUCHER_READY")).toBe(false);
  });

  it("not before a voucher exists, nor for a rejected / cancelled request", () => {
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T01:00:00.000Z", "amount")], printedAt: null }, voucherAt, "VOUCHER_READY")).toBe(false);
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "amount")], printedAt: null }, null, "SUBMITTED")).toBe(false);
    expect(voucherNeedsReprint({ history: [edit("2026-12-15T03:00:00.000Z", "amount")], printedAt: null }, voucherAt, "REJECTED")).toBe(false);
  });
  it("records a change of Budget category", () => {
    const d = { purpose: "Fuel", categoryLabel: "Cash advance", budgetLabel: "", deptLabel: "Office", amount: 100, lines: [], note: "" };
    expect(diffCashDetails(d, { ...d, budgetLabel: "Logistics & transportation" })).toEqual([{ field: "budget", from: "—", to: "Logistics & transportation" }]);
  });
});
