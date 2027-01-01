import { describe, it, expect } from "vitest";
import { laborRate, joLabor, joOrderAmounts, mcShareRows, mcTotals, coerceMcShare, canViewMcSharing, canPayMcShare, type McOrderInput } from "./mc-sharing";
import { prPoCost } from "./mc-sharing-data";

const jo = (lines: { quantity: string; starterType: string; hp?: string }[]) => ({
  joNumber: "", date: "", project: "", dueDate: "", note: "", assignedPersonnel: "", approvedByName: "", approvedAt: "",
  lines: lines.map((l) => ({ hp: "5.5", ...l, uom: "pc", phase: "3", voltage: "220", moreDetails: "" })),
});
const order = (o: Partial<McOrderInput>): McOrderInput => ({
  quotationId: "q", company: "C", orderNo: "2026 - X", sortKey: "", quoteLines: [], materials: 0, jos: [], entries: {}, ...o,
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
    const a = mcShareRows(order({ quoteLines: [{ starterType: "DOL", hp: "5.5", voltage: "220", qty: 1, unitAmount: 16695.84 }], materials: 5000, jos: [{ joNumber: "MC-JO2600087", index: 0, jo: jo([{ quantity: "1", starterType: "DOL" }]), details: "", year: 2026, status: "delivered" }] }));
    expect([a[0].labor, a[0].revenue, a[0].share]).toEqual([1500, 10195.84, 3058.75]);
    const b = mcShareRows(order({ quoteLines: [{ starterType: "Y/YY", hp: "5.5", voltage: "220", qty: 1, unitAmount: 34438.66 }], materials: 6000, jos: [{ joNumber: "MC-JO2600085", index: 0, jo: jo([{ quantity: "1", starterType: "Y/YY" }]), details: "", year: 2026, status: "released" }] }));
    expect([b[0].labor, b[0].revenue, b[0].share]).toEqual([2500, 25938.66, 7781.6]);
    // Only finished counts toward the Total Share.
    expect(mcTotals([...a, ...b])).toEqual({ total: 3058.75, paid: 0, unpaid: 3058.75, pendingFinish: 7781.6, finished: 1 });
  });

  it("each JO shows its own quoted amount; several JOs get an order total row with the order's materials", () => {
    const rows = mcShareRows(order({
      quoteLines: [
        { starterType: "DOL", hp: "5", voltage: "220", qty: 2, unitAmount: 10000 },
        { starterType: "Y/Δ", hp: "20", voltage: "400", qty: 1, unitAmount: 40000 },
      ],
      materials: 12000,
      entries: { order: { materials: { amount: 9000, byName: "A", at: "" }, paid: { byName: "PA", at: "", note: "" } } },
      jos: [
        { joNumber: "MC-JO2600090a", index: 0, jo: jo([{ quantity: "2", starterType: "DOL", hp: "5" }]), details: "", year: 2026, status: "finished" },
        { joNumber: "MC-JO2600090b", index: 1, jo: jo([{ quantity: "1", starterType: "Y/Δ", hp: "20" }]), details: "", year: 2027, status: "finished" },
      ],
    }));
    expect(rows.map((r) => [r.kind, r.orderAmount, r.materials, r.labor, r.share])).toEqual([
      ["jo", 20000, null, 3000, null],
      ["jo", 40000, null, 2500, null],
      // 60,000 − (9,000 override + 5,500) = 45,500 → 13,650
      ["order", 60000, 9000, 5500, 13650],
    ]);
    expect(rows[2].computed.materials).toBe(12000);
    expect(new Set(rows.map((r) => r.year))).toEqual(new Set([2026])); // kept together in one tab
    expect(mcTotals(rows)).toMatchObject({ total: 13650, paid: 13650, unpaid: 0, finished: 1 });
  });

  it("admin overrides: order amount, labor, revenue (typed revenue wins) and status (decides counting)", () => {
    const j = (status: "in_production" | "finished") => [{ joNumber: "MC-JO2600100", index: 0, jo: jo([{ quantity: "1", starterType: "DOL" }]), details: "", year: 2026, status }];
    const r0 = mcShareRows(order({ quoteLines: [{ starterType: "DOL", hp: "5.5", voltage: "220", qty: 1, unitAmount: 20000 }], materials: 5000, jos: j("in_production"),
      entries: { "MC-JO2600100": { orderAmount: { amount: 21000, byName: "A", at: "" }, labor: { amount: 1000, byName: "A", at: "" } } } }))[0];
    expect([r0.orderAmount, r0.labor, r0.revenue, r0.share, r0.finished]).toEqual([21000, 1000, 15000, 4500, false]);
    expect(r0.computed).toMatchObject({ orderAmount: 20000, labor: 1500, revenue: 15000 });
    const r1 = mcShareRows(order({ quoteLines: [], materials: 0, jos: j("in_production"),
      entries: { "MC-JO2600100": { revenue: { amount: 10000, byName: "A", at: "" }, status: { value: "finished", byName: "A", at: "" } } } }))[0];
    expect([r1.revenue, r1.share, r1.finished, r1.statusLabel, r1.statusComputed]).toEqual([10000, 3000, true, "Finished", "in_production"]);
    expect(mcTotals([r0, r1]).total).toBe(3000);
    // A several-JO order: a JO's edited amount flows into the order total; status is set on the total row.
    const rows = mcShareRows(order({ quoteLines: [], materials: 0, entries: { a: { orderAmount: { amount: 5000, byName: "A", at: "" } }, order: { status: { value: "delivered", byName: "A", at: "" } } },
      jos: ["a", "b"].map((n, index) => ({ joNumber: n, index, jo: jo([{ quantity: "1", starterType: "DOL" }]), details: "", year: 2026, status: "in_production" as const })) }));
    expect(rows.map((r) => [r.kind, r.orderAmount, r.finished])).toEqual([["jo", 5000, true], ["jo", 0, true], ["order", 5000, true]]);
    expect(rows[0].editable).toEqual(["orderAmount", "labor"]);
    expect(coerceMcShare({ k: { revenue: { amount: -50 }, labor: { amount: -1 }, status: { value: "bogus" } } })).toEqual({ k: { revenue: { amount: -50, byName: "", at: "" } } });
  });

  it("order amounts: matched by starter + HP, the rest spread over unmatched pieces, discount already in the unit amount", () => {
    const q = [{ starterType: "DOL", hp: "5", voltage: "", qty: 3, unitAmount: 900 }];
    expect(joOrderAmounts(q, [jo([{ quantity: "1", starterType: "DOL", hp: "5" }]), jo([{ quantity: "2", starterType: "DOL", hp: "5" }])])).toEqual([900, 1800]);
    // A JO line edited to something the quotation doesn't have takes what's left.
    expect(joOrderAmounts(q, [jo([{ quantity: "1", starterType: "DOL", hp: "5" }]), jo([{ quantity: "1", starterType: "", hp: "" }])])).toEqual([900, 1800]);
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
