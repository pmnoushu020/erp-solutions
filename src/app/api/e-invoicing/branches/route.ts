import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { getSubscriptionQuotas } from "@/lib/system-settings";
import { requireAuthorizedUser } from "@/lib/auth";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "create");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { maxBranches, subscription } = getSubscriptionQuotas(
      workspace.systemSettings
    );
    const currentBranches = await prisma.zatcaBranch.count({
      where: { workspaceId: workspace.id },
    });
    if (currentBranches >= maxBranches) {
      return NextResponse.json(
        {
          error: `Branch limit reached (${currentBranches}/${maxBranches} on ${subscription.planName}). Increase Branches in Settings → Subscription & Plan.`,
          code: "BRANCH_LIMIT_REACHED",
        },
        { status: 403 }
      );
    }

    const body = await request.json();

    const branchName =
      typeof body.branchName === "string" ? body.branchName.trim() : "";
    if (!branchName) {
      return NextResponse.json(
        { error: "Branch name is required." },
        { status: 400 }
      );
    }

    const branchCode =
      cleanOptionalString(body.branchCode) ??
      `BR-${String(Date.now()).slice(-3)}`;

    const branch = await prisma.zatcaBranch.create({
      data: {
        workspaceId: workspace.id,
        branchName,
        branchCode,
        city: cleanOptionalString(body.city),
        egsSerial: cleanOptionalString(body.egsSerial),
        otp: cleanOptionalString(body.otp),
        certificateStatus: cleanOptionalString(body.otp)
          ? "COMPLIANCE"
          : "NOT_CONNECTED",
      },
    });

    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to create branch");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const id = typeof body.id === "string" ? body.id : "";
    if (!id) {
      return NextResponse.json(
        { error: "Branch id is required." },
        { status: 400 }
      );
    }

    const validCerts = ["NOT_CONNECTED", "COMPLIANCE", "PRODUCTION"];

    const branch = await prisma.zatcaBranch.update({
      where: { id },
      data: {
        ...(typeof body.branchName === "string" && body.branchName.trim()
          ? { branchName: body.branchName.trim() }
          : {}),
        ...(body.city !== undefined
          ? { city: cleanOptionalString(body.city) }
          : {}),
        ...(body.egsSerial !== undefined
          ? { egsSerial: cleanOptionalString(body.egsSerial) }
          : {}),
        ...(body.otp !== undefined
          ? { otp: cleanOptionalString(body.otp) }
          : {}),
        ...(validCerts.includes(body.certificateStatus)
          ? { certificateStatus: body.certificateStatus }
          : {}),
        ...(typeof body.isActive === "boolean"
          ? { isActive: body.isActive }
          : {}),
      },
    });

    return NextResponse.json({ branch });
  } catch (error) {
    return handleApiError(error, "Failed to update branch");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "delete");
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json(
        { error: "Branch id is required." },
        { status: 400 }
      );
    }

    await prisma.zatcaBranch.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, "Failed to delete branch");
  }
}
