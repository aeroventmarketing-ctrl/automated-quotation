"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { z } from "zod";
import { createClient as createSbClient } from "@supabase/supabase-js";
import { prisma } from "@/lib/db";
import { getCurrentUser, isAdmin } from "@/lib/auth";
import { makeUnlockToken, RFQ_UNLOCK_COOKIE, RFQ_UNLOCK_TTL_MS } from "@/lib/rfq-unlock";
import { findContactOwner } from "@/lib/client-ownership";
import { setInquiryDocs } from "@/lib/inquiry-docs-store";
import { isCurrentAccountOwner } from "@/lib/account";
import { sendThankYou } from "@/lib/thank-you";
import type { InquirySource } from "@prisma/client";

const inquiryDocSchema = z.object({ path: z.string(), name: z.string(), uploadedAt: z.string() });

/** Save the pre-quotation documents (Inquiry Form, RFQ/BOQ) attached to an inquiry. */
export async function saveInquiryDocs(inquiryId: string, docs: Record<string, z.infer<typeof inquiryDocSchema>[]>): Promise<void> {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const inq = await prisma.inquiry.findUnique({ where: { id: inquiryId }, select: { createdById: true, customerId: true } });
  if (!inq) throw new Error("Inquiry not found");
  // The inquiry's creator, the client's current sales in-charge (an account
  // transferred to them — the owner's PGA Green, Desiree → Flor Gil), or an admin.
  if (inq.createdById !== user.id && !isAdmin(user) && !(await isCurrentAccountOwner(inq.customerId, user.id))) {
    throw new Error("Only the inquiry's owner, the client's sales in-charge or an admin can attach documents.");
  }
  const clean = z.record(z.array(inquiryDocSchema)).parse(docs);
  await setInquiryDocs(inquiryId, clean);
  revalidatePath(`/inquiries/${inquiryId}`);
}

function formatOwnerDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

const itemSchema = z.object({
  rawText: z.string().min(1),
  qty: z.number().int().positive().default(1),
  parsedJson: z.record(z.unknown()).default({}),
});

const createSchema = z.object({
  // Existing customer OR new customer fields.
  customerId: z.string().optional(),
  company: z.string().optional(),
  contactName: z.string().optional(),
  email: z.string().optional(),
  phone: z.string().optional(),
  source: z.enum(["EMAIL", "PHONE", "WALK_IN", "PHOTO", "OTHER"]).default("OTHER"),
  projectName: z.string().optional(),
  notes: z.string().optional(),
  // Line items are optional at creation — they can be added later in the
  // inquiry workspace (e.g. via the RFQ AI import).
  items: z.array(itemSchema).default([]),
});

export async function createInquiry(input: z.infer<typeof createSchema>) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const data = createSchema.parse(input);

  // First-contact authority: a client is identified by the company name plus at
  // least one of (contact person, number, email). Whoever made first contact
  // owns the right to assist them.
  const contactDetails = data.customerId
    ? await prisma.customer.findUnique({
        where: { id: data.customerId },
        select: { company: true, contactName: true, phone: true, email: true },
      })
    : { company: data.company, contactName: data.contactName, phone: data.phone, email: data.email };
  const owner = contactDetails ? await findContactOwner(contactDetails) : null;

  // Block a different salesperson from logging an inquiry against a matching
  // client. Admins are exempt (they arbitrate disputes).
  if (owner && owner.ownerId !== user.id && !isAdmin(user)) {
    throw new Error(
      `${owner.contactName} at ${owner.company} is already handled by ${owner.ownerName}, who made first contact on ${formatOwnerDate(owner.at)}. Only ${owner.ownerName} or an admin can log inquiries for this contact.`,
    );
  }

  let customerId = data.customerId;
  if (!customerId) {
    if (!data.company?.trim()) throw new Error("Customer company is required");
    if (!data.contactName?.trim()) throw new Error("Contact name is required");
    if (!data.email?.trim() && !data.phone?.trim())
      throw new Error("A contact number or an email address is required");
    if (owner) {
      // The typed company + contact already exists — attach this inquiry to the
      // existing customer instead of creating a duplicate record.
      customerId = owner.customerId;
    } else {
      const customer = await prisma.customer.create({
        data: {
          company: data.company,
          contactName: data.contactName,
          email: data.email,
          phone: data.phone,
        },
      });
      customerId = customer.id;
    }
  }

  const inquiry = await prisma.inquiry.create({
    data: {
      customerId,
      source: data.source as InquirySource,
      status: "DRAFTING",
      createdById: user.id,
      projectName: data.projectName?.trim() || null,
      notes: data.notes,
      items: {
        create: data.items.map((it) => ({
          rawText: it.rawText,
          qty: it.qty,
          parsedJson: it.parsedJson as object,
          status: "PENDING",
        })),
      },
    },
  });

  revalidatePath("/inquiries");
  revalidatePath("/dashboard");
  redirect(`/inquiries/${inquiry.id}`);
}

/**
 * Unlock the RFQ AI import: an admin enters their email + login password (the
 * one set in the Users tab / Supabase Auth). Anyone signed in may present these
 * credentials, but the email must belong to an ADMIN and the password must be
 * correct. On success a short-lived signed cookie is set so the (possibly
 * non-admin) operator can then use the panel. Verification runs on a stateless
 * client so the current session is never disturbed.
 */
export async function verifyAdminPassword(email: string, password: string): Promise<{ ok: true } | { error: string }> {
  const viewer = await getCurrentUser();
  if (!viewer) return { error: "Not signed in." };
  const em = (email ?? "").trim().toLowerCase();
  if (!em || !password || !password.trim()) return { error: "Enter the admin email and password." };

  const admin = await prisma.user.findUnique({ where: { email: em } });
  if (!admin || !isAdmin(admin)) return { error: "That email isn't an admin account." };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return { error: "Auth isn't configured on the server." };
  const sb = createSbClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await sb.auth.signInWithPassword({ email: em, password });
  if (error) return { error: "Incorrect admin password." };

  (await cookies()).set(RFQ_UNLOCK_COOKIE, makeUnlockToken(), {
    httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: Math.floor(RFQ_UNLOCK_TTL_MS / 1000),
  });
  return { ok: true };
}

export async function addInquiryItems(
  inquiryId: string,
  items: z.infer<typeof itemSchema>[],
) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const parsed = z.array(itemSchema).parse(items);

  await prisma.inquiryItem.createMany({
    data: parsed.map((it) => ({
      inquiryId,
      rawText: it.rawText,
      qty: it.qty,
      parsedJson: it.parsedJson as object,
      status: "PENDING",
    })),
  });
  revalidatePath(`/inquiries/${inquiryId}`);
}

export async function updateInquiryItem(
  itemId: string,
  patch: { rawText?: string; qty?: number; parsedJson?: Record<string, unknown>; status?: string },
) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const item = await prisma.inquiryItem.update({
    where: { id: itemId },
    data: {
      rawText: patch.rawText,
      qty: patch.qty,
      parsedJson: patch.parsedJson as object | undefined,
      status: patch.status as never,
    },
  });
  revalidatePath(`/inquiries/${item.inquiryId}`);
}

export async function deleteInquiryItem(itemId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const item = await prisma.inquiryItem.delete({ where: { id: itemId } });
  revalidatePath(`/inquiries/${item.inquiryId}`);
}

export async function setInquiryStatus(inquiryId: string, status: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await prisma.inquiry.update({ where: { id: inquiryId }, data: { status: status as never } });
  revalidatePath(`/inquiries/${inquiryId}`);
  revalidatePath("/dashboard");
}

/**
 * Mark an inquiry LOST (the quotation didn't push through) and send the one-shot
 * "lost" thank-you (best-effort; idempotent; never blocks). Won is set through the
 * sale flow instead — this is the counterpart for the loss.
 */
export async function markInquiryLost(inquiryId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await prisma.inquiry.update({ where: { id: inquiryId }, data: { status: "LOST" } });
  await sendThankYou(inquiryId, "lost");
  revalidatePath(`/inquiries/${inquiryId}`);
  revalidatePath("/dashboard");
}

/** Reopen a Lost inquiry back to SENT (does not un-send a thank-you already sent). */
export async function reopenInquiry(inquiryId: string) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  await prisma.inquiry.update({ where: { id: inquiryId }, data: { status: "SENT" } });
  revalidatePath(`/inquiries/${inquiryId}`);
  revalidatePath("/dashboard");
}

/** Admin-only: delete an inquiry and everything under it (quotations, items, attachments). */
export async function deleteInquiry(inquiryId: string) {
  const user = await getCurrentUser();
  if (!isAdmin(user)) throw new Error("Admin access required");
  // Quotation→Inquiry is Restrict, so remove quotations first (their items
  // cascade); the inquiry delete then cascades its items and attachments.
  await prisma.$transaction([
    prisma.quotation.deleteMany({ where: { inquiryId } }),
    prisma.inquiry.delete({ where: { id: inquiryId } }),
  ]);
  revalidatePath("/dashboard");
  revalidatePath("/inquiries");
}
