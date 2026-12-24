import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();

    const code =
      typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const symbol =
      typeof body.symbol === "string" && body.symbol.trim()
        ? body.symbol.trim()
        : code;

    if (!code || code.length < 2 || code.length > 6 || !name) {
      return NextResponse.json(
        { error: "Valid currency code (2-6 chars) and name are required." },
        { status: 400 }
      );
    }

    const rateNum = Number(body.exchangeRate);
    const exchangeRate =
      Number.isFinite(rateNum) && rateNum > 0 ? rateNum : 1;

    const isDefault = Boolean(body.isDefault);

    const currency = await prisma.$transaction(async (tx) => {
      if (isDefault) {
        await tx.currencyConfig.updateMany({
          where: { workspaceId: workspace.id },
          data: { isDefault: false },
        });
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { defaultCurrency: code },
        });
      }

      return tx.currencyConfig.upsert({
        where: {
          workspaceId_code: { workspaceId: workspace.id, code },
        },
        update: {
          name,
          nameAr: cleanOptionalString(body.nameAr),
          symbol,
          exchangeRate,
          isDefault,
          isActive: true,
        },
        create: {
          workspaceId: workspace.id,
          code,
          name,
          nameAr: cleanOptionalString(body.nameAr),
          symbol,
          exchangeRate,
          isDefault,
          isActive: true,
        },
      });
    });

    return NextResponse.json({ currency }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to save currency");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const code =
      typeof body.code === "string" ? body.code.trim().toUpperCase() : "";

    if (!code) {
      return NextResponse.json(
        { error: "Currency code is required." },
        { status: 400 }
      );
    }

    const currency = await prisma.$transaction(async (tx) => {
      if (body.isDefault === true) {
        await tx.currencyConfig.updateMany({
          where: { workspaceId: workspace.id },
          data: { isDefault: false },
        });
        await tx.workspace.update({
          where: { id: workspace.id },
          data: { defaultCurrency: code },
        });
      }

      return tx.currencyConfig.update({
        where: {
          workspaceId_code: { workspaceId: workspace.id, code },
        },
        data: {
          ...(typeof body.isActive === "boolean"
            ? { isActive: body.isActive }
            : {}),
          ...(body.isDefault === true
            ? { isDefault: true, isActive: true }
            : {}),
        },
      });
    });

    return NextResponse.json({ currency });
  } catch (error) {
    return handleApiError(error, "Failed to update currency");
  }
}
