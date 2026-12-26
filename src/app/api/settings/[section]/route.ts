import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cleanOptionalString, handleApiError } from "@/lib/api-utils";
import { getOrCreateDefaultWorkspace } from "@/lib/workspace";
import { logActivity } from "@/lib/employees";
import {
  DEFAULT_EMPLOYEE_SETTINGS,
  readEmployeeSettings,
} from "@/lib/employees";
import {
  SUBSCRIPTION_PLAN_PRESETS,
  getSubscriptionQuotas,
  readSubscriptionConfig,
  readSystemSettings,
  readUpgradeRequests,
  type AutoNumberRow,
  type UpgradeRequestItem,
} from "@/lib/system-settings";
import { requireAuthorizedUser } from "@/lib/auth";
import { encryptSecret } from "@/lib/secrets";
import { applyCountryPresetToWorkspace } from "@/lib/platform-admin";
import {
  getCountryPreset,
  readWorkspaceCountryProfile,
} from "@/lib/country-presets";

interface RouteContext {
  params: Promise<{ section: string }>;
}

function readObj(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? ({ ...(raw as Record<string, unknown>) })
    : {};
}

function formatSample(prefix: string, nextNumber: number, padding: number) {
  return `${prefix}${String(nextNumber).padStart(Math.max(1, padding), "0")}`;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("settings", "view");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const ws = await getOrCreateDefaultWorkspace();
    const sys = readSystemSettings(ws.systemSettings, ws);

    if (section === "account-info") {
      const [
        employeesCount,
        treasuriesCount,
        warehousesCount,
        taxCodesCount,
        clientsCount,
        suppliersCount,
        usersCount,
        branchesCount,
      ] = await Promise.all([
        prisma.employee.count({ where: { workspaceId: ws.id } }),
        prisma.treasuryAccount.count({ where: { workspaceId: ws.id } }),
        prisma.warehouse.count({ where: { workspaceId: ws.id } }),
        prisma.zatcaTaxCode.count({ where: { workspaceId: ws.id } }),
        prisma.client.count({ where: { workspaceId: ws.id } }),
        prisma.supplier.count({ where: { workspaceId: ws.id } }),
        prisma.user.count({ where: { workspaceId: ws.id } }),
        prisma.zatcaBranch.count({ where: { workspaceId: ws.id } }),
      ]);
      const quotas = getSubscriptionQuotas(ws.systemSettings);
      return NextResponse.json({
        workspace: ws,
        system: sys,
        stats: {
          employeesCount,
          treasuriesCount,
          warehousesCount,
          taxCodesCount,
          clientsCount,
          suppliersCount,
          enabledModulesCount: ws.enabledModules.length,
          usersCount,
          branchesCount,
          maxUsers: quotas.maxUsers,
          maxBranches: quotas.maxBranches,
        },
      });
    }

    if (section === "subscription") {
      const [usersCount, branchesCount] = await Promise.all([
        prisma.user.count({ where: { workspaceId: ws.id } }),
        prisma.zatcaBranch.count({ where: { workspaceId: ws.id } }),
      ]);
      const quotas = getSubscriptionQuotas(ws.systemSettings);
      return NextResponse.json({
        currency: ws.defaultCurrency || "SAR",
        subscription: quotas.subscription,
        presets: SUBSCRIPTION_PLAN_PRESETS,
        usage: {
          usersCount,
          branchesCount,
          maxUsers: quotas.maxUsers,
          maxBranches: quotas.maxBranches,
        },
      });
    }

    if (section === "account") {
      return NextResponse.json({
        businessDetails: sys.businessDetails,
        systemConfig: sys.systemConfig,
        adminProfile: sys.adminProfile,
        countryProfile: readWorkspaceCountryProfile(ws.systemSettings),
        currencies: ws.currencies,
        languages: ws.languages,
      });
    }

    if (section === "smtp") {
      return NextResponse.json({
        smtp: {
          ...sys.smtp,
          password: sys.smtp.password ? "••••••••" : "",
        },
      });
    }

    if (section === "payment-methods") {
      const treasuries = await prisma.treasuryAccount.findMany({
        where: { workspaceId: ws.id, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        select: { id: true, name: true, nameAr: true, currency: true },
      });
      return NextResponse.json({
        paymentMethods: sys.paymentMethods,
        treasuries,
      });
    }

    if (section === "auto-number") {
      const fin = readObj(ws.financeSettings);
      const incExp = readObj(fin["income-expenses"]);
      const acc = readObj(ws.accountingSettings);
      const jrn = readObj(acc.journalConfig);
      const pur = readObj(ws.purchaseSettings);
      const emp = readEmployeeSettings(ws.employeeSettings);

      const rows: AutoNumberRow[] = [
        {
          key: "sales_invoice",
          module: "Sales Invoices",
          moduleAr: "فواتير المبيعات",
          prefix: ws.invoicePrefix,
          nextNumber: 1,
          padding: 6,
          sample: formatSample(ws.invoicePrefix, 1, 6),
        },
        {
          key: "estimate",
          module: "Estimates / Quotations",
          moduleAr: "عروض الأسعار",
          prefix: ws.estimatePrefix || "EST-",
          nextNumber: ws.estimateNextNumber,
          padding: ws.estimateNumberPadding,
          sample: formatSample(ws.estimatePrefix || "EST-", ws.estimateNextNumber, ws.estimateNumberPadding),
        },
        {
          key: "client",
          module: "Clients",
          moduleAr: "العملاء",
          prefix: ws.clientCodePrefix,
          nextNumber: ws.clientNextNumber,
          padding: ws.clientNumberPadding,
          sample: formatSample(ws.clientCodePrefix, ws.clientNextNumber, ws.clientNumberPadding),
        },
        {
          key: "purchase_invoice",
          module: "Purchase Invoices",
          moduleAr: "فواتير المشتريات",
          prefix: typeof pur.invoicePrefix === "string" ? pur.invoicePrefix : "PINV-",
          nextNumber: typeof pur.nextNumber === "number" ? pur.nextNumber : 1,
          padding: typeof pur.padding === "number" ? pur.padding : 6,
          sample: formatSample(
            typeof pur.invoicePrefix === "string" ? pur.invoicePrefix : "PINV-",
            typeof pur.nextNumber === "number" ? pur.nextNumber : 1,
            typeof pur.padding === "number" ? pur.padding : 6
          ),
        },
        {
          key: "expense",
          module: "Expenses",
          moduleAr: "المصروفات",
          prefix: typeof incExp.expensePrefix === "string" ? incExp.expensePrefix : "EXP-",
          nextNumber: typeof incExp.expenseNextNumber === "number" ? incExp.expenseNextNumber : 1,
          padding: 6,
          sample: formatSample(
            typeof incExp.expensePrefix === "string" ? incExp.expensePrefix : "EXP-",
            typeof incExp.expenseNextNumber === "number" ? incExp.expenseNextNumber : 1,
            6
          ),
        },
        {
          key: "income",
          module: "Incomes",
          moduleAr: "الإيرادات",
          prefix: typeof incExp.incomePrefix === "string" ? incExp.incomePrefix : "INC-",
          nextNumber: typeof incExp.incomeNextNumber === "number" ? incExp.incomeNextNumber : 1,
          padding: 6,
          sample: formatSample(
            typeof incExp.incomePrefix === "string" ? incExp.incomePrefix : "INC-",
            typeof incExp.incomeNextNumber === "number" ? incExp.incomeNextNumber : 1,
            6
          ),
        },
        {
          key: "journal",
          module: "Journal Entries",
          moduleAr: "القيود اليومية",
          prefix: typeof jrn.prefix === "string" ? jrn.prefix : "JRN-",
          nextNumber: typeof jrn.nextNumber === "number" ? jrn.nextNumber : 1,
          padding: typeof jrn.numberPadding === "number" ? jrn.numberPadding : 6,
          sample: formatSample(
            typeof jrn.prefix === "string" ? jrn.prefix : "JRN-",
            typeof jrn.nextNumber === "number" ? jrn.nextNumber : 1,
            typeof jrn.numberPadding === "number" ? jrn.numberPadding : 6
          ),
        },
        {
          key: "employee",
          module: "Employees",
          moduleAr: "الموظفون",
          prefix: emp.codePrefix,
          nextNumber: emp.nextNumber,
          padding: emp.numberPadding,
          sample: formatSample(emp.codePrefix, emp.nextNumber, emp.numberPadding),
        },
      ];

      return NextResponse.json({ rows });
    }

    if (section === "tax") {
      const [taxCodes, zatca] = await Promise.all([
        prisma.zatcaTaxCode.findMany({
          where: { workspaceId: ws.id },
          orderBy: [{ createdAt: "asc" }],
        }),
        prisma.zatcaSettings.findUnique({ where: { workspaceId: ws.id } }),
      ]);
      return NextResponse.json({
        defaultTaxRate: Number(ws.defaultTaxRate),
        countryProfile: readWorkspaceCountryProfile(ws.systemSettings),
        taxCodes,
        zatca,
      });
    }

    if (section === "branding") {
      return NextResponse.json({ branding: sys.branding });
    }

    if (section === "api") {
      return NextResponse.json({ api: sys.api });
    }

    return NextResponse.json({ error: "Unknown settings section." }, { status: 404 });
  } catch (error) {
    return handleApiError(error, "Failed to load settings section");
  }
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const auth = await requireAuthorizedUser("settings", "edit");
    if (auth.errorResponse) return auth.errorResponse;

    const { section } = await context.params;
    const body = await request.json();
    const ws = await getOrCreateDefaultWorkspace();
    const rawRoot = readObj(ws.systemSettings);
    const sys = readSystemSettings(ws.systemSettings, ws);

    if (section === "subscription") {

      if (body.requestUpgrade) {
        const requestedPlan = String(body.requestedPlan || sys.subscription.planName);
        const requestedUsers = Math.max(0, Math.floor(Number(body.requestedUsers) || 0));
        const requestedBranches = Math.max(0, Math.floor(Number(body.requestedBranches) || 0));
        const reqDetail = `Upgrade Request: ${requestedPlan} (+${requestedUsers} Users, +${requestedBranches} Branches)`;

        const existingReqs = readUpgradeRequests(ws.systemSettings);
        const newReq: UpgradeRequestItem = {
          id: `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          requestedAt: new Date().toISOString(),
          requestedBy: auth.user.fullName,
          requestedPlan,
          requestedUsers,
          requestedBranches,
          requestedModules: Array.isArray(body.requestedModules)
            ? body.requestedModules.filter((m: unknown): m is string => typeof m === "string")
            : [],
          notes: typeof body.notes === "string" ? body.notes.trim() : "",
          status: "PENDING",
        };

        await prisma.workspace.update({
          where: { id: ws.id },
          data: {
            systemSettings: {
              ...rawRoot,
              ...sys,
              upgradeRequests: [newReq, ...existingReqs].slice(0, 50),
            } as never,
          },
        });

        await logActivity({
          workspaceId: ws.id,
          module: "SETTINGS",
          action: "REQUEST",
          entityType: "SubscriptionUpgrade",
          entityLabel: reqDetail,
          actorName: auth.user.fullName,
        });
        return NextResponse.json({
          ok: true,
          request: newReq,
          message: "Upgrade request logged for SaaS Provider review.",
        });
      }

      if (!auth.user.isPlatformOwner) {
        return NextResponse.json(
          {
            error: "Subscription plans, user/branch quotas, and locks are managed by the SaaS Platform Super Admin. Use Request Upgrade instead.",
            code: "SUBSCRIPTION_LOCKED",
          },
          { status: 403 }
        );
      }

      const nextSub = readSubscriptionConfig({
        ...sys.subscription,
        ...(body.subscription || body),
      });
      await prisma.workspace.update({
        where: { id: ws.id },
        data: {
          systemSettings: {
            ...rawRoot,
            ...sys,
            subscription: nextSub,
          } as never,
        },
      });

      const [usersCount, branchesCount] = await Promise.all([
        prisma.user.count({ where: { workspaceId: ws.id } }),
        prisma.zatcaBranch.count({ where: { workspaceId: ws.id } }),
      ]);
      const quotas = getSubscriptionQuotas({ subscription: nextSub });

      await logActivity({
        workspaceId: ws.id,
        module: "SETTINGS",
        action: "UPDATE",
        entityType: "SubscriptionPlan",
        entityLabel: `${nextSub.planName} (${quotas.maxUsers} Users, ${quotas.maxBranches} Branches)`,
        actorName: auth.user.fullName,
      });

      return NextResponse.json({
        subscription: nextSub,
        usage: {
          usersCount,
          branchesCount,
          maxUsers: quotas.maxUsers,
          maxBranches: quotas.maxBranches,
        },
      });
    }

    if (section === "account") {
      const bd = { ...sys.businessDetails, ...(body.businessDetails || {}) };
      const sc = { ...sys.systemConfig, ...(body.systemConfig || {}) };
      const ap = { ...sys.adminProfile, ...(body.adminProfile || {}) };
      const logo = bd.logoDataUrl ?? sys.branding.logoDataUrl;
      const countryPreset = getCountryPreset(String(bd.country || "SA"));
      const nextSys = {
        ...rawRoot,
        ...sys,
        countryProfile: {
          countryCode: countryPreset.code,
          countryName: countryPreset.name,
          taxSystemName: countryPreset.taxSystemName,
          taxIdLabel: countryPreset.taxIdLabel,
          crNumberLabel: countryPreset.crNumberLabel,
          defaultBankCountry: countryPreset.defaultBankCountry,
          timezone: countryPreset.timezone,
        },
        businessDetails: { ...bd, logoDataUrl: logo },
        systemConfig: sc,
        adminProfile: ap,
        branding: { ...sys.branding, logoDataUrl: logo },
      };

      await prisma.workspace.update({
        where: { id: ws.id },
        data: {
          name: cleanOptionalString(bd.name) ?? ws.name,
          nameAr: bd.nameAr !== undefined ? cleanOptionalString(bd.nameAr) : ws.nameAr,
          vatNumber: bd.vatNumber !== undefined ? cleanOptionalString(bd.vatNumber) : ws.vatNumber,
          crNumber: bd.crNumber !== undefined ? cleanOptionalString(bd.crNumber) : ws.crNumber,
          address: bd.address !== undefined ? cleanOptionalString(bd.address) : ws.address,
          defaultCurrency: cleanOptionalString(sc.defaultCurrency) ?? ws.defaultCurrency,
          defaultLanguage: cleanOptionalString(sc.defaultLanguage) ?? ws.defaultLanguage,
          defaultPaymentTerms:
            typeof sc.defaultPaymentTerms === "number"
              ? sc.defaultPaymentTerms
              : ws.defaultPaymentTerms,
          invoicePreviewBeforeSave:
            typeof sc.invoicePreviewBeforeSave === "boolean"
              ? sc.invoicePreviewBeforeSave
              : ws.invoicePreviewBeforeSave,
          systemSettings: nextSys as never,
        },
      });

      if (body.syncCountryRules === true && bd.country) {
        await applyCountryPresetToWorkspace(ws.id, String(bd.country), {
          replaceTaxCodes: Boolean(body.syncTaxCodes ?? true),
          replacePaymentMethods: Boolean(body.syncPaymentMethods ?? true),
        });
      }

      await logActivity({
        workspaceId: ws.id,
        module: "SETTINGS",
        action: "UPDATE",
        entityType: "AccountSettings",
        entityLabel: "Account Settings (Business Details, System Config & Admin Profile)",
      });

      return NextResponse.json({
        businessDetails: nextSys.businessDetails,
        systemConfig: nextSys.systemConfig,
        adminProfile: nextSys.adminProfile,
        countryProfile: nextSys.countryProfile,
      });
    }

    if (section === "smtp") {
      const incoming = (body.smtp || body) as Record<string, unknown>;
      const rawPassword =
        typeof incoming.password === "string" ? incoming.password : undefined;
      const nextPassword =
        rawPassword === undefined || rawPassword === "••••••••"
          ? sys.smtp.password
          : rawPassword
            ? encryptSecret(rawPassword)
            : "";
      const nextSmtp = { ...sys.smtp, ...incoming, password: nextPassword };
      await prisma.workspace.update({
        where: { id: ws.id },
        data: {
          systemSettings: { ...rawRoot, ...sys, smtp: nextSmtp } as never,
        },
      });
      return NextResponse.json({
        smtp: {
          ...nextSmtp,
          password: nextSmtp.password ? "••••••••" : "",
        },
      });
    }

    if (section === "payment-methods") {
      const nextMethods = Array.isArray(body.paymentMethods)
        ? body.paymentMethods
        : sys.paymentMethods;
      await prisma.workspace.update({
        where: { id: ws.id },
        data: {
          systemSettings: { ...rawRoot, ...sys, paymentMethods: nextMethods } as never,
        },
      });
      return NextResponse.json({ paymentMethods: nextMethods });
    }

    if (section === "auto-number") {
      const rows = Array.isArray(body.rows) ? (body.rows as AutoNumberRow[]) : [];
      const rowMap = new Map(rows.map((r) => [r.key, r]));

      const fin = readObj(ws.financeSettings);
      const incExp = readObj(fin["income-expenses"]);
      const acc = readObj(ws.accountingSettings);
      const jrn = readObj(acc.journalConfig);
      const pur = readObj(ws.purchaseSettings);
      const emp = readEmployeeSettings(ws.employeeSettings);

      const sInv = rowMap.get("sales_invoice");
      const est = rowMap.get("estimate");
      const cli = rowMap.get("client");
      const pInv = rowMap.get("purchase_invoice");
      const exp = rowMap.get("expense");
      const inc = rowMap.get("income");
      const jrnRow = rowMap.get("journal");
      const empRow = rowMap.get("employee");

      await prisma.workspace.update({
        where: { id: ws.id },
        data: {
          invoicePrefix: sInv?.prefix ?? ws.invoicePrefix,
          estimatePrefix: est?.prefix ?? ws.estimatePrefix,
          estimateNextNumber: est?.nextNumber ?? ws.estimateNextNumber,
          estimateNumberPadding: est?.padding ?? ws.estimateNumberPadding,
          clientCodePrefix: cli?.prefix ?? ws.clientCodePrefix,
          clientNextNumber: cli?.nextNumber ?? ws.clientNextNumber,
          clientNumberPadding: cli?.padding ?? ws.clientNumberPadding,
          purchaseSettings: {
            ...pur,
            ...(pInv ? { invoicePrefix: pInv.prefix, nextNumber: pInv.nextNumber, padding: pInv.padding } : {}),
          } as never,
          financeSettings: {
            ...fin,
            "income-expenses": {
              ...incExp,
              ...(exp ? { expensePrefix: exp.prefix, expenseNextNumber: exp.nextNumber } : {}),
              ...(inc ? { incomePrefix: inc.prefix, incomeNextNumber: inc.nextNumber } : {}),
            },
          } as never,
          accountingSettings: {
            ...acc,
            journalConfig: {
              ...jrn,
              ...(jrnRow
                ? {
                    prefix: jrnRow.prefix,
                    nextNumber: jrnRow.nextNumber,
                    numberPadding: jrnRow.padding,
                  }
                : {}),
            },
          } as never,
          employeeSettings: {
            ...DEFAULT_EMPLOYEE_SETTINGS,
            ...emp,
            ...(empRow
              ? {
                  codePrefix: empRow.prefix,
                  nextNumber: empRow.nextNumber,
                  numberPadding: empRow.padding,
                }
              : {}),
          } as never,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (section === "tax") {
      if (body.loadCountryTaxPreset) {
        const currentProfile = readWorkspaceCountryProfile(ws.systemSettings);
        const targetCode =
          typeof body.countryCode === "string" && body.countryCode.trim()
            ? body.countryCode.trim()
            : currentProfile.code;
        await applyCountryPresetToWorkspace(ws.id, targetCode, {
          replaceTaxCodes: true,
          replacePaymentMethods: false,
        });
        return NextResponse.json({ ok: true, appliedCountry: targetCode });
      }
      if (body.defaultTaxRate !== undefined) {
        await prisma.workspace.update({
          where: { id: ws.id },
          data: {
            defaultTaxRate: Math.max(0, Math.min(100, Number(body.defaultTaxRate) || 0)),
          },
        });
      }
      if (body.newTaxCode) {
        const tc = body.newTaxCode;
        await prisma.zatcaTaxCode.create({
          data: {
            workspaceId: ws.id,
            taxCategory: String(tc.taxCategory || "S"),
            name: String(tc.name || "Standard VAT"),
            nameAr: cleanOptionalString(tc.nameAr),
            rate: Number(tc.rate) || 0,
            zatcaReasonCode: cleanOptionalString(tc.zatcaReasonCode),
            description: cleanOptionalString(tc.description),
            isActive: true,
          },
        });
      }
      if (body.toggleTaxCodeId) {
        const found = await prisma.zatcaTaxCode.findUnique({
          where: { id: String(body.toggleTaxCodeId) },
        });
        if (found) {
          await prisma.zatcaTaxCode.update({
            where: { id: found.id },
            data: { isActive: !found.isActive },
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    if (section === "branding") {
      const nextBranding = { ...sys.branding, ...(body.branding || body) };
      const nextSys = {
        ...rawRoot,
        ...sys,
        branding: nextBranding,
        businessDetails: {
          ...sys.businessDetails,
          logoDataUrl: nextBranding.logoDataUrl,
        },
      };
      await prisma.workspace.update({
        where: { id: ws.id },
        data: { systemSettings: nextSys as never },
      });
      return NextResponse.json({ branding: nextBranding });
    }

    if (section === "api") {
      const nextApi = { ...sys.api, ...(body.api || body) };
      await prisma.workspace.update({
        where: { id: ws.id },
        data: { systemSettings: { ...rawRoot, ...sys, api: nextApi } as never },
      });
      return NextResponse.json({ api: nextApi });
    }

    return NextResponse.json({ error: "Unknown settings section." }, { status: 404 });
  } catch (error) {
    return handleApiError(error, "Failed to save settings section");
  }
}
