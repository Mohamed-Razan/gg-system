"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireAuth, verifyAdminPassword } from "@/lib/auth";

export type FormState = { error?: string; ok?: boolean } | undefined;

const money = z.coerce.number().min(0, "Must be 0 or more").finite();
const posInt = z.coerce.number().int("Must be a whole number").min(1, "Must be at least 1");
const posNum = z.coerce.number().positive("Must be greater than 0").finite();

function firstError(e: z.ZodError): string {
  const i = e.issues[0];
  return `${i.path.join(".") || "input"}: ${i.message}`;
}

/** Every delete asks for the admin password. Returns an error state when it is missing or wrong. */
async function deleteDenied(fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (!(await verifyAdminPassword(password))) return { error: "Incorrect admin password" };
  return undefined;
}

function refresh(id: string) {
  revalidatePath("/");
  revalidatePath("/chocolates");
  revalidatePath("/textiles");
  revalidatePath(`/investments/${id}`);
  revalidatePath(`/textiles/${id}`);
}

type Kind = "CHOCOLATE" | "TEXTILE";
const basePath = (kind: Kind) => (kind === "TEXTILE" ? "/textiles" : "/investments");
const dashboardPath = (kind: Kind) => (kind === "TEXTILE" ? "/textiles" : "/chocolates");

/** Auto-close when all stock is sold; reopen if stock returns (unless closed manually). */
async function syncStatus(investmentId: string) {
  const inv = await db.investment.findUnique({
    where: { id: investmentId },
    include: { items: true, sales: { include: { lines: true } } },
  });
  if (!inv) return;
  const sold = new Map<string, number>();
  for (const s of inv.sales) for (const l of s.lines) sold.set(l.itemId, (sold.get(l.itemId) ?? 0) + l.quantity);
  const soldOut = inv.items.length > 0 && inv.items.every((i) => i.quantity - (sold.get(i.id) ?? 0) <= 0);

  if (soldOut && inv.status === "OPEN") {
    await db.investment.update({ where: { id: inv.id }, data: { status: "CLOSED", closedAt: new Date() } });
  } else if (!soldOut && inv.status === "CLOSED" && !inv.manualClosed) {
    await db.investment.update({ where: { id: inv.id }, data: { status: "OPEN", closedAt: null } });
  }
}

// ---------- Investment ----------

const investmentSchema = z.object({
  code: z.string().trim().min(1, "Code is required").max(40),
  investorName: z.string().trim().min(1, "Investor name is required").max(120),
  description: z.string().trim().max(1000).default(""),
});

export async function createInvestment(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = investmentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const code = parsed.data.code.toUpperCase();
  if (await db.investment.findUnique({ where: { code } })) return { error: `Code ${code} already exists` };
  const inv = await db.investment.create({ data: { ...parsed.data, code } });
  revalidatePath("/chocolates");
  redirect(`/investments/${inv.id}`);
}

const updateSchema = investmentSchema.extend({
  purchaseCost: money,
  clearanceCost: money,
});

export async function updateInvestment(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = updateSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const code = parsed.data.code.toUpperCase();
  const clash = await db.investment.findUnique({ where: { code } });
  if (clash && clash.id !== id) return { error: `Code ${code} already exists` };
  await db.investment.update({ where: { id }, data: { ...parsed.data, code } });
  refresh(id);
  return { ok: true };
}

export async function deleteInvestment(id: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  const existing = await db.investment.findUnique({ where: { id }, select: { kind: true } });
  // Sales must go first: sale lines reference items (onDelete: Restrict), which would block the cascade.
  await db.$transaction([
    db.sale.deleteMany({ where: { investmentId: id } }),
    db.investment.delete({ where: { id } }),
  ]);
  refresh(id);
  redirect(dashboardPath(existing?.kind ?? "CHOCOLATE"));
}

export async function closeInvestment(id: string) {
  await requireAuth();
  await db.investment.update({
    where: { id },
    data: { status: "CLOSED", manualClosed: true, closedAt: new Date() },
  });
  refresh(id);
}

export async function reopenInvestment(id: string) {
  await requireAuth();
  await db.investment.update({
    where: { id },
    data: { status: "OPEN", manualClosed: false, closedAt: null },
  });
  await syncStatus(id);
  refresh(id);
}

// ---------- Items ----------

const itemSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  quantity: posInt,
  unitPrice: money,
  unitWeight: posNum,
});

export async function addItem(investmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = itemSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.item.create({ data: { ...parsed.data, investmentId } });
  await syncStatus(investmentId);
  refresh(investmentId);
  return { ok: true };
}

export async function updateItem(investmentId: string, itemId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = itemSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const sold = await db.saleLine.aggregate({ where: { itemId }, _sum: { quantity: true } });
  const soldQty = sold._sum.quantity ?? 0;
  if (parsed.data.quantity < soldQty) return { error: `Quantity cannot be below already sold (${soldQty})` };
  await db.item.update({ where: { id: itemId }, data: parsed.data });
  await syncStatus(investmentId);
  refresh(investmentId);
  return { ok: true };
}

export async function deleteItem(investmentId: string, itemId: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  const used = await db.saleLine.count({ where: { itemId } });
  if (used > 0) return { error: "This chocolate has sales and cannot be deleted. Delete those sales first." };
  await db.item.delete({ where: { id: itemId } });
  refresh(investmentId);
  return { ok: true };
}

// ---------- Costs ----------

const costSchema = z.object({
  type: z.enum(["TRANSPORTATION", "PROMOTION", "OTHER"]),
  description: z.string().trim().max(200).default(""),
  amount: z.coerce.number().positive("Amount must be greater than 0").finite(),
});

export async function addCost(investmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = costSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  await db.cost.create({ data: { ...parsed.data, investmentId } });
  refresh(investmentId);
  return { ok: true };
}

export async function deleteCost(investmentId: string, costId: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  await db.cost.delete({ where: { id: costId } });
  refresh(investmentId);
  return { ok: true };
}

// ---------- Sales ----------

export type SaleTypeInput = "CASH" | "CREDIT" | "PARTIAL_CREDIT";

export type SaleInput = {
  buyerName: string;
  date: string;
  saleType: SaleTypeInput;
  /** Amount received at the time of sale (only used for PARTIAL_CREDIT) */
  paidAmount: number;
  lines: { itemId: string; quantity: number; unitPrice: number }[];
};

const saleSchemaFor = (noun: string) => z.object({
  buyerName: z.string().trim().min(1, "Buyer name is required").max(120),
  date: z.string().min(1, "Date is required"),
  saleType: z.enum(["CASH", "CREDIT", "PARTIAL_CREDIT"]),
  paidAmount: z.coerce.number().min(0).finite().default(0),
  lines: z
    .array(z.object({ itemId: z.string().min(1, `Select a ${noun}`), quantity: posInt, unitPrice: money }))
    .min(1, `Add at least one ${noun}`),
});

export async function addSale(investmentId: string, input: SaleInput): Promise<FormState> {
  await requireAuth();
  const inv = await db.investment.findUnique({
    where: { id: investmentId },
    include: { items: true, sales: { include: { lines: true } } },
  });
  if (!inv) return { error: "Investment not found" };
  const noun = inv.kind === "TEXTILE" ? "item" : "chocolate";
  const parsed = saleSchemaFor(noun).safeParse(input);
  if (!parsed.success) return { error: firstError(parsed.error) };
  if (inv.status === "CLOSED") return { error: "This investment is closed" };

  // Validate requested quantities against remaining stock (summing duplicate items).
  const requested = new Map<string, number>();
  for (const l of parsed.data.lines) requested.set(l.itemId, (requested.get(l.itemId) ?? 0) + l.quantity);
  const sold = new Map<string, number>();
  for (const s of inv.sales) for (const l of s.lines) sold.set(l.itemId, (sold.get(l.itemId) ?? 0) + l.quantity);
  for (const [itemId, qty] of requested) {
    const item = inv.items.find((i) => i.id === itemId);
    if (!item) return { error: `Selected ${noun} does not belong to this investment` };
    const remaining = item.quantity - (sold.get(itemId) ?? 0);
    if (qty > remaining) return { error: `Only ${remaining} ${item.name} left in stock` };
  }

  const total = parsed.data.lines.reduce((t, l) => t + l.quantity * l.unitPrice, 0);
  const saleDate = new Date(parsed.data.date);
  let initialPayment = 0;
  if (parsed.data.saleType === "CASH") {
    initialPayment = total;
  } else if (parsed.data.saleType === "PARTIAL_CREDIT") {
    initialPayment = parsed.data.paidAmount;
    if (!(initialPayment > 0)) return { error: "Enter the amount received for a partial credit sale" };
    if (initialPayment >= total) return { error: "Amount received must be less than the sale total (use Cash instead)" };
  }

  await db.sale.create({
    data: {
      investmentId,
      buyerName: parsed.data.buyerName,
      type: parsed.data.saleType,
      date: saleDate,
      lines: { create: parsed.data.lines },
      ...(initialPayment > 0
        ? {
            payments: {
              create: {
                amount: initialPayment,
                date: saleDate,
                note: parsed.data.saleType === "CASH" ? "Cash sale" : "Paid at sale",
              },
            },
          }
        : {}),
    },
  });
  await syncStatus(investmentId);
  refresh(investmentId);
  redirect(`${basePath(inv.kind)}/${investmentId}`);
}

export async function deleteSale(investmentId: string, saleId: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  await db.sale.delete({ where: { id: saleId } });
  await syncStatus(investmentId);
  refresh(investmentId);
  return { ok: true };
}

// ---------- Sale payments (cash received for credit sales) ----------

const paymentSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0").finite(),
  date: z.string().min(1, "Date is required"),
  note: z.string().trim().max(200).default(""),
});

export async function addSalePayment(investmentId: string, saleId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = paymentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const sale = await db.sale.findFirst({
    where: { id: saleId, investmentId },
    include: { lines: true, payments: true },
  });
  if (!sale) return { error: "Sale not found" };
  const total = sale.lines.reduce((t, l) => t + l.quantity * l.unitPrice, 0);
  const paid = sale.payments.reduce((t, p) => t + p.amount, 0);
  const balance = total - paid;
  if (parsed.data.amount > balance + 0.005) {
    return { error: `Amount exceeds the balance due (${balance.toLocaleString("en-US", { minimumFractionDigits: 2 })})` };
  }
  await db.salePayment.create({
    data: { saleId, amount: parsed.data.amount, date: new Date(parsed.data.date), note: parsed.data.note },
  });
  refresh(investmentId);
  return { ok: true };
}

export async function deleteSalePayment(investmentId: string, paymentId: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  await db.salePayment.delete({ where: { id: paymentId } });
  refresh(investmentId);
  return { ok: true };
}

// ---------- Cash in / cash out ----------

const cashSchema = z.object({
  direction: z.enum(["IN", "OUT"]),
  // IN: INVESTOR | SALES   OUT: INVESTOR | COST   (INVESTOR adjusts the investment amount)
  category: z.enum(["INVESTOR", "SALES", "COST"]),
  amount: z.coerce.number().positive("Amount must be greater than 0").finite(),
  date: z.string().min(1, "Date is required"),
  description: z.string().trim().max(200).default(""),
});

export async function addCashEntry(investmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = cashSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const { direction, category } = parsed.data;
  if ((direction === "IN" && category === "COST") || (direction === "OUT" && category === "SALES")) {
    return { error: direction === "IN" ? "Cash in must be from investor or sales" : "Cash out must be to investor or cost" };
  }
  await db.cashEntry.create({
    data: {
      investmentId,
      direction,
      purpose: category,
      amount: parsed.data.amount,
      date: new Date(parsed.data.date),
      description: parsed.data.description,
    },
  });
  refresh(investmentId);
  return { ok: true };
}

export async function deleteCashEntry(investmentId: string, id: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  await db.cashEntry.delete({ where: { id } });
  refresh(investmentId);
  return { ok: true };
}

// ---------- Textiles ----------
// Textile investments reuse the same tables (kind = TEXTILE) but have their own forms:
// an investor code, item codes, and clearance cost per piece (the total clearance is calculated).

const textileInvestmentSchema = investmentSchema.extend({
  investorCode: z.string().trim().min(1, "Investor code is required").max(40),
});

export async function createTextileInvestment(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = textileInvestmentSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const code = parsed.data.code.toUpperCase();
  if (await db.investment.findUnique({ where: { code } })) return { error: `Code ${code} already exists` };
  const inv = await db.investment.create({
    data: { ...parsed.data, code, investorCode: parsed.data.investorCode.toUpperCase(), kind: "TEXTILE" },
  });
  revalidatePath("/textiles");
  redirect(`/textiles/${inv.id}`);
}

const updateTextileSchema = textileInvestmentSchema.extend({ purchaseCost: money });

export async function updateTextileInvestment(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = updateTextileSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const code = parsed.data.code.toUpperCase();
  const clash = await db.investment.findUnique({ where: { code } });
  if (clash && clash.id !== id) return { error: `Code ${code} already exists` };
  const investorCode = parsed.data.investorCode.toUpperCase();
  const before = await db.investment.findUnique({ where: { id }, select: { investorCode: true, items: true } });
  await db.$transaction([
    db.investment.update({ where: { id }, data: { ...parsed.data, code, investorCode } }),
    // Item codes carry the investor code as a prefix, so re-prefix them when it changes.
    ...(before && before.investorCode !== investorCode
      ? before.items
          .filter((i) => i.code.startsWith(before.investorCode))
          .map((i) => db.item.update({ where: { id: i.id }, data: { code: investorCode + i.code.slice(before.investorCode.length) } }))
      : []),
  ]);
  refresh(id);
  return { ok: true };
}

const textileItemSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  quantity: posInt,
  unitPrice: money,
  clearancePerPiece: money,
});

/** Item codes are generated: investor code + 2-digit sequence per investment (RZ1 → RZ101, RZ102 … RZ199). */
async function nextItemCode(investmentId: string): Promise<string | null> {
  const inv = await db.investment.findUnique({
    where: { id: investmentId },
    select: { investorCode: true, items: { select: { code: true } } },
  });
  if (!inv) return null;
  const prefix = inv.investorCode;
  let max = 0;
  for (const i of inv.items) {
    if (i.code.startsWith(prefix) && /^\d{2}$/.test(i.code.slice(prefix.length))) {
      max = Math.max(max, Number(i.code.slice(prefix.length)));
    }
  }
  return max >= 99 ? null : `${prefix}${String(max + 1).padStart(2, "0")}`;
}

export async function addTextileItem(investmentId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = textileItemSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const code = await nextItemCode(investmentId);
  if (!code) return { error: "No more item codes available (maximum 99 items per investment)" };
  await db.item.create({ data: { ...parsed.data, code, unitWeight: 0, investmentId } });
  await syncStatus(investmentId);
  refresh(investmentId);
  return { ok: true };
}

export async function updateTextileItem(investmentId: string, itemId: string, _p: FormState, fd: FormData): Promise<FormState> {
  await requireAuth();
  const parsed = textileItemSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const sold = await db.saleLine.aggregate({ where: { itemId }, _sum: { quantity: true } });
  const soldQty = sold._sum.quantity ?? 0;
  if (parsed.data.quantity < soldQty) return { error: `Quantity cannot be below already sold (${soldQty})` };
  await db.item.update({ where: { id: itemId }, data: parsed.data });
  await syncStatus(investmentId);
  refresh(investmentId);
  return { ok: true };
}

export async function deleteTextileItem(investmentId: string, itemId: string, fd: FormData): Promise<FormState> {
  await requireAuth();
  const denied = await deleteDenied(fd);
  if (denied) return denied;
  const used = await db.saleLine.count({ where: { itemId } });
  if (used > 0) return { error: "This item has sales and cannot be deleted. Delete those sales first." };
  await db.item.delete({ where: { id: itemId } });
  refresh(investmentId);
  return { ok: true };
}
