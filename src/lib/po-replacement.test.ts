import { describe, expect, it } from "vitest";
import { canRaiseAt, coerceReplacement, moneyTasks, remarkFor, replaceFigures, revisedLines, suggestPaid } from "./po-replacement";
import type { POLine } from "./purchase-order";

const L = (description: string, qty: string, unitPrice: string): POLine => ({ description, qty, unit: "pc", unitPrice });
const po = { lines: [L("FLANGE BEARING UCF-207", "2", "680"), L("PILLOW BLOCK UCP-207", "2", "680"), L("PILLOW BLOCK UCP-209", "2", "825")], ewtPct: 0, ewtMode: "percent" as const, ewtAmount: 0 };

describe("item not available — replacement PO", () => {
  it("may be raised once budgeted and before buying", () => {
    expect(canRaiseAt("VOUCHER_READY")).toBe(false);
    expect(canRaiseAt("VOUCHER_SIGNED")).toBe(true);
    expect(canRaiseAt("LOGISTICS_CONFIRMED")).toBe(true);
    expect(canRaiseAt("PURCHASED")).toBe(false);
    expect(suggestPaid("VOUCHER_SIGNED", false)).toBe("not_released");
    expect(suggestPaid("WITH_PURCHASER", false)).toBe("cash_released");
    expect(suggestPaid("WITH_PURCHASER", true)).toBe("check_issued");
  });

  it("another supplier: the line comes off, the Replacement PO is its own amount", () => {
    expect(revisedLines(po.lines, [0], "other_supplier", [L("X", "1", "1")]).map((l) => l.description)).toEqual(["PILLOW BLOCK UCP-207", "PILLOW BLOCK UCP-209"]);
    const f = replaceFigures(po, [0], "other_supplier", { lines: [L("FLANGE BEARING UCF-207 (NTN)", "2", "750")], ewtPct: 0, ewtMode: "percent", ewtAmount: 0 });
    expect(f).toEqual({ oldNet: 4370, originalAfter: 3010, freed: 1360, newNet: 1500, difference: 140 });
    expect(moneyTasks("cash_released", f)).toEqual([{ kind: "top_up", amount: 140 }]);
    expect(moneyTasks("not_released", f)).toEqual([]);
    expect(moneyTasks("check_issued", f)).toEqual([{ kind: "check_void", amount: 4370, reissue: 3010 }]);
  });

  it("same supplier: the substitute goes on the same PO; cheaper means excess to return", () => {
    const f = replaceFigures(po, [1], "same_supplier", { lines: [L("PILLOW BLOCK UCP-207 (alt)", "2", "600")], ewtPct: 0, ewtMode: "percent", ewtAmount: 0 });
    expect(f).toEqual({ oldNet: 4370, originalAfter: 4210, freed: 1360, newNet: 1200, difference: -160 });
    expect(moneyTasks("cash_released", f)).toEqual([{ kind: "excess", amount: 160 }]);
    expect(revisedLines(po.lines, [1], "same_supplier", [L("ALT", "2", "600")]).map((l) => l.description)).toEqual(["FLANGE BEARING UCF-207", "PILLOW BLOCK UCP-209", "ALT"]);
  });

  it("EWT follows the lines (1% of the VAT-exclusive amount)", () => {
    const f = replaceFigures({ ...po, ewtPct: 1 }, [0], "other_supplier", { lines: [L("A", "1", "1120")], ewtPct: 1, ewtMode: "percent", ewtAmount: 0 });
    expect(f.newNet).toBe(1110);
    expect(f.freed).toBe(1347.85);
  });

  it("writes what happened into the PO's remarks", () => {
    const removed = [{ index: 0, line: po.lines[0] }];
    expect(remarkFor({ mode: "other_supplier", removed, lines: [], newPoNumber: "PO-AFBM20260001400", reason: "out of stock" }, "Rey Gil", "2026-12-31"))
      .toBe("2026-12-31: FLANGE BEARING UCF-207 x 2 not supplied — replaced by PO-AFBM20260001400. Approved by Rey Gil.");
    expect(remarkFor({ mode: "same_supplier", removed, lines: [L("ALT", "2", "1")], revision: 2, reason: "" }, "Rey Gil", "2026-12-31"))
      .toBe("Revision 2 (2026-12-31): FLANGE BEARING UCF-207 x 2 not available — replaced with ALT x 2. Approved by Rey Gil.");
  });

  it("reads a stored case back, refusing junk", () => {
    expect(coerceReplacement({})).toBeNull();
    const c = coerceReplacement({ id: "a", prId: "p", raised: { byName: "A", at: "2026-12-31T00:00:00Z" }, mode: "same_supplier", paid: "weird", removed: [{ index: 1, line: po.lines[1] }], money: [{ kind: "excess", amount: 5 }, { kind: "nope" }] });
    expect(c?.paid).toBe("not_released");
    expect(c?.memberIds).toEqual(["p"]);
    expect(c?.money).toEqual([{ kind: "excess", amount: 5 }]);
    expect(c?.removed[0].index).toBe(1);
  });
});
