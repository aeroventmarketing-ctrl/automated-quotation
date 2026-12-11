import { describe, expect, it } from "vitest";
import { applyContractingStep, canKeepContracting, payrollTotal, readContracting, totalExpenses, type OrderContracting } from "./order-contracting";

const ctx = { byName: "Michelle Cotura", at: "2026-12-11T02:00:00.000Z", newId: "p1" };
const ok = (r: OrderContracting | string): OrderContracting => {
  if (typeof r === "string") throw new Error(r);
  return r;
};

describe("order contracting", () => {
  it("reads an order with no record as not contracting", () => {
    expect(readContracting(null)).toEqual({ enabled: false, setByName: "", setAt: "", payroll: [] });
    expect(readContracting({ contracting: "junk" }).enabled).toBe(false);
  });

  it("ticks, adds payroll, totals it, and adds it to the material purchase", () => {
    let c = ok(applyContractingStep(readContracting(null), { kind: "set", enabled: true }, ctx));
    expect(c.enabled).toBe(true);
    expect(c.setByName).toBe("Michelle Cotura");
    c = ok(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: " Week 1 — 6 installers ", amount: 18000.555 }, ctx));
    c = ok(applyContractingStep(c, { kind: "add", date: "2026-12-12", description: "Week 2", amount: 12000 }, { ...ctx, newId: "p2" }));
    expect(c.payroll.map((e) => e.description)).toEqual(["Week 1 — 6 installers", "Week 2"]);
    expect(payrollTotal(c)).toBe(30000.56);
    expect(totalExpenses(54054, payrollTotal(c))).toBe(84054.56);
  });

  it("edits and removes an entry", () => {
    let c = ok(applyContractingStep(readContracting(null), { kind: "set", enabled: true }, ctx));
    c = ok(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "Week 1", amount: 100 }, ctx));
    c = ok(applyContractingStep(c, { kind: "edit", id: "p1", date: "2026-12-06", description: "Week 1 (corrected)", amount: 150 }, { ...ctx, byName: "Reyjellan Gil" }));
    expect(c.payroll[0]).toMatchObject({ date: "2026-12-06", description: "Week 1 (corrected)", amount: 150, byName: "Reyjellan Gil" });
    c = ok(applyContractingStep(c, { kind: "remove", id: "p1" }, ctx));
    expect(c.payroll).toEqual([]);
    expect(applyContractingStep(c, { kind: "remove", id: "p1" }, ctx)).toMatch(/gone/);
  });

  it("unticking keeps the entries but counts them nowhere", () => {
    let c = ok(applyContractingStep(readContracting(null), { kind: "set", enabled: true }, ctx));
    c = ok(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "Week 1", amount: 500 }, ctx));
    c = ok(applyContractingStep(c, { kind: "set", enabled: false }, ctx));
    expect(c.payroll).toHaveLength(1);
    expect(payrollTotal(c)).toBe(0);
    expect(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "x", amount: 1 }, ctx)).toBe("Tick Contracting first.");
    c = ok(applyContractingStep(c, { kind: "set", enabled: true }, ctx));
    expect(payrollTotal(c)).toBe(500);
  });

  it("refuses a bad entry", () => {
    const c = ok(applyContractingStep(readContracting(null), { kind: "set", enabled: true }, ctx));
    expect(applyContractingStep(c, { kind: "add", date: "2026-02-30", description: "x", amount: 1 }, ctx)).toMatch(/date/);
    expect(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "  ", amount: 1 }, ctx)).toMatch(/Describe/);
    expect(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "x", amount: 0 }, ctx)).toMatch(/greater than zero/);
    expect(applyContractingStep(c, { kind: "add", date: "2026-12-05", description: "x", amount: Number.NaN }, ctx)).toMatch(/greater than zero/);
  });

  it("is kept by the admin, the Payment Approver and Accounting only", () => {
    expect(canKeepContracting({ admin: true, paymentApprover: false, accounting: false })).toBe(true);
    expect(canKeepContracting({ admin: false, paymentApprover: true, accounting: false })).toBe(true);
    expect(canKeepContracting({ admin: false, paymentApprover: false, accounting: true })).toBe(true);
    expect(canKeepContracting({ admin: false, paymentApprover: false, accounting: false })).toBe(false);
  });
});
