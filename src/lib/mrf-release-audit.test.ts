import { describe, expect, it } from "vitest";
import { auditMrfReleases } from "./mrf-release-audit";

const SKU: Record<string, string> = { "INDUCTION MOTOR 0.5 HP": "CAT00149", "FLANGE BEARING UCF-207": "CON000324", "PULLEY 4": "CON000557", "HAND TYPED": "" };
const skuOf = (d: string) => SKU[d] || null;
const stock = [
  { id: "motor", name: "INDUCTION MOTOR 0.5 HP", sku: "CAT00149", unit: "pc", location: "Plant Warehouse", quantity: 2 },
  { id: "bearing", name: "FLANGE BEARING UCF-207", sku: "CON000324", unit: "pc", location: "Plant Warehouse", quantity: 10 },
  { id: "pulley", name: "PULLEY 4", sku: "CON000557", unit: "pc", location: "Plant Warehouse", quantity: 5 },
];
// MRF #0661: the motor and the bearing twice (two orders), all released; the
// release counted each pair twice (the motor 2 on lines of 1, the bearing 4 on 2).
const mrf0661 = {
  quotationId: "q1", quoteNumber: "2026 - X", mrfId: "m1", formNo: "0661", dept: "office", deptLabel: "Office", status: "completed",
  items: [
    { description: "INDUCTION MOTOR 0.5 HP", qty: "1", disposition: "purchase", issuedQty: "2" },
    { description: "FLANGE BEARING UCF-207", qty: "2", disposition: "purchase", issuedQty: "4" },
    { description: "INDUCTION MOTOR 0.5 HP", qty: "1", disposition: "purchase", issuedQty: "2" },
    { description: "FLANGE BEARING UCF-207", qty: "2", disposition: "purchase", issuedQty: "4" },
    { description: "PULLEY 4", qty: "1", disposition: "purchase", issuedQty: "1" },
    { description: "HAND TYPED", qty: "1", disposition: "purchase", issuedQty: "1" },
    { description: "From stock", qty: "1", disposition: "issue", issuedQty: "1" },
  ],
};

describe("releases that didn't come out of stock", () => {
  it("MRF #0661: the motors never left stock; the bearings did; counts capped at each line's own qty", () => {
    const movements = [
      { id: "b1", stockItemId: "bearing", kind: "ISSUE", delta: -4, reason: "MRF #0661 released to Office" },
      { id: "p1", stockItemId: "pulley", kind: "ISSUE", delta: -1, reason: "MRF #0661 released to Office" },
      { id: "other", stockItemId: "motor", kind: "ISSUE", delta: -1, reason: "MRF #0700 released to Office" }, // another MRF
    ];
    const rows = auditMrfReleases([mrf0661], movements, stock, skuOf);
    expect(rows.map((r) => [r.sku, r.released, r.deducted, r.missing, r.overCounted])).toEqual([
      ["CON000324", 4, 4, 0, 2], // deducted right, but each line counted twice → listed for the count fix
      ["CAT00149", 2, 0, 2, 2], // the owner's motors: 2 released, none deducted
    ]);
    expect(rows.find((r) => r.sku === "CAT00149")?.onHand).toBe(2);
  });

  it("an admin unrelease brings a deduction back — the line is released again, so it counts as missing", () => {
    const movements = [
      { id: "p1", stockItemId: "pulley", kind: "ISSUE", delta: -1, reason: "MRF #0661 released to Office" },
      { id: "p2", stockItemId: "pulley", kind: "RECEIPT", delta: 1, reason: "MRF #0661 unreleased from Office — returned to stock [undo:p1]" },
    ];
    const rows = auditMrfReleases([{ ...mrf0661, items: [mrf0661.items[4]] }], movements, stock, skuOf);
    expect(rows).toEqual([expect.objectContaining({ sku: "CON000557", released: 1, deducted: 0, missing: 1 })]);
  });

  it("a fully deducted release, a cancelled MRF and lines with no inventory item are not listed", () => {
    const ok = { ...mrf0661, items: [mrf0661.items[4], mrf0661.items[5]] };
    expect(auditMrfReleases([ok], [{ id: "p1", stockItemId: "pulley", kind: "ISSUE", delta: -1, reason: "MRF #0661 released to Office" }], stock, skuOf)).toEqual([]);
    expect(auditMrfReleases([{ ...mrf0661, status: "cancelled" }], [], stock, skuOf)).toEqual([]);
  });
});
