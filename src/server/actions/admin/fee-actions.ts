"use server";

import { randomInt } from "node:crypto";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { fromDateInputValue } from "@/lib/i18n/format";
import { ActionError, adminAction, idSchema } from "@/server/action";
import { audit } from "@/server/audit";
import { db } from "@/server/db";
import { dateInput, decimalField, requiredDate, text } from "@/validation/admin/common";

const P = "fees.manage" as const;

const categorySchema = z
  .object({
    id: z.string().optional(),
    code: z.string().trim().min(1).max(30).transform((v) => v.toUpperCase()),
    nameBn: text(120),
    nameEn: text(120),
    descriptionBn: text(300),
    descriptionEn: text(300),
    defaultAmount: decimalField(0, 10_000_000),
    frequency: z.enum(["ONE_TIME", "MONTHLY", "ANNUAL", "PER_EXAM"]),
    isActive: z.boolean(),
    sortOrder: z.union([z.number(), z.string()]).transform((v) => Number(v) || 0),
  })
  .refine((v) => v.nameBn.trim() || v.nameEn.trim(), { path: ["nameBn"], message: "Enter a name" });

export const saveFeeCategory = adminAction({
  permission: P,
  schema: categorySchema,
  handler: async ({ id, ...data }, { user }) => {
    const c = id ? await db.feeCategory.update({ where: { id }, data }) : await db.feeCategory.create({ data });
    await audit({ actor: user, action: id ? "fee.category.update" : "fee.category.create", entityType: "FeeCategory", entityId: c.id, summary: `Saved fee category ${c.code}` });
  },
});

/** Recompute a due's status from its verified (non-voided) payments. */
async function refreshStatus(tx: Prisma.TransactionClient, feeRecordId: string) {
  const r = await tx.feeRecord.findUniqueOrThrow({ where: { id: feeRecordId }, include: { payments: { where: { voidedAt: null } } } });
  if (r.status === "WAIVED" || r.status === "CANCELLED") return r;
  const paid = r.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
  const payable = r.amount.toNumber() - r.discount.toNumber();
  const status = paid <= 0 ? "UNPAID" : paid + 0.001 >= payable ? "PAID" : "PARTIAL";
  return tx.feeRecord.update({ where: { id: feeRecordId }, data: { status } });
}

export const generateDues = adminAction({
  permission: P,
  schema: z.object({
    categoryId: z.string().min(1),
    academicYearId: z.string().min(1),
    classId: z.string().min(1),
    sectionId: z.string().default(""),
    periodLabel: z.string().trim().min(1, "Enter the period, e.g. January 2027").max(60),
    amount: decimalField(0, 10_000_000),
    dueDate: dateInput,
  }),
  handler: async ({ categoryId, academicYearId, classId, sectionId, periodLabel, amount, dueDate }, { user }) => {
    const enrollments = await db.enrollment.findMany({ where: { academicYearId, classId, ...(sectionId ? { sectionId } : {}), status: "ACTIVE", student: { deletedAt: null, status: "ACTIVE" } }, select: { id: true, studentId: true } });
    if (!enrollments.length) throw new ActionError("No active students found for this class.");
    const result = await db.feeRecord.createMany({
      data: enrollments.map((e) => ({ studentId: e.studentId, enrollmentId: e.id, categoryId, academicYearId, periodLabel, amount, dueDate: dueDate ? fromDateInputValue(dueDate) : null, createdById: user.id })),
      skipDuplicates: true,
    });
    await audit({ actor: user, action: "fee.dues.generate", entityType: "FeeCategory", entityId: categoryId, summary: `Created ${result.count} due(s) for ${periodLabel} (${enrollments.length - result.count} already existed)` });
    return { created: result.count, skipped: enrollments.length - result.count };
  },
});

function receiptNumber(paidOn: string) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return `RCT-${paidOn.replace(/-/g, "")}-${Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join("")}`;
}

export const recordPayment = adminAction({
  permission: P,
  schema: z.object({
    feeRecordId: z.string().min(1),
    amount: decimalField(0.01, 10_000_000),
    paidOn: requiredDate,
    method: z.enum(["CASH", "BANK", "MOBILE_BANKING", "CHEQUE", "OTHER"]),
    reference: text(100),
    note: text(300),
  }),
  handler: async ({ feeRecordId, amount, paidOn, method, reference, note }, { user }) => {
    if (method !== "CASH" && !reference.trim()) throw new ActionError("Enter the transaction or cheque reference for non-cash payments.", { reference: "Required" });
    const payment = await db.$transaction(async (tx) => {
      const r = await tx.feeRecord.findUnique({ where: { id: feeRecordId }, include: { payments: { where: { voidedAt: null } } } });
      if (!r) throw new ActionError("Due not found.");
      if (r.status === "CANCELLED" || r.status === "WAIVED") throw new ActionError("This due is cancelled or waived.");
      const remaining = r.amount.toNumber() - r.discount.toNumber() - r.payments.reduce((s, p) => s + p.amount.toNumber(), 0);
      if (amount > remaining + 0.001) throw new ActionError(`The amount exceeds the outstanding balance (৳${remaining.toFixed(2)}).`, { amount: "Too much" });
      let receiptNo = receiptNumber(paidOn);
      while (await tx.feePayment.findUnique({ where: { receiptNo } })) receiptNo = receiptNumber(paidOn);
      const p = await tx.feePayment.create({ data: { feeRecordId, amount, paidOn: fromDateInputValue(paidOn)!, method, reference, note, receiptNo, receivedById: user.id } });
      await refreshStatus(tx, feeRecordId);
      return p;
    });
    await audit({ actor: user, action: "fee.payment.record", entityType: "FeePayment", entityId: payment.id, summary: `Recorded payment ${payment.receiptNo} of ৳${amount.toFixed(2)} (${method.toLowerCase()})` });
    return { id: payment.id };
  },
});

export const voidPayment = adminAction({
  permission: P,
  schema: z.object({ id: z.string().min(1), voidReason: z.string().trim().min(3, "Give a reason").max(300) }),
  handler: async ({ id, voidReason }, { user }) => {
    const p = await db.$transaction(async (tx) => {
      const existing = await tx.feePayment.findUnique({ where: { id } });
      if (!existing || existing.voidedAt) throw new ActionError("Payment not found or already voided.");
      const updated = await tx.feePayment.update({ where: { id }, data: { voidedAt: new Date(), voidedById: user.id, voidReason } });
      await refreshStatus(tx, existing.feeRecordId);
      return updated;
    });
    await audit({ actor: user, action: "fee.payment.void", entityType: "FeePayment", entityId: id, summary: `Voided receipt ${p.receiptNo}: ${voidReason}` });
  },
});

export const updateDue = adminAction({
  permission: P,
  schema: z.object({ id: z.string().min(1), amount: decimalField(0, 10_000_000), discount: decimalField(0, 10_000_000), dueDate: dateInput, note: text(300), state: z.enum(["OPEN", "WAIVED", "CANCELLED"]) }),
  handler: async ({ id, amount, discount, dueDate, note, state }, { user }) => {
    if (discount > amount) throw new ActionError("Discount cannot exceed the amount.", { discount: "Too large" });
    await db.$transaction(async (tx) => {
      await tx.feeRecord.update({ where: { id }, data: { amount, discount, note, dueDate: dueDate ? fromDateInputValue(dueDate) : null, status: state === "OPEN" ? "UNPAID" : state } });
      if (state === "OPEN") await refreshStatus(tx, id);
    });
    await audit({ actor: user, action: "fee.due.update", entityType: "FeeRecord", entityId: id, summary: `Updated due (${state.toLowerCase()}, amount ৳${amount}, discount ৳${discount})` });
  },
});

export const deleteDue = adminAction({
  permission: P,
  schema: idSchema,
  handler: async ({ id }, { user }) => {
    const n = await db.feePayment.count({ where: { feeRecordId: id } });
    if (n) throw new ActionError("This due has payment records. Cancel it instead.");
    await db.feeRecord.delete({ where: { id } });
    await audit({ actor: user, action: "fee.due.delete", entityType: "FeeRecord", entityId: id, summary: "Deleted an unpaid due" });
  },
});
