import { prisma } from "@/lib/prisma";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";

function asObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export function readSupplierLedgerLinks(
  accountingSettings: unknown
): Record<string, string> {
  const root = asObj(accountingSettings);
  const raw = asObj(root.supplierLedgerLinks);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && k.trim() && v.trim()) {
      out[k.trim()] = v.trim();
    }
  }
  return out;
}

async function saveSupplierLedgerLinks(
  workspaceId: string,
  links: Record<string, string>
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const root = asObj(ws?.accountingSettings);
  await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      accountingSettings: {
        ...root,
        supplierLedgerLinks: links,
      } as never,
    },
  });
}

export async function ensurePayablesParentAccount(workspaceId: string) {
  await ensureStarterChartOfAccounts(workspaceId);

  let parent = await prisma.chartAccount.findFirst({
    where: { workspaceId, code: "2100" },
  });

  if (!parent) {
    parent = await prisma.chartAccount.findFirst({
      where: {
        workspaceId,
        accountType: "LIABILITY",
        OR: [
          { name: { contains: "Payable", mode: "insensitive" } },
          { name: { contains: "Supplier", mode: "insensitive" } },
        ],
      },
      orderBy: [{ code: "asc" }],
    });
  }

  if (!parent) {
    parent = await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: "2100",
        name: "Accounts payable / Supplier",
        nameAr: "الذمم الدائنة / الموردون",
        accountType: "LIABILITY",
        parentCode: "2000",
        isGroup: true,
        isActive: true,
      },
    });
  } else if (!parent.isGroup) {
    parent = await prisma.chartAccount.update({
      where: { id: parent.id },
      data: { isGroup: true },
    });
  }

  return parent;
}

async function generateNextPayableSubCode(
  workspaceId: string,
  parentCode: string
): Promise<string> {
  const existing = await prisma.chartAccount.findMany({
    where: { workspaceId },
    select: { code: true },
  });
  const used = new Set(existing.map((a) => a.code));

  let seq = 1;
  while (seq < 10000) {
    const candidate = `${parentCode}${seq}`;
    if (!used.has(candidate)) {
      return candidate;
    }
    seq += 1;
  }
  return `${parentCode}-${Date.now().toString(36)}`;
}

async function generateNextSyncSupplierCode(workspaceId: string): Promise<string> {
  const existing = await prisma.supplier.findMany({
    where: { workspaceId, supplierCode: { startsWith: "SUP-" } },
    select: { supplierCode: true },
  });
  let maxNum = 0;
  for (const s of existing) {
    const m = s.supplierCode.match(/SUP-(\d+)/);
    if (m) {
      const n = Number.parseInt(m[1], 10);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  let seq = maxNum + 1;
  const used = new Set(existing.map((s) => s.supplierCode));
  while (used.has(`SUP-${String(seq).padStart(4, "0")}`)) {
    seq += 1;
  }
  return `SUP-${String(seq).padStart(4, "0")}`;
}

/**
 * Reconciles Suppliers <-> Chart of Accounts (2100 Accounts payable / Supplier)
 * in both directions and returns supplierId -> accountCode map.
 */
export async function syncAllSuppliersAndPayableAccounts(
  workspaceId: string
): Promise<Record<string, string>> {
  const parent = await ensurePayablesParentAccount(workspaceId);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      accountingSettings: true,
      defaultCurrency: true,
    },
  });

  const links = readSupplierLedgerLinks(ws?.accountingSettings);

  const [suppliers, subAccounts] = await Promise.all([
    prisma.supplier.findMany({
      where: { workspaceId },
      orderBy: [{ createdAt: "asc" }],
    }),
    prisma.chartAccount.findMany({
      where: {
        workspaceId,
        parentCode: parent.code,
        isGroup: false,
      },
      orderBy: [{ code: "asc" }],
    }),
  ]);

  const supplierById = new Map(suppliers.map((s) => [s.id, s]));
  const subAccById = new Map(subAccounts.map((a) => [a.id, a]));
  let linksDirty = false;

  for (const [supId, accId] of Object.entries(links)) {
    if (!supplierById.has(supId) || !subAccById.has(accId)) {
      delete links[supId];
      linksDirty = true;
    }
  }

  const linkedAccIds = new Set(Object.values(links));

  // Direction 1: Match unlinked suppliers to unlinked 2100x sub-accounts by name, or create new 2100x sub-accounts
  for (const sup of suppliers) {
    if (links[sup.id]) continue;

    const normName = sup.name.trim().toLowerCase();
    const matchAcc = subAccounts.find(
      (a) => !linkedAccIds.has(a.id) && a.name.trim().toLowerCase() === normName
    );

    if (matchAcc) {
      links[sup.id] = matchAcc.id;
      linkedAccIds.add(matchAcc.id);
      linksDirty = true;
      continue;
    }

    const nextCode = await generateNextPayableSubCode(workspaceId, parent.code);
    const createdAcc = await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: nextCode,
        name: sup.name,
        nameAr: sup.nameAr,
        accountType: parent.accountType,
        parentCode: parent.code,
        isGroup: false,
        isActive: sup.isActive,
        description: `Linked Supplier: ${sup.supplierCode}`,
      },
    });
    subAccounts.push(createdAcc);
    subAccById.set(createdAcc.id, createdAcc);
    links[sup.id] = createdAcc.id;
    linkedAccIds.add(createdAcc.id);
    linksDirty = true;
  }

  // Direction 2: Create missing Supplier records for any remaining unlinked 2100x sub-accounts
  for (const acc of subAccounts) {
    if (linkedAccIds.has(acc.id)) continue;

    const normName = acc.name.trim().toLowerCase();
    const matchSup = suppliers.find(
      (s) => !links[s.id] && s.name.trim().toLowerCase() === normName
    );

    if (matchSup) {
      links[matchSup.id] = acc.id;
      linkedAccIds.add(acc.id);
      linksDirty = true;
      continue;
    }

    const nextSupCode = await generateNextSyncSupplierCode(workspaceId);
    const createdSup = await prisma.supplier.create({
      data: {
        workspaceId,
        supplierCode: nextSupCode,
        type: "BUSINESS",
        name: acc.name,
        nameAr: acc.nameAr,
        country: "SA",
        currency: ws?.defaultCurrency || "SAR",
        paymentTerms: 30,
        isActive: acc.isActive,
        notes: `Synced from Chart of Accounts (${acc.code})`,
      },
    });

    suppliers.push(createdSup);
    supplierById.set(createdSup.id, createdSup);
    links[createdSup.id] = acc.id;
    linkedAccIds.add(acc.id);
    linksDirty = true;
  }

  if (linksDirty) {
    await saveSupplierLedgerLinks(workspaceId, links);
  }

  const supplierAccountCodes: Record<string, string> = {};
  for (const [supId, accId] of Object.entries(links)) {
    const acc = subAccById.get(accId);
    if (acc) supplierAccountCodes[supId] = acc.code;
  }
  return supplierAccountCodes;
}

export async function syncSupplierCreated(
  workspaceId: string,
  supplier: {
    id: string;
    supplierCode: string;
    name: string;
    nameAr: string | null;
    isActive: boolean;
  }
) {
  const parent = await ensurePayablesParentAccount(workspaceId);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);

  if (links[supplier.id]) {
    const existing = await prisma.chartAccount.findUnique({
      where: { id: links[supplier.id] },
    });
    if (existing) return existing;
  }

  const existingSubAccounts = await prisma.chartAccount.findMany({
    where: { workspaceId, parentCode: parent.code, isGroup: false },
  });
  const linkedIds = new Set(Object.values(links));
  const norm = supplier.name.trim().toLowerCase();
  const matching = existingSubAccounts.find(
    (a) => !linkedIds.has(a.id) && a.name.trim().toLowerCase() === norm
  );

  const account =
    matching ??
    (await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: await generateNextPayableSubCode(workspaceId, parent.code),
        name: supplier.name,
        nameAr: supplier.nameAr,
        accountType: parent.accountType,
        parentCode: parent.code,
        isGroup: false,
        isActive: supplier.isActive,
        description: `Linked Supplier: ${supplier.supplierCode}`,
      },
    }));

  links[supplier.id] = account.id;
  await saveSupplierLedgerLinks(workspaceId, links);
  return account;
}

export async function syncSupplierUpdated(
  workspaceId: string,
  supplier: {
    id: string;
    supplierCode: string;
    name: string;
    nameAr: string | null;
    isActive: boolean;
  }
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);
  const accId = links[supplier.id];
  if (!accId) {
    return syncSupplierCreated(workspaceId, supplier);
  }

  await prisma.chartAccount.updateMany({
    where: { id: accId, workspaceId },
    data: {
      name: supplier.name,
      nameAr: supplier.nameAr,
      isActive: supplier.isActive,
    },
  });
  return null;
}

export async function syncSupplierDeleted(workspaceId: string, supplierId: string) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);
  const accId = links[supplierId];
  if (!accId) return;

  delete links[supplierId];
  await saveSupplierLedgerLinks(workspaceId, links);

  const [linesCount, acc] = await Promise.all([
    prisma.journalEntryLine.count({ where: { accountId: accId } }),
    prisma.chartAccount.findUnique({ where: { id: accId } }),
  ]);

  if (acc && linesCount === 0) {
    const childCount = await prisma.chartAccount.count({
      where: { workspaceId, parentCode: acc.code },
    });
    if (childCount === 0) {
      await prisma.chartAccount.delete({ where: { id: accId } }).catch(() => {});
    }
  }
}

export async function syncPayableAccountCreated(
  workspaceId: string,
  account: {
    id: string;
    code: string;
    name: string;
    nameAr: string | null;
    parentCode: string | null;
    isGroup: boolean;
    isActive: boolean;
  }
) {
  if (account.isGroup || !account.parentCode) return null;
  const parent = await ensurePayablesParentAccount(workspaceId);
  if (account.parentCode !== parent.code) return null;

  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true, defaultCurrency: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);
  const linkedSupId = Object.entries(links).find(
    ([, accId]) => accId === account.id
  )?.[0];
  if (linkedSupId) return null;

  const allSuppliers = await prisma.supplier.findMany({
    where: { workspaceId },
  });
  const norm = account.name.trim().toLowerCase();
  const match = allSuppliers.find(
    (s) => !links[s.id] && s.name.trim().toLowerCase() === norm
  );

  let supplier = match;
  if (!supplier) {
    const nextCode = await generateNextSyncSupplierCode(workspaceId);
    supplier = await prisma.supplier.create({
      data: {
        workspaceId,
        supplierCode: nextCode,
        type: "BUSINESS",
        name: account.name,
        nameAr: account.nameAr,
        country: "SA",
        currency: ws?.defaultCurrency || "SAR",
        paymentTerms: 30,
        isActive: account.isActive,
        notes: `Synced from Chart of Accounts (${account.code})`,
      },
    });
  }

  links[supplier.id] = account.id;
  await saveSupplierLedgerLinks(workspaceId, links);
  return supplier;
}

export async function syncPayableAccountUpdated(
  workspaceId: string,
  account: {
    id: string;
    code: string;
    name: string;
    nameAr: string | null;
    parentCode: string | null;
    isGroup: boolean;
    isActive: boolean;
  }
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);
  const linkedSupId = Object.entries(links).find(
    ([, accId]) => accId === account.id
  )?.[0];

  if (linkedSupId) {
    await prisma.supplier.updateMany({
      where: { id: linkedSupId, workspaceId },
      data: {
        name: account.name,
        nameAr: account.nameAr,
        isActive: account.isActive,
      },
    });
    return;
  }

  await syncPayableAccountCreated(workspaceId, account);
}

export async function syncPayableAccountDeleted(
  workspaceId: string,
  accountId: string
): Promise<{ blockedError?: string }> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readSupplierLedgerLinks(ws?.accountingSettings);
  const linkedSupId = Object.entries(links).find(
    ([, accId]) => accId === accountId
  )?.[0];

  if (!linkedSupId) return {};

  const [inv, ref, dn, pay, exp] = await Promise.all([
    prisma.purchaseInvoice.count({ where: { supplierId: linkedSupId } }),
    prisma.purchaseRefund.count({ where: { supplierId: linkedSupId } }),
    prisma.debitNote.count({ where: { supplierId: linkedSupId } }),
    prisma.supplierPayment.count({ where: { supplierId: linkedSupId } }),
    prisma.expense.count({ where: { supplierId: linkedSupId } }),
  ]);

  if (inv + ref + dn + pay + exp > 0) {
    return {
      blockedError:
        "Cannot delete this Supplier Payable account because the linked supplier has existing purchase documents or expenses.",
    };
  }

  delete links[linkedSupId];
  await saveSupplierLedgerLinks(workspaceId, links);
  await prisma.supplier.delete({ where: { id: linkedSupId } }).catch(() => {});
  return {};
}
