/**
 * Fill the check-printing workbook (templates/cheque-template.xlsx) for one check.
 *
 * The owner: *"Do not change anything, do not change the row width, column
 * height, font size, font type and other features."* The check lands on a
 * pre-printed bank check, so — like the BIR receipts (excel/bir-receipts-xlsx) —
 * the workbook is edited as a ZIP of XML, never loaded into ExcelJS and saved
 * (that rewrites the package and drops the `printerSettings*.bin` parts).
 *
 * What changes:
 *  - the package keeps only the check sheet (`CHEQUE_SHEET`, "JAYR 2025" — the
 *    owner's sample with RONALDO BASAL JR), so the download opens on the check;
 *    the other payees' sheets, the calc chain and their parts are dropped;
 *  - on that sheet, the contents of B2 (payee), J1–S1 (the date's digits),
 *    J2 (amount) and A3 (amount in words) — each keeping its own style.
 * The sheet's `<cols>`, rows and heights, merges, margins, page setup, styles,
 * fonts and its printer settings are byte-for-byte the template's. A test holds
 * it to that.
 */
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { dateDigits } from "@/lib/cheque";

export const CHEQUE_TEMPLATE = path.join(process.cwd(), "templates", "cheque-template.xlsx");
export const CHEQUE_SHEET = "JAYR 2025";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Replace one existing cell's content, keeping its `s` (style). */
export function setCell(xml: string, ref: string, content: { number: number } | { text: string }): string {
  const re = new RegExp(`<c r="${ref}"((?: s="\\d+")?)(?: t="\\w+")?(?:/>|>[\\s\\S]*?</c>)`);
  const m = re.exec(xml);
  if (!m) throw new Error(`The check template has no cell ${ref}.`);
  const s = m[1];
  const cell = "number" in content
    ? `<c r="${ref}"${s}><v>${content.number}</v></c>`
    : `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(content.text)}</t></is></c>`;
  return xml.slice(0, m.index) + cell + xml.slice(m.index + m[0].length);
}

export interface ChequeFill {
  payee: string;
  dateYMD: string;
  amount: number;
  words: string;
}

export async function buildChequeXlsx(fill: ChequeFill, template?: Buffer): Promise<Buffer> {
  const zip = await JSZip.loadAsync(template ?? (await readFile(CHEQUE_TEMPLATE)));
  const wbPath = "xl/workbook.xml";
  const relsPath = "xl/_rels/workbook.xml.rels";
  let wb = await zip.file(wbPath)!.async("string");
  let rels = await zip.file(relsPath)!.async("string");
  let types = await zip.file("[Content_Types].xml")!.async("string");

  // The check sheet and its part.
  const sheetTag = new RegExp(`<sheet name="${reEsc(esc(CHEQUE_SHEET))}"[^>]*r:id="(rId\\d+)"[^>]*/>`).exec(wb);
  if (!sheetTag) throw new Error(`The check template has no sheet "${CHEQUE_SHEET}".`);
  const relOf = (id: string) => new RegExp(`<Relationship Id="${id}" [^>]*Target="([^"]+)"[^>]*/>`).exec(rels);
  const target = relOf(sheetTag[1])?.[1];
  if (!target) throw new Error("The check template's sheet link is broken.");
  const sheetPath = `xl/${target}`;

  // Keep only the check sheet: drop the other sheets (their parts, rels and
  // printer settings) and the calc chain, which names cells on them.
  const drop: string[] = [];
  for (const m of wb.matchAll(/<sheet [^>]*r:id="(rId\d+)"[^>]*\/>/g)) {
    if (m[1] === sheetTag[1]) continue;
    const t = relOf(m[1])?.[1];
    if (t) {
      const p = `xl/${t}`;
      drop.push(p);
      const sRels = `xl/worksheets/_rels/${p.split("/").pop()}.rels`;
      const relXml = await zip.file(sRels)?.async("string");
      if (relXml) {
        for (const pm of relXml.matchAll(/Target="\.\.\/([^"]+)"/g)) drop.push(`xl/${pm[1]}`);
        drop.push(sRels);
      }
    }
    rels = rels.replace(new RegExp(`<Relationship Id="${m[1]}" [^>]*/>`), "");
  }
  wb = wb.replace(/<sheet [^>]*r:id="(rId\d+)"[^>]*\/>/g, (all, id) => (id === sheetTag[1] ? all : ""));
  wb = wb.replace(/ firstSheet="\d+"/, "").replace(/ activeTab="\d+"/, "");
  wb = wb.replace(/<definedNames>[\s\S]*?<\/definedNames>/, "");
  rels = rels.replace(/<Relationship Id="rId\d+" Type="[^"]*\/calcChain" Target="calcChain.xml"\/>/, "");
  drop.push("xl/calcChain.xml");
  for (const p of drop) {
    zip.remove(p);
    types = types.replace(new RegExp(`<Override PartName="/${reEsc(p)}" [^>]*/>`), "");
  }

  // The check's contents.
  let sheet = await zip.file(sheetPath)!.async("string");
  for (const [ref, digit] of Object.entries(dateDigits(fill.dateYMD))) sheet = setCell(sheet, ref, { number: digit });
  sheet = setCell(sheet, "B2", { text: fill.payee });
  sheet = setCell(sheet, "J2", { number: Math.round(fill.amount * 100) / 100 });
  sheet = setCell(sheet, "A3", { text: fill.words });

  zip.file(sheetPath, sheet);
  zip.file(wbPath, wb);
  zip.file(relsPath, rels);
  zip.file("[Content_Types].xml", types);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
