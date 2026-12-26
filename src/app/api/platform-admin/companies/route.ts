import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import {
  provisionCompanyWorkspace,
  requirePlatformOwner,
} from "@/lib/platform-admin";
import {
  SUBSCRIPTION_PLAN_PRESETS,
  CUSTOMER_TYPES,
  getSubscriptionQuotas,
  readUpgradeRequests,
} from "@/lib/system-settings";
import { SAAS_MODULE_REGISTRY } from "@/lib/modules";
import { PLATFORM_OWNER_USERNAME } from "@/lib/auth-shared";
import {
  COUNTRY_ZONE_PRESETS,
  getCountryPreset,
  readWorkspaceCountryProfile,
} from "@/lib/country-presets";

export async function GET() {
  try {
    const auth = await requirePlatformOwner();
    if (auth.errorResponse) return auth.errorResponse;

    const workspaces = await prisma.workspace.findMany({
      orderBy: [{ createdAt: "asc" }],
      include: {
        users: {
          orderBy: [{ isSuperAdmin: "desc" }, { createdAt: "asc" }],
          select: {
            id: true,
            fullName: true,
            username: true,
            email: true,
            phone: true,
            isSuperAdmin: true,
            isActive: true,
            lastLoginAt: true,
            role: { select: { name: true } },
          },
        },
        zatcaBranches: {
          orderBy: [{ createdAt: "asc" }],
          select: {
            id: true,
            branchCode: true,
            branchName: true,
            city: true,
            isActive: true,
          },
        },
        _count: {
          select: {
            employees: true,
            clients: true,
            suppliers: true,
            invoices: true,
            purchaseInvoices: true,
          },
        },
      },
    });

    const companies = workspaces.map((ws) => {
      const { subscription, maxUsers, maxBranches } = getSubscriptionQuotas(
        ws.systemSettings
      );
      const upgradeRequests = readUpgradeRequests(ws.systemSettings);
      const pendingRequestsCount = upgradeRequests.filter(
        (r) => r.status === "PENDING"
      ).length;
      const countryProfile = readWorkspaceCountryProfile(
        ws.systemSettings,
        ws.defaultCurrency
      );
      const portalUsersCount = ws.users.filter(
        (u) =>
          !(
            ws.slug === "default" &&
            u.username.toLowerCase() === PLATFORM_OWNER_USERNAME
          )
      ).length;

      return {
        id: ws.id,
        slug: ws.slug,
        isRootPlatform: ws.slug === "default",
        name: ws.name,
        nameAr: ws.nameAr,
        vatNumber: ws.vatNumber,
        crNumber: ws.crNumber,
        address: ws.address,
        defaultCurrency: ws.defaultCurrency,
        defaultLanguage: ws.defaultLanguage,
        defaultTaxRate: Number(ws.defaultTaxRate),
        enabledModules: ws.enabledModules,
        countryProfile,
        subscription,
        maxUsers,
        maxBranches,
        usersCount: portalUsersCount,
        branchesCount: ws.zatcaBranches.length,
        users: ws.users.map((u) => ({
          ...u,
          roleName: u.role?.name ?? null,
        })),
        branches: ws.zatcaBranches,
        stats: ws._count,
        upgradeRequests,
        pendingRequestsCount,
        createdAt: ws.createdAt,
      };
    });

    return NextResponse.json({
      companies,
      presets: SUBSCRIPTION_PLAN_PRESETS,
      customerTypes: CUSTOMER_TYPES,
      modules: SAAS_MODULE_REGISTRY,
      countryPresets: COUNTRY_ZONE_PRESETS,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load platform companies");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePlatformOwner();
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const name = cleanOptionalString(body.name);
    const adminUsername = (cleanOptionalString(body.adminUsername) || "").toLowerCase();
    const adminPassword =
      typeof body.adminPassword === "string" ? body.adminPassword : "";

    if (!name) {
      return NextResponse.json(
        { error: "Company name is required." },
        { status: 400 }
      );
    }
    if (!adminUsername || adminUsername.length < 3) {
      return NextResponse.json(
        { error: "Company Admin username must be at least 3 characters." },
        { status: 400 }
      );
    }
    if (adminPassword.length < 6) {
      return NextResponse.json(
        { error: "Company Admin password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const countryCode = cleanOptionalString(body.countryCode);
    const countryPreset = countryCode ? getCountryPreset(countryCode) : null;

    const result = await provisionCompanyWorkspace({
      name,
      nameAr: cleanOptionalString(body.nameAr),
      slug: cleanOptionalString(body.slug),
      countryCode: countryCode ?? undefined,
      vatNumber: cleanOptionalString(body.vatNumber),
      crNumber: cleanOptionalString(body.crNumber),
      address: cleanOptionalString(body.address),
      defaultCurrency:
        cleanOptionalString(body.defaultCurrency) ?? countryPreset?.currency ?? "SAR",
      defaultLanguage: cleanOptionalString(body.defaultLanguage) ?? "en",
      defaultTaxRate:
        body.defaultTaxRate !== undefined
          ? Number(body.defaultTaxRate)
          : countryPreset?.defaultTaxRate ?? 15,
      enabledModules: Array.isArray(body.enabledModules)
        ? body.enabledModules
        : undefined,
      subscription: body.subscription,
      adminFullName: cleanOptionalString(body.adminFullName) ?? undefined,
      adminUsername,
      adminPassword,
      adminEmail: cleanOptionalString(body.adminEmail),
      actorName: auth.user.fullName,
    });

    return NextResponse.json(
      {
        company: result.workspace,
        adminUser: {
          id: result.adminUser.id,
          username: result.adminUser.username,
          fullName: result.adminUser.fullName,
        },
        subscription: result.subscription,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to provision company workspace");
  }
}
