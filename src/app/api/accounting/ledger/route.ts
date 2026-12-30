import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { round2 } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncAllClientsAndReceivableAccounts } from "@/lib/client-ledger-sync";
import { syncAllSuppliersAndPayableAccounts } from "@/lib/supplier-ledger-sync";
import { syncAllUnpostedTransactionsOnce } from "@/lib/erp-journal-sync";

function collectDescendantIds(
  rootAccount: { id: string; code: string; isGroup: boolean },
  allAccounts: Array<{ id: string; code: string; parentCode: string | null }>
): string[] {
  if (!rootAccount.isGroup) return [rootAccount.id];

  const byParent = new Map<string, Array<{ id: string; code: string }>>();
  for (const acc of allAccounts) {
    if (!acc.parentCode) continue;
    const list = byParent.get(acc.parentCode) ?? [];
    list.push({ id: acc.id, code: acc.code });
    byParent.set(acc.parentCode, list);
  }

  const ids = new Set<string>([rootAccount.id]);
  const visitedCodes = new Set<string>([rootAccount.code]);
  const queue = [rootAccount.code];

  while (queue.length > 0) {
    const code = queue.shift()!;
    for (const child of byParent.get(code) ?? []) {
      ids.add(child.id);
      if (!visitedCodes.has(child.code)) {
        visitedCodes.add(child.code);
        queue.push(child.code);
      }
    }
  }

  return Array.from(ids);
}

/**
 * GET /api/accounting/ledger?accountId=...&from=YYYY-MM-DD&to=YYYY-MM-DD&includeDrafts=false
 * Returns a focused, date-ranged ledger statement for a single selected account (or group).
 */
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);
    await syncAllClientsAndReceivableAccounts(workspace.id);
    await syncAllSuppliersAndPayableAccounts(workspace.id);
    await syncAllUnpostedTransactionsOnce(workspace.id);

    const { searchParams } = new URL(request.url);
    const requestedAccountId = (searchParams.get("accountId") ?? "").trim();
    const fromStr = (searchParams.get("from") ?? "").trim();
    const toStr = (searchParams.get("to") ?? "").trim();
    const includeDrafts = searchParams.get("includeDrafts") === "true";

    const accounts = await prisma.chartAccount.findMany({
      where: { workspaceId: workspace.id },
      orderBy: [{ code: "asc" }],
      select: {
        id: true,
        code: true,
        name: true,
        nameAr: true,
        accountType: true,
        parentCode: true,
        isGroup: true,
        isActive: true,
        balance: true,
      },
    });

    const selectedAccount = requestedAccountId
      ? accounts.find((a) => a.id === requestedAccountId) ?? null
      : null;

    if (!selectedAccount) {
      return NextResponse.json({
        accounts: accounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          nameAr: a.nameAr,
          accountType: a.accountType,
          parentCode: a.parentCode,
          isGroup: a.isGroup,
          isActive: a.isActive,
          openingBaseBalance: Number(a.balance),
        })),
        selectedAccount: null,
        from: fromStr,
        to: toStr,
        openingBalance: 0,
        periodDebit: 0,
        periodCredit: 0,
        closingBalance: 0,
        transactions: [],
      });
    }

    const targetIds = collectDescendantIds(selectedAccount, accounts);
    const baseOpeningBalance = round2(
      accounts
        .filter((a) => targetIds.includes(a.id))
        .reduce((sum, a) => sum + Number(a.balance), 0)
    );

    const statusFilter = includeDrafts
      ? { not: "REVERSED" }
      : { equals: "POSTED" };

    // Calculate prior movements strictly before `fromStr` so Opening Balance reflects From-date carry-forward
    let priorMovement = 0;
    if (fromStr) {
      const fromDate = new Date(`${fromStr}T00:00:00.000Z`);
      if (!Number.isNaN(fromDate.getTime())) {
        const priorAgg = await prisma.journalEntryLine.aggregate({
          where: {
            accountId: { in: targetIds },
            journalEntry: {
              workspaceId: workspace.id,
              status: statusFilter,
              entryDate: { lt: fromDate },
            },
          },
          _sum: { debit: true, credit: true },
        });
        priorMovement =
          Number(priorAgg._sum.debit ?? 0) - Number(priorAgg._sum.credit ?? 0);
      }
    }

    const openingBalance = round2(baseOpeningBalance + priorMovement);

    const dateWhere: { gte?: Date; lte?: Date } = {};
    if (fromStr) {
      const d = new Date(`${fromStr}T00:00:00.000Z`);
      if (!Number.isNaN(d.getTime())) dateWhere.gte = d;
    }
    if (toStr) {
      const d = new Date(`${toStr}T23:59:59.999Z`);
      if (!Number.isNaN(d.getTime())) dateWhere.lte = d;
    }

    const lines = await prisma.journalEntryLine.findMany({
      where: {
        accountId: { in: targetIds },
        journalEntry: {
          workspaceId: workspace.id,
          status: statusFilter,
          ...(fromStr || toStr ? { entryDate: dateWhere } : {}),
        },
      },
      include: {
        account: {
          select: { id: true, code: true, name: true, nameAr: true },
        },
        costCenter: {
          select: { id: true, code: true, name: true, nameAr: true },
        },
        journalEntry: {
          select: {
            id: true,
            entryNumber: true,
            entryDate: true,
            currency: true,
            sourceType: true,
            referenceNo: true,
            description: true,
            status: true,
          },
        },
      },
      orderBy: [
        { journalEntry: { entryDate: "asc" } },
        { createdAt: "asc" },
      ],
    });

    let running = openingBalance;
    let periodDebit = 0;
    let periodCredit = 0;

    const transactions = lines.map((line) => {
      const debit = round2(Number(line.debit));
      const credit = round2(Number(line.credit));
      periodDebit = round2(periodDebit + debit);
      periodCredit = round2(periodCredit + credit);
      running = round2(running + debit - credit);

      return {
        id: line.id,
        journalEntryId: line.journalEntry.id,
        entryNumber: line.journalEntry.entryNumber,
        entryDate: line.journalEntry.entryDate.toISOString(),
        currency: line.journalEntry.currency,
        sourceType: line.journalEntry.sourceType,
        referenceNo: line.journalEntry.referenceNo,
        entryDescription: line.journalEntry.description,
        lineDescription: line.description,
        status: line.journalEntry.status,
        accountCode: line.account.code,
        accountName: line.account.name,
        accountNameAr: line.account.nameAr,
        costCenter: line.costCenter
          ? `${line.costCenter.code} — ${line.costCenter.name}`
          : null,
        debit,
        credit,
        runningBalance: running,
      };
    });

    const closingBalance = running;

    return NextResponse.json({
      accounts: accounts.map((a) => ({
        id: a.id,
        code: a.code,
        name: a.name,
        nameAr: a.nameAr,
        accountType: a.accountType,
        parentCode: a.parentCode,
        isGroup: a.isGroup,
        isActive: a.isActive,
        openingBaseBalance: Number(a.balance),
      })),
      selectedAccount: {
        id: selectedAccount.id,
        code: selectedAccount.code,
        name: selectedAccount.name,
        nameAr: selectedAccount.nameAr,
        accountType: selectedAccount.accountType,
        isGroup: selectedAccount.isGroup,
        includedAccountsCount: targetIds.length,
      },
      from: fromStr,
      to: toStr,
      openingBalance,
      periodDebit,
      periodCredit,
      closingBalance,
      transactions,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load account ledger");
  }
}
