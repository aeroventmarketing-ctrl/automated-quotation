import { describe, expect, it } from "vitest";
import { applyContractingStep, canKeepContracting, payrollTotal, readContracting, totalExpenses, utilization, MATERIAL_UTIL, MANPOWER_UTIL, type OrderContracting } from "./order-contracting";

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

describe("utilization", () => {
  it("is a percent of the base, rounded to one decimal", () => {
    // 3424F: ₱121,730.40 ÷ 1.12 = ₱108,687.86 net of VAT.
    expect(utilization(54054, 108687.86, MATERIAL_UTIL)).toEqual({ pct: 49.7, band: "ok", overLimit: false, limit: 60 });
    expect(utilization(3000, 108687.86, MANPOWER_UTIL)).toEqual({ pct: 2.8, band: "ok", overLimit: false, limit: 25 });
    expect(utilization(57054, 108687.86)).toEqual({ pct: 52.5, band: "ok", overLimit: false, limit: null });
  });

  it("bands material: amber from 50%, red from 55%, over the limit past 60%", () => {
    const at = (p: number) => utilization(p, 100, MATERIAL_UTIL)!;
    expect(at(49.99).band).toBe("ok");
    expect(at(50).band).toBe("amber");
    expect(at(54.99).band).toBe("amber");
    expect(at(55).band).toBe("red");
    expect(at(60)).toMatchObject({ band: "red", overLimit: false });
    expect(at(60.01)).toMatchObject({ band: "red", overLimit: true });
  });

  it("bands manpower: amber from 20%, red at 25%, over the limit past 25%", () => {
    const at = (p: number) => utilization(p, 100, MANPOWER_UTIL)!;
    expect(at(19.99).band).toBe("ok");
    expect(at(20).band).toBe("amber");
    expect(at(25)).toMatchObject({ band: "red", overLimit: false });
    expect(at(25.5)).toMatchObject({ band: "red", overLimit: true });
  });

  it("has nothing to show without a base", () => {
    expect(utilization(100, 0, MATERIAL_UTIL)).toBeNull();
    expect(utilization(100, Number.NaN, MATERIAL_UTIL)).toBeNull();
  });
});
