import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { readFile } from "node:fs/promises";
import { CHEQUE_TEMPLATE, buildChequeXlsx } from "./cheque-xlsx";
import { addDaysYmd, chequeWords, dateDigits, mergePayees, termsDays } from "@/lib/cheque";

describe("the amount in words, as the workbook writes it", () => {
  it("matches the sheets' own wording", () => {
    expect(chequeWords(8498.44)).toBe("EIGHT THOUSAND FOUR HUNDRED NINETY EIGHT AND 44/100");
    expect(chequeWords(5755.15)).toBe("FIVE THOUSAND SEVEN HUNDRED FIFTY FIVE AND 15/100");
    expect(chequeWords(12983.04)).toBe("TWELVE THOUSAND NINE HUNDRED EIGHTY THREE AND 04/100");
    expect(chequeWords(4995)).toBe("FOUR THOUSAND NINE HUNDRED NINETY FIVE PESOS ONLY");
    expect(chequeWords(30113.95)).toBe("THIRTY THOUSAND ONE HUNDRED THIRTEEN AND 95/100");
    expect(chequeWords(1_250_000.5)).toBe("ONE MILLION TWO HUNDRED FIFTY THOUSAND AND 50/100");
  });
  it("date digits, terms days", () => {
    expect(dateDigits("2027-01-17")).toEqual({ J1: 0, K1: 1, M1: 1, N1: 7, P1: 2, Q1: 0, R1: 2, S1: 7 });
    expect(termsDays("30 days upon delivery")).toBe(30);
    expect(termsDays("", "Net 45")).toBe(45);
    expect(termsDays("PDC 60")).toBe(60);
    expect(termsDays("Payment via cash")).toBe(0);
    expect(addDaysYmd("2026-12-30", 30)).toBe("2027-01-29");
    expect(mergePayees(["Zed", "ana"], " Ana ")).toEqual(["ana", "Zed"]);
  });
});

describe("the filled workbook", () => {
  it("keeps only the check sheet, changes only its four fields, and nothing else on it", async () => {
    const out = await buildChequeXlsx({ payee: "JSL ELECTRIC CORPORATION", dateYMD: "2027-01-15", amount: 30113.95, words: chequeWords(30113.95) });
    const zip = await JSZip.loadAsync(out);
    const tpl = await JSZip.loadAsync(await readFile(CHEQUE_TEMPLATE));
    const wb = await zip.file("xl/workbook.xml")!.async("string");
    expect([...wb.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1])).toEqual(["JAYR 2025"]);
    expect(zip.file("xl/calcChain.xml")).toBeNull();
    expect(zip.file("xl/worksheets/sheet1.xml")).toBeNull();

    const sheet = await zip.file("xl/worksheets/sheet14.xml")!.async("string");
    const before = await tpl.file("xl/worksheets/sheet14.xml")!.async("string");
    // Payee, amount, words and the date digits.
    expect(sheet).toContain('<c r="B2" s="21" t="inlineStr"><is><t xml:space="preserve">JSL ELECTRIC CORPORATION</t></is></c>');
    expect(sheet).toContain('<c r="J2" s="22"><v>30113.95</v></c>');
    expect(sheet).toContain("THIRTY THOUSAND ONE HUNDRED THIRTEEN AND 95/100");
    expect(sheet).toContain('<c r="J1" s="12"><v>0</v></c><c r="K1" s="12"><v>1</v></c>');
    // Everything that sets the layout is the template's, byte for byte.
    const layout = (x: string) => [/<cols>[\s\S]*?<\/cols>/, /<mergeCells[\s\S]*?<\/mergeCells>/, /<pageMargins[^>]*\/>/, /<pageSetup[^>]*\/>/, /<sheetFormatPr[^>]*\/>/].map((r) => r.exec(x)?.[0]);
    expect(layout(sheet)).toEqual(layout(before));
    expect([...sheet.matchAll(/<row [^>]*>/g)].map((m) => m[0])).toEqual([...before.matchAll(/<row [^>]*>/g)].map((m) => m[0]));
    for (const p of ["xl/styles.xml", "xl/theme/theme1.xml", "xl/printerSettings/printerSettings14.bin", "xl/worksheets/_rels/sheet14.xml.rels"]) {
      expect(await zip.file(p)!.async("base64")).toBe(await tpl.file(p)!.async("base64"));
    }
  });
});
