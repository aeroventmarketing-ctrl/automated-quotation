/**
 * The supplier installment ledger as a PDF (lib/installments `ledgerRows`) — the
 * owner's "an Excel or PDF of each supplier's payments". Landscape: eleven columns.
 */
import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";
import { COMPANY } from "@/lib/config";
import { LEDGER_HEADERS, ledgerCells, type LedgerRow, type PlanSummary } from "@/lib/installments";

const s = StyleSheet.create({
  page: { padding: 24, fontSize: 7.5, color: "#111" },
  company: { fontSize: 13, fontWeight: "bold", textAlign: "center" },
  title: { fontSize: 9, fontWeight: "bold", textAlign: "center", marginTop: 2 },
  meta: { fontSize: 7, color: "#555", textAlign: "center", marginTop: 2, marginBottom: 8 },
  planHead: { fontSize: 9, fontWeight: "bold", borderBottomWidth: 1, borderColor: "#333", paddingBottom: 2, marginTop: 10, marginBottom: 2 },
  headRow: { flexDirection: "row", paddingVertical: 2 },
  row: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#eee", paddingVertical: 1.5 },
  total: { flexDirection: "row", borderTopWidth: 1, borderColor: "#999", paddingVertical: 2, fontWeight: "bold" },
  grand: { flexDirection: "row", borderTopWidth: 2, borderColor: "#000", paddingVertical: 4, marginTop: 10, fontWeight: "bold" },
  h: { fontSize: 6.5, color: "#666" },
  foot: { position: "absolute", bottom: 12, left: 24, right: 24, fontSize: 6.5, color: "#777", textAlign: "center" },
});

const W = ["8%", "8%", "15%", "8%", "6%", "10%", "8%", "9%", "8%", "8%", "12%"] as const;
const RIGHT = new Set([3, 4, 6, 9]);
const cell = (i: number) => ({ width: W[i], textAlign: RIGHT.has(i) ? ("right" as const) : ("left" as const), paddingRight: 3 });
const fmt = (v: string | number) => (typeof v === "number" ? v.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v);

export interface LedgerPlanBlock {
  heading: string;
  rows: LedgerRow[];
  summary: PlanSummary;
}

export function InstallmentLedgerPdf({ blocks, supplier, todayYMD }: { blocks: LedgerPlanBlock[]; supplier: string | null; todayYMD: string }) {
  const scheduled = blocks.reduce((a, b) => a + b.summary.scheduled, 0);
  const paid = blocks.reduce((a, b) => a + b.summary.paid, 0);
  return (
    <Document title={`Supplier installments${supplier ? ` — ${supplier}` : ""}`}>
      <Page size="A4" orientation="landscape" style={s.page}>
        <Text style={s.company}>{COMPANY.name}</Text>
        <Text style={s.title}>Supplier installments{supplier ? ` — ${supplier}` : ""}</Text>
        <Text style={s.meta}>As of {todayYMD}</Text>
        {blocks.length === 0 && <Text>No installment plans.</Text>}
        {blocks.map((b, bi) => (
          <View key={bi} wrap>
            <Text style={s.planHead}>{b.heading}</Text>
            <View style={s.headRow} fixed>
              {LEDGER_HEADERS.map((h, i) => <Text key={h} style={[cell(i), s.h]}>{h}</Text>)}
            </View>
            {b.rows.map((r, ri) => (
              <View key={ri} style={s.row} wrap={false}>
                {ledgerCells(r).map((v, i) => <Text key={i} style={cell(i)}>{fmt(v)}</Text>)}
              </View>
            ))}
            <View style={s.total} wrap={false}>
              <Text style={{ width: "55%" }}>Total scheduled {fmt(b.summary.scheduled)}</Text>
              <Text style={{ width: "22%" }}>Paid {fmt(b.summary.paid)}</Text>
              <Text style={{ width: "23%", textAlign: "right" }}>Balance {fmt(b.summary.balance)}</Text>
            </View>
          </View>
        ))}
        {blocks.length > 1 && (
          <View style={s.grand} wrap={false}>
            <Text style={{ width: "55%" }}>ALL PLANS · scheduled {fmt(scheduled)}</Text>
            <Text style={{ width: "22%" }}>Paid {fmt(paid)}</Text>
            <Text style={{ width: "23%", textAlign: "right" }}>Balance {fmt(scheduled - paid)}</Text>
          </View>
        )}
        <Text style={s.foot} render={({ pageNumber, totalPages }) => `${COMPANY.name} · Supplier installments · page ${pageNumber} of ${totalPages}`} fixed />
      </Page>
    </Document>
  );
}
