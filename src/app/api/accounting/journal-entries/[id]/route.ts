import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { findBlockingClosedPeriod, readAccountingSettings } from "@/lib/accounting";
import { logActivity } from "@/lib/employees";
import { requireAuthorizedUser } from "@/lib/auth";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const entry = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
      include: {
        lines: {
          include: {
            account: { select: { id: true, code: true, name: true, nameAr: true } },
            costCenter: { select: { id: true, code: true, name: true, nameAr: true } },
          },
        },
      },
    });
    if (!entry) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }
    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error, "Failed to load journal entry");
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const existing = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }

    // Status-only or lightweight metadata update (e.g. Post quick button)
    if (body.lines === undefined) {
      const existingClosed = findBlockingClosedPeriod(
        workspace.accountingSettings,
        existing.entryDate
      );
      if (existingClosed) {
        return NextResponse.json(
          {
            error: `Entry date falls inside locked period "${existingClosed.name}" (${existingClosed.startDate} to ${existingClosed.endDate}).`,
          },
          { status: 400 }
        );
      }

      const entry = await prisma.journalEntry.update({
        where: { id },
        data: {
          status: cleanOptionalString(body.status) ?? existing.status,
          description:
            body.description !== undefined
              ? cleanOptionalString(body.description)
              : existing.description,
          notes: body.notes !== undefined ? cleanOptionalString(body.notes) : existing.notes,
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

      return NextResponse.json({ entry });
    }

    // Full edit with lines validation
    const settings = readAccountingSettings(workspace.accountingSettings);
    const jc = settings.journalConfig;

    if (!jc.enabled) {
      return NextResponse.json(
        { error: "Journal Entries module is disabled in Accounting Settings." },
        { status: 400 }
      );
    }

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

    const nextEntryDate = body.entryDate
      ? new Date(String(body.entryDate))
      : existing.entryDate;

    const existingClosed = findBlockingClosedPeriod(
      workspace.accountingSettings,
      existing.entryDate
    );
    if (existingClosed) {
      return NextResponse.json(
        {
          error: `Original entry date falls inside locked period "${existingClosed.name}" (${existingClosed.startDate} to ${existingClosed.endDate}).`,
        },
        { status: 400 }
      );
    }
    const nextClosed = findBlockingClosedPeriod(
      workspace.accountingSettings,
      nextEntryDate
    );
    if (nextClosed) {
      return NextResponse.json(
        {
          error: `New entry date falls inside locked period "${nextClosed.name}" (${nextClosed.startDate} to ${nextClosed.endDate}).`,
        },
        { status: 400 }
      );
    }

    const nextEntryNumber =
      cleanOptionalString(body.entryNumber) ?? existing.entryNumber;
    if (nextEntryNumber !== existing.entryNumber) {
      const duplicate = await prisma.journalEntry.findFirst({
        where: {
          workspaceId: workspace.id,
          entryNumber: nextEntryNumber,
          id: { not: existing.id },
        },
        select: { id: true },
      });
      if (duplicate) {
        return NextResponse.json(
          { error: `Entry number "${nextEntryNumber}" is already in use.` },
          { status: 409 }
        );
      }
    }

    const exchangeRate = Math.max(
      0.0001,
      toNumber(body.exchangeRate, Number(existing.exchangeRate) || 1)
    );

    const entry = await prisma.$transaction(async (tx) => {
      await tx.journalEntryLine.deleteMany({
        where: { journalEntryId: existing.id },
      });

      return tx.journalEntry.update({
        where: { id: existing.id },
        data: {
          entryNumber: nextEntryNumber,
          entryDate: nextEntryDate,
          currency: cleanOptionalString(body.currency) ?? existing.currency,
          exchangeRate,
          referenceNo:
            body.referenceNo !== undefined
              ? cleanOptionalString(body.referenceNo)
              : existing.referenceNo,
          description:
            body.description !== undefined
              ? cleanOptionalString(body.description)
              : existing.description,
          status: cleanOptionalString(body.status) ?? existing.status,
          totalDebit,
          totalCredit,
          notes:
            body.notes !== undefined
              ? cleanOptionalString(body.notes)
              : existing.notes,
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
    });

    await logActivity({
      workspaceId: workspace.id,
      module: "ACCOUNTING",
      action: "UPDATE",
      entityType: "JournalEntry",
      entityId: entry.id,
      entityLabel: entry.entryNumber,
      actorName: auth.user.fullName,
    });

    return NextResponse.json({ entry });
  } catch (error) {
    return handleApiError(error, "Failed to update journal entry");
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    const workspace = await getOrCreateDefaultWorkspace();
    const existing = await prisma.journalEntry.findFirst({
      where: { id, workspaceId: workspace.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Journal entry not found." }, { status: 404 });
    }

    await prisma.journalEntry.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete journal entry");
  }
}
