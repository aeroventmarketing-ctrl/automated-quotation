import { describe, expect, it } from "vitest";
import { describeImportChanges, type ImportedProductState } from "./product-import-diff";

const base: ImportedProductState = {
  name: "12 INCH WIND DRIVEN ROOF VENTILATOR", sku: "CAT00001", unit: "pc", category: "AEROVENT", note: null, active: true,
  suppliers: [{ supplierId: "s1", company: "JOEL LATERO SHOP", price: 5500 }],
};

describe("what an import changed in a product", () => {
  it("lists price, new supplier, unit and category changes", () => {
    const after = {
      ...base, unit: "pcs", category: "VENTILATORS",
      suppliers: [{ supplierId: "s1", company: "JOEL LATERO SHOP", price: 5950 }, { supplierId: "s2", company: "METRO STEEL", price: 6100 }],
    };
    expect(describeImportChanges(base, after)).toEqual([
      "Unit: pc → pcs",
      "Category: AEROVENT → VENTILATORS",
      "JOEL LATERO SHOP price: ₱5,500.00 → ₱5,950.00",
      "Supplier added: METRO STEEL · ₱6,100.00",
    ]);
  });

  it("says when a cleared product is restored, and nothing when the file matched exactly", () => {
    expect(describeImportChanges({ ...base, active: false }, base)).toEqual(["Restored (it had been cleared)"]);
    expect(describeImportChanges(base, { ...base, suppliers: [{ ...base.suppliers[0] }] })).toEqual([]);
  });
});
