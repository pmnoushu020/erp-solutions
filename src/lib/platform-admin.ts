import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, requireAuthorizedUser } from "@/lib/auth";
import {
  DEFAULT_CURRENCIES,
  DEFAULT_LANGUAGES,
  getPlatformRootWorkspace,
} from "@/lib/workspace";
import { ensureDefaultRoles, logActivity } from "@/lib/employees";
import { ensureStarterChartOfAccounts } from "@/lib/accounting";
import {
  DEFAULT_SUBSCRIPTION,
  readSubscriptionConfig,
  type PaymentMethodItem,
  type SubscriptionPlanConfig,
} from "@/lib/system-settings";
import {
  getCountryPreset,
  inferCountryFromCurrency,
  type CountryZonePreset,
} from "@/lib/country-presets";
import {
  PLATFORM_OWNER_USERNAME,
  type ClientAuthUser,
} from "@/lib/auth-shared";

const DEFAULT_SEEDED_MODULES = [
  "sales.invoicing",
  "sales.estimates",
  "sales.credit_notes",
  "sales.payments",
  "clients.directory",
  "inventory.catalog",
  "purchases.orders",
  "finance.treasuries",
  "accounting.ledger",
  "employees.users",
  "reports.analytics",
  "ai.assistant",
];

/**
 * Ensures the SaaS Developer / Platform Owner account (`superadmin`) exists
 * on the root platform workspace without overwriting an updated password.
 */
export async function ensurePlatformOwnerSeeded() {
  const rootWs = await getPlatformRootWorkspace();
  const sys =
    rootWs.systemSettings &&
    typeof rootWs.systemSettings === "object" &&
    !Array.isArray(rootWs.systemSettings)
      ? (rootWs.systemSettings as Record<string, unknown>)
      : {};

  const existing = await prisma.user.findUnique({
    where: {
      workspaceId_username: {
        workspaceId: rootWs.id,
        username: PLATFORM_OWNER_USERNAME,
      },
    },
    select: { id: true, isSuperAdmin: true, isActive: true },
  });

  if (!existing) {
    const roles = await ensureDefaultRoles(rootWs.id);
    const adminRole =
      roles.find((r) => r.name === "Administrator") ?? roles[0] ?? null;
    await prisma.user.create({
      data: {
        workspaceId: rootWs.id,
        fullName: "Platform Super Admin",
        fullNameAr: "المشرف العام للمنصة",
        username: PLATFORM_OWNER_USERNAME,
        passwordHash: hashPassword("SuperAdmin@123"),
        isSuperAdmin: true,
        isActive: true,
        roleId: adminRole?.id ?? null,
        language: "en",
      },
    });
  } else if (!existing.isSuperAdmin || !existing.isActive) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { isSuperAdmin: true, isActive: true },
    });
  }

  const owners = Array.isArray(sys.platformOwnerUsernames)
    ? sys.platformOwnerUsernames.filter((v): v is string => typeof v === "string")
    : [];
  if (!owners.includes(PLATFORM_OWNER_USERNAME)) {
    await prisma.workspace.update({
      where: { id: rootWs.id },
      data: {
        systemSettings: {
          ...sys,
          platformOwnerUsernames: Array.from(
            new Set([...owners, PLATFORM_OWNER_USERNAME])
          ),
        } as never,
      },
    });
  }
}

export async function requirePlatformOwner(): Promise<
  | { user: ClientAuthUser; errorResponse: null }
  | { user: null; errorResponse: NextResponse }
> {
  const auth = await requireAuthorizedUser();
  if (auth.errorResponse) return auth;
  if (!auth.user.isPlatformOwner) {
    return {
      user: null,
      errorResponse: NextResponse.json(
        { error: "Platform Super Admin access required." },
        { status: 403 }
      ),
    };
  }
  return auth;
}

export function slugifyCompanyCode(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `co-${Date.now().toString(36)}`;
}

export async function generateUniqueCompanySlug(preferred: string): Promise<string> {
  const base = slugifyCompanyCode(preferred);
  let candidate = base;
  let seq = 2;
  while (
    await prisma.workspace.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${base}-${seq}`;
    seq += 1;
  }
  return candidate;
}

export interface ProvisionCompanyInput {
  name: string;
  nameAr?: string | null;
  slug?: string | null;
  countryCode?: string | null;
  vatNumber?: string | null;
  crNumber?: string | null;
  address?: string | null;
  defaultCurrency?: string;
  defaultLanguage?: string;
  defaultTaxRate?: number;
  enabledModules?: string[];
  subscription?: Partial<SubscriptionPlanConfig>;
  adminFullName?: string;
  adminUsername: string;
  adminPassword: string;
  adminEmail?: string | null;
  actorName?: string;
}

export function buildCountrySettingsBlock(
  preset: CountryZonePreset,
  companyName: string,
  companyNameAr?: string | null,
  vatNumber?: string | null,
  crNumber?: string | null,
  address?: string | null,
  currencyOverride?: string
) {
  const paymentMethods: PaymentMethodItem[] = preset.paymentMethods.map((pm) => ({
    ...pm,
    treasuryAccountId: "",
    isOnline: false,
    isActive: true,
  }));

  return {
    countryProfile: {
      countryCode: preset.code,
      countryName: preset.name,
      taxSystemName: preset.taxSystemName,
      taxIdLabel: preset.taxIdLabel,
      crNumberLabel: preset.crNumberLabel,
      defaultBankCountry: preset.defaultBankCountry,
      arabicEnabled: preset.arabicEnabled,
      timezone: preset.timezone,
    },
    businessDetails: {
      name: companyName,
      nameAr: companyNameAr || "",
      vatNumber: vatNumber || "",
      crNumber: crNumber || "",
      industry: "Trading & Services",
      email: "",
      phone: "",
      website: "",
      address: address || "",
      city: "",
      country: preset.code,
      postalCode: "",
      logoDataUrl: "",
    },
    systemConfig: {
      defaultCurrency: currencyOverride || preset.currency,
      defaultLanguage: "en",
      timezone: preset.timezone,
      dateFormat: preset.dateFormat,
      fiscalYearStartMonth: preset.fiscalYearStartMonth,
      defaultPaymentTerms: 30,
      decimalPlaces: 2,
      invoicePreviewBeforeSave: true,
      enableMultiCurrency: true,
    },
    paymentMethods,
  };
}

export async function applyCountryPresetToWorkspace(
  workspaceId: string,
  countryCode: string,
  options?: { replaceTaxCodes?: boolean; replacePaymentMethods?: boolean }
) {
  const preset = getCountryPreset(countryCode);
  const ws = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: { currencies: true },
  });
  if (!ws) return null;

  const rawRoot =
    ws.systemSettings &&
    typeof ws.systemSettings === "object" &&
    !Array.isArray(ws.systemSettings)
      ? { ...(ws.systemSettings as Record<string, unknown>) }
      : {};
  const existingBd =
    rawRoot.businessDetails && typeof rawRoot.businessDetails === "object"
      ? (rawRoot.businessDetails as Record<string, unknown>)
      : {};
  const existingSc =
    rawRoot.systemConfig && typeof rawRoot.systemConfig === "object"
      ? (rawRoot.systemConfig as Record<string, unknown>)
      : {};
  const existingSub = readSubscriptionConfig(rawRoot.subscription);
  const block = buildCountrySettingsBlock(
    preset,
    ws.name,
    ws.nameAr,
    ws.vatNumber,
    ws.crNumber,
    ws.address,
    preset.currency
  );

  // Ensure preset currency exists & becomes default
  const hasCurrency = ws.currencies.some((c) => c.code === preset.currency);
  await prisma.currencyConfig.updateMany({
    where: { workspaceId },
    data: { isDefault: false },
  });
  if (hasCurrency) {
    await prisma.currencyConfig.updateMany({
      where: { workspaceId, code: preset.currency },
      data: { isDefault: true, isActive: true },
    });
  } else {
    await prisma.currencyConfig.create({
      data: {
        workspaceId,
        code: preset.currency,
        name: preset.currencyName,
        nameAr: preset.currencyName,
        symbol: preset.currencySymbol,
        exchangeRate: 1,
        isDefault: true,
        isActive: true,
      },
    });
  }

  const nextSettings = {
    ...rawRoot,
    countryProfile: block.countryProfile,
    businessDetails: { ...existingBd, country: preset.code },
    systemConfig: {
      ...existingSc,
      defaultCurrency: preset.currency,
      timezone: preset.timezone,
      dateFormat: preset.dateFormat,
      fiscalYearStartMonth: preset.fiscalYearStartMonth,
    },
    ...(options?.replacePaymentMethods !== false
      ? { paymentMethods: block.paymentMethods }
      : {}),
    subscription: { ...existingSub, countryCode: preset.code },
  };

  const updatedWs = await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      defaultCurrency: preset.currency,
      defaultTaxRate: preset.defaultTaxRate,
      ...(!preset.arabicEnabled && ws.defaultLanguage === "ar"
        ? { defaultLanguage: "en" }
        : {}),
      systemSettings: nextSettings as never,
    },
  });

  await prisma.languageConfig.updateMany({
    where: { workspaceId, code: "ar" },
    data: {
      isActive: preset.arabicEnabled,
      ...(!preset.arabicEnabled ? { isDefault: false } : {}),
    },
  });
  if (!preset.arabicEnabled) {
    await prisma.languageConfig.updateMany({
      where: { workspaceId, code: "en" },
      data: { isActive: true, isDefault: true },
    });
  }

  if (options?.replaceTaxCodes !== false) {
    await prisma.zatcaTaxCode.deleteMany({ where: { workspaceId } });
    if (preset.taxCodes.length > 0) {
      await prisma.zatcaTaxCode.createMany({
        data: preset.taxCodes.map((tc) => ({
          workspaceId,
          taxCategory: tc.taxCategory,
          name: tc.name,
          nameAr: tc.nameAr,
          rate: tc.rate,
          description: tc.description,
          isActive: true,
        })),
      });
    }
  }

  return updatedWs;
}

export async function provisionCompanyWorkspace(input: ProvisionCompanyInput) {
  const slug = await generateUniqueCompanySlug(input.slug || input.name);
  const preset = input.countryCode
    ? getCountryPreset(input.countryCode)
    : inferCountryFromCurrency(input.defaultCurrency);
  const currency = (input.defaultCurrency || preset.currency || "SAR").toUpperCase();
  const language = !preset.arabicEnabled
    ? "en"
    : input.defaultLanguage || "en";
  const defaultTaxRate =
    input.defaultTaxRate !== undefined && Number.isFinite(Number(input.defaultTaxRate))
      ? Number(input.defaultTaxRate)
      : preset.defaultTaxRate;
  const enabledModules =
    Array.isArray(input.enabledModules) && input.enabledModules.length > 0
      ? Array.from(new Set(input.enabledModules))
      : [...DEFAULT_SEEDED_MODULES];

  const subConfig = readSubscriptionConfig({
    ...DEFAULT_SUBSCRIPTION,
    countryCode: preset.code,
    ...input.subscription,
    lockedByProvider: true,
  });

  const countryBlock = buildCountrySettingsBlock(
    preset,
    input.name.trim(),
    input.nameAr?.trim() || null,
    input.vatNumber?.trim() || null,
    input.crNumber?.trim() || null,
    input.address?.trim() || null,
    currency
  );

  const currenciesData = DEFAULT_CURRENCIES.some((c) => c.code === currency)
    ? DEFAULT_CURRENCIES.map((c) => ({
        ...c,
        isDefault: c.code === currency,
        isActive: true,
      }))
    : [
        {
          code: currency,
          name: preset.currency === currency ? preset.currencyName : currency,
          nameAr: preset.currency === currency ? preset.currencyName : currency,
          symbol: preset.currency === currency ? preset.currencySymbol : currency,
          exchangeRate: 1,
          isDefault: true,
          isActive: true,
        },
        ...DEFAULT_CURRENCIES.map((c) => ({ ...c, isDefault: false })),
      ];

  const workspace = await prisma.workspace.create({
    data: {
      slug,
      name: input.name.trim(),
      nameAr: input.nameAr?.trim() || null,
      vatNumber: input.vatNumber?.trim() || null,
      crNumber: input.crNumber?.trim() || null,
      address: input.address?.trim() || null,
      defaultCurrency: currency,
      defaultLanguage: language,
      defaultTaxRate,
      enabledModules,
      systemSettings: {
        aiDefaultSeeded: true,
        ...countryBlock,
        subscription: subConfig,
        upgradeRequests: [],
      } as never,
      currencies: {
        create: currenciesData,
      },
      languages: {
        create: DEFAULT_LANGUAGES.map((l) => ({
          ...l,
          isActive: l.code === "ar" ? preset.arabicEnabled : l.isActive,
          isDefault: l.code === language,
        })),
      },
    },
  });

  if (preset.taxCodes.length > 0) {
    await prisma.zatcaTaxCode.createMany({
      data: preset.taxCodes.map((tc) => ({
        workspaceId: workspace.id,
        taxCategory: tc.taxCategory,
        name: tc.name,
        nameAr: tc.nameAr,
        rate: tc.rate,
        description: tc.description,
        isActive: true,
      })),
    });
  }

  const roles = await ensureDefaultRoles(workspace.id);
  const adminRole =
    roles.find((r) => r.name === "Administrator") ?? roles[0] ?? null;

  await ensureStarterChartOfAccounts(workspace.id);

  const adminUser = await prisma.user.create({
    data: {
      workspaceId: workspace.id,
      fullName: input.adminFullName?.trim() || `${input.name.trim()} Admin`,
      username: input.adminUsername.trim().toLowerCase(),
      email: input.adminEmail?.trim() || subConfig.contactEmail || null,
      passwordHash: hashPassword(input.adminPassword),
      isSuperAdmin: true,
      isActive: true,
      roleId: adminRole?.id ?? null,
      language,
    },
  });

  await logActivity({
    workspaceId: workspace.id,
    module: "PLATFORM",
    action: "PROVISION",
    entityType: "Workspace",
    entityId: workspace.id,
    entityLabel: `${workspace.name} (${workspace.slug})`,
    actorName: input.actorName || PLATFORM_OWNER_USERNAME,
  });

  return { workspace, adminUser, subscription: subConfig };
}
