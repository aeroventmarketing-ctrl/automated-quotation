/** The supplier installment ledger as a PDF — see the xlsx route beside this one. */
import { NextRequest, NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import React from "react";
import { ledgerFileName, ledgerRows, planSummary } from "@/lib/installments";
import { cashRequestLedgerInfo, ledgerPlans } from "@/lib/installments-data";
import { InstallmentLedgerPdf } from "@/lib/pdf/installment-ledger-pdf";
import { ledgerViewer } from "../ledger-access";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const who = await ledgerViewer();
  if (!who.ok) return new NextResponse(who.message, { status: who.status });
  const supplier = req.nextUrl.searchParams.get("supplier");
  const plans = await ledgerPlans(supplier);
  const cash = await cashRequestLedgerInfo(plans);
  const info = (id: string) => cash.get(id) ?? { status: null, releasedYMD: null };
  const blocks = plans.map((p) => ({
    heading: `${p.supplier}${p.description ? ` — ${p.description}` : ""}${p.po ? ` · ${p.po.poNumber}` : ""}${p.cancelled ? " · CANCELLED" : ""}`,
    rows: ledgerRows(p, who.todayYMD, info),
    summary: planSummary(p, who.todayYMD, (id) => info(id).status),
  }));
  const el = React.createElement(InstallmentLedgerPdf, { blocks, supplier, todayYMD: who.todayYMD }) as unknown as React.ReactElement<DocumentProps>;
  const buf = await renderToBuffer(el);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ledgerFileName(supplier, who.todayYMD, "pdf")}"`,
      "Cache-Control": "no-store",
    },
  });
}
