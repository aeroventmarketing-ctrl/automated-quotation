import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { loadMcSharing, mcSharingAccess } from "@/lib/mc-sharing-data";
import { inYearTab } from "@/lib/jo-monitoring";

export const dynamic = "force-dynamic";

/** MC Sharing as an .xlsx in the owner's sheet's columns, with live Revenue / 30% Share / Total Share formulas. */
export async function GET(req: Request) {
  const [viewer, roles] = await Promise.all([getCurrentUser(), getWorkflowRoles()]);
  if (!viewer || !mcSharingAccess(viewer, roles).canView) return new Response("Forbidden", { status: 403 });
  const todayYMD = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const currentYear = Number(todayYMD.slice(0, 4));
  const tab = new URL(req.url).searchParams.get("year") ?? "";
  const rows = (await loadMcSharing()).filter((r) => inYearTab(r, tab, currentYear));

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Job Orders");
  ws.columns = [
    { header: "Company", width: 32 }, { header: "Order Number", width: 24 }, { header: "Job Order Number", width: 18 },
    { header: "Details", width: 44 }, { header: "Order Amount", width: 15 }, { header: "Materials Amount", width: 17 },
    { header: "Labor", width: 11 }, { header: "Revenue", width: 14 }, { header: "30% Share", width: 14 },
    { header: "Status", width: 16 }, { header: "Remarks", width: 40 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: "frozen", ySplit: 1 }];
  const shareCells: string[] = [];
  for (const r of rows) {
    const row = ws.addRow([r.company, r.orderNo, r.joNumber, r.details, r.orderAmount, r.materials, r.labor, null, null,
      r.statusLabel + (r.paid ? " · Share paid" : ""),
      [r.delivered ? "" : "Not yet delivered — not in the Total Share", r.remark?.text ?? ""].filter(Boolean).join(" · ")]);
    const n = row.number;
    // The sheet's own formulas.
    row.getCell(8).value = { formula: `SUM(E${n})-(F${n}+G${n})`, result: r.revenue };
    row.getCell(9).value = { formula: `SUM(H${n})*0.3`, result: r.share };
    if (r.delivered) shareCells.push(`I${n}`);
    ws.addRow([]);
  }
  const total = ws.addRow(["Total Share"]);
  total.font = { bold: true };
  total.getCell(9).value = { formula: shareCells.length ? `SUM(${shareCells.join(",")})` : "0", result: rows.filter((r) => r.delivered).reduce((a, r) => a + r.share, 0) };
  for (const c of [5, 6, 7, 8, 9]) ws.getColumn(c).numFmt = "#,##0.00";
  ws.eachRow((row) => row.eachCell((cell) => { cell.alignment = { vertical: "top", wrapText: true }; }));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="MC Sharing ${tab === "all" ? "all years" : tab || currentYear} ${todayYMD}.xlsx"`,
    },
  });
}
