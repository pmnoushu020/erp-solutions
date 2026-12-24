import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { round2, toNumber } from "@/lib/calculations";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const name = cleanOptionalString(body.name);
    if (!name) {
      return NextResponse.json(
        { error: "Shipping option name is required." },
        { status: 400 }
      );
    }

    const optionType =
      body.optionType === "COD_FEE" ? "COD_FEE" : "SHIPPING";
    const fee = round2(Math.max(0, toNumber(body.fee, 0)));
    const taxRate = round2(
      Math.max(0, Math.min(100, toNumber(body.taxRate, Number(workspace.defaultTaxRate))))
    );

    const option = await prisma.shippingOption.create({
      data: {
        workspaceId: workspace.id,
        name,
        nameAr: cleanOptionalString(body.nameAr),
        optionType,
        fee,
        taxRate,
        taxLabel: cleanOptionalString(body.taxLabel),
        account: cleanOptionalString(body.account) ?? "Shipping Income",
        description: cleanOptionalString(body.description),
        isActive: body.isActive !== false,
      },
    });

    return NextResponse.json({ option }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create shipping option");
  }
}
