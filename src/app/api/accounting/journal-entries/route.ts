import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  ensureStarterChartOfAccounts,
  findBlockingClosedPeriod,
  formatJournalEntryNumber,
  readAccountingSettings,
} from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";
import { syncExistingUnpostedPurchasesOnce } from "@/lib/purchase-journal";

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    await ensureStarterChartOfAccounts(workspace.id);
    await syncExistingUnpostedPurchasesOnce(workspace.id);

    const [entries, accounts, costCenters] = await Promise.all([
      prisma.journalEntry.findMany({
        where: { workspaceId: workspace.id },
        orderBy: [{ entryDate: "desc" }, { createdAt: "desc" }],
        include: {
          lines: {
            include: {
              account: { select: { id: true, code: true, name: true, nameAr: true } },
              costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
            },
          },
        },
      }),
      prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true, isGroup: false },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true },
      }),
      prisma.costCenter.findMany({
        where: { workspaceId: workspace.id, isActive: true },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true },
      }),
    ]);

    const settings = readAccountingSettings(workspace.accountingSettings);
    const root =
      workspace.accountingSettings &&
      typeof workspace.accountingSettings === "object" &&
      !Array.isArray(workspace.accountingSettings)
        ? (workspace.accountingSettings as Record<string, unknown>)
        : {};
    const customFieldsConfig =
      root["journal-custom-fields"] &&
      typeof root["journal-custom-fields"] === "object" &&
      !Array.isArray(root["journal-custom-fields"])
        ? root["journal-custom-fields"]
        : { title: "Journal Entry More Information", titleAr: "معلومات إضافية لقيد اليومية", fields: [] };

    return NextResponse.json({
      entries,
      accounts,
      costCenters,
      journalConfig: settings.journalConfig,
      customFieldsConfig,
      nextEntryNumber: formatJournalEntryNumber(
        settings.journalConfig.prefix,
        settings.journalConfig.nextNumber,
        settings.journalConfig.numberPadding
      ),
    });
  } catch (error) {
    return handleApiError(error, "Failed to load journal entries");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("accounting", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const settings = readAccountingSettings(workspace.accountingSettings);
    const jc = settings.journalConfig;

    if (!jc.enabled) {
      return NextResponse.json(
        { error: "Journal Entries module is disabled in Accounting Settings." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    const parsedLines = rawLines
      .map((line: Record<string, unknown>) => ({
        accountId: cleanOptionalString(line.accountId),
        costCenterId: cleanOptionalString(line.costCenterId),
        description: cleanOptionalString(line.description),
        debit: round2(Math.max(0, toNumber(line.debit, 0))),
        credit: round2(Math.max(0, toNumber(line.credit, 0))),
      }))
      .filter(
        (l: { accountId: string | null; debit: number; credit: number }) =>
          l.accountId && (l.debit > 0 || l.credit > 0)
      );

    if (parsedLines.length < 2) {
      return NextResponse.json(
        { error: "At least two journal lines with debit or credit amounts are required." },
        { status: 400 }
      );
    }

    const totalDebit = round2(
      parsedLines.reduce((sum: number, l: { debit: number }) => sum + l.debit, 0)
    );
    const totalCredit = round2(
      parsedLines.reduce((sum: number, l: { credit: number }) => sum + l.credit, 0)
    );

    if (jc.requireBalancedEntry && Math.abs(totalDebit - totalCredit) > 0.01) {
      return NextResponse.json(
        { error: "Journal entry must be balanced (Total Debit must equal Total Credit)." },
        { status: 400 }
      );
    }

    const entryNumber =
      cleanOptionalString(body.entryNumber) ??
      formatJournalEntryNumber(jc.prefix, jc.nextNumber, jc.numberPadding);

    const entryDate = body.entryDate ? new Date(String(body.entryDate)) : new Date();
    const closedPeriod = findBlockingClosedPeriod(
      workspace.accountingSettings,
      entryDate
    );
    if (closedPeriod) {
      return NextResponse.json(
        {
          error: `Entry date falls inside locked period "${closedPeriod.name}" (${closedPeriod.startDate} to ${closedPeriod.endDate}).`,
        },
        { status: 400 }
      );
    }
    const exchangeRate = Math.max(0.0001, toNumber(body.exchangeRate, 1));

    const entry = await prisma.journalEntry.create({
      data: {
        workspaceId: workspace.id,
        entryNumber,
        entryDate,
        currency: cleanOptionalString(body.currency) ?? workspace.defaultCurrency,
        exchangeRate,
        referenceNo: cleanOptionalString(body.referenceNo),
        sourceType: cleanOptionalString(body.sourceType) ?? "MANUAL",
        description: cleanOptionalString(body.description),
        status: cleanOptionalString(body.status) ?? jc.defaultStatus,
        totalDebit,
        totalCredit,
        notes: cleanOptionalString(body.notes),
        customFields:
          body.customFields && typeof body.customFields === "object"
            ? (body.customFields as object)
            : undefined,
        lines: {
          create: parsedLines.map(
            (l: {
              accountId: string;
              costCenterId: string | null;
              description: string | null;
              debit: number;
              credit: number;
            }) => ({
              accountId: l.accountId,
              costCenterId: l.costCenterId,
              description: l.description,
              debit: l.debit,
              credit: l.credit,
            })
          ),
        },
      },
      include: {
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, nameAr: true } },
            costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
          },
        },
      },
    });

    if (!cleanOptionalString(body.entryNumber)) {
      const existingRoot =
        workspace.accountingSettings &&
        typeof workspace.accountingSettings === "object" &&
        !Array.isArray(workspace.accountingSettings)
          ? (workspace.accountingSettings as Record<string, unknown>)
          : {};
      const nextSettings = {
        ...existingRoot,
        ...settings,
        journalConfig: {
          ...jc,
          nextNumber: jc.nextNumber + 1,
        },
      };
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: { accountingSettings: nextSettings as unknown as object },
      });
    }

    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create journal entry");
  }
}
