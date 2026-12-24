import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { requireAuthorizedUser } from "@/lib/auth";

function formatEstimateNumber(
  prefix: string,
  nextNumber: number,
  padding: number
): string {
  const safeNext = Math.max(1, Math.floor(nextNumber));
  const safePad = Math.max(1, Math.min(12, Math.floor(padding)));
  return `${prefix}${String(safeNext).padStart(safePad, "0")}`;
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("sales", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    return NextResponse.json({
      estimatesEnabled: workspace.estimatesEnabled,
      estimatePrefix: workspace.estimatePrefix,
      estimateNextNumber: workspace.estimateNextNumber,
      estimateNumberPadding: workspace.estimateNumberPadding,
      nextEstimateNumberFormatted: formatEstimateNumber(
        workspace.estimatePrefix,
        workspace.estimateNextNumber,
        workspace.estimateNumberPadding
      ),
      estimateApplyOffers: workspace.estimateApplyOffers,
      estimateAllowManualItems: workspace.estimateAllowManualItems,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load estimates settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("sales", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const body = await request.json();

    const estimatePrefix =
      typeof body.estimatePrefix === "string"
        ? body.estimatePrefix
        : workspace.estimatePrefix;

    const rawNext = Number(body.estimateNextNumber);
    const estimateNextNumber =
      Number.isFinite(rawNext) && rawNext >= 1
        ? Math.floor(rawNext)
        : workspace.estimateNextNumber;

    const rawPad = Number(body.estimateNumberPadding);
    const estimateNumberPadding =
      Number.isFinite(rawPad) && rawPad >= 1 && rawPad <= 12
        ? Math.floor(rawPad)
        : workspace.estimateNumberPadding;

    const updated = await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        estimatesEnabled:
          typeof body.estimatesEnabled === "boolean"
            ? body.estimatesEnabled
            : workspace.estimatesEnabled,
        estimatePrefix,
        estimateNextNumber,
        estimateNumberPadding,
        estimateApplyOffers:
          typeof body.estimateApplyOffers === "boolean"
            ? body.estimateApplyOffers
            : workspace.estimateApplyOffers,
        estimateAllowManualItems:
          typeof body.estimateAllowManualItems === "boolean"
            ? body.estimateAllowManualItems
            : workspace.estimateAllowManualItems,
      },
    });

    return NextResponse.json({
      estimatesEnabled: updated.estimatesEnabled,
      estimatePrefix: updated.estimatePrefix,
      estimateNextNumber: updated.estimateNextNumber,
      estimateNumberPadding: updated.estimateNumberPadding,
      nextEstimateNumberFormatted: formatEstimateNumber(
        updated.estimatePrefix,
        updated.estimateNextNumber,
        updated.estimateNumberPadding
      ),
      estimateApplyOffers: updated.estimateApplyOffers,
      estimateAllowManualItems: updated.estimateAllowManualItems,
    });
  } catch (error) {
    return handleApiError(error, "Failed to save estimates settings");
  }
}
