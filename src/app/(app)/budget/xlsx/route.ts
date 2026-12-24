/**
 * The month's budget as a spreadsheet: every line's target vs actual, then the
 * amounts behind each line. Whoever can see the budget can download it.
 */
import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { COMPANY } from "@/lib/config";
import { BUDGET_GROUP_LABEL, BUDGET_LINE_LABEL } from "@/lib/budget";
import { loadBudgetRange } from "@/lib/budget-data";
import { budgetPeriod, budgetViewer, manilaToday } from "../budget-access";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const who = await budgetViewer();
  if (!who.ok) return new NextResponse(who.message, { status: who.status });
  const q = req.nextUrl.searchParams;
  const period = budgetPeriod({ m: q.get("m"), from: q.get("from"), to: q.get("to") });
  const { month, items } = await loadBudgetRange(period.fromYMD, period.toYMD);
  const money = "#,##0.00";

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Budget");
  ws.columns = [{ width: 36 }, { width: 14 }, { width: 16 }, { width: 16 }, { width: 10 }, { width: 14 }];
  const t = ws.addRow([COMPANY.name]);
  t.font = { bold: true, size: 14 };
  ws.addRow([`Budget — ${period.label}`]).font = { bold: true };
  ws.addRow([`Sales net of VAT`, "", month.sales]).getCell(3).numFmt = money;
  ws.addRow([`Downloaded ${manilaToday()}`]);
  ws.addRow([]);
  const head = ws.addRow(["Line", "Target basis", "Target", "Actual", "Used %", "Status"]);
  head.font = { bold: true };
  head.eachCell((c) => (c.border = { bottom: { style: "thin" } }));
  const STATUS = { ok: "Under 90%", amber: "90–100%", red: "Over target", none: "" } as const;
  let group = "";
  for (const r of month.rows) {
    if (r.group !== "surplus" && r.group !== group) {
      group = r.group;
      ws.addRow([BUDGET_GROUP_LABEL[r.group]]).font = { bold: true, italic: true };
    }
    const row = ws.addRow([r.label, r.basisNote, r.target, r.actual, r.pct === null ? "" : r.pct / 100, r.group === "surplus" ? (r.band === "ok" ? "On target" : r.band === "amber" ? "90–100%" : "Below target") : STATUS[r.band]]);
    row.getCell(3).numFmt = money;
    row.getCell(4).numFmt = money;
    row.getCell(5).numFmt = "0%";
    if (r.band === "red") row.getCell(6).font = { color: { argb: "FFC00000" }, bold: true };
    if (r.group === "surplus") row.font = { bold: true };
  }
  const tot = ws.addRow(["Spending (excl. set-asides)", "", month.spendTarget, month.spendActual]);
  tot.font = { bold: true };
  tot.getCell(3).numFmt = money;
  tot.getCell(4).numFmt = money;
  tot.eachCell((c) => (c.border = { top: { style: "thin" } }));
  ws.addRow([]);
  ws.addRow([month.explanation]);

  const ds = wb.addWorksheet("Details");
  ds.columns = [{ width: 30 }, { width: 12 }, { width: 20 }, { width: 22 }, { width: 50 }, { width: 16 }];
  const dh = ds.addRow(["Line", "Date", "Source", "Reference", "Details", "Amount"]);
  dh.font = { bold: true };
  dh.eachCell((c) => (c.border = { bottom: { style: "thin" } }));
  for (const it of items) {
    const row = ds.addRow([BUDGET_LINE_LABEL[it.line], it.dateYMD, it.source, it.ref, `${it.detail}${it.untagged ? " (no budget category — counted under Other)" : ""}`, it.amount]);
    row.getCell(6).numFmt = money;
  }
  if (items.length === 0) ds.addRow(["Nothing recorded this month."]);

  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="budget-${period.ym ?? `${period.fromYMD}_to_${period.toYMD}`}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
