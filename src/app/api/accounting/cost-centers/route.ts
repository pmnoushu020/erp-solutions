import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import {
  DEFAULT_COST_CENTER_PROFILE,
  ensureStarterChartOfAccounts,
  normalizeCostCenterProfile,
  readCostCenterProfiles,
  writeCostCenterProfile,
} from "@/lib/accounting";
import { logActivity } from "@/lib/employees";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);

    const [
      rawCostCenters,
      chartAccounts,
      branches,
      employees,
      journalLines,
      expenses,
      assets,
    ] = await Promise.all([
      prisma.costCenter.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ code: "asc" }],
        include: {
          parent: { select: { id: true, code: true, name: true, nameAr: true } },
        },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ code: "asc" }],
        select: {
          id: true,
          code: true,
          name: true,
          nameAr: true,
          accountType: true,
          parentCode: true,
          isGroup: true,
          balance: true,
        },
      }),
      prisma.zatcaBranch.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ createdAt: "asc" }],
        select: {
          id: true,
          branchCode: true,
          branchName: true,
          city: true,
        },
      }),
      prisma.employee.findMany({
        where: { workspaceId: workspace.id, status: "ACTIVE" },
        orderBy: [{ fullName: "asc" }],
        select: {
          id: true,
          employeeCode: true,
          fullName: true,
          fullNameAr: true,
          jobTitle: true,
          department: true,
        },
      }),
      prisma.journalEntryLine.findMany({
        where: {
          costCenterId: { not: null },
          journalEntry: { workspaceId: workspace.id },
        },
        select: {
          id: true,
          costCenterId: true,
          accountId: true,
          description: true,
          debit: true,
          credit: true,
          account: {
            select: {
              id: true,
              code: true,
              name: true,
              nameAr: true,
              accountType: true,
            },
          },
          journalEntry: {
            select: {
              id: true,
              entryNumber: true,
              entryDate: true,
              status: true,
              description: true,
            },
          },
        },
        orderBy: [{ createdAt: "desc" }],
      }),
      prisma.expense.findMany({
        where: {
          workspaceId: workspace.id,
          costCenterId: { not: null },
        },
        select: {
          id: true,
          expenseNumber: true,
          category: true,
          description: true,
          total: true,
          expenseDate: true,
          status: true,
          costCenterId: true,
        },
        orderBy: [{ expenseDate: "desc" }],
      }),
      prisma.fixedAsset.findMany({
        where: {
          workspaceId: workspace.id,
          costCenterId: { not: null },
        },
        select: {
          id: true,
          assetCode: true,
          name: true,
          nameAr: true,
          category: true,
          purchaseCost: true,
          accumulatedDepreciation: true,
          status: true,
          costCenterId: true,
        },
        orderBy: [{ createdAt: "desc" }],
      }),
    ]);

    const profiles = readCostCenterProfiles(workspace.accountingSettings);
    const accountMap = new Map(chartAccounts.map((a) => [a.id, a]));
    const branchMap = new Map(branches.map((b) => [b.id, b]));
    const empMap = new Map(employees.map((e) => [e.id, e]));

    const costCenters = rawCostCenters.map((cc) => {
      const profile = profiles[cc.id] ?? { ...DEFAULT_COST_CENTER_PROFILE };
      const branch = profile.branchId ? branchMap.get(profile.branchId) ?? null : null;
      const manager = profile.managerEmployeeId
        ? empMap.get(profile.managerEmployeeId) ?? null
        : null;
      const defaultExpenseAccount = profile.defaultExpenseAccountId
        ? accountMap.get(profile.defaultExpenseAccountId) ?? null
        : null;
      const defaultRevenueAccount = profile.defaultRevenueAccountId
        ? accountMap.get(profile.defaultRevenueAccountId) ?? null
        : null;

      const mappedAccountIdSet = new Set<string>(profile.linkedAccountIds);
      if (profile.defaultExpenseAccountId) {
        mappedAccountIdSet.add(profile.defaultExpenseAccountId);
      }
      if (profile.defaultRevenueAccountId) {
        mappedAccountIdSet.add(profile.defaultRevenueAccountId);
      }

      const linkedAccounts = Array.from(mappedAccountIdSet)
        .map((id) => accountMap.get(id))
        .filter((a): a is NonNullable<typeof a> => Boolean(a));

      const ccLines = journalLines.filter((l) => l.costCenterId === cc.id);
      const ccExpenses = expenses.filter((e) => e.costCenterId === cc.id);
      const ccAssets = assets.filter((a) => a.costCenterId === cc.id);

      const journalDebit = ccLines.reduce((s, l) => s + Number(l.debit), 0);
      const journalCredit = ccLines.reduce((s, l) => s + Number(l.credit), 0);
      const expensesTotal = ccExpenses.reduce((s, e) => s + Number(e.total), 0);
      const assetsValue = ccAssets.reduce(
        (s, a) =>
          s + Math.max(0, Number(a.purchaseCost) - Number(a.accumulatedDepreciation)),
        0
      );

      // Combine direct Finance expenses + Expense-account journal debits for spend tracking
      const journalExpenseDebit = ccLines
        .filter((l) => l.account.accountType === "EXPENSE")
        .reduce((s, l) => s + Number(l.debit), 0);
      const actualSpend = expensesTotal + journalExpenseDebit;
      const budgetUtilizationPct =
        profile.budgetLimit && profile.budgetLimit > 0
          ? Math.round((actualSpend / profile.budgetLimit) * 100)
          : null;

      // Aggregate connected Chart of Accounts activity (both explicitly mapped & used in journals)
      const breakdownMap = new Map<
        string,
        {
          accountId: string;
          code: string;
          name: string;
          nameAr: string | null;
          accountType: string;
          isMapped: boolean;
          isDefaultExpense: boolean;
          isDefaultRevenue: boolean;
          linesCount: number;
          debit: number;
          credit: number;
        }
      >();

      for (const acc of linkedAccounts) {
        breakdownMap.set(acc.id, {
          accountId: acc.id,
          code: acc.code,
          name: acc.name,
          nameAr: acc.nameAr,
          accountType: acc.accountType,
          isMapped: true,
          isDefaultExpense: profile.defaultExpenseAccountId === acc.id,
          isDefaultRevenue: profile.defaultRevenueAccountId === acc.id,
          linesCount: 0,
          debit: 0,
          credit: 0,
        });
      }

      for (const line of ccLines) {
        const existing = breakdownMap.get(line.accountId) ?? {
          accountId: line.account.id,
          code: line.account.code,
          name: line.account.name,
          nameAr: line.account.nameAr,
          accountType: line.account.accountType,
          isMapped: mappedAccountIdSet.has(line.accountId),
          isDefaultExpense: profile.defaultExpenseAccountId === line.accountId,
          isDefaultRevenue: profile.defaultRevenueAccountId === line.accountId,
          linesCount: 0,
          debit: 0,
          credit: 0,
        };
        existing.linesCount += 1;
        existing.debit += Number(line.debit);
        existing.credit += Number(line.credit);
        breakdownMap.set(line.accountId, existing);
      }

      const accountBreakdown = Array.from(breakdownMap.values()).sort((a, b) =>
        a.code.localeCompare(b.code)
      );

      return {
        ...cc,
        profile,
        branch,
        manager,
        defaultExpenseAccount: defaultExpenseAccount
          ? {
              id: defaultExpenseAccount.id,
              code: defaultExpenseAccount.code,
              name: defaultExpenseAccount.name,
              nameAr: defaultExpenseAccount.nameAr,
              accountType: defaultExpenseAccount.accountType,
            }
          : null,
        defaultRevenueAccount: defaultRevenueAccount
          ? {
              id: defaultRevenueAccount.id,
              code: defaultRevenueAccount.code,
              name: defaultRevenueAccount.name,
              nameAr: defaultRevenueAccount.nameAr,
              accountType: defaultRevenueAccount.accountType,
            }
          : null,
        linkedAccounts: linkedAccounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          nameAr: a.nameAr,
          accountType: a.accountType,
        })),
        metrics: {
          journalLinesCount: ccLines.length,
          journalDebit,
          journalCredit,
          expensesCount: ccExpenses.length,
          expensesTotal,
          assetsCount: ccAssets.length,
          assetsValue,
          linkedAccountsCount: breakdownMap.size,
          actualSpend,
          budgetUtilizationPct,
        },
        accountBreakdown,
        connections: {
          journals: ccLines.slice(0, 15).map((l) => ({
            id: l.id,
            entryNumber: l.journalEntry.entryNumber,
            entryDate: l.journalEntry.entryDate.toISOString().slice(0, 10),
            status: l.journalEntry.status,
            accountCode: l.account.code,
            accountName: l.account.name,
            accountNameAr: l.account.nameAr,
            description: l.description || l.journalEntry.description || "",
            debit: Number(l.debit),
            credit: Number(l.credit),
          })),
          expenses: ccExpenses.slice(0, 15).map((e) => ({
            id: e.id,
            expenseNumber: e.expenseNumber,
            expenseDate: e.expenseDate.toISOString().slice(0, 10),
            category: e.category || "",
            description: e.description,
            total: Number(e.total),
            status: e.status,
          })),
          assets: ccAssets.slice(0, 15).map((a) => ({
            id: a.id,
            assetCode: a.assetCode,
            name: a.name,
            nameAr: a.nameAr,
            category: a.category || "",
            purchaseCost: Number(a.purchaseCost),
            netBookValue: Math.max(
              0,
              Number(a.purchaseCost) - Number(a.accumulatedDepreciation)
            ),
            status: a.status,
          })),
        },
      };
    });

    return NextResponse.json({
      costCenters,
      currency: workspace.defaultCurrency || "SAR",
      options: {
        chartAccounts: chartAccounts.map((a) => ({
          id: a.id,
          code: a.code,
          name: a.name,
          nameAr: a.nameAr,
          accountType: a.accountType,
          isGroup: a.isGroup,
          balance: Number(a.balance),
        })),
        branches,
        employees,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load cost centers");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("accounting", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const code = cleanOptionalString(body.code);
    const name = cleanOptionalString(body.name);
    if (!code || !name) {
      return NextResponse.json(
        { error: "Cost center code and name are required." },
        { status: 400 }
      );
    }

    const parentId = cleanOptionalString(body.parentId);
    const isActive =
      typeof body.status === "string"
        ? body.status.toUpperCase() !== "INACTIVE"
        : body.isActive !== false;

    const profile = normalizeCostCenterProfile(body.profile ?? body);

    const costCenter = await prisma.costCenter.create({
      data: {
        workspaceId: workspace.id,
        code,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        parentId,
        description: cleanOptionalString(body.description),
        isActive,
      },
      include: {
        parent: { select: { id: true, code: true, name: true, nameAr: true } },
      },
    });

    const nextSettings = writeCostCenterProfile(
      workspace.accountingSettings,
      costCenter.id,
      profile
    );
    await prisma.workspace.update({
      where: { id: workspace.id },
      data: { accountingSettings: nextSettings as never },
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "ACCOUNTING",
      action: "CREATE",
      entityType: "CostCenter",
      entityId: costCenter.id,
      entityLabel: `${costCenter.code} - ${costCenter.name}`,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ costCenter: { ...costCenter, profile } }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create cost center");
  }
}
