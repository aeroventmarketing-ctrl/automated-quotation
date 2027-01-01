import { describe, it, expect } from "vitest";
import { laborRate, joLabor, mcShareRows, mcTotals, coerceMcShare, canViewMcSharing, canPayMcShare, type McOrderInput } from "./mc-sharing";
import { prPoCost } from "./mc-sharing-data";

const jo = (lines: { quantity: string; starterType: string }[]) => ({
  joNumber: "", date: "", project: "", dueDate: "", note: "", assignedPersonnel: "", approvedByName: "", approvedAt: "",
  lines: lines.map((l) => ({ ...l, uom: "pc", hp: "5.5", phase: "3", voltage: "220", moreDetails: "" })),
});
const order = (o: Partial<McOrderInput>): McOrderInput => ({
  quotationId: "q", company: "C", orderNo: "2026 - X", sortKey: "", mcLinesNet: 0, materials: 0, jos: [], entries: {}, ...o,
});

describe("mc-sharing", () => {
  it("labor: DOL 1,500 a piece; Y/Δ and Y/YY 2,500; blank has no rate", () => {
    expect(laborRate("DOL")).toBe(1500);
    expect(laborRate("Y/Δ")).toBe(2500);
    expect(laborRate("Y/YY")).toBe(2500);
    expect(laborRate("")).toBeNull();
    expect(joLabor(jo([{ quantity: "2", starterType: "DOL" }, { quantity: "1", starterType: "Y/YY" }]))).toEqual({ labor: 5500, pieces: 3, unknown: [] });
  });

  it("the owner's sheet: ZIEGLER (DOL) and 88 HACHI HACHI (Y/YY)", () => {
    const a = mcShareRows(order({ mcLinesNet: 16695.84, materials: 5000, jos: [{ joNumber: "MC-JO2600087", index: 0, jo: jo([{ quantity: "1", starterType: "DOL" }]), details: "", year: 2026, delivered: true, statusLabel: "Delivered" }] }));
    expect([a[0].labor, a[0].revenue, a[0].share]).toEqual([1500, 10195.84, 3058.75]);
    const b = mcShareRows(order({ mcLinesNet: 34438.66, materials: 6000, jos: [{ joNumber: "MC-JO2600085", index: 0, jo: jo([{ quantity: "1", starterType: "Y/YY" }]), details: "", year: 2026, delivered: false, statusLabel: "J.O. Released" }] }));
    expect([b[0].labor, b[0].revenue, b[0].share]).toEqual([2500, 25938.66, 7781.6]);
    // Only delivered counts toward the Total Share.
    expect(mcTotals([...a, ...b])).toEqual({ total: 3058.75, paid: 0, unpaid: 3058.75, pendingDelivery: 7781.6, delivered: 1 });
  });

  it("two MC JOs on one order split the amount and materials by pieces; an admin override and paid apply", () => {
    const rows = mcShareRows(order({
      mcLinesNet: 30000, materials: 3000,
      entries: { "MC-JO2600090b": { materials: { amount: 100, byName: "A", at: "" }, paid: { byName: "PA", at: "", note: "" } } },
      jos: [
        { joNumber: "MC-JO2600090a", index: 0, jo: jo([{ quantity: "2", starterType: "DOL" }]), details: "", year: 2026, delivered: true, statusLabel: "" },
        { joNumber: "MC-JO2600090b", index: 1, jo: jo([{ quantity: "1", starterType: "DOL" }]), details: "", year: 2026, delivered: true, statusLabel: "" },
      ],
    }));
    expect(rows.map((r) => [r.orderAmount, r.materials, r.labor])).toEqual([[20000, 2000, 3000], [10000, 100, 1500]]);
    expect(rows[1].materialsComputed).toBe(1000);
    expect(mcTotals(rows).paid).toBe(rows[1].share);
  });

  it("a combined PO counts only this request's lines", () => {
    const po = { poNumber: "PO-1", lines: [{ description: "Contactor 9A", qty: "4", unit: "pc", unitPrice: "500" }, { description: "GI sheet", qty: "2", unit: "pc", unitPrice: "900" }], memberPrIds: ["a", "b"], batchId: "x" };
    expect(prPoCost({ id: "a", items: ["1 pc · Contactor 9A"], po })).toBe(500);
    expect(prPoCost({ id: "a", items: ["nothing like it"], po })).toBe(1900);
    expect(prPoCost({ id: "c", items: [], po: { ...po, memberPrIds: [] } })).toBe(3800);
  });

  it("stored entries are cleaned; who sees and who pays", () => {
    expect(coerceMcShare({ k: { materials: { amount: -1 }, remark: { text: " x " } }, j: 3 })).toEqual({ k: { remark: { text: "x", byName: "", at: "" } } });
    const none = { admin: false, paymentApprover: false, accounting: false, motorHead: false };
    expect(canViewMcSharing(none)).toBe(false);
    for (const k of Object.keys(none)) expect(canViewMcSharing({ ...none, [k]: true })).toBe(true);
    expect(canPayMcShare({ admin: false, paymentApprover: true })).toBe(true);
    expect(canPayMcShare({ admin: false, paymentApprover: false })).toBe(false);
  });
});
