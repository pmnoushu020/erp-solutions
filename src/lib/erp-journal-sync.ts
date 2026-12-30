import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/calculations";
import {
  ensureStarterChartOfAccounts,
  formatJournalEntryNumber,
  readAccountingSettings,
  type AccountRoutingRule,
} from "@/lib/accounting";
import { createWithAutoCodeRetry } from "@/lib/code-generator";
import { syncAllClientsAndReceivableAccounts } from "@/lib/client-ledger-sync";
import { syncAllSuppliersAndPayableAccounts } from "@/lib/supplier-ledger-sync";
import { syncExistingUnpostedPurchasesOnce } from "@/lib/purchase-journal";

export type ErpJournalLinkBucket =
  | "salesInvoices"
  | "clientPayments"
  | "creditNotes"
  | "refundReceipts"
  | "expenses"
  | "incomes"
  | "transfers"
  | "purchaseRefunds"
  | "debitNotes";

export interface ErpJournalLinks {
  salesInvoices: Record<string, string>;
  clientPayments: Record<string, string>;
  creditNotes: Record<string, string>;
  refundReceipts: Record<string, string>;
  expenses: Record<string, string>;
  incomes: Record<string, string>;
  transfers: Record<string, string>;
  purchaseRefunds: Record<string, string>;
  debitNotes: Record<string, string>;
  clientPaymentDepositAccounts?: Record<string, string>;
  backfilledV1?: boolean;
}

type AccountLite = {
  id: string;
  code: string;
  name: string;
  accountType: string;
  parentCode: string | null;
  isGroup: boolean;
};

interface ResolvedAccountLookup {
  accountingSettings: unknown;
  accountsById: Map<string, AccountLite>;
  accountsByCode: Map<string, AccountLite>;
  byParent: Map<string, AccountLite[]>;
  pickByRuleOrCode: (
    ruleKey: string,
    defaultCode: string,
    fallbackTypes: string[]
  ) => AccountLite | undefined;
  pickClientAccount: (clientId: string) => AccountLite | undefined;
  pickSupplierAccount: (supplierId: string) => AccountLite | undefined;
  pickTreasuryAccount: (
    treasuryId?: string | null,
    paymentMethod?: string | null
  ) => AccountLite | undefined;
}

function readRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

function normalizeMap(val: unknown): Record<string, string> {
  if (!val || typeof val !== "object" || Array.isArray(val)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    if (k && typeof v === "string" && v.trim()) {
      out[k] = v.trim();
    }
  }
  return out;
}

export function readErpJournalLinks(raw: unknown): ErpJournalLinks {
  const root = readRoot(raw);
  const rawLinks = readRoot(root.erpJournalLinks);
  return {
    salesInvoices: normalizeMap(rawLinks.salesInvoices),
    clientPayments: normalizeMap(rawLinks.clientPayments),
    creditNotes: normalizeMap(rawLinks.creditNotes),
    refundReceipts: normalizeMap(rawLinks.refundReceipts),
    expenses: normalizeMap(rawLinks.expenses),
    incomes: normalizeMap(rawLinks.incomes),
    transfers: normalizeMap(rawLinks.transfers),
    purchaseRefunds: normalizeMap(rawLinks.purchaseRefunds),
    debitNotes: normalizeMap(rawLinks.debitNotes),
    clientPaymentDepositAccounts: normalizeMap(
      rawLinks.clientPaymentDepositAccounts
    ),
    backfilledV1: rawLinks.backfilledV1 === true,
  };
}

async function saveErpJournalLinks(
  workspaceId: string,
  links: ErpJournalLinks,
  nextJournalSeq?: number
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const root = readRoot(ws?.accountingSettings);
  const settings = readAccountingSettings(ws?.accountingSettings);
  const updated: Record<string, unknown> = {
    ...root,
    erpJournalLinks: links,
  };
  if (
    typeof nextJournalSeq === "number" &&
    nextJournalSeq > settings.journalConfig.nextNumber
  ) {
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

async function resolveAccountLookup(
  workspaceId: string
): Promise<ResolvedAccountLookup> {
  await ensureStarterChartOfAccounts(workspaceId);
  const [clientCodeMap, supplierCodeMap] = await Promise.all([
    syncAllClientsAndReceivableAccounts(workspaceId),
    syncAllSuppliersAndPayableAccounts(workspaceId),
  ]);

  const [ws, accounts, treasuries] = await Promise.all([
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
    prisma.treasuryAccount.findMany({
      where: { workspaceId, isActive: true },
      orderBy: [{ isDefault: "desc" }, { accountCode: "asc" }],
      select: { id: true, type: true, chartAccountId: true },
    }),
  ]);

  const accountsById = new Map(accounts.map((a) => [a.id, a]));
  const accountsByCode = new Map(accounts.map((a) => [a.code, a]));
  const byParent = new Map<string, AccountLite[]>();
  for (const a of accounts) {
    if (a.parentCode) {
      const list = byParent.get(a.parentCode) ?? [];
      list.push(a);
      byParent.set(a.parentCode, list);
    }
  }

  const root = readRoot(ws?.accountingSettings);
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
      const leaf = unwrapLeafAccount(accountsById.get(rule.accountId), byParent);
      if (leaf) return leaf;
    }
    const defLeaf = unwrapLeafAccount(accountsByCode.get(defaultCode), byParent);
    if (defLeaf) return defLeaf;
    return accounts.find(
      (a) => !a.isGroup && fallbackTypes.includes(a.accountType)
    );
  };

  const pickClientAccount = (clientId: string): AccountLite | undefined => {
    const subCode = clientCodeMap[clientId];
    return (
      (subCode
        ? unwrapLeafAccount(accountsByCode.get(subCode), byParent)
        : undefined) ?? pickByRuleOrCode("sales.clients", "1200", ["ASSET"])
    );
  };

  const pickSupplierAccount = (supplierId: string): AccountLite | undefined => {
    const subCode = supplierCodeMap[supplierId];
    return (
      (subCode
        ? unwrapLeafAccount(accountsByCode.get(subCode), byParent)
        : undefined) ??
      pickByRuleOrCode("purchases.suppliers", "2100", ["LIABILITY"])
    );
  };

  const treasuryById = new Map(treasuries.map((t) => [t.id, t]));
  const pickTreasuryAccount = (
    treasuryId?: string | null,
    paymentMethod?: string | null
  ): AccountLite | undefined => {
    const matched = treasuryId ? treasuryById.get(treasuryId) : undefined;
    if (matched?.chartAccountId) {
      const leaf = unwrapLeafAccount(
        accountsById.get(matched.chartAccountId),
        byParent
      );
      if (leaf) return leaf;
    }
    const isCash =
      matched?.type === "TREASURY" ||
      (!matched && (paymentMethod ?? "").toUpperCase() === "CASH");
    return isCash
      ? pickByRuleOrCode("treasury.cash", "1101", ["ASSET"])
      : pickByRuleOrCode("treasury.bank", "1102", ["ASSET"]);
  };

  return {
    accountingSettings: ws?.accountingSettings,
    accountsById,
    accountsByCode,
    byParent,
    pickByRuleOrCode,
    pickClientAccount,
    pickSupplierAccount,
    pickTreasuryAccount,
  };
}

interface JournalLineInput {
  accountId: string;
  costCenterId?: string | null;
  description: string;
  debit: number;
  credit: number;
}

async function upsertLinkedJournal(params: {
  workspaceId: string;
  bucket: ErpJournalLinkBucket;
  entityId: string;
  accountingSettings: unknown;
  shouldPost: boolean;
  entryDate: Date;
  currency: string;
  referenceNo: string;
  sourceType: string;
  description: string;
  lines: JournalLineInput[];
}) {
  const {
    workspaceId,
    bucket,
    entityId,
    accountingSettings,
    shouldPost,
    entryDate,
    currency,
    referenceNo,
    sourceType,
    description,
    lines,
  } = params;

  const settings = readAccountingSettings(accountingSettings);
  const jc = settings.journalConfig;
  const links = readErpJournalLinks(accountingSettings);
  const linkedJournalId = links[bucket][entityId];

  const cleanLines = lines.filter((l) => l.debit > 0 || l.credit > 0);
  const totalDebit = round2(cleanLines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = round2(cleanLines.reduce((s, l) => s + l.credit, 0));

  if (!shouldPost || !jc.enabled || cleanLines.length < 2 || totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.05) {
    if (linkedJournalId) {
      await prisma.journalEntry.deleteMany({
        where: { id: linkedJournalId, workspaceId },
      });
      delete links[bucket][entityId];
      await saveErpJournalLinks(workspaceId, links);
    }
    return null;
  }

  const customFields = { sourceEntity: sourceType, sourceId: entityId };

  if (linkedJournalId) {
    const existing = await prisma.journalEntry.findFirst({
      where: { id: linkedJournalId, workspaceId },
      select: { id: true },
    });
    if (existing) {
      return prisma.journalEntry.update({
        where: { id: existing.id },
        data: {
          entryDate,
          currency,
          referenceNo,
          sourceType,
          description,
          status: jc.defaultStatus,
          totalDebit,
          totalCredit,
          customFields,
          lines: {
            deleteMany: {},
            create: cleanLines.map((l) => ({
              accountId: l.accountId,
              costCenterId: l.costCenterId ?? null,
              description: l.description,
              debit: l.debit,
              credit: l.credit,
            })),
          },
        },
        select: { id: true, entryNumber: true },
      });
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
          entryDate,
          currency,
          exchangeRate: 1,
          referenceNo,
          sourceType,
          description,
          status: jc.defaultStatus,
          totalDebit,
          totalCredit,
          customFields,
          lines: {
            create: cleanLines.map((l) => ({
              accountId: l.accountId,
              costCenterId: l.costCenterId ?? null,
              description: l.description,
              debit: l.debit,
              credit: l.credit,
            })),
          },
        },
        select: { id: true, entryNumber: true },
      })
  );

  links[bucket][entityId] = created.id;
  await saveErpJournalLinks(workspaceId, links, savedNextSeq);
  return created;
}

export async function deleteErpJournalLink(
  workspaceId: string,
  bucket: ErpJournalLinkBucket,
  entityId: string
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readErpJournalLinks(ws?.accountingSettings);
  const linkedJournalId = links[bucket][entityId];
  if (linkedJournalId) {
    await prisma.journalEntry.deleteMany({
      where: { id: linkedJournalId, workspaceId },
    });
    delete links[bucket][entityId];
    await saveErpJournalLinks(workspaceId, links);
  }
}

export async function syncSalesInvoiceJournal(
  workspaceId: string,
  invoiceId: string
) {
  const inv = await prisma.invoice.findFirst({
    where: { id: invoiceId, workspaceId },
    include: { client: { select: { id: true, name: true } } },
  });
  if (!inv) return null;

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const total = round2(Math.max(0, Number(inv.total)));
  const active = new Set(["SENT", "PARTIAL", "PAID", "OVERDUE"]).has(inv.status);

  const clientAcc = lookup.pickClientAccount(inv.clientId);
  const salesAcc = lookup.pickByRuleOrCode("sales.sales", "4100", [
    "INCOME",
    "REVENUE",
  ]);
  const vatAcc = lookup.pickByRuleOrCode("sales.vatOutput", "2200", [
    "LIABILITY",
  ]);

  const canPost =
    active &&
    total > 0 &&
    settings.generalConfig.autoPostFromSales &&
    Boolean(clientAcc && salesAcc);

  const vatCredit = vatAcc
    ? round2(Math.min(total, Math.max(0, Number(inv.taxAmount))))
    : 0;
  const netSales = round2(total - vatCredit);

  const lines: JournalLineInput[] = [];
  if (clientAcc && salesAcc && canPost) {
    lines.push({
      accountId: clientAcc.id,
      description: `Receivable ${inv.invoiceNumber} — ${inv.client.name}`,
      debit: total,
      credit: 0,
    });
    if (netSales > 0) {
      lines.push({
        accountId: salesAcc.id,
        description: `Sales ${inv.invoiceNumber} — ${inv.client.name}`,
        debit: 0,
        credit: netSales,
      });
    }
    if (vatCredit > 0 && vatAcc) {
      lines.push({
        accountId: vatAcc.id,
        description: `Output Tax ${inv.invoiceNumber} — ${inv.client.name}`,
        debit: 0,
        credit: vatCredit,
      });
    }
  }

  return upsertLinkedJournal({
    workspaceId,
    bucket: "salesInvoices",
    entityId: inv.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: inv.issueDate,
    currency: inv.currency,
    referenceNo: inv.invoiceNumber,
    sourceType: "SALES_INVOICE",
    description: `Sales Invoice ${inv.invoiceNumber} — ${inv.client.name}`,
    lines,
  });
}

export async function syncClientPaymentJournal(
  workspaceId: string,
  paymentId: string,
  explicitDepositAccountId?: string | null
) {
  const pay = await prisma.clientPayment.findFirst({
    where: { id: paymentId, workspaceId },
    include: { client: { select: { id: true, name: true } } },
  });
  if (!pay) return null;

  let lookup = await resolveAccountLookup(workspaceId);
  const existingLinks = readErpJournalLinks(lookup.accountingSettings);
  const cleanedDepositId =
    typeof explicitDepositAccountId === "string" && explicitDepositAccountId.trim()
      ? explicitDepositAccountId.trim()
      : existingLinks.clientPaymentDepositAccounts?.[pay.id] || null;

  if (
    typeof explicitDepositAccountId === "string" &&
    explicitDepositAccountId.trim() &&
    existingLinks.clientPaymentDepositAccounts?.[pay.id] !==
      explicitDepositAccountId.trim()
  ) {
    existingLinks.clientPaymentDepositAccounts = {
      ...(existingLinks.clientPaymentDepositAccounts ?? {}),
      [pay.id]: explicitDepositAccountId.trim(),
    };
    await saveErpJournalLinks(workspaceId, existingLinks);
    lookup = await resolveAccountLookup(workspaceId);
  }

  const settings = readAccountingSettings(lookup.accountingSettings);
  const amount = round2(Math.max(0, Number(pay.amount)));
  const clientAcc = lookup.pickClientAccount(pay.clientId);
  const explicitAcc = cleanedDepositId
    ? lookup.accountsById.get(cleanedDepositId)
    : undefined;
  const treasuryAcc =
    (explicitAcc && !explicitAcc.isGroup ? explicitAcc : undefined) ??
    lookup.pickTreasuryAccount(null, pay.paymentMethod);

  const canPost =
    pay.status === "COMPLETED" &&
    amount > 0 &&
    settings.generalConfig.autoPostFromSales &&
    Boolean(clientAcc && treasuryAcc);

  const lines: JournalLineInput[] = canPost && clientAcc && treasuryAcc
    ? [
        {
          accountId: treasuryAcc.id,
          description: `Receipt ${pay.paymentNumber} — ${pay.client.name}`,
          debit: amount,
          credit: 0,
        },
        {
          accountId: clientAcc.id,
          description: `Client Payment ${pay.paymentNumber} — ${pay.client.name}`,
          debit: 0,
          credit: amount,
        },
      ]
    : [];

  return upsertLinkedJournal({
    workspaceId,
    bucket: "clientPayments",
    entityId: pay.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: pay.paymentDate,
    currency: pay.currency,
    referenceNo: pay.referenceNo || pay.paymentNumber,
    sourceType: "CLIENT_PAYMENT",
    description: `Client Receipt ${pay.paymentNumber} — ${pay.client.name}`,
    lines,
  });
}

export async function syncCreditNoteJournal(
  workspaceId: string,
  creditNoteId: string
) {
  const cn = await prisma.creditNote.findFirst({
    where: { id: creditNoteId, workspaceId },
    include: { client: { select: { id: true, name: true } } },
  });
  if (!cn) return null;

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const total = round2(Math.max(0, Number(cn.total)));
  const active = new Set(["ISSUED", "APPLIED", "REFUNDED"]).has(cn.status);

  const clientAcc = lookup.pickClientAccount(cn.clientId);
  const returnsAcc = lookup.pickByRuleOrCode("sales.returns", "4100", [
    "INCOME",
    "REVENUE",
  ]);
  const vatAcc = lookup.pickByRuleOrCode("sales.vatOutput", "2200", [
    "LIABILITY",
  ]);

  const canPost =
    active &&
    total > 0 &&
    settings.generalConfig.autoPostFromSales &&
    Boolean(clientAcc && returnsAcc);

  const vatDebit = vatAcc
    ? round2(Math.min(total, Math.max(0, Number(cn.taxAmount))))
    : 0;
  const netReturn = round2(total - vatDebit);

  const lines: JournalLineInput[] = [];
  if (canPost && clientAcc && returnsAcc) {
    if (netReturn > 0) {
      lines.push({
        accountId: returnsAcc.id,
        description: `Credit Note ${cn.creditNoteNumber} — ${cn.client.name}`,
        debit: netReturn,
        credit: 0,
      });
    }
    if (vatDebit > 0 && vatAcc) {
      lines.push({
        accountId: vatAcc.id,
        description: `Tax Reversal ${cn.creditNoteNumber} — ${cn.client.name}`,
        debit: vatDebit,
        credit: 0,
      });
    }
    lines.push({
      accountId: clientAcc.id,
      description: `Receivable Credit ${cn.creditNoteNumber} — ${cn.client.name}`,
      debit: 0,
      credit: total,
    });
  }

  return upsertLinkedJournal({
    workspaceId,
    bucket: "creditNotes",
    entityId: cn.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: cn.issueDate,
    currency: cn.currency,
    referenceNo: cn.creditNoteNumber,
    sourceType: "CREDIT_NOTE",
    description: `Credit Note ${cn.creditNoteNumber} — ${cn.client.name}`,
    lines,
  });
}

export async function syncRefundReceiptJournal(
  workspaceId: string,
  refundId: string
) {
  const ref = await prisma.refundReceipt.findFirst({
    where: { id: refundId, workspaceId },
    include: { client: { select: { id: true, name: true } } },
  });
  if (!ref) return null;

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const amount = round2(Math.max(0, Number(ref.amount)));
  const clientAcc = lookup.pickClientAccount(ref.clientId);
  const treasuryAcc = lookup.pickTreasuryAccount(null, ref.paymentMethod);

  const canPost =
    ref.paymentStatus === "COMPLETED" &&
    amount > 0 &&
    settings.generalConfig.autoPostFromSales &&
    Boolean(clientAcc && treasuryAcc);

  const lines: JournalLineInput[] = canPost && clientAcc && treasuryAcc
    ? [
        {
          accountId: clientAcc.id,
          description: `Refund to ${ref.client.name} (${ref.refundNumber})`,
          debit: amount,
          credit: 0,
        },
        {
          accountId: treasuryAcc.id,
          description: `Refund Payout ${ref.refundNumber} — ${ref.client.name}`,
          debit: 0,
          credit: amount,
        },
      ]
    : [];

  return upsertLinkedJournal({
    workspaceId,
    bucket: "refundReceipts",
    entityId: ref.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: ref.refundDate,
    currency: ref.currency,
    referenceNo: ref.referenceNo || ref.refundNumber,
    sourceType: "REFUND_RECEIPT",
    description: `Refund Receipt ${ref.refundNumber} — ${ref.client.name}`,
    lines,
  });
}

export async function syncExpenseJournal(
  workspaceId: string,
  expenseId: string
) {
  const exp = await prisma.expense.findFirst({
    where: { id: expenseId, workspaceId },
    include: { supplier: { select: { id: true, name: true } } },
  });
  if (!exp) return null;

  if (
    exp.category === "Transfer Out" ||
    exp.expenseNumber.startsWith("TRF-")
  ) {
    return null;
  }

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const total = round2(Math.max(0, Number(exp.total)));
  const active = new Set(["PAID", "APPROVED", "POSTED", "PENDING"]).has(
    exp.status
  );

  const expenseAcc = lookup.pickByRuleOrCode("treasury.expenses", "5200", [
    "EXPENSE",
  ]);
  const vatAcc = lookup.pickByRuleOrCode("purchases.vatInput", "2200", [
    "LIABILITY",
    "ASSET",
  ]);
  const creditAcc =
    exp.status === "PAID" || !exp.supplierId
      ? lookup.pickTreasuryAccount(exp.treasuryAccountId, exp.paymentMethod)
      : lookup.pickSupplierAccount(exp.supplierId);

  const canPost =
    active &&
    total > 0 &&
    settings.generalConfig.autoPostFromExpenses &&
    Boolean(expenseAcc && creditAcc);

  const vatDebit = vatAcc
    ? round2(Math.min(total, Math.max(0, Number(exp.taxAmount))))
    : 0;
  const netExp = round2(total - vatDebit);
  const label = exp.supplier?.name || exp.vendor || exp.category || "Expense";

  const lines: JournalLineInput[] = [];
  if (canPost && expenseAcc && creditAcc) {
    if (netExp > 0) {
      lines.push({
        accountId: expenseAcc.id,
        costCenterId: exp.costCenterId,
        description: `${exp.description} (${label})`,
        debit: netExp,
        credit: 0,
      });
    }
    if (vatDebit > 0 && vatAcc) {
      lines.push({
        accountId: vatAcc.id,
        description: `Input Tax ${exp.expenseNumber} — ${label}`,
        debit: vatDebit,
        credit: 0,
      });
    }
    lines.push({
      accountId: creditAcc.id,
      description: `Expense ${exp.expenseNumber} — ${label}`,
      debit: 0,
      credit: total,
    });
  }

  return upsertLinkedJournal({
    workspaceId,
    bucket: "expenses",
    entityId: exp.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: exp.expenseDate,
    currency: exp.currency,
    referenceNo: exp.referenceNo || exp.expenseNumber,
    sourceType: "EXPENSE",
    description: `Expense ${exp.expenseNumber} — ${exp.description}`,
    lines,
  });
}

export async function syncIncomeJournal(
  workspaceId: string,
  incomeId: string
) {
  const inc = await prisma.income.findFirst({
    where: { id: incomeId, workspaceId },
  });
  if (!inc) return null;

  if (inc.category === "Transfer In" || inc.incomeNumber.startsWith("TRF-")) {
    return null;
  }

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const total = round2(Math.max(0, Number(inc.total)));

  const debitAcc = lookup.pickTreasuryAccount(
    inc.treasuryAccountId,
    inc.paymentMethod
  );
  const incomeAcc = lookup.pickByRuleOrCode("treasury.incomes", "4200", [
    "INCOME",
    "REVENUE",
  ]);
  const vatAcc = lookup.pickByRuleOrCode("sales.vatOutput", "2200", [
    "LIABILITY",
  ]);

  const canPost =
    inc.status === "RECEIVED" &&
    total > 0 &&
    settings.generalConfig.autoPostFromSales &&
    Boolean(debitAcc && incomeAcc);

  const vatCredit = vatAcc
    ? round2(Math.min(total, Math.max(0, Number(inc.taxAmount))))
    : 0;
  const netInc = round2(total - vatCredit);

  const lines: JournalLineInput[] = [];
  if (canPost && debitAcc && incomeAcc) {
    lines.push({
      accountId: debitAcc.id,
      description: `Income ${inc.incomeNumber} — ${inc.description}`,
      debit: total,
      credit: 0,
    });
    if (netInc > 0) {
      lines.push({
        accountId: incomeAcc.id,
        description: `${inc.description}${inc.payer ? ` (${inc.payer})` : ""}`,
        debit: 0,
        credit: netInc,
      });
    }
    if (vatCredit > 0 && vatAcc) {
      lines.push({
        accountId: vatAcc.id,
        description: `Output Tax ${inc.incomeNumber}`,
        debit: 0,
        credit: vatCredit,
      });
    }
  }

  return upsertLinkedJournal({
    workspaceId,
    bucket: "incomes",
    entityId: inc.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: inc.incomeDate,
    currency: inc.currency,
    referenceNo: inc.referenceNo || inc.incomeNumber,
    sourceType: "INCOME",
    description: `Income ${inc.incomeNumber} — ${inc.description}`,
    lines,
  });
}

export async function syncTreasuryTransferJournal(params: {
  workspaceId: string;
  transferKey: string;
  fromTreasuryId: string;
  toTreasuryId: string;
  fromName: string;
  toName: string;
  amount: number;
  currency: string;
  transferDate: Date;
  referenceNo: string;
}) {
  const {
    workspaceId,
    transferKey,
    fromTreasuryId,
    toTreasuryId,
    fromName,
    toName,
    amount,
    currency,
    transferDate,
    referenceNo,
  } = params;

  const lookup = await resolveAccountLookup(workspaceId);
  const fromChart = lookup.pickTreasuryAccount(fromTreasuryId, "BANK_TRANSFER");
  const toChart = lookup.pickTreasuryAccount(toTreasuryId, "BANK_TRANSFER");
  const cleanAmount = round2(Math.max(0, amount));

  const canPost =
    cleanAmount > 0 &&
    Boolean(fromChart && toChart);

  const lines: JournalLineInput[] = canPost && fromChart && toChart
    ? [
        {
          accountId: toChart.id,
          description: `Transfer In from ${fromName} (${referenceNo})`,
          debit: cleanAmount,
          credit: 0,
        },
        {
          accountId: fromChart.id,
          description: `Transfer Out to ${toName} (${referenceNo})`,
          debit: 0,
          credit: cleanAmount,
        },
      ]
    : [];

  return upsertLinkedJournal({
    workspaceId,
    bucket: "transfers",
    entityId: transferKey,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: transferDate,
    currency,
    referenceNo,
    sourceType: "TREASURY_TRANSFER",
    description: `Treasury Transfer: ${fromName} → ${toName}`,
    lines,
  });
}

export async function syncPurchaseRefundJournal(
  workspaceId: string,
  refundId: string
) {
  const ref = await prisma.purchaseRefund.findFirst({
    where: { id: refundId, workspaceId },
    include: { supplier: { select: { id: true, name: true } } },
  });
  if (!ref) return null;

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const amount = round2(Math.max(0, Number(ref.amount)));
  const supplierAcc = lookup.pickSupplierAccount(ref.supplierId);
  const treasuryAcc = lookup.pickTreasuryAccount(null, ref.paymentMethod);

  const canPost =
    ref.paymentStatus === "COMPLETED" &&
    amount > 0 &&
    settings.generalConfig.autoPostFromPurchases &&
    Boolean(supplierAcc && treasuryAcc);

  const lines: JournalLineInput[] = canPost && supplierAcc && treasuryAcc
    ? [
        {
          accountId: treasuryAcc.id,
          description: `Purchase Refund ${ref.refundNumber} — ${ref.supplier.name}`,
          debit: amount,
          credit: 0,
        },
        {
          accountId: supplierAcc.id,
          description: `Supplier Refund ${ref.refundNumber} — ${ref.supplier.name}`,
          debit: 0,
          credit: amount,
        },
      ]
    : [];

  return upsertLinkedJournal({
    workspaceId,
    bucket: "purchaseRefunds",
    entityId: ref.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: ref.refundDate,
    currency: ref.currency,
    referenceNo: ref.referenceNo || ref.refundNumber,
    sourceType: "PURCHASE_REFUND",
    description: `Purchase Refund ${ref.refundNumber} — ${ref.supplier.name}`,
    lines,
  });
}

export async function syncDebitNoteJournal(
  workspaceId: string,
  debitNoteId: string
) {
  const dn = await prisma.debitNote.findFirst({
    where: { id: debitNoteId, workspaceId },
    include: { supplier: { select: { id: true, name: true } } },
  });
  if (!dn) return null;

  const lookup = await resolveAccountLookup(workspaceId);
  const settings = readAccountingSettings(lookup.accountingSettings);
  const total = round2(Math.max(0, Number(dn.total)));
  const active = new Set(["ISSUED", "APPLIED"]).has(dn.status);

  const supplierAcc = lookup.pickSupplierAccount(dn.supplierId);
  const returnsAcc = lookup.pickByRuleOrCode("purchases.returns", "5100", [
    "EXPENSE",
  ]);
  const vatAcc = lookup.pickByRuleOrCode("purchases.vatInput", "2200", [
    "LIABILITY",
    "ASSET",
  ]);

  const canPost =
    active &&
    total > 0 &&
    settings.generalConfig.autoPostFromPurchases &&
    Boolean(supplierAcc && returnsAcc);

  const vatCredit = vatAcc
    ? round2(Math.min(total, Math.max(0, Number(dn.taxAmount))))
    : 0;
  const netReturn = round2(total - vatCredit);

  const lines: JournalLineInput[] = [];
  if (canPost && supplierAcc && returnsAcc) {
    lines.push({
      accountId: supplierAcc.id,
      description: `Debit Note ${dn.debitNoteNumber} — ${dn.supplier.name}`,
      debit: total,
      credit: 0,
    });
    if (netReturn > 0) {
      lines.push({
        accountId: returnsAcc.id,
        description: `Purchase Return ${dn.debitNoteNumber} — ${dn.supplier.name}`,
        debit: 0,
        credit: netReturn,
      });
    }
    if (vatCredit > 0 && vatAcc) {
      lines.push({
        accountId: vatAcc.id,
        description: `Input Tax Reversal ${dn.debitNoteNumber} — ${dn.supplier.name}`,
        debit: 0,
        credit: vatCredit,
      });
    }
  }

  return upsertLinkedJournal({
    workspaceId,
    bucket: "debitNotes",
    entityId: dn.id,
    accountingSettings: lookup.accountingSettings,
    shouldPost: canPost,
    entryDate: dn.issueDate,
    currency: dn.currency,
    referenceNo: dn.debitNoteNumber,
    sourceType: "DEBIT_NOTE",
    description: `Debit Note ${dn.debitNoteNumber} — ${dn.supplier.name}`,
    lines,
  });
}

/**
 * Idempotently backfills all existing unposted transactions (Sales, Receipts, Credit Notes,
 * Refunds, Expenses, Incomes, Transfers, Purchase Invoices/Payments/Refunds/Debit Notes)
 * into Journal Entries once so the General Ledger & Account Statements include everything.
 */
export async function syncAllUnpostedTransactionsOnce(workspaceId: string) {
  await syncExistingUnpostedPurchasesOnce(workspaceId);

  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const settings = readAccountingSettings(ws?.accountingSettings);
  const links = readErpJournalLinks(ws?.accountingSettings);
  if (links.backfilledV1 || !settings.journalConfig.enabled) return;

  const [
    invoices,
    clientPayments,
    creditNotes,
    refundReceipts,
    expenses,
    incomes,
    purchaseRefunds,
    debitNotes,
  ] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        workspaceId,
        status: { in: ["SENT", "PARTIAL", "PAID", "OVERDUE"] },
      },
      select: { id: true, total: true },
    }),
    prisma.clientPayment.findMany({
      where: { workspaceId, status: "COMPLETED" },
      select: { id: true, amount: true },
    }),
    prisma.creditNote.findMany({
      where: {
        workspaceId,
        status: { in: ["ISSUED", "APPLIED", "REFUNDED"] },
      },
      select: { id: true, total: true },
    }),
    prisma.refundReceipt.findMany({
      where: { workspaceId, paymentStatus: "COMPLETED" },
      select: { id: true, amount: true },
    }),
    prisma.expense.findMany({
      where: { workspaceId },
      select: { id: true, total: true, category: true, expenseNumber: true },
    }),
    prisma.income.findMany({
      where: { workspaceId, status: "RECEIVED" },
      select: { id: true, total: true, category: true, incomeNumber: true },
    }),
    prisma.purchaseRefund.findMany({
      where: { workspaceId, paymentStatus: "COMPLETED" },
      select: { id: true, amount: true },
    }),
    prisma.debitNote.findMany({
      where: { workspaceId, status: { in: ["ISSUED", "APPLIED"] } },
      select: { id: true, total: true },
    }),
  ]);

  if (settings.generalConfig.autoPostFromSales) {
    for (const row of invoices) {
      if (!links.salesInvoices[row.id] && Number(row.total) > 0) {
        await syncSalesInvoiceJournal(workspaceId, row.id);
      }
    }
    for (const row of clientPayments) {
      if (!links.clientPayments[row.id] && Number(row.amount) > 0) {
        await syncClientPaymentJournal(workspaceId, row.id);
      }
    }
    for (const row of creditNotes) {
      if (!links.creditNotes[row.id] && Number(row.total) > 0) {
        await syncCreditNoteJournal(workspaceId, row.id);
      }
    }
    for (const row of refundReceipts) {
      if (!links.refundReceipts[row.id] && Number(row.amount) > 0) {
        await syncRefundReceiptJournal(workspaceId, row.id);
      }
    }
    for (const row of incomes) {
      if (
        row.category !== "Transfer In" &&
        !row.incomeNumber.startsWith("TRF-") &&
        !links.incomes[row.id] &&
        Number(row.total) > 0
      ) {
        await syncIncomeJournal(workspaceId, row.id);
      }
    }
  }

  if (settings.generalConfig.autoPostFromExpenses) {
    for (const row of expenses) {
      if (
        row.category !== "Transfer Out" &&
        !row.expenseNumber.startsWith("TRF-") &&
        !links.expenses[row.id] &&
        Number(row.total) > 0
      ) {
        await syncExpenseJournal(workspaceId, row.id);
      }
    }
  }

  if (settings.generalConfig.autoPostFromPurchases) {
    for (const row of purchaseRefunds) {
      if (!links.purchaseRefunds[row.id] && Number(row.amount) > 0) {
        await syncPurchaseRefundJournal(workspaceId, row.id);
      }
    }
    for (const row of debitNotes) {
      if (!links.debitNotes[row.id] && Number(row.total) > 0) {
        await syncDebitNoteJournal(workspaceId, row.id);
      }
    }
  }

  const latestWs = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const latestLinks = readErpJournalLinks(latestWs?.accountingSettings);
  if (!latestLinks.backfilledV1) {
    await saveErpJournalLinks(workspaceId, {
      ...latestLinks,
      backfilledV1: true,
    });
  }
}
