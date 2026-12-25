import { prisma } from "@/lib/prisma";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";

function asObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? { ...(raw as Record<string, unknown>) }
    : {};
}

export function readClientLedgerLinks(
  accountingSettings: unknown
): Record<string, string> {
  const root = asObj(accountingSettings);
  const raw = asObj(root.clientLedgerLinks);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === "string" && k.trim() && v.trim()) {
      out[k.trim()] = v.trim();
    }
  }
  return out;
}

async function saveClientLedgerLinks(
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
        clientLedgerLinks: links,
      } as never,
    },
  });
}

export async function ensureReceivablesParentAccount(workspaceId: string) {
  await ensureStarterChartOfAccounts(workspaceId);

  let parent = await prisma.chartAccount.findFirst({
    where: { workspaceId, code: "1200" },
  });

  if (!parent) {
    parent = await prisma.chartAccount.findFirst({
      where: {
        workspaceId,
        accountType: "ASSET",
        name: { contains: "Receivable", mode: "insensitive" },
      },
      orderBy: [{ code: "asc" }],
    });
  }

  if (!parent) {
    parent = await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: "1200",
        name: "Account Receivables / Customer",
        nameAr: "الذمم المدينة / العملاء",
        accountType: "ASSET",
        parentCode: "1100",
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

async function generateNextSubAccountCode(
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

async function generateNextSyncClientCode(workspaceId: string): Promise<{
  code: string;
  nextSeq: number;
}> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      clientCodePrefix: true,
      clientNextNumber: true,
      clientNumberPadding: true,
    },
  });
  const prefix = ws?.clientCodePrefix || "CLI-";
  const padding = Math.max(1, Math.min(12, ws?.clientNumberPadding || 6));
  let seq = Math.max(1, ws?.clientNextNumber || 1);

  while (seq < (ws?.clientNextNumber || 1) + 2000) {
    const formatted = `${prefix}${String(seq).padStart(padding, "0")}`;
    const exists = await prisma.client.findFirst({
      where: { workspaceId, clientCode: formatted },
      select: { id: true },
    });
    if (!exists) {
      return { code: formatted, nextSeq: seq + 1 };
    }
    seq += 1;
  }
  return {
    code: `${prefix}${Date.now().toString(36)}`,
    nextSeq: seq + 1,
  };
}

/**
 * Reconciles Clients <-> Chart of Accounts (1200 Account Receivables / Customer)
 * in both directions and returns clientId -> accountCode map.
 */
export async function syncAllClientsAndReceivableAccounts(
  workspaceId: string
): Promise<Record<string, string>> {
  const parent = await ensureReceivablesParentAccount(workspaceId);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: {
      accountingSettings: true,
      defaultCurrency: true,
    },
  });

  const links = readClientLedgerLinks(ws?.accountingSettings);

  const [clients, subAccounts] = await Promise.all([
    prisma.client.findMany({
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

  const clientById = new Map(clients.map((c) => [c.id, c]));
  const subAccById = new Map(subAccounts.map((a) => [a.id, a]));
  let linksDirty = false;

  // Prune stale links pointing to deleted clients or accounts
  for (const [clientId, accId] of Object.entries(links)) {
    if (!clientById.has(clientId) || !subAccById.has(accId)) {
      delete links[clientId];
      linksDirty = true;
    }
  }

  const linkedAccIds = new Set(Object.values(links));

  // Direction 1: Match unlinked clients to unlinked sub-accounts by name, or create new 1200x sub-accounts
  for (const client of clients) {
    if (links[client.id]) continue;

    const normName = client.name.trim().toLowerCase();
    const matchAcc = subAccounts.find(
      (a) => !linkedAccIds.has(a.id) && a.name.trim().toLowerCase() === normName
    );

    if (matchAcc) {
      links[client.id] = matchAcc.id;
      linkedAccIds.add(matchAcc.id);
      linksDirty = true;
      continue;
    }

    const nextCode = await generateNextSubAccountCode(workspaceId, parent.code);
    const createdAcc = await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: nextCode,
        name: client.name,
        nameAr: client.nameAr,
        accountType: parent.accountType,
        parentCode: parent.code,
        isGroup: false,
        isActive: client.isActive,
        description: `Linked Client: ${client.clientCode}`,
      },
    });
    subAccounts.push(createdAcc);
    subAccById.set(createdAcc.id, createdAcc);
    links[client.id] = createdAcc.id;
    linkedAccIds.add(createdAcc.id);
    linksDirty = true;
  }

  // Direction 2: Create missing Client records for any remaining unlinked 1200x sub-accounts
  for (const acc of subAccounts) {
    if (linkedAccIds.has(acc.id)) continue;

    const normName = acc.name.trim().toLowerCase();
    const matchClient = clients.find(
      (c) => !links[c.id] && c.name.trim().toLowerCase() === normName
    );

    if (matchClient) {
      links[matchClient.id] = acc.id;
      linkedAccIds.add(acc.id);
      linksDirty = true;
      continue;
    }

    const gen = await generateNextSyncClientCode(workspaceId);
    const createdClient = await prisma.client.create({
      data: {
        workspaceId,
        clientCode: gen.code,
        type: "INDIVIDUAL",
        name: acc.name,
        nameAr: acc.nameAr,
        country: "SA",
        currency: ws?.defaultCurrency || "SAR",
        paymentTerms: 30,
        isActive: acc.isActive,
        notes: `Synced from Chart of Accounts (${acc.code})`,
      },
    });
    await prisma.workspace.update({
      where: { id: workspaceId },
      data: { clientNextNumber: gen.nextSeq },
    });

    clients.push(createdClient);
    clientById.set(createdClient.id, createdClient);
    links[createdClient.id] = acc.id;
    linkedAccIds.add(acc.id);
    linksDirty = true;
  }

  if (linksDirty) {
    await saveClientLedgerLinks(workspaceId, links);
  }

  const clientAccountCodes: Record<string, string> = {};
  for (const [clientId, accId] of Object.entries(links)) {
    const acc = subAccById.get(accId);
    if (acc) clientAccountCodes[clientId] = acc.code;
  }
  return clientAccountCodes;
}

export async function syncClientCreated(
  workspaceId: string,
  client: {
    id: string;
    clientCode: string;
    name: string;
    nameAr: string | null;
    isActive: boolean;
  }
) {
  const parent = await ensureReceivablesParentAccount(workspaceId);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readClientLedgerLinks(ws?.accountingSettings);

  if (links[client.id]) {
    const existing = await prisma.chartAccount.findUnique({
      where: { id: links[client.id] },
    });
    if (existing) return existing;
  }

  const existingSubAccounts = await prisma.chartAccount.findMany({
    where: { workspaceId, parentCode: parent.code, isGroup: false },
  });
  const linkedIds = new Set(Object.values(links));
  const norm = client.name.trim().toLowerCase();
  const matching = existingSubAccounts.find(
    (a) => !linkedIds.has(a.id) && a.name.trim().toLowerCase() === norm
  );

  const account =
    matching ??
    (await prisma.chartAccount.create({
      data: {
        workspaceId,
        code: await generateNextSubAccountCode(workspaceId, parent.code),
        name: client.name,
        nameAr: client.nameAr,
        accountType: parent.accountType,
        parentCode: parent.code,
        isGroup: false,
        isActive: client.isActive,
        description: `Linked Client: ${client.clientCode}`,
      },
    }));

  links[client.id] = account.id;
  await saveClientLedgerLinks(workspaceId, links);
  return account;
}

export async function syncClientUpdated(
  workspaceId: string,
  client: {
    id: string;
    clientCode: string;
    name: string;
    nameAr: string | null;
    isActive: boolean;
  }
) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readClientLedgerLinks(ws?.accountingSettings);
  const accId = links[client.id];
  if (!accId) {
    return syncClientCreated(workspaceId, client);
  }

  await prisma.chartAccount.updateMany({
    where: { id: accId, workspaceId },
    data: {
      name: client.name,
      nameAr: client.nameAr,
      isActive: client.isActive,
    },
  });
  return null;
}

export async function syncClientDeleted(workspaceId: string, clientId: string) {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readClientLedgerLinks(ws?.accountingSettings);
  const accId = links[clientId];
  if (!accId) return;

  delete links[clientId];
  await saveClientLedgerLinks(workspaceId, links);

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

export async function syncReceivableAccountCreated(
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
  const parent = await ensureReceivablesParentAccount(workspaceId);
  if (account.parentCode !== parent.code) return null;

  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true, defaultCurrency: true },
  });
  const links = readClientLedgerLinks(ws?.accountingSettings);
  const linkedClientId = Object.entries(links).find(
    ([, accId]) => accId === account.id
  )?.[0];
  if (linkedClientId) return null;

  const unlinkedClients = await prisma.client.findMany({
    where: { workspaceId },
  });
  const norm = account.name.trim().toLowerCase();
  const match = unlinkedClients.find(
    (c) => !links[c.id] && c.name.trim().toLowerCase() === norm
  );

  let client = match;
  if (!client) {
    const gen = await generateNextSyncClientCode(workspaceId);
    client = await prisma.client.create({
      data: {
        workspaceId,
        clientCode: gen.code,
        type: "INDIVIDUAL",
        name: account.name,
        nameAr: account.nameAr,
        country: "SA",
        currency: ws?.defaultCurrency || "SAR",
        paymentTerms: 30,
        isActive: account.isActive,
        notes: `Synced from Chart of Accounts (${account.code})`,
      },
    });
    await prisma.workspace.update({
      where: { id: workspaceId },
      data: { clientNextNumber: gen.nextSeq },
    });
  }

  links[client.id] = account.id;
  await saveClientLedgerLinks(workspaceId, links);
  return client;
}

export async function syncReceivableAccountUpdated(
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
  const links = readClientLedgerLinks(ws?.accountingSettings);
  const linkedClientId = Object.entries(links).find(
    ([, accId]) => accId === account.id
  )?.[0];

  if (linkedClientId) {
    await prisma.client.updateMany({
      where: { id: linkedClientId, workspaceId },
      data: {
        name: account.name,
        nameAr: account.nameAr,
        isActive: account.isActive,
      },
    });
    return;
  }

  await syncReceivableAccountCreated(workspaceId, account);
}

export async function syncReceivableAccountDeleted(
  workspaceId: string,
  accountId: string
): Promise<{ blockedError?: string }> {
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { accountingSettings: true },
  });
  const links = readClientLedgerLinks(ws?.accountingSettings);
  const linkedClientId = Object.entries(links).find(
    ([, accId]) => accId === accountId
  )?.[0];

  if (!linkedClientId) return {};

  const [inv, est, cn, ref, rec, pay] = await Promise.all([
    prisma.invoice.count({ where: { clientId: linkedClientId } }),
    prisma.estimate.count({ where: { clientId: linkedClientId } }),
    prisma.creditNote.count({ where: { clientId: linkedClientId } }),
    prisma.refundReceipt.count({ where: { clientId: linkedClientId } }),
    prisma.recurringInvoice.count({ where: { clientId: linkedClientId } }),
    prisma.clientPayment.count({ where: { clientId: linkedClientId } }),
  ]);

  if (inv + est + cn + ref + rec + pay > 0) {
    return {
      blockedError:
        "Cannot delete this Customer Receivable account because the linked client has existing sales documents.",
    };
  }

  delete links[linkedClientId];
  await saveClientLedgerLinks(workspaceId, links);
  await prisma.client.delete({ where: { id: linkedClientId } }).catch(() => {});
  return {};
}
