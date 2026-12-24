import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import {
  DEFAULT_ACCOUNT_ROUTING_RULES,
  DEFAULT_PHYSICAL_LOCATIONS,
  DEFAULT_STORAGES,
  ensureStarterChartOfAccounts,
  type AccountRoutingRule,
  type FinancialPeriodItem,
  type PhysicalLocationItem,
  type StorageItem,
} from "@/lib/accounting";
import { requireAuthorizedUser } from "@/lib/auth";

const VALID_SECTIONS = new Set([
  "financial-periods",
  "closed-periods",
  "accounts-routing",
  "journal-custom-fields",
  "assets-custom-fields",
  "physical-locations",
  "storages",
]);

function readRoot(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

const DEFAULT_PERIODS: FinancialPeriodItem[] = [
  {
    id: "fp-2026",
    name: "FY 2026",
    nameAr: "السنة المالية 2026",
    durationType: "1_YEAR",
    startDate: "2026-01-01",
    endDate: "2026-12-31",
    status: "OPEN",
    isCurrent: true,
    lockedAt: null,
    lockReason: "",
    preventNewTransactions: true,
    preventEdits: true,
  },
];

const CUSTOM_FIELD_DEFAULTS: Record<string, { title: string; titleAr: string }> = {
  "journal-custom-fields": {
    title: "Journal Entry More Information",
    titleAr: "معلومات إضافية لقيد اليومية",
  },
  "assets-custom-fields": {
    title: "Asset More Information",
    titleAr: "معلومات إضافية للأصل",
  },
};

interface RouteContext {
  params: Promise<{ section: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("accounting", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown accounting settings section." },
        { status: 404 }
      );
    }

    const workspace = await getOrCreateDefaultWorkspace();
    const root = readRoot(workspace.accountingSettings);

    if (
      section === "journal-custom-fields" ||
      section === "assets-custom-fields"
    ) {
      const def = CUSTOM_FIELD_DEFAULTS[section];
      const saved = readRoot(root[section]);
      return NextResponse.json({
        title: typeof saved.title === "string" ? saved.title : def.title,
        titleAr:
          typeof saved.titleAr === "string" ? saved.titleAr : def.titleAr,
        fields: Array.isArray(saved.fields) ? saved.fields : [],
      });
    }

    if (section === "financial-periods" || section === "closed-periods") {
      const periods = Array.isArray(root.financialPeriods)
        ? (root.financialPeriods as FinancialPeriodItem[])
        : DEFAULT_PERIODS;
      return NextResponse.json({ data: periods });
    }

    if (section === "accounts-routing") {
      await ensureStarterChartOfAccounts(workspace.id);
      const accounts = await prisma.chartAccount.findMany({
        where: { workspaceId: workspace.id, isActive: true, isGroup: false },
        orderBy: [{ code: "asc" }],
        select: { id: true, code: true, name: true, nameAr: true, accountType: true },
      });

      const codeMap = new Map(accounts.map((a) => [a.code, a.id]));
      const savedList = Array.isArray(root.accountsRouting)
        ? (root.accountsRouting as AccountRoutingRule[])
        : [];
      const savedByKey = new Map(savedList.map((r) => [r.key, r]));

      const merged: AccountRoutingRule[] = DEFAULT_ACCOUNT_ROUTING_RULES.map(
        (def) => {
          const saved = savedByKey.get(def.key);
          const fallbackAccountId = codeMap.get(def.defaultCode) ?? "";
          return {
            ...def,
            routingType: saved?.routingType ?? def.routingType,
            accountId: saved?.accountId || fallbackAccountId,
          };
        }
      );

      return NextResponse.json({ data: merged, accounts });
    }

    if (section === "physical-locations") {
      const locations = Array.isArray(root.physicalLocations)
        ? (root.physicalLocations as PhysicalLocationItem[])
        : DEFAULT_PHYSICAL_LOCATIONS;
      return NextResponse.json({ data: locations });
    }

    // storages
    const locations = Array.isArray(root.physicalLocations)
      ? (root.physicalLocations as PhysicalLocationItem[])
      : DEFAULT_PHYSICAL_LOCATIONS;
    const storages = Array.isArray(root.storages)
      ? (root.storages as StorageItem[])
      : DEFAULT_STORAGES;
    return NextResponse.json({ data: storages, locations });
  } catch (error) {
    return handleApiError(error, "Failed to load accounting settings section");
  }
}

async function saveSection(request: NextRequest, context: RouteContext) {
  try {
    const { section } = await context.params;
    if (!VALID_SECTIONS.has(section)) {
      return NextResponse.json(
        { error: "Unknown accounting settings section." },
        { status: 404 }
      );
    }

    const body = await request.json();
    const workspace = await getOrCreateDefaultWorkspace();
    const root = readRoot(workspace.accountingSettings);

    if (
      section === "journal-custom-fields" ||
      section === "assets-custom-fields"
    ) {
      const def = CUSTOM_FIELD_DEFAULTS[section];
      const title =
        typeof body.title === "string" && body.title.trim()
          ? body.title.trim()
          : def.title;
      const titleAr =
        typeof body.titleAr === "string" && body.titleAr.trim()
          ? body.titleAr.trim()
          : null;
      const rawFields = Array.isArray(body.fields) ? body.fields : [];
      const fields = rawFields.map((f: Record<string, unknown>, idx: number) => ({
        id:
          typeof f.id === "string" && f.id.trim()
            ? f.id.trim()
            : `acc_cf_${Date.now().toString(36)}_${idx}`,
        fieldKey:
          typeof f.fieldKey === "string" && f.fieldKey.trim()
            ? f.fieldKey.trim()
            : `field_${idx + 1}`,
        fieldType:
          typeof f.fieldType === "string" && f.fieldType.trim()
            ? f.fieldType.trim()
            : "TEXT",
        label:
          typeof f.label === "string" && f.label.trim()
            ? f.label.trim()
            : `Custom Field ${idx + 1}`,
        labelAr:
          typeof f.labelAr === "string" && f.labelAr.trim()
            ? f.labelAr.trim()
            : null,
        placeholder:
          typeof f.placeholder === "string" && f.placeholder.trim()
            ? f.placeholder.trim()
            : null,
        defaultValue:
          typeof f.defaultValue === "string" && f.defaultValue.trim()
            ? f.defaultValue.trim()
            : null,
        options: Array.isArray(f.options) ? f.options : [],
        required: Boolean(f.required),
        showOnPrint: f.showOnPrint !== false,
        sortOrder: idx,
      }));
      const nextPayload = { title, titleAr, fields };
      await prisma.workspace.update({
        where: { id: workspace.id },
        data: {
          accountingSettings: {
            ...root,
            [section]: nextPayload,
          } as unknown as object,
        },
      });
      return NextResponse.json(nextPayload);
    }

    const nextValue = body?.data !== undefined ? body.data : body;
    const storageKey =
      section === "financial-periods" || section === "closed-periods"
        ? "financialPeriods"
        : section === "accounts-routing"
          ? "accountsRouting"
          : section === "physical-locations"
            ? "physicalLocations"
            : "storages";

    await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        accountingSettings: {
          ...root,
          [storageKey]: nextValue,
        } as unknown as object,
      },
    });

    return NextResponse.json({ data: nextValue });
  } catch (error) {
    return handleApiError(error, "Failed to save accounting settings section");
  }
}

export const PATCH = saveSection;
export const PUT = saveSection;
