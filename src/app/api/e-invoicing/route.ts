import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { getSubscriptionQuotas } from "@/lib/system-settings";
import { requireAuthorizedUser } from "@/lib/auth";

const DEFAULT_TAX_CODES = [
  {
    taxCategory: "Z",
    name: "Zero Rated (Export / Qualifying Goods)",
    nameAr: "خاضع لنسبة الصفر (تصدير / سلع مؤهلة)",
    rate: 0,
    zatcaReasonCode: "VATEX-SA-32",
    description: "Export of goods or services outside KSA (0% VAT)",
  },
  {
    taxCategory: "E",
    name: "Exempt from VAT",
    nameAr: "معفى من الضريبة",
    rate: 0,
    zatcaReasonCode: "VATEX-SA-29",
    description: "Financial services / residential real estate exempt supplies",
  },
  {
    taxCategory: "O",
    name: "Not Subject to VAT",
    nameAr: "غير خاضع للضريبة",
    rate: 0,
    zatcaReasonCode: "VATEX-SA-OOS",
    description: "Out of scope supplies not subject to Saudi VAT",
  },
];

async function getOrInitEInvoicing(workspaceId: string) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
  });

  let settings = await prisma.zatcaSettings.findUnique({
    where: { workspaceId },
  });

  if (!settings) {
    settings = await prisma.zatcaSettings.create({
      data: {
        workspaceId,
        organizationName: workspace?.name ?? "ERP Solutions",
        vatNumber: workspace?.vatNumber ?? null,
        crNumber: workspace?.crNumber ?? null,
        address: workspace?.address ?? null,
        industryCategory: "General",
        commonName: workspace?.name ?? "ERP Solutions",
        phase: "PHASE_1",
        environment: "SANDBOX",
        sendingMode: "MANUAL",
      },
    });
  }

  let branches = await prisma.zatcaBranch.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
  });

  if (branches.length === 0) {
    const createdBranch = await prisma.zatcaBranch.create({
      data: {
        workspaceId,
        branchName: "Main Branch",
        branchCode: "BR-001",
        city: "Riyadh",
        egsSerial: "1-ERP|2-POS|3-001",
        certificateStatus: "NOT_CONNECTED",
      },
    });
    branches = [createdBranch];
  }

  let taxCodes = await prisma.zatcaTaxCode.findMany({
    where: { workspaceId },
    orderBy: { createdAt: "asc" },
  });

  if (taxCodes.length === 0) {
    await prisma.zatcaTaxCode.createMany({
      data: DEFAULT_TAX_CODES.map((tc) => ({
        workspaceId,
        ...tc,
      })),
    });
    taxCodes = await prisma.zatcaTaxCode.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "asc" },
    });
  }

  return { settings, branches, taxCodes };
}

export async function GET() {
  try {
    const auth = await requireAuthorizedUser("dashboard", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const data = await getOrInitEInvoicing(workspace.id);
    const { subscription, maxBranches } = getSubscriptionQuotas(
      workspace.systemSettings
    );
    return NextResponse.json({
      ...data,
      branchQuota: {
        branchesCount: data.branches.length,
        maxBranches,
        planName: subscription.planName,
        planNameAr: subscription.planNameAr,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load E-Invoicing settings");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAuthorizedUser("dashboard", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const workspace = await getOrCreateDefaultWorkspace();
    const { settings: current } = await getOrInitEInvoicing(workspace.id);
    const body = await request.json();

    const validPhases = ["PHASE_1", "PHASE_2"];
    const validEnvs = ["SANDBOX", "SIMULATION", "PRODUCTION"];
    const validModes = ["MANUAL", "AUTO_ON_ISSUE", "SCHEDULED"];

    const settings = await prisma.zatcaSettings.update({
      where: { id: current.id },
      data: {
        organizationName:
          cleanOptionalString(body.organizationName) ?? current.organizationName,
        vatNumber:
          body.vatNumber !== undefined
            ? cleanOptionalString(body.vatNumber)
            : current.vatNumber,
        crNumber:
          body.crNumber !== undefined
            ? cleanOptionalString(body.crNumber)
            : current.crNumber,
        industryCategory:
          cleanOptionalString(body.industryCategory) ?? current.industryCategory,
        commonName:
          cleanOptionalString(body.commonName) ?? current.commonName,
        city:
          body.city !== undefined
            ? cleanOptionalString(body.city)
            : current.city,
        address:
          body.address !== undefined
            ? cleanOptionalString(body.address)
            : current.address,
        phase: validPhases.includes(body.phase) ? body.phase : current.phase,
        environment: validEnvs.includes(body.environment)
          ? body.environment
          : current.environment,
        sendingMode: validModes.includes(body.sendingMode)
          ? body.sendingMode
          : current.sendingMode,
        autoClearB2B:
          typeof body.autoClearB2B === "boolean"
            ? body.autoClearB2B
            : current.autoClearB2B,
        autoReportB2C:
          typeof body.autoReportB2C === "boolean"
            ? body.autoReportB2C
            : current.autoReportB2C,
      },
    });

    return NextResponse.json({ settings });
  } catch (error) {
    return handleApiError(error, "Failed to update E-Invoicing settings");
  }
}
