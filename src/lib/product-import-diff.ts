/**
 * What a bulk import changed in a product it matched — the owner, on "Imported:
 * 731 added, 7 updated": *"show the 7 updated items"*. The import used to report
 * only a count; it now lists each updated product and what changed in it.
 */
import type { ProductSupplierLink } from "@/lib/products";

export interface ImportedProductState {
  name: string;
  sku: string | null;
  unit: string;
  category: string | null;
  note: string | null;
  active: boolean;
  suppliers: ProductSupplierLink[];
}

export interface ImportUpdate {
  name: string;
  sku: string | null;
  /** How the file's row found the product: its Item Code, or its name. */
  matchedBy: "code" | "name";
  /** What changed, in words; empty when the file matched it exactly. */
  changes: string[];
}

const peso = (n: number) => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const show = (v: string | null | undefined) => (v && v.trim() ? v : "—");

export function describeImportChanges(before: ImportedProductState, after: ImportedProductState): string[] {
  const out: string[] = [];
  if (!before.active) out.push("Restored (it had been cleared)");
  if (before.name !== after.name) out.push(`Name: ${before.name} → ${after.name}`);
  if ((before.sku ?? "") !== (after.sku ?? "")) out.push(`SKU: ${show(before.sku)} → ${show(after.sku)}`);
  if (before.unit !== after.unit) out.push(`Unit: ${show(before.unit)} → ${show(after.unit)}`);
  if ((before.category ?? "") !== (after.category ?? "")) out.push(`Category: ${show(before.category)} → ${show(after.category)}`);
  if ((before.note ?? "") !== (after.note ?? "")) out.push(`Note: ${show(before.note)} → ${show(after.note)}`);
  const key = (s: ProductSupplierLink) => s.company.trim().toLowerCase();
  const was = new Map(before.suppliers.map((s) => [key(s), s]));
  const now = new Map(after.suppliers.map((s) => [key(s), s]));
  for (const [k, s] of now) {
    const b = was.get(k);
    if (!b) {
      out.push(`Supplier added: ${s.company}${s.price != null ? ` · ${peso(s.price)}` : ""}`);
      continue;
    }
    if ((b.price ?? null) !== (s.price ?? null)) {
      out.push(`${s.company} price: ${b.price != null ? peso(b.price) : "—"} → ${s.price != null ? peso(s.price) : "—"}`);
    }
    if ((b.code ?? "") !== (s.code ?? "")) out.push(`${s.company} code: ${show(b.code)} → ${show(s.code)}`);
  }
  for (const [k, s] of was) if (!now.has(k)) out.push(`Supplier link removed: ${s.company}`);
  return out;
}
