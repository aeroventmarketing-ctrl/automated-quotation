/**
 * The supplier installment ledger as a spreadsheet — the owner's "an Excel or PDF
 * of each supplier's payments". `?supplier=` narrows it to one supplier; without
 * it, every plan. Payment Approver and admin only (see ledger-access).
 */
import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { COMPANY } from "@/lib/config";
import { LEDGER_HEADERS, ledgerCells, ledgerFileName, ledgerRows, planSummary } from "@/lib/installments";
import { cashRequestLedgerInfo, ledgerPlans } from "@/lib/installments-data";
import { ledgerViewer } from "../ledger-access";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const who = await ledgerViewer();
  if (!who.ok) return new NextResponse(who.message, { status: who.status });
  const supplier = req.nextUrl.searchParams.get("supplier");
  const plans = await ledgerPlans(supplier);
  const cash = await cashRequestLedgerInfo(plans);
  const info = (id: string) => cash.get(id) ?? { status: null, releasedYMD: null };

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Installments");
  ws.columns = [{ width: 14 }, { width: 12 }, { width: 26 }, { width: 14 }, { width: 11 }, { width: 18 }, { width: 14 }, { width: 15 }, { width: 12 }, { width: 14 }, { width: 40 }];
  const money = "#,##0.00";
  const COLS = LEDGER_HEADERS.length;
  const MONEY_COLS = [4, 5, 7, 10];

  const t = ws.addRow([COMPANY.name]);
  t.font = { bold: true, size: 14 };
  ws.mergeCells(t.number, 1, t.number, COLS);
  const sub = ws.addRow([`Supplier installments${supplier ? ` — ${supplier}` : ""}`]);
  sub.font = { bold: true };
  ws.mergeCells(sub.number, 1, sub.number, COLS);
  const meta = ws.addRow([`As of ${who.todayYMD}`]);
  ws.mergeCells(meta.number, 1, meta.number, COLS);

  let grandScheduled = 0, grandPaid = 0;
  if (plans.length === 0) ws.addRow(["No installment plans."]);
  for (const p of plans) {
    const s = planSummary(p, who.todayYMD, (id) => info(id).status);
    ws.addRow([]);
    const h = ws.addRow([`${p.supplier}${p.description ? ` — ${p.description}` : ""}${p.po ? ` · ${p.po.poNumber}` : ""}${p.cancelled ? " · CANCELLED" : ""}`]);
    h.font = { bold: true, size: 12 };
    ws.mergeCells(h.number, 1, h.number, COLS);
    const head = ws.addRow([...LEDGER_HEADERS]);
    head.font = { bold: true };
    head.eachCell((c) => (c.border = { bottom: { style: "thin" } }));
    for (const r of ledgerRows(p, who.todayYMD, info)) {
      const row = ws.addRow(ledgerCells(r));
      for (const c of MONEY_COLS) row.getCell(c).numFmt = money;
    }
    const tot = ws.addRow(["Total", "", "", "", "", "", s.scheduled, "", "Paid", s.paid, `Balance ${s.balance.toLocaleString("en-PH", { minimumFractionDigits: 2 })}`]);
    tot.font = { bold: true };
    tot.getCell(7).numFmt = money;
    tot.getCell(10).numFmt = money;
    tot.eachCell((c) => (c.border = { top: { style: "thin" } }));
    grandScheduled += s.scheduled;
    grandPaid += s.paid;
  }
  if (plans.length > 1) {
    ws.addRow([]);
    const g = ws.addRow(["ALL PLANS", "", "", "", "", "", grandScheduled, "", "Paid", grandPaid, `Balance ${(grandScheduled - grandPaid).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`]);
    g.font = { bold: true, size: 12 };
    g.getCell(7).numFmt = money;
    g.getCell(10).numFmt = money;
    g.eachCell((c) => (c.border = { top: { style: "double" } }));
  }

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${ledgerFileName(supplier, who.todayYMD, "xlsx")}"`,
      "Cache-Control": "no-store",
    },
  });
}
