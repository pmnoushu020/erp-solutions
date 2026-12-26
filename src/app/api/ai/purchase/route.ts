import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";
import { logActivity } from "@/lib/employees";
import {
  AI_PACKAGES,
  readAiWorkspaceState,
  type AiPurchaseRecord,
} from "@/lib/ai-assistant";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("ai_assistant", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const ws = await getOrCreateDefaultWorkspace();
    if (!auth.user.isPlatformOwner && !ws.enabledModules.includes("ai.assistant")) {
      return NextResponse.json(
        {
          error: "AI Assistant add-on is not enabled for this workspace. Grant access in Settings → Apps Manager.",
          code: "MODULE_DISABLED",
        },
        { status: 403 }
      );
    }
    const body = await request.json();
    const packageId = String(body.packageId || "");
    const pkg = AI_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) {
      return NextResponse.json(
        { error: "Selected AI credit package not found." },
        { status: 400 }
      );
    }

    const treasuryAccountId = cleanOptionalString(body.treasuryAccountId);
    const recordExpense = Boolean(body.recordExpense && treasuryAccountId);
    let treasuryName: string | null = null;

    if (treasuryAccountId) {
      const treasury = await prisma.treasuryAccount.findUnique({
        where: { id: treasuryAccountId },
      });
      if (!treasury || treasury.workspaceId !== ws.id) {
        return NextResponse.json(
          { error: "Selected treasury account not found." },
          { status: 404 }
        );
      }
      treasuryName = treasury.name;

      if (recordExpense) {
        const expCount = await prisma.expense.count({ where: { workspaceId: ws.id } });
        const expNumber = `EXP-${String(expCount + 1).padStart(5, "0")}`;
        await prisma.$transaction([
          prisma.expense.create({
            data: {
              workspaceId: ws.id,
              expenseNumber: expNumber,
              treasuryAccountId: treasury.id,
              category: "Software & AI Subscriptions",
              vendor: "ERP AI Credits Store",
              description: `AI Credits Purchase — ${pkg.name} (${pkg.credits} credits)`,
              amount: pkg.price,
              taxRate: 0,
              taxAmount: 0,
              total: pkg.price,
              taxType: "NO_TAX",
              currency: ws.defaultCurrency || "SAR",
              paymentMethod: treasury.type === "BANK" ? "BANK_TRANSFER" : "CASH",
              status: "APPROVED",
            },
          }),
          prisma.treasuryAccount.update({
            where: { id: treasury.id },
            data: {
              currentBalance: { decrement: pkg.price },
            },
          }),
        ]);
      }
    }

    const state = readAiWorkspaceState(ws.systemSettings);
    const purchase: AiPurchaseRecord = {
      id: `aip-${Date.now().toString(36)}`,
      invoiceRef: `AIC-${Date.now().toString().slice(-6)}`,
      packageId: pkg.id,
      packageName: pkg.name,
      credits: pkg.credits,
      amount: pkg.price,
      currency: ws.defaultCurrency || "SAR",
      buyerName: auth.user.fullName,
      treasuryName,
      purchasedAt: new Date().toISOString(),
    };

    const nextState = {
      ...state,
      creditsBalance: state.creditsBalance + pkg.credits,
      totalPurchased: state.totalPurchased + pkg.credits,
      unlockedTier:
        state.unlockedTier === "pro" || pkg.unlockTier === "pro"
          ? ("pro" as const)
          : ("standard" as const),
      purchases: [purchase, ...state.purchases].slice(0, 50),
    };

    const sysRoot =
      ws.systemSettings &&
      typeof ws.systemSettings === "object" &&
      !Array.isArray(ws.systemSettings)
        ? (ws.systemSettings as Record<string, unknown>)
        : {};

    await prisma.workspace.update({
      where: { id: ws.id },
      data: {
        systemSettings: { ...sysRoot, ai: nextState } as never,
      },
    });

    await logActivity({
      workspaceId: ws.id,
      module: "AI_ASSISTANT",
      action: "PURCHASE",
      entityType: "AiPackage",
      entityId: purchase.id,
      entityLabel: `${pkg.name} (+${pkg.credits} AI Credits)`,
      actorName: auth.user.fullName,
      amount: pkg.price,
      currency: ws.defaultCurrency || "SAR",
    });

    return NextResponse.json(
      {
        ok: true,
        purchase,
        creditsBalance: nextState.creditsBalance,
        totalPurchased: nextState.totalPurchased,
        unlockedTier: nextState.unlockedTier,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to purchase AI credits");
  }
}
