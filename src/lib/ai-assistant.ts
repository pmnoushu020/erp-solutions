import { prisma } from "@/lib/prisma";
import { userCan, type ClientAuthUser } from "@/lib/auth-shared";
import { decryptSecret } from "@/lib/secrets";

export type AiProvider = "claude" | "gemini" | "gpt";

export interface AiModelDef {
  id: string;
  provider: AiProvider;
  providerLabel: string;
  name: string;
  nameAr: string;
  apiModel: string;
  creditCost: number;
  tier: "standard" | "pro";
  description: string;
  descriptionAr: string;
}

export const AI_MODELS: AiModelDef[] = [
  {
    id: "gemini-hydrogen",
    provider: "gemini",
    providerLabel: "Gemini",
    name: "Gemini Hydrogen / Latest",
    nameAr: "جيميني هيدروجين / الأحدث",
    apiModel: "gemini-3.5-flash-lite",
    creditCost: 1,
    tier: "standard",
    description: "Always uses Gemini Hydrogen or the latest Flash-Lite model available on your key.",
    descriptionAr: "يستخدم دائماً أحدث إصدار من Gemini Hydrogen أو Flash-Lite المتاح لمفتاحك.",
  },
  {
    id: "gemini-pro-latest",
    provider: "gemini",
    providerLabel: "Gemini",
    name: "Gemini Pro (Latest)",
    nameAr: "جيميني برو (الأحدث)",
    apiModel: "gemini-pro-latest",
    creditCost: 3,
    tier: "pro",
    description: "Deep financial reasoning using the latest Gemini Pro model available.",
    descriptionAr: "تحليل مالي متقدم باستخدام أحدث نموذج Gemini Pro متاح.",
  },
  {
    id: "claude-3-5-haiku",
    provider: "claude",
    providerLabel: "Claude",
    name: "Claude Haiku",
    nameAr: "كلود هايكو",
    apiModel: "claude-3-5-haiku-latest",
    creditCost: 1,
    tier: "standard",
    description: "Crisp account summaries and structured client/supplier lookups.",
    descriptionAr: "ملخصات دقيقة لحسابات العملاء والموردين.",
  },
  {
    id: "claude-sonnet-4",
    provider: "claude",
    providerLabel: "Claude",
    name: "Claude Sonnet 4",
    nameAr: "كلود سونيت 4",
    apiModel: "claude-sonnet-4-20250514",
    creditCost: 4,
    tier: "pro",
    description: "Executive accounting analysis, journal auditing, and detailed explanations.",
    descriptionAr: "تحليل محاسبي احترافي ومراجعة القيود والميزانية.",
  },
  {
    id: "gpt-4o-mini",
    provider: "gpt",
    providerLabel: "GPT",
    name: "GPT-4o Mini",
    nameAr: "GPT-4o ميني",
    apiModel: "gpt-4o-mini",
    creditCost: 1,
    tier: "standard",
    description: "Lightweight assistant for how-to workflows and quick totals.",
    descriptionAr: "مساعد خفيف لشرح خطوات النظام والأرقام السريعة.",
  },
  {
    id: "gpt-4o",
    provider: "gpt",
    providerLabel: "GPT",
    name: "GPT-4o",
    nameAr: "GPT-4o",
    apiModel: "gpt-4o",
    creditCost: 4,
    tier: "pro",
    description: "Comprehensive ERP intelligence across cash flow, sales, and inventory.",
    descriptionAr: "ذكاء شامل للتدفقات النقدية والمبيعات والمخزون.",
  },
];

export interface AiCreditPackage {
  id: string;
  name: string;
  nameAr: string;
  credits: number;
  price: number;
  unlockTier: "standard" | "pro";
  popular?: boolean;
  features: string[];
  featuresAr: string[];
}

export const AI_PACKAGES: AiCreditPackage[] = [
  {
    id: "starter-500",
    name: "Starter Pack",
    nameAr: "باقة البداية",
    credits: 500,
    price: 49,
    unlockTier: "standard",
    features: [
      "500 AI Query Credits",
      "Access to Gemini Flash, Claude Haiku & GPT-4o Mini",
      "Live ERP account, invoice & treasury Q&A",
    ],
    featuresAr: [
      "500 نقطة استعلام ذكي",
      "الوصول لنماذج Gemini Flash و Claude Haiku و GPT-4o Mini",
      "إجابات مباشرة من بيانات الحسابات والفواتير والخزائن",
    ],
  },
  {
    id: "business-2500",
    name: "Business Pro",
    nameAr: "باقة الأعمال الاحترافية",
    credits: 2500,
    price: 149,
    unlockTier: "pro",
    popular: true,
    features: [
      "2,500 AI Query Credits",
      "Unlocks ALL Pro Models (Claude Sonnet 4, Gemini 2.5 Pro, GPT-4o)",
      "Full Ledger, P&L, Inventory & ZATCA Analysis",
    ],
    featuresAr: [
      "2,500 نقطة استعلام ذكي",
      "تفتح جميع النماذج المتقدمة (Claude Sonnet 4 و Gemini Pro و GPT-4o)",
      "تحليل شامل للأستاذ والأرباح والخسائر والمخزون والزكاة",
    ],
  },
  {
    id: "enterprise-10000",
    name: "Enterprise Scale",
    nameAr: "باقة المؤسسات",
    credits: 10000,
    price: 399,
    unlockTier: "pro",
    features: [
      "10,000 AI Query Credits",
      "Unlocks ALL Claude, Gemini & GPT Models",
      "Multi-user team consumption tracking in AIC Reports",
    ],
    featuresAr: [
      "10,000 نقطة استعلام ذكي",
      "تفتح جميع نماذج Claude و Gemini و GPT",
      "تتبع استهلاك الفريق في تقارير AIC",
    ],
  },
];

export interface AiPurchaseRecord {
  id: string;
  invoiceRef: string;
  packageId: string;
  packageName: string;
  credits: number;
  amount: number;
  currency: string;
  buyerName: string;
  treasuryName: string | null;
  purchasedAt: string;
}

export interface AiUsageRecord {
  id: string;
  userId: string;
  userName: string;
  modelId: string;
  provider: AiProvider;
  question: string;
  creditsUsed: number;
  mode: "live_api" | "erp_engine";
  createdAt: string;
}

export interface AiWorkspaceState {
  creditsBalance: number;
  totalPurchased: number;
  totalUsed: number;
  unlockedTier: "standard" | "pro";
  defaultModel: string;
  anthropicApiKey: string;
  geminiApiKey: string;
  openaiApiKey: string;
  purchases: AiPurchaseRecord[];
  usageLogs: AiUsageRecord[];
}

const LEGACY_MODEL_MAP: Record<string, string> = {
  "gemini-2.5-flash": "gemini-hydrogen",
  "gemini-2.5-pro": "gemini-pro-latest",
};

export function resolveAiModelId(rawId: unknown): string {
  if (typeof rawId === "string") {
    const mapped = LEGACY_MODEL_MAP[rawId] ?? rawId;
    if (AI_MODELS.some((m) => m.id === mapped)) {
      return mapped;
    }
  }
  return "gemini-hydrogen";
}

export function readAiWorkspaceState(rawSystem: unknown): AiWorkspaceState {
  const root =
    rawSystem && typeof rawSystem === "object" && !Array.isArray(rawSystem)
      ? (rawSystem as Record<string, unknown>)
      : {};
  const ai =
    root.ai && typeof root.ai === "object" && !Array.isArray(root.ai)
      ? (root.ai as Record<string, unknown>)
      : {};

  return {
    creditsBalance:
      typeof ai.creditsBalance === "number" ? ai.creditsBalance : 50,
    totalPurchased:
      typeof ai.totalPurchased === "number" ? ai.totalPurchased : 0,
    totalUsed: typeof ai.totalUsed === "number" ? ai.totalUsed : 0,
    unlockedTier: ai.unlockedTier === "pro" ? "pro" : "standard",
    defaultModel: resolveAiModelId(ai.defaultModel),
    anthropicApiKey:
      typeof ai.anthropicApiKey === "string"
        ? decryptSecret(ai.anthropicApiKey)
        : "",
    geminiApiKey:
      typeof ai.geminiApiKey === "string"
        ? decryptSecret(ai.geminiApiKey)
        : "",
    openaiApiKey:
      typeof ai.openaiApiKey === "string"
        ? decryptSecret(ai.openaiApiKey)
        : "",
    purchases: Array.isArray(ai.purchases)
      ? (ai.purchases as AiPurchaseRecord[])
      : [],
    usageLogs: Array.isArray(ai.usageLogs)
      ? (ai.usageLogs as AiUsageRecord[])
      : [],
  };
}

export interface LiveErpSnapshot {
  generatedAt: string;
  user: { fullName: string; username: string; role: string; isSuperAdmin: boolean };
  account: {
    companyName: string;
    companyNameAr: string | null;
    currency: string;
    vatNumber: string | null;
    crNumber: string | null;
    address: string | null;
    defaultTaxRate: number;
    email?: string;
    phone?: string;
    zatcaPhase?: string;
    zatcaEnv?: string;
    zatcaBranchesCount?: number;
  };
  application: {
    enabledModules: string[];
    availableModules: string[];
  };
  sales?: {
    invoicesCount: number;
    totalInvoiced: number;
    totalCollected: number;
    openReceivables: number;
    overdueCount: number;
    recentInvoices: Array<{
      number: string;
      client: string;
      total: number;
      paid: number;
      status: string;
    }>;
  };
  clients?: {
    totalClients: number;
    activeClients: number;
    topClients: Array<{ name: string; code: string; email: string | null; city: string | null }>;
  };
  finance?: {
    treasuryCount: number;
    totalCashBalance: number;
    treasuries: Array<{ name: string; type: string; currency: string; balance: number }>;
    expensesCount: number;
    totalExpenses: number;
    incomesCount: number;
    totalIncomes: number;
  };
  accounting?: {
    chartAccountsCount: number;
    journalEntriesCount: number;
    costCentersCount: number;
    assetsCount: number;
    assetsValue: number;
    accounts: Array<{ code: string; name: string; accountType: string; isGroup: boolean }>;
  };
  purchases?: {
    suppliersCount: number;
    billsCount: number;
    totalBilled: number;
    totalPaid: number;
    openPayables: number;
  };
  inventory?: {
    productsCount: number;
    warehousesCount: number;
    stockCostValue: number;
    lowStockItems: Array<{ code: string; name: string; qty: number }>;
  };
  employees?: {
    employeesCount: number;
    usersCount: number;
    rolesCount: number;
    monthlyPayroll: number;
  };
}

export async function buildLiveErpSnapshot(
  workspaceId: string,
  user: ClientAuthUser
): Promise<LiveErpSnapshot> {
  const ws = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  const sysRoot =
    ws?.systemSettings && typeof ws.systemSettings === "object" && !Array.isArray(ws.systemSettings)
      ? (ws.systemSettings as Record<string, unknown>)
      : {};
  const bd =
    sysRoot.businessDetails && typeof sysRoot.businessDetails === "object"
      ? (sysRoot.businessDetails as Record<string, unknown>)
      : {};

  const zatca = await prisma.zatcaSettings.findUnique({ where: { workspaceId } });
  const zatcaBranchesCount = await prisma.zatcaBranch.count({ where: { workspaceId } });

  const snap: LiveErpSnapshot = {
    generatedAt: new Date().toISOString(),
    user: {
      fullName: user.fullName,
      username: user.username,
      role: user.isSuperAdmin ? "Super Admin" : user.roleName || "Standard User",
      isSuperAdmin: user.isSuperAdmin,
    },
    account: {
      companyName: String(bd.name || ws?.name || "ERP Solutions"),
      companyNameAr: ws?.nameAr ?? null,
      currency: ws?.defaultCurrency || "SAR",
      vatNumber: String(bd.vatNumber || ws?.vatNumber || "") || null,
      crNumber: String(bd.crNumber || ws?.crNumber || "") || null,
      address: String(bd.address || ws?.address || "") || null,
      defaultTaxRate: Number(ws?.defaultTaxRate ?? 15),
      email: typeof bd.email === "string" ? bd.email : undefined,
      phone: typeof bd.phone === "string" ? bd.phone : undefined,
      zatcaPhase: zatca?.phase ?? "PHASE_1",
      zatcaEnv: zatca?.environment ?? "SANDBOX",
      zatcaBranchesCount,
    },
    application: {
      enabledModules: ws?.enabledModules ?? [],
      availableModules: [
        "Dashboard (Sales, Dashboards, ZATCA Setup)",
        "Sales (Invoices, Estimates, Credit Notes, Refund Receipts, Recurring Invoices, Client Payments)",
        "Clients (Clients, Contacts, Client Settings & Portal)",
        "Inventory (Products & Services, Warehouses, Requisitions, Stocktakings, Price Lists)",
        "Purchases (Suppliers, Purchase Invoices, Debit Notes, Refunds, Supplier Payments)",
        "Finance (Treasuries & Bank Accounts, Transfers, Expenses, Incomes, Printable Templates)",
        "Accounting (Chart of Accounts, Journal Entries, Cost Centers, Assets, Settings)",
        "Employees (Manage Employees, Roles, Users & Access)",
        "Reports (Sales, Purchases, Accounting, Clients, Store, Activity Log, AI Consumption)",
        "Templates & Settings (Account Info, Account Settings, Tax, Payment Methods, Branding, API)",
      ],
    },
  };

  if (userCan(user, "sales", "view")) {
    const invoices = await prisma.invoice.findMany({
      where: { workspaceId },
      include: { client: { select: { name: true } } },
      orderBy: { issueDate: "desc" },
    });
    const totalInvoiced = invoices.reduce((s, i) => s + Number(i.total), 0);
    const totalCollected = invoices.reduce((s, i) => s + Number(i.paidAmount), 0);
    snap.sales = {
      invoicesCount: invoices.length,
      totalInvoiced,
      totalCollected,
      openReceivables: Math.max(0, totalInvoiced - totalCollected),
      overdueCount: invoices.filter((i) => i.status === "OVERDUE").length,
      recentInvoices: invoices.slice(0, 50).map((i) => ({
        number: i.invoiceNumber,
        client: i.client.name,
        total: Number(i.total),
        paid: Number(i.paidAmount),
        status: i.status,
      })),
    };
  }

  if (userCan(user, "clients", "view")) {
    const clients = await prisma.client.findMany({
      where: { workspaceId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    snap.clients = {
      totalClients: await prisma.client.count({ where: { workspaceId } }),
      activeClients: clients.length,
      topClients: clients.map((c) => ({
        name: c.name,
        code: c.clientCode,
        email: c.email,
        city: c.city,
      })),
    };
  }

  if (userCan(user, "finance", "view")) {
    const [treasuries, expenses, incomes] = await Promise.all([
      prisma.treasuryAccount.findMany({
        where: { workspaceId, isActive: true },
        orderBy: [{ isDefault: "desc" }, { name: "asc" }],
      }),
      prisma.expense.findMany({ where: { workspaceId }, select: { amount: true, taxAmount: true } }),
      prisma.income.findMany({ where: { workspaceId }, select: { amount: true } }),
    ]);
    snap.finance = {
      treasuryCount: treasuries.length,
      totalCashBalance: treasuries.reduce((s, t) => s + Number(t.currentBalance), 0),
      treasuries: treasuries.map((t) => ({
        name: t.name,
        type: t.type,
        currency: t.currency,
        balance: Number(t.currentBalance),
      })),
      expensesCount: expenses.length,
      totalExpenses: expenses.reduce((s, e) => s + Number(e.amount) + Number(e.taxAmount), 0),
      incomesCount: incomes.length,
      totalIncomes: incomes.reduce((s, inc) => s + Number(inc.amount), 0),
    };
  }

  if (userCan(user, "accounting", "view")) {
    const [coaCount, jrnCount, ccCount, assets, accounts] = await Promise.all([
      prisma.chartAccount.count({ where: { workspaceId } }),
      prisma.journalEntry.count({ where: { workspaceId } }),
      prisma.costCenter.count({ where: { workspaceId } }),
      prisma.fixedAsset.findMany({ where: { workspaceId }, select: { purchaseCost: true } }),
      prisma.chartAccount.findMany({
        where: { workspaceId },
        orderBy: { code: "asc" },
        take: 100,
        select: { code: true, name: true, accountType: true, isGroup: true },
      }),
    ]);
    snap.accounting = {
      chartAccountsCount: coaCount,
      journalEntriesCount: jrnCount,
      costCentersCount: ccCount,
      assetsCount: assets.length,
      assetsValue: assets.reduce((s, a) => s + Number(a.purchaseCost), 0),
      accounts,
    };
  }

  if (userCan(user, "purchases", "view")) {
    const [supCount, bills] = await Promise.all([
      prisma.supplier.count({ where: { workspaceId } }),
      prisma.purchaseInvoice.findMany({ where: { workspaceId }, select: { total: true, paidAmount: true } }),
    ]);
    const totalBilled = bills.reduce((s, b) => s + Number(b.total), 0);
    const totalPaid = bills.reduce((s, b) => s + Number(b.paidAmount), 0);
    snap.purchases = {
      suppliersCount: supCount,
      billsCount: bills.length,
      totalBilled,
      totalPaid,
      openPayables: Math.max(0, totalBilled - totalPaid),
    };
  }

  if (userCan(user, "inventory", "view")) {
    const [products, warehousesCount] = await Promise.all([
      prisma.product.findMany({ where: { workspaceId } }),
      prisma.warehouse.count({ where: { workspaceId } }),
    ]);
    snap.inventory = {
      productsCount: products.length,
      warehousesCount,
      stockCostValue: products.reduce(
        (s, p) => s + Number(p.stockQty) * Number(p.costPrice),
        0
      ),
      lowStockItems: products
        .filter((p) => p.type === "PRODUCT" && Number(p.stockQty) <= Number(p.lowStockAlert))
        .slice(0, 6)
        .map((p) => ({ code: p.code, name: p.name, qty: Number(p.stockQty) })),
    };
  }

  if (userCan(user, "employees", "view")) {
    const [emps, usersCount, rolesCount] = await Promise.all([
      prisma.employee.findMany({ where: { workspaceId }, select: { salary: true } }),
      prisma.user.count({ where: { workspaceId } }),
      prisma.employeeRole.count({ where: { workspaceId } }),
    ]);
    snap.employees = {
      employeesCount: emps.length,
      usersCount,
      rolesCount,
      monthlyPayroll: emps.reduce((s, e) => s + Number(e.salary), 0),
    };
  }

  return snap;
}

export async function callExternalProvider(params: {
  provider: AiProvider;
  apiModel: string;
  apiKey: string;
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<string> {
  const { provider, apiModel, apiKey, systemPrompt, messages } = params;

  if (provider === "claude") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: apiModel,
        max_tokens: 1400,
        system: systemPrompt,
        messages,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error?.message || `Anthropic API error (${res.status})`);
    }
    const textBlock = Array.isArray(data.content)
      ? data.content.find((c: { type?: string; text?: string }) => c.type === "text")
      : null;
    return textBlock?.text || "No response from Claude.";
  }

  if (provider === "gemini") {
    // Normalize role sequence for Gemini: must start with "user" and merge consecutive same-role turns
    const rawContents = messages
      .filter((m) => m.content.trim().length > 0)
      .map((m) => ({
        role: m.role === "assistant" ? ("model" as const) : ("user" as const),
        text: m.content.trim(),
      }));
    while (rawContents.length > 0 && rawContents[0].role !== "user") {
      rawContents.shift();
    }
    const mergedContents: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
    for (const item of rawContents) {
      const last = mergedContents[mergedContents.length - 1];
      if (last && last.role === item.role) {
        last.parts[0].text = `${last.parts[0].text}\n\n${item.text}`;
      } else {
        mergedContents.push({ role: item.role, parts: [{ text: item.text }] });
      }
    }

    const invokeGemini = async (candidateModel: string) => {
      const cleanModel = candidateModel.replace(/^models\//, "");
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        cleanModel
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: mergedContents,
        }),
      });
      const data = await res.json();
      return { ok: res.ok, status: res.status, data };
    };

    const isModelUnavailableErr = (status: number, msg: string) =>
      status === 404 ||
      /no longer available|not found|not supported|deprecated/i.test(msg);

    const baseCandidates =
      apiModel === "gemini-pro-latest"
        ? ["gemini-4-carbon", "gemini-pro-latest", "gemini-3.5-flash-lite", "gemini-flash-latest"]
        : ["gemini-4-hydrogen", "gemini-3.5-flash-lite", "gemini-flash-latest"];

    let lastErrMsg = "";
    for (const candidate of baseCandidates) {
      const attempt = await invokeGemini(candidate);
      if (attempt.ok) {
        const text =
          attempt.data.candidates?.[0]?.content?.parts
            ?.map((p: { text?: string }) => p.text || "")
            .join("")
            .trim() ||
          (attempt.data.promptFeedback?.blockReason
            ? `Gemini blocked the prompt (${attempt.data.promptFeedback.blockReason}).`
            : "No response from Gemini.");
        return text;
      }
      lastErrMsg = attempt.data.error?.message || `Gemini API error (${attempt.status})`;
      if (!isModelUnavailableErr(attempt.status, lastErrMsg)) {
        throw new Error(lastErrMsg);
      }
    }

    // Auto-discover the latest generateContent model available for this API key
    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (listRes.ok) {
      const listData = await listRes.json();
      const available: string[] = Array.isArray(listData.models)
        ? listData.models
            .filter(
              (m: { name?: string; supportedGenerationMethods?: string[] }) =>
                typeof m.name === "string" &&
                Array.isArray(m.supportedGenerationMethods) &&
                m.supportedGenerationMethods.includes("generateContent") &&
                !/embedding|imagen|veo|lyria|tts/i.test(m.name)
            )
            .map((m: { name: string }) => m.name.replace(/^models\//, ""))
        : [];
      const preferredOrder = (name: string) => {
        if (/hydrogen/i.test(name)) return 0;
        if (/3\.5.*flash-lite/i.test(name)) return 1;
        if (/flash-latest/i.test(name)) return 2;
        if (/flash/i.test(name)) return 3;
        if (/pro/i.test(name)) return 4;
        return 5;
      };
      const discovered = available
        .filter((n) => !baseCandidates.includes(n))
        .sort((a, b) => preferredOrder(a) - preferredOrder(b) || b.localeCompare(a, undefined, { numeric: true }));

      for (const fallbackModel of discovered.slice(0, 3)) {
        const attempt = await invokeGemini(fallbackModel);
        if (attempt.ok) {
          const text =
            attempt.data.candidates?.[0]?.content?.parts
              ?.map((p: { text?: string }) => p.text || "")
              .join("")
              .trim() || "No response from Gemini.";
          return text;
        }
        lastErrMsg = attempt.data.error?.message || `Gemini API error (${attempt.status})`;
        if (!isModelUnavailableErr(attempt.status, lastErrMsg)) {
          throw new Error(lastErrMsg);
        }
      }
    }

    throw new Error(lastErrMsg || "No compatible Gemini model available for this API key.");
  }

  // OpenAI GPT
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: apiModel,
      messages: [{ role: "system", content: systemPrompt }, ...messages],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || `OpenAI API error (${res.status})`);
  }
  return data.choices?.[0]?.message?.content || "No response from GPT.";
}

export function generateBuiltInErpAnswer(
  question: string,
  model: AiModelDef,
  snap: LiveErpSnapshot,
  isAr: boolean
): string {
  const q = question.toLowerCase();
  const c = snap.account.currency;
  const sections: string[] = [];

  const wantsAccount =
    /account|company|vat|cr|zatca|settings|profile|معلومات|شركة|ضريب|سجل|زكاة/.test(q);
  const wantsFinance =
    /treasury|bank|cash|balance|expense|income|money|finance|خزينة|بنك|مصروف|إيراد|رصيد/.test(q);
  const wantsSales =
    /sales|invoice|client|customer|receivable|overdue|مبيع|فاتور|عميل|تحصيل/.test(q);
  const wantsPurchases =
    /purchase|supplier|vendor|bill|payable|مشتري|مورد|فواتير الشراء/.test(q);
  const wantsAccounting =
    /accounting|journal|ledger|chart|asset|cost center|profit|loss|محاسب|قيد|شجرة|أصول|أرباح/.test(q);
  const wantsInventory =
    /inventory|stock|product|warehouse|item|مخزون|مستودع|منتج|صنف/.test(q);
  const wantsStaff =
    /employee|user|role|permission|access|payroll|salary|موظف|مستخدم|صلاحي|رواتب/.test(q);
  const wantsHowTo =
    /how|where|create|add|setup|guide|كيف|أين|إنشاء|إضافة|إعداد/.test(q);

  const generalSummary =
    !wantsAccount &&
    !wantsFinance &&
    !wantsSales &&
    !wantsPurchases &&
    !wantsAccounting &&
    !wantsInventory &&
    !wantsStaff &&
    !wantsHowTo;

  if (wantsAccount || generalSummary) {
    sections.push(
      isAr
        ? `**بيانات الحساب والمنشأة:**\n- الاسم التجاري: **${snap.account.companyName}**\n- العملة الافتراضية: **${c}** · نسبة الضريبة: **${snap.account.defaultTaxRate}%**\n- الرقم الضريبي: **${snap.account.vatNumber || "غير مضاف (اختياري)"}** · السجل التجاري: **${snap.account.crNumber || "غير مضاف (اختياري)"}**\n- الفوترة الإلكترونية (ZATCA): **${snap.account.zatcaPhase}** (${snap.account.zatcaEnv}) · الفروع: **${snap.account.zatcaBranchesCount ?? 0}**`
        : `**Company & Account Details:**\n- Business Name: **${snap.account.companyName}**\n- Default Currency: **${c}** · Default VAT: **${snap.account.defaultTaxRate}%**\n- VAT Number: **${snap.account.vatNumber || "Not set (Optional)"}** · CR Number: **${snap.account.crNumber || "Not set (Optional)"}**\n- ZATCA E-Invoicing: **${snap.account.zatcaPhase}** (${snap.account.zatcaEnv}) · Branches: **${snap.account.zatcaBranchesCount ?? 0}**`
    );
  }

  if ((wantsFinance || generalSummary) && snap.finance) {
    const tLines =
      snap.finance.treasuries.length > 0
        ? snap.finance.treasuries
            .map((t) => `  - ${t.name} (${t.type}): **${t.balance.toFixed(2)} ${t.currency}**`)
            .join("\n")
        : isAr
          ? "  - لا توجد خزائن نشطة"
          : "  - No active treasuries";
    sections.push(
      isAr
        ? `**المالية والخزائن:**\n- إجمالي السيولة النقدية: **${snap.finance.totalCashBalance.toFixed(2)} ${c}** عبر **${snap.finance.treasuryCount}** حساب\n${tLines}\n- إجمالي المصروفات (${snap.finance.expensesCount}): **${snap.finance.totalExpenses.toFixed(2)} ${c}** · الإيرادات (${snap.finance.incomesCount}): **${snap.finance.totalIncomes.toFixed(2)} ${c}**`
        : `**Finance & Treasuries:**\n- Total Cash & Bank Balance: **${snap.finance.totalCashBalance.toFixed(2)} ${c}** across **${snap.finance.treasuryCount}** account(s)\n${tLines}\n- Recorded Expenses (${snap.finance.expensesCount}): **${snap.finance.totalExpenses.toFixed(2)} ${c}** · Incomes (${snap.finance.incomesCount}): **${snap.finance.totalIncomes.toFixed(2)} ${c}**`
    );
  }

  if ((wantsSales || generalSummary) && snap.sales) {
    const invNums =
      snap.sales.recentInvoices.length > 0
        ? snap.sales.recentInvoices.map((i) => `${i.number} (${i.client} · ${i.status})`).join(", ")
        : isAr
          ? "لا توجد فواتير"
          : "None";
    sections.push(
      isAr
        ? `**المبيعات والعملاء:**\n- إجمالي الفواتير: **${snap.sales.invoicesCount}** بقيمة **${snap.sales.totalInvoiced.toFixed(2)} ${c}**\n- المحصّل: **${snap.sales.totalCollected.toFixed(2)} ${c}** · المستحق المفتوح: **${snap.sales.openReceivables.toFixed(2)} ${c}** (متأخرة: **${snap.sales.overdueCount}**)\n- أرقام الفواتير: ${invNums}`
        : `**Sales & Receivables:**\n- Total Invoices: **${snap.sales.invoicesCount}** amounting to **${snap.sales.totalInvoiced.toFixed(2)} ${c}**\n- Collected: **${snap.sales.totalCollected.toFixed(2)} ${c}** · Open Receivables: **${snap.sales.openReceivables.toFixed(2)} ${c}** (Overdue: **${snap.sales.overdueCount}**)\n- Invoice Numbers: ${invNums}`
    );
    if (snap.clients) {
      const clientList =
        snap.clients.topClients.length > 0
          ? snap.clients.topClients.map((cl) => `${cl.name} (${cl.code})`).join(", ")
          : isAr
            ? "لا يوجد عملاء"
            : "None";
      sections.push(
        isAr
          ? `- إجمالي العملاء المسجلين: **${snap.clients.totalClients}**\n- أسماء العملاء: ${clientList}`
          : `- Registered Clients: **${snap.clients.totalClients}**\n- Client Names: ${clientList}`
      );
    }
  }

  if ((wantsPurchases || generalSummary) && snap.purchases) {
    sections.push(
      isAr
        ? `**المشتريات والموردون:**\n- الموردون: **${snap.purchases.suppliersCount}** · فواتير المشتريات: **${snap.purchases.billsCount}** (**${snap.purchases.totalBilled.toFixed(2)} ${c}**)\n- المبالغ المستحقة للموردين: **${snap.purchases.openPayables.toFixed(2)} ${c}**`
        : `**Purchases & Payables:**\n- Suppliers: **${snap.purchases.suppliersCount}** · Bills: **${snap.purchases.billsCount}** (**${snap.purchases.totalBilled.toFixed(2)} ${c}**)\n- Open Supplier Payables: **${snap.purchases.openPayables.toFixed(2)} ${c}**`
    );
  }

  if ((wantsAccounting || generalSummary) && snap.accounting) {
    sections.push(
      isAr
        ? `**المحاسبة والأصول:**\n- الحسابات في الشجرة: **${snap.accounting.chartAccountsCount}** · القيود اليومية: **${snap.accounting.journalEntriesCount}** · مراكز التكلفة: **${snap.accounting.costCentersCount}**\n- الأصول الثابتة: **${snap.accounting.assetsCount}** بقيمة **${snap.accounting.assetsValue.toFixed(2)} ${c}**`
        : `**Accounting & Fixed Assets:**\n- Chart of Accounts: **${snap.accounting.chartAccountsCount}** · Journal Entries: **${snap.accounting.journalEntriesCount}** · Cost Centers: **${snap.accounting.costCentersCount}**\n- Fixed Assets: **${snap.accounting.assetsCount}** valued at **${snap.accounting.assetsValue.toFixed(2)} ${c}**`
    );
  }

  if ((wantsInventory || generalSummary) && snap.inventory) {
    const lowList =
      snap.inventory.lowStockItems.length > 0
        ? snap.inventory.lowStockItems.map((i) => `  - ${i.code} ${i.name}: ${i.qty}`).join("\n")
        : isAr
          ? "  - لا توجد أصناف منخفضة المخزون"
          : "  - No low-stock alerts";
    sections.push(
      isAr
        ? `**المخزون والمستودعات:**\n- المنتجات: **${snap.inventory.productsCount}** في **${snap.inventory.warehousesCount}** مستودع (تكلفة المخزون: **${snap.inventory.stockCostValue.toFixed(2)} ${c}**)\n${lowList}`
        : `**Inventory & Warehouses:**\n- Products: **${snap.inventory.productsCount}** across **${snap.inventory.warehousesCount}** warehouse(s) (Stock Cost: **${snap.inventory.stockCostValue.toFixed(2)} ${c}**)\n${lowList}`
    );
  }

  if ((wantsStaff || generalSummary) && snap.employees) {
    sections.push(
      isAr
        ? `**الموظفون والمستخدمون:**\n- الموظفون: **${snap.employees.employeesCount}** · مستخدمو الدخول: **${snap.employees.usersCount}** · الأدوار: **${snap.employees.rolesCount}**\n- إجمالي الرواتب الشهرية: **${snap.employees.monthlyPayroll.toFixed(2)} ${c}**`
        : `**Employees, Users & Roles:**\n- Employees: **${snap.employees.employeesCount}** · Login Users: **${snap.employees.usersCount}** · Roles: **${snap.employees.rolesCount}**\n- Monthly Payroll Total: **${snap.employees.monthlyPayroll.toFixed(2)} ${c}**`
    );
  }

  if (wantsHowTo) {
    sections.push(
      isAr
        ? `**دليل سريع للتطبيق:**\n- **الفواتير والعملاء:** من \`Dashboard → Sales\` أو \`Sales → Create Invoice\`.\n- **إعداد ZATCA:** من \`Dashboard → Finish Your ZATCA Setup\`.\n- **المصروفات والخزائن:** من \`Finance → Expenses\` و\`Treasuries & Bank Accounts\` (مع خيار التحويل بين الخزائن).\n- **المحاسبة:** \`Accounting → Chart of Accounts\` (يدعم الحساب الرئيسي والفرعي) و\`Journal Entries\` و\`Cost Centers\`.\n- **المستخدمون والصلاحيات:** من \`Employees → Users & Access\` و\`Manage Employee Roles\`.`
        : `**Application Navigation Guide:**\n- **Invoices & Clients:** \`Dashboard → Sales\` or \`Sales → Create Invoice\` & \`Clients → Add New Client\`.\n- **ZATCA 5-Step Setup:** \`Dashboard → Finish Your ZATCA Setup\`.\n- **Expenses & Treasury Transfers:** \`Finance → Expenses\` and \`Treasuries & Bank Accounts\`.\n- **Accounting & Cost Centers:** \`Accounting → Chart of Accounts\`, \`Journal Entries\`, \`Cost Centers\`, and \`Assets\`.\n- **Users & Role Control:** \`Employees → Users & Access\` and \`Manage Employee Roles\`.`
    );
  }

  const header = isAr
    ? `[${model.nameAr} · محرك بيانات النظام المباشر]`
    : `[${model.name} · Live ERP Data Analyst]`;

  return `${header}\n\n${sections.join("\n\n")}`;
}
