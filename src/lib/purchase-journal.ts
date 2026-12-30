import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/calculations";
import {
  ensureStarterChartOfAccounts,
  formatJournalEntryNumber,
  readAccountingSettings,
  type AccountRoutingRule,
} from "@/lib/accounting";
import { createWithAutoCodeRetry } from "@/lib/code-generator";
import { syncAllSuppliersAndPayableAccounts } from "@/lib/supplier-ledger-sync";

export interface PurchaseJournalLinks {
  invoices: Record<string, string>;
  payments: Record<string, string>;
  paymentTreasuries: Record<string, string>;
  paymentPaidFromAccounts?: Record<string, string>;
  backfilledV1?: boolean;
}

export interface JournalSummary {
  id: string;
  entryNumber: string;
  status: string;
}

const ACTIVE_INVOICE_POST_STATUSES = new Set(["RECEIVED", "PARTIAL", "PAID"]);

function readAccountingRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export function readPurchaseJournalLinks(raw: unknown): PurchaseJournalLinks {
  const root = readAccountingRoot(raw);
  const rawLinks = readAccountingRoot(root.purchaseJournalLinks);

  const normalizeMap = (val: unknown): Record<string, string> => {
    if (!val || typeof val !== "object" || Array.isArray(val)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (k && typeof v === "string" && v.trim()) {
        out[k] = v.trim();
      }
    }
    return out;
  };

  return {
    invoices: normalizeMap(rawLinks.invoices),
    payments: normalizeMap(rawLinks.payments),
    paymentTreasuries: normalizeMap(rawLinks.paymentTreasuries),
    paymentPaidFromAccounts: normalizeMap(rawLinks.paymentPaidFromAccounts),
    backfilledV1: rawLinks.backfilledV1 === true,
  };
}

async function savePurchaseJournalLinks(
  workspaceId: string,
  links: PurchaseJournalLinks,
  nextJournalSeq?: number
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const root = readAccountingRoot(ws?.accountingSettings);
  const settings = readAccountingSettings(ws?.accountingSettings);
  const updated: Record<string, unknown> = {
    ...root,
    purchaseJournalLinks: links,
  };
  if (typeof nextJournalSeq === "number" && nextJournalSeq > settings.journalConfig.nextNumber) {
    updated.journalConfig = {
      ...settings.journalConfig,
      nextNumber: nextJournalSeq,
    };
  }
  await prisma.workspace.update({
    where: { id: workspaceId },
    data: { accountingSettings: updated as unknown as object },
  });
}

async function generateNextJournalEntryNumber(
  workspaceId: string,
  prefix: string,
  minNumber: number,
  padding: number
): Promise<{ entryNumber: string; nextSeq: number }> {
  const existing = await prisma.journalEntry.findMany({
    where: { workspaceId, entryNumber: { startsWith: prefix } },
    select: { entryNumber: true },
  });
  const used = new Set(existing.map((e) => e.entryNumber));
  let maxNum = Math.max(0, minNumber - 1);
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`^${escaped}(\\d+)$`);
  for (const row of existing) {
    const m = row.entryNumber.match(pattern);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let seq = Math.max(minNumber, maxNum + 1);
  let candidate = formatJournalEntryNumber(prefix, seq, padding);
  while (used.has(candidate)) {
    seq += 1;
    candidate = formatJournalEntryNumber(prefix, seq, padding);
  }
  return { entryNumber: candidate, nextSeq: seq + 1 };
}

type AccountLite = {
  id: string;
  code: string;
  name: string;
  accountType: string;
  parentCode: string | null;
  isGroup: boolean;
};

function unwrapLeafAccount(
  candidate: AccountLite | undefined,
  byParent: Map<string, AccountLite[]>
): AccountLite | undefined {
  if (!candidate) return undefined;
  if (!candidate.isGroup) return candidate;
  const queue = [...(byParent.get(candidate.code) ?? [])];
  const visited = new Set<string>([candidate.code]);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur.code)) continue;
    visited.add(cur.code);
    if (!cur.isGroup) return cur;
    for (const child of byParent.get(cur.code) ?? []) {
      queue.push(child);
    }
  }
  return undefined;
}

async function resolvePurchaseAccounts(
  workspaceId: string,
  supplierId: string,
  preferredTreasuryId?: string | null,
  paymentMethod?: string
) {
  await ensureStarterChartOfAccounts(workspaceId);
  const supplierAccCodes = await syncAllSuppliersAndPayableAccounts(workspaceId);

  const [ws, accounts, treasury] = await Promise.all([
    prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { accountingSettings: true },
    }),
    prisma.chartAccount.findMany({
      where: { workspaceId, isActive: true },
      orderBy: [{ code: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        accountType: true,
        parentCode: true,
        isGroup: true,
      },
    }),
    preferredTreasuryId
      ? prisma.treasuryAccount.findFirst({
          where: { id: preferredTreasuryId, workspaceId },
          select: { id: true, name: true, type: true, chartAccountId: true },
        })
      : Promise.resolve(null),
  ]);

  const byId = new Map(accounts.map((a) => [a.id, a]));
  const byCode = new Map(accounts.map((a) => [a.code, a]));
  const byParent = new Map<string, AccountLite[]>();
  for (const a of accounts) {
    if (a.parentCode) {
      const list = byParent.get(a.parentCode) ?? [];
      list.push(a);
      byParent.set(a.parentCode, list);
    }
  }

  const root = readAccountingRoot(ws?.accountingSettings);
  const savedRules = Array.isArray(root.accountsRouting)
    ? (root.accountsRouting as AccountRoutingRule[])
    : [];
  const ruleByKey = new Map(savedRules.map((r) => [r.key, r]));

  const pickByRuleOrCode = (
    ruleKey: string,
    defaultCode: string,
    fallbackTypes: string[]
  ): AccountLite | undefined => {
    const rule = ruleByKey.get(ruleKey);
    if (rule?.accountId) {
      const leaf = unwrapLeafAccount(byId.get(rule.accountId), byParent);
      if (leaf) return leaf;
    }
    const defLeaf = unwrapLeafAccount(byCode.get(defaultCode), byParent);
    if (defLeaf) return defLeaf;
    return accounts.find((a) => !a.isGroup && fallbackTypes.includes(a.accountType));
  };

  // Supplier Payable sub-account (e.g. 21001) or fallback to 2100
  const supCode = supplierAccCodes[supplierId];
  const supplierPayableAcc =
    (supCode ? unwrapLeafAccount(byCode.get(supCode), byParent) : undefined) ??
    pickByRuleOrCode("purchases.suppliers", "2100", ["LIABILITY"]);

  const purchasesDebitAcc = pickByRuleOrCode("purchases.purchases", "5100", ["EXPENSE"]);
  const vatInputAcc = pickByRuleOrCode("purchases.vatInput", "2200", ["LIABILITY", "ASSET"]);

  let paymentCreditAcc: AccountLite | undefined;
  if (treasury?.chartAccountId) {
    paymentCreditAcc = unwrapLeafAccount(byId.get(treasury.chartAccountId), byParent);
  }
  if (!paymentCreditAcc) {
    const isCash =
      treasury?.type === "TREASURY" ||
      (!treasury && (paymentMethod ?? "").toUpperCase() === "CASH");
    paymentCreditAcc = isCash
      ? pickByRuleOrCode("treasury.cash", "1101", ["ASSET"])
      : pickByRuleOrCode("treasury.bank", "1102", ["ASSET"]);
  }

  return {
    accountingSettings: ws?.accountingSettings,
    supplierPayableAcc,
    purchasesDebitAcc,
    vatInputAcc,
    paymentCreditAcc,
    treasuryName: treasury?.name ?? null,
  };
}

/**
 * Syncs (creates, updates, or reverses) the automatic Journal Entry for a Purchase Invoice.
 * Invoices in DRAFT or CANCELLED do not remain posted in the general ledger.
 */
export async function syncPurchaseInvoiceJournal(
  workspaceId: string,
  invoiceId: string
): Promise<JournalSummary | null> {
  const invoice = await prisma.purchaseInvoice.findFirst({
    where: { id: invoiceId, workspaceId },
    include: {
      supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
    },
  });
  if (!invoice) return null;

  const {
    accountingSettings,
    supplierPayableAcc,
    purchasesDebitAcc,
    vatInputAcc,
  } = await resolvePurchaseAccounts(workspaceId, invoice.supplierId);

  const settings = readAccountingSettings(accountingSettings);
  const jc = settings.journalConfig;
  const links = readPurchaseJournalLinks(accountingSettings);
  const linkedJournalId = links.invoices[invoice.id];

  const total = round2(Math.max(0, Number(invoice.total)));
  const shouldPost =
    ACTIVE_INVOICE_POST_STATUSES.has(invoice.status) && total > 0 && jc.enabled;

  if (!shouldPost) {
    if (linkedJournalId) {
      await prisma.journalEntry.deleteMany({
        where: { id: linkedJournalId, workspaceId },
      });
      delete links.invoices[invoice.id];
      await savePurchaseJournalLinks(workspaceId, links);
    }
    return null;
  }

  if (!settings.generalConfig.autoPostFromPurchases && !linkedJournalId) {
    return null;
  }

  if (!supplierPayableAcc || !purchasesDebitAcc) {
    return null;
  }

  const rawTax = round2(Math.max(0, Number(invoice.taxAmount)));
  const vatDebit = vatInputAcc ? round2(Math.min(total, rawTax)) : 0;
  const netDebit = round2(total - vatDebit);

  const lines: Array<{
    accountId: string;
    description: string;
    debit: number;
    credit: number;
  }> = [];

  const supLabel = invoice.supplier.name;
  if (netDebit > 0) {
    lines.push({
      accountId: purchasesDebitAcc.id,
      description: `Purchase ${invoice.invoiceNumber} — ${supLabel}`,
      debit: netDebit,
      credit: 0,
    });
  }
  if (vatDebit > 0 && vatInputAcc) {
    lines.push({
      accountId: vatInputAcc.id,
      description: `Input VAT ${invoice.invoiceNumber} — ${supLabel}`,
      debit: vatDebit,
      credit: 0,
    });
  }
  lines.push({
    accountId: supplierPayableAcc.id,
    description: `Payable ${invoice.invoiceNumber} — ${supLabel}`,
    debit: 0,
    credit: total,
  });

  const referenceNo = invoice.referenceNo
    ? `${invoice.invoiceNumber} (${invoice.referenceNo})`
    : invoice.invoiceNumber;
  const description = `Purchase Invoice ${invoice.invoiceNumber} — ${supLabel}`;
  const customFields = {
    sourceEntity: "PURCHASE_INVOICE",
    sourceId: invoice.id,
    supplierId: invoice.supplierId,
  };

  if (linkedJournalId) {
    const existing = await prisma.journalEntry.findFirst({
      where: { id: linkedJournalId, workspaceId },
      select: { id: true },
    });
    if (existing) {
      const updated = await prisma.journalEntry.update({
        where: { id: existing.id },
        data: {
          entryDate: invoice.issueDate,
          currency: invoice.currency,
          referenceNo,
          sourceType: "PURCHASE_INVOICE",
          description,
          status: jc.defaultStatus,
          totalDebit: total,
          totalCredit: total,
          customFields,
          lines: {
            deleteMany: {},
            create: lines,
          },
        },
        select: { id: true, entryNumber: true, status: true },
      });
      return updated;
    }
  }

  let savedNextSeq = jc.nextNumber;
  const created = await createWithAutoCodeRetry(
    null,
    async () => {
      const gen = await generateNextJournalEntryNumber(
        workspaceId,
        jc.prefix,
        jc.nextNumber,
        jc.numberPadding
      );
      savedNextSeq = gen.nextSeq;
      return gen.entryNumber;
    },
    (entryNumber) =>
      prisma.journalEntry.create({
        data: {
          workspaceId,
          entryNumber,
          entryDate: invoice.issueDate,
          currency: invoice.currency,
          exchangeRate: 1,
          referenceNo,
          sourceType: "PURCHASE_INVOICE",
          description,
          status: jc.defaultStatus,
          totalDebit: total,
          totalCredit: total,
          customFields,
          lines: { create: lines },
        },
        select: { id: true, entryNumber: true, status: true },
      })
  );

  links.invoices[invoice.id] = created.id;
  await savePurchaseJournalLinks(workspaceId, links, savedNextSeq);
  return created;
}

export async function deletePurchaseInvoiceJournal(
  workspaceId: string,
  invoiceId: string
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readPurchaseJournalLinks(ws?.accountingSettings);
  const linkedJournalId = links.invoices[invoiceId];
  if (linkedJournalId) {
    await prisma.journalEntry.deleteMany({
      where: { id: linkedJournalId, workspaceId },
    });
    delete links.invoices[invoiceId];
    await savePurchaseJournalLinks(workspaceId, links);
  }
}

/**
 * Syncs (creates, updates, or reverses) the automatic Journal Entry for a Supplier Payment.
 */
export async function syncSupplierPaymentJournal(
  workspaceId: string,
  paymentId: string,
  treasuryAccountId?: string | null,
  explicitPaidFromAccountId?: string | null
): Promise<{ journal: JournalSummary | null; treasuryAccountId: string | null }> {
  const payment = await prisma.supplierPayment.findFirst({
    where: { id: paymentId, workspaceId },
    include: {
      supplier: { select: { id: true, name: true, nameAr: true, supplierCode: true } },
      purchaseInvoice: { select: { id: true, invoiceNumber: true } },
    },
  });
  if (!payment) return { journal: null, treasuryAccountId: null };

  const currentWs = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const currentLinks = readPurchaseJournalLinks(currentWs?.accountingSettings);
  const resolvedTreasuryId =
    treasuryAccountId === undefined
      ? currentLinks.paymentTreasuries[payment.id] ?? null
      : treasuryAccountId;
  const resolvedPaidFromId =
    explicitPaidFromAccountId === undefined
      ? currentLinks.paymentPaidFromAccounts?.[payment.id] ?? null
      : explicitPaidFromAccountId;

  const {
    accountingSettings,
    supplierPayableAcc,
    paymentCreditAcc: defaultCreditAcc,
  } = await resolvePurchaseAccounts(
    workspaceId,
    payment.supplierId,
    resolvedTreasuryId,
    payment.paymentMethod
  );

  const explicitAcc = resolvedPaidFromId
    ? await prisma.chartAccount.findFirst({
        where: { id: resolvedPaidFromId, workspaceId, isGroup: false },
        select: {
          id: true,
          code: true,
          name: true,
          accountType: true,
          parentCode: true,
          isGroup: true,
        },
      })
    : null;
  const paymentCreditAcc = explicitAcc ?? defaultCreditAcc;

  const settings = readAccountingSettings(accountingSettings);
  const jc = settings.journalConfig;
  const links = readPurchaseJournalLinks(accountingSettings);

  if (resolvedTreasuryId) {
    links.paymentTreasuries[payment.id] = resolvedTreasuryId;
  } else {
    delete links.paymentTreasuries[payment.id];
  }
  links.paymentPaidFromAccounts = { ...(links.paymentPaidFromAccounts ?? {}) };
  if (resolvedPaidFromId) {
    links.paymentPaidFromAccounts[payment.id] = resolvedPaidFromId;
  } else {
    delete links.paymentPaidFromAccounts[payment.id];
  }

  const linkedJournalId = links.payments[payment.id];
  const amount = round2(Math.max(0, Number(payment.amount)));
  const shouldPost =
    payment.status === "COMPLETED" && amount > 0 && jc.enabled;

  if (!shouldPost) {
    if (linkedJournalId) {
      await prisma.journalEntry.deleteMany({
        where: { id: linkedJournalId, workspaceId },
      });
      delete links.payments[payment.id];
    }
    await savePurchaseJournalLinks(workspaceId, links);
    return { journal: null, treasuryAccountId: resolvedTreasuryId };
  }

  if (!settings.generalConfig.autoPostFromPurchases && !linkedJournalId) {
    await savePurchaseJournalLinks(workspaceId, links);
    return { journal: null, treasuryAccountId: resolvedTreasuryId };
  }

  if (!supplierPayableAcc || !paymentCreditAcc) {
    await savePurchaseJournalLinks(workspaceId, links);
    return { journal: null, treasuryAccountId: resolvedTreasuryId };
  }

  const supLabel = payment.supplier.name;
  const invTag = payment.purchaseInvoice?.invoiceNumber
    ? ` (${payment.purchaseInvoice.invoiceNumber})`
    : "";
  const description = `Supplier Payment ${payment.paymentNumber} — ${supLabel}${invTag}`;
  const referenceNo = payment.referenceNo
    ? `${payment.paymentNumber} (${payment.referenceNo})`
    : payment.paymentNumber;
  const customFields = {
    sourceEntity: "SUPPLIER_PAYMENT",
    sourceId: payment.id,
    supplierId: payment.supplierId,
    purchaseInvoiceId: payment.purchaseInvoiceId,
    treasuryAccountId: resolvedTreasuryId,
  };

  const lines = [
    {
      accountId: supplierPayableAcc.id,
      description: `Settle Payable ${payment.paymentNumber} — ${supLabel}${invTag}`,
      debit: amount,
      credit: 0,
    },
    {
      accountId: paymentCreditAcc.id,
      description: `Payment Out ${payment.paymentNumber} — ${supLabel}`,
      debit: 0,
      credit: amount,
    },
  ];

  if (linkedJournalId) {
    const existing = await prisma.journalEntry.findFirst({
      where: { id: linkedJournalId, workspaceId },
      select: { id: true },
    });
    if (existing) {
      const updated = await prisma.journalEntry.update({
        where: { id: existing.id },
        data: {
          entryDate: payment.paymentDate,
          currency: payment.currency,
          referenceNo,
          sourceType: "SUPPLIER_PAYMENT",
          description,
          status: jc.defaultStatus,
          totalDebit: amount,
          totalCredit: amount,
          customFields,
          lines: {
            deleteMany: {},
            create: lines,
          },
        },
        select: { id: true, entryNumber: true, status: true },
      });
      await savePurchaseJournalLinks(workspaceId, links);
      return { journal: updated, treasuryAccountId: resolvedTreasuryId };
    }
  }

  let savedNextSeq = jc.nextNumber;
  const created = await createWithAutoCodeRetry(
    null,
    async () => {
      const gen = await generateNextJournalEntryNumber(
        workspaceId,
        jc.prefix,
        jc.nextNumber,
        jc.numberPadding
      );
      savedNextSeq = gen.nextSeq;
      return gen.entryNumber;
    },
    (entryNumber) =>
      prisma.journalEntry.create({
        data: {
          workspaceId,
          entryNumber,
          entryDate: payment.paymentDate,
          currency: payment.currency,
          exchangeRate: 1,
          referenceNo,
          sourceType: "SUPPLIER_PAYMENT",
          description,
          status: jc.defaultStatus,
          totalDebit: amount,
          totalCredit: amount,
          customFields,
          lines: { create: lines },
        },
        select: { id: true, entryNumber: true, status: true },
      })
  );

  links.payments[payment.id] = created.id;
  await savePurchaseJournalLinks(workspaceId, links, savedNextSeq);
  return { journal: created, treasuryAccountId: resolvedTreasuryId };
}

export async function deleteSupplierPaymentJournal(
  workspaceId: string,
  paymentId: string
): Promise<string | null> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readPurchaseJournalLinks(ws?.accountingSettings);
  const linkedJournalId = links.payments[paymentId];
  const prevTreasuryId = links.paymentTreasuries[paymentId] ?? null;

  if (linkedJournalId) {
    await prisma.journalEntry.deleteMany({
      where: { id: linkedJournalId, workspaceId },
    });
    delete links.payments[paymentId];
  }
  delete links.paymentTreasuries[paymentId];

  if (linkedJournalId || prevTreasuryId) {
    await savePurchaseJournalLinks(workspaceId, links);
  }
  return prevTreasuryId;
}

export async function syncExistingUnpostedPurchasesOnce(workspaceId: string) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const settings = readAccountingSettings(ws?.accountingSettings);
  const links = readPurchaseJournalLinks(ws?.accountingSettings);
  if (links.backfilledV1) return;

  if (settings.generalConfig.autoPostFromPurchases && settings.journalConfig.enabled) {
    const [unpostedInvoices, unpostedPayments] = await Promise.all([
      prisma.purchaseInvoice.findMany({
        where: {
          workspaceId,
          status: { in: ["RECEIVED", "PARTIAL", "PAID"] },
        },
        select: { id: true, total: true },
      }),
      prisma.supplierPayment.findMany({
        where: {
          workspaceId,
          status: "COMPLETED",
        },
        select: { id: true, amount: true },
      }),
    ]);

    for (const inv of unpostedInvoices) {
      if (!links.invoices[inv.id] && Number(inv.total) > 0) {
        await syncPurchaseInvoiceJournal(workspaceId, inv.id);
      }
    }
    for (const pay of unpostedPayments) {
      if (!links.payments[pay.id] && Number(pay.amount) > 0) {
        await syncSupplierPaymentJournal(workspaceId, pay.id);
      }
    }
  }

  const latestWs = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const latestLinks = readPurchaseJournalLinks(latestWs?.accountingSettings);
  if (!latestLinks.backfilledV1) {
    await savePurchaseJournalLinks(workspaceId, {
      ...latestLinks,
      backfilledV1: true,
    });
  }
}

export async function getPurchaseJournalSummaryMaps(workspaceId: string) {
  await syncExistingUnpostedPurchasesOnce(workspaceId);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readPurchaseJournalLinks(ws?.accountingSettings);
  const allJournalIds = Array.from(
    new Set([...Object.values(links.invoices), ...Object.values(links.payments)])
  );

  const entries =
    allJournalIds.length > 0
      ? await prisma.journalEntry.findMany({
          where: { workspaceId, id: { in: allJournalIds } },
          select: { id: true, entryNumber: true, status: true },
        })
      : [];
  const byId = new Map(entries.map((e) => [e.id, e]));

  const invoiceJournals: Record<string, JournalSummary> = {};
  for (const [invId, jId] of Object.entries(links.invoices)) {
    const j = byId.get(jId);
    if (j) invoiceJournals[invId] = j;
  }

  const paymentJournals: Record<string, JournalSummary> = {};
  for (const [payId, jId] of Object.entries(links.payments)) {
    const j = byId.get(jId);
    if (j) paymentJournals[payId] = j;
  }

  return {
    invoiceJournals,
    paymentJournals,
    paymentTreasuries: links.paymentTreasuries,
  };
}
