import { notFound } from "next/navigation";
import { canTransferAccount, withFirstHolder } from "@/lib/account-transfer";
import { openWorkOf } from "@/lib/account-handover";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { InquiryStatusBadge, QuotationStatusBadge } from "@/components/status-badge";
import { formatCurrency, formatDate } from "@/lib/utils";
import { saleFromClassification, isSaleConfirmed, collectedTotal, ARRANGEMENT_LABEL } from "@/lib/sale";
import { payableTotal } from "@/lib/quote";
import { Pencil } from "lucide-react";
import { getAccountData, currentOwner, type AccountAssignment } from "@/lib/account";
import { getSalespeople } from "@/lib/sales-personnel";
import { setFollowUpOptOut, setMarketingList } from "../actions";
import { CustomerHeader } from "./customer-header";
import { AccountPanel } from "./account-panel";
import { FollowUpOptOut } from "./follow-up-optout";
import { MarketingListToggle } from "./marketing-list-toggle";
import { ConversationPanel, type ConversationBoxData } from "./conversation-panel";
import { TransferQuotation } from "./transfer-quotation";
import { DeleteInquiry } from "./delete-inquiry";
import { AddQuotation } from "./add-quotation";
import { QuotationRowActions, OrderRowActions } from "./history-admin-actions";
import { TermsToggle } from "./terms-toggle";
import { Bir2303Panel } from "./bir2303-panel";
import { getWorkflowRoles } from "@/lib/workflow-roles";
import { bir2303Access } from "@/lib/bir2303-access";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [customer, viewer, users, accountData, allCustomers, workflowRoles] = await Promise.all([
    prisma.customer.findUnique({
      where: { id },
      include: {
        inquiries: {
          orderBy: { createdAt: "desc" },
          include: {
            createdBy: true,
            _count: { select: { items: true, quotations: true } },
            quotations: {
              orderBy: { createdAt: "desc" },
              include: { preparedBy: true },
            },
          },
        },
      },
    }),
    getCurrentUser(),
    // Only salespeople can be a customer's sales in-charge (SALES role + anyone
    // flagged as sales personnel, e.g. an Engineer who also sells).
    getSalespeople(),
    getAccountData(id),
    prisma.customer.findMany({ orderBy: { company: "asc" }, select: { id: true, company: true } }),
    getWorkflowRoles(),
  ]);

  if (!customer) notFound();

  // Other clients a quotation can be transferred to.
  const otherCustomers = allCustomers.filter((c) => c.id !== id);

  // Flatten every quotation across the customer's inquiries into an order/quote
  // history, tagging each with its sale state (confirmed order + collected).
  const quotes = customer.inquiries
    .flatMap((inq) =>
      inq.quotations.map((q) => {
        const sale = saleFromClassification(q.classification);
        return {
          id: q.id,
          quoteNumber: q.quoteNumber,
          createdAt: q.createdAt,
          status: q.status,
          total: Number(q.total),
          // The true deal value: gross after discount + VAT presentation, so a
          // revised (discounted) quote updates the order/purchase amounts.
          deal: payableTotal(q),
          currency: q.currency,
          preparedByName: q.preparedBy.name,
          projectName: q.projectName ?? inq.projectName ?? "",
          confirmed: isSaleConfirmed(sale),
          collected: collectedTotal(sale),
          arrangement: sale?.arrangement ?? null,
        };
      }),
    )
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const orders = quotes.filter((q) => q.confirmed);
  const purchaseAmount = orders.reduce((a, q) => a + q.deal, 0);
  const collectedAmount = orders.reduce((a, q) => a + q.collected, 0);
  const currency = quotes[0]?.currency ?? "PHP";

  // Account ownership ("sales in-charge") + transfer history. When the account
  // was never explicitly assigned/transferred, derive the initial owner from the
  // earliest inquiry's creator (starting from that inquiry's date) so the panel
  // still shows who currently holds it and since when.
  const earliestInquiry = customer.inquiries.length
    ? customer.inquiries.reduce((a, b) => (a.createdAt <= b.createdAt ? a : b))
    : null;
  const derivedInitial: AccountAssignment | null = earliestInquiry
    ? {
        userId: earliestInquiry.createdById,
        name: earliestInquiry.createdBy.name,
        startedAt: earliestInquiry.createdAt.toISOString(),
        endedAt: null,
      }
    : null;
  // With the first holder put back when a transfer started the history without
  // them (lib/account-transfer `withFirstHolder`).
  const historyEntries: AccountAssignment[] = withFirstHolder(
    accountData?.history ?? [],
    earliestInquiry ? { userId: earliestInquiry.createdById, name: earliestInquiry.createdBy.name, createdAt: earliestInquiry.createdAt.toISOString() } : null,
  );
  const owner = currentOwner({ history: historyEntries }) ?? derivedInitial;
  // The previous holder's open work still on this client — the transfer's handover
  // missed it (an account transferred before it existed, or without its first
  // holder recorded). Offered as "Hand over open work".
  const prevHolder = owner ? historyEntries[historyEntries.findIndex((h) => h === owner) - 1] : undefined;
  const prevOpenWork = prevHolder
    ? await openWorkOf(customer.id, prevHolder.userId).then((w) => w.inquiryIds.length + w.quotationIds.length)
    : 0;
  const ownerName = owner?.name ?? null;
  // The current sales in-charge, an admin or any Engineer (lib/account-transfer).
  const canTransfer = canTransferAccount({ admin: isAdmin(viewer), engineer: viewer?.role === "ENGINEER", isCurrentHolder: !!owner && owner.userId === viewer?.id });
  // Quotation transfer and inquiry removal are admin-only.
  const admin = isAdmin(viewer);
  const salespeople = users.filter((u) => u.id !== owner?.userId);
  const bir = accountData?.bir2303;
  const birAccess = bir2303Access(viewer, workflowRoles, owner?.userId ?? null);

  // Conversation log split into one box per quotation. Each conversation is
  // filed under the quote it relates to; anything without a matching quote (or
  // logged before this split) collects in a "General" box.
  const conversations = accountData?.conversations ?? [];
  const toView = (c: (typeof conversations)[number]) => ({
    id: c.id,
    date: c.date,
    channel: c.channel,
    contactPerson: c.contactPerson,
    message: c.message,
    quoteNumber: c.quoteNumber,
    nextFollowUp: c.nextFollowUp,
    loggedById: c.loggedById,
    loggedByName: c.loggedByName,
    createdAt: c.createdAt,
  });
  const quoteNumbers = new Set(quotes.map((q) => q.quoteNumber));
  const conversationBoxes: ConversationBoxData[] = quotes.map((q) => ({
    quoteNumber: q.quoteNumber,
    label: q.quoteNumber,
    conversations: conversations.filter((c) => c.quoteNumber === q.quoteNumber).map(toView),
  }));
  const generalConversations = conversations.filter((c) => !c.quoteNumber || !quoteNumbers.has(c.quoteNumber));
  if (generalConversations.length > 0 || conversationBoxes.length === 0) {
    conversationBoxes.push({
      quoteNumber: null,
      label: "General (no quotation)",
      conversations: generalConversations.map(toView),
    });
  }

  const detail = (label: string, value: string | null | undefined) => (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-medium">{value?.trim() ? value : "—"}</div>
    </div>
  );

  return (
    <div className="space-y-6">
      <CustomerHeader
        customer={{
          id: customer.id,
          company: customer.company,
          contactName: customer.contactName ?? "",
          email: customer.email ?? "",
          phone: customer.phone ?? "",
          address: customer.address ?? "",
          tin: accountData?.tin ?? "",
          notes: customer.notes ?? "",
        }}
      />

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Purchase amount</div>
            <div className="text-2xl font-bold">{formatCurrency(purchaseAmount, currency)}</div>
            <div className="text-xs text-muted-foreground">{orders.length} confirmed order{orders.length === 1 ? "" : "s"}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Amount collected</div>
            <div className="text-2xl font-bold">{formatCurrency(collectedAmount, currency)}</div>
            <div className="text-xs text-muted-foreground">
              {purchaseAmount > 0 ? `${Math.round((collectedAmount / purchaseAmount) * 100)}% of orders` : "—"}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Inquiries</div>
            <div className="text-2xl font-bold">{customer.inquiries.length}</div>
            <div className="text-xs text-muted-foreground">total received</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-xs text-muted-foreground">Quotations</div>
            <div className="text-2xl font-bold">{quotes.length}</div>
            <div className="text-xs text-muted-foreground">prepared</div>
          </CardContent>
        </Card>
      </div>

      {/* Client detail + sales in-charge */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Client details</CardTitle></CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {detail("Company", customer.company)}
            {detail("Contact person", customer.contactName)}
            {detail("Contact number", customer.phone)}
            {detail("Email", customer.email)}
            <div className="sm:col-span-2">{detail("Address", customer.address)}</div>
            {customer.notes && <div className="sm:col-span-2">{detail("Notes", customer.notes)}</div>}
            <Bir2303Panel
              customerId={customer.id}
              fields={{
                tin: accountData?.tin ?? "",
                tradeName: bir?.tradeName ?? "",
                tinIssuedOn: bir?.tinIssuedOn ?? "",
                taxpayerType: bir?.taxpayerType ?? "",
                registeredAddress: bir?.registeredAddress ?? "",
              }}
              doc={bir?.doc ?? null}
              updatedByName={bir?.updatedByName}
              updatedAt={bir?.updatedAt}
              canView={birAccess.canView}
              canEdit={birAccess.canEdit}
            />
          </CardContent>
        </Card>
        <div className="space-y-4">
          <Card>
            <CardHeader><CardTitle>Sales in-charge</CardTitle></CardHeader>
            <CardContent>
              <AccountPanel
                customerId={customer.id}
                currentOwnerName={ownerName}
                history={historyEntries.map((h) => ({ name: h.name, startedAt: h.startedAt, endedAt: h.endedAt }))}
                salespeople={salespeople}
                canTransfer={canTransfer}
                handover={canTransfer && prevHolder && prevOpenWork > 0 ? { fromName: prevHolder.name, toName: owner?.name ?? "" } : null}
              />
            </CardContent>
          </Card>
          {admin && <TermsToggle customerId={customer.id} terms={accountData?.terms === true} />}
        </div>
      </div>

      {/* Order history (confirmed sales) */}
      <Card>
        <CardHeader><CardTitle>Order history</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote #</TableHead>
                <TableHead>Project</TableHead>
                <TableHead>Arrangement</TableHead>
                <TableHead className="text-right">Order amount</TableHead>
                <TableHead className="text-right">Collected</TableHead>
                <TableHead>Date</TableHead>
                {admin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((q) => (
                <TableRow key={q.id}>
                  <TableCell>
                    <Link href={`/quotations/${q.id}`} className="font-medium hover:underline">{q.quoteNumber}</Link>
                  </TableCell>
                  <TableCell>{q.projectName || "—"}</TableCell>
                  <TableCell>{q.arrangement ? ARRANGEMENT_LABEL[q.arrangement] : "—"}</TableCell>
                  <TableCell className="text-right">{formatCurrency(q.deal, q.currency)}</TableCell>
                  <TableCell className="text-right">{formatCurrency(q.collected, q.currency)}</TableCell>
                  <TableCell>{formatDate(q.createdAt)}</TableCell>
                  {admin && (
                    <TableCell className="text-right">
                      <OrderRowActions customerId={customer.id} quotationId={q.id} />
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {orders.length === 0 && (
                <TableRow>
                  <TableCell colSpan={admin ? 7 : 6} className="text-center text-muted-foreground">No confirmed orders yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Quotation history (all quotes) */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
          <CardTitle>Quotation history</CardTitle>
          <AddQuotation customerId={customer.id} />
        </CardHeader>
        <CardContent className="pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Quote #</TableHead>
                <TableHead>Prepared by</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotes.map((q) => (
                <TableRow key={q.id}>
                  <TableCell>
                    <Link href={`/quotations/${q.id}`} className="font-medium hover:underline">{q.quoteNumber}</Link>
                  </TableCell>
                  <TableCell>{q.preparedByName}</TableCell>
                  {/* The client-facing total = the deal value after the quote's
                      mark-up / discount (payableTotal), so it matches the Order
                      amount above — not the raw pre-mark-up line sum (q.total). */}
                  <TableCell className="text-right">{formatCurrency(q.deal, q.currency)}</TableCell>
                  <TableCell>{formatDate(q.createdAt)}</TableCell>
                  <TableCell><QuotationStatusBadge status={q.status} /></TableCell>
                  <TableCell className="text-right">
                    {admin && (
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        {otherCustomers.length > 0 && <TransferQuotation quotationId={q.id} customers={otherCustomers} />}
                        <QuotationRowActions customerId={customer.id} quotationId={q.id} />
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {quotes.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">No quotations yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Inquiry history */}
      <Card>
        <CardHeader><CardTitle>Inquiry history</CardTitle></CardHeader>
        <CardContent className="pt-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Project</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Salesperson</TableHead>
                <TableHead>Items</TableHead>
                <TableHead>Quotes</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
                {admin && <TableHead className="text-right">Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {customer.inquiries.map((inq) => (
                <TableRow key={inq.id}>
                  <TableCell>
                    <Link href={`/inquiries/${inq.id}`} className="font-medium hover:underline">
                      {inq.projectName?.trim() ? inq.projectName : "(no project name)"}
                    </Link>
                  </TableCell>
                  <TableCell>{inq.source}</TableCell>
                  <TableCell>{inq.createdBy.name}</TableCell>
                  <TableCell>{inq._count.items}</TableCell>
                  <TableCell>{inq._count.quotations}</TableCell>
                  <TableCell>{formatDate(inq.createdAt)}</TableCell>
                  <TableCell><InquiryStatusBadge status={inq.status} /></TableCell>
                  {admin && (
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-1">
                        <Button asChild variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground">
                          <Link href={`/inquiries/${inq.id}`}>
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </Link>
                        </Button>
                        <DeleteInquiry inquiryId={inq.id} hasQuotes={inq._count.quotations > 0} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {customer.inquiries.length === 0 && (
                <TableRow>
                  <TableCell colSpan={admin ? 8 : 7} className="text-center text-muted-foreground">No inquiries yet.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Automatic follow-up opt-out for this client */}
      <FollowUpOptOut
        customerId={customer.id}
        optOut={accountData?.optOutFollowUp === true}
        onSave={setFollowUpOptOut}
      />

      {/* Email-marketing list membership */}
      <MarketingListToggle
        customerId={customer.id}
        onList={accountData?.marketingList === true}
        onSave={setMarketingList}
      />

      {/* Conversation history (follow-ups) — one box per quotation */}
      <ConversationPanel
        customerId={customer.id}
        boxes={conversationBoxes}
        defaultContact={customer.contactName ?? ""}
        currentUserId={viewer?.id ?? null}
        isAdmin={isAdmin(viewer)}
      />
    </div>
  );
}
