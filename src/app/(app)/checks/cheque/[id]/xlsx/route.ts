/**
 * One written check as the owner's check-printing workbook (lib/excel/cheque-xlsx):
 * the template's check sheet with the payee, date, amount and words filled in,
 * every width, height, font and print setting the template's own. Open it in
 * Excel and print on the check, as before.
 *
 * Accounting, the Payment Approver and an admin — the people who write checks.
 */
import { NextResponse } from "next/server";
import { buildChequeXlsx } from "@/lib/excel/cheque-xlsx";
import { chequeWriter, getCheque } from "@/lib/cheque-data";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await chequeWriter())) return new NextResponse("Only Accounting, the Payment Approver or an admin can print checks.", { status: 403 });
  const { id } = await params;
  const c = await getCheque(id);
  if (!c) return new NextResponse("That check is no longer saved.", { status: 404 });
  const buf = await buildChequeXlsx({ payee: c.payee, dateYMD: c.dateYMD, amount: c.amount, words: c.words });
  const safe = `${c.payee}`.replace(/[^\w.-]+/g, "_").slice(0, 60);
  const name = `check${c.checkNo ? `-${c.checkNo.replace(/[^\w-]+/g, "")}` : ""}-${safe}-${c.dateYMD}.xlsx`;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
