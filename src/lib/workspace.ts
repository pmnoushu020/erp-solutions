import { prisma } from "./prisma";

const DEFAULT_CURRENCIES = [
  { code: "SAR", name: "Saudi Riyal", nameAr: "ريال سعودي", symbol: "SAR", exchangeRate: 1, isDefault: true, isActive: true },
  { code: "USD", name: "US Dollar", nameAr: "دولار أمريكي", symbol: "$", exchangeRate: 0.2667, isDefault: false, isActive: true },
  { code: "AED", name: "UAE Dirham", nameAr: "درهم إماراتي", symbol: "AED", exchangeRate: 0.9793, isDefault: false, isActive: true },
  { code: "EUR", name: "Euro", nameAr: "يورو", symbol: "€", exchangeRate: 0.245, isDefault: false, isActive: true },
  { code: "GBP", name: "British Pound", nameAr: "جنيه إسترليني", symbol: "£", exchangeRate: 0.21, isDefault: false, isActive: true },
];

const DEFAULT_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", direction: "ltr", isDefault: true, isActive: true },
  { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl", isDefault: false, isActive: true },
];

export async function getOrCreateDefaultWorkspace() {
  const existing = await prisma.workspace.findUnique({
    where: { slug: "default" },
    include: {
      currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
      languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
    },
  });

  if (existing) {
    const sysObj =
      existing.systemSettings &&
      typeof existing.systemSettings === "object" &&
      !Array.isArray(existing.systemSettings)
        ? (existing.systemSettings as Record<string, unknown>)
        : {};

    if (!sysObj.aiDefaultSeeded && !existing.enabledModules.includes("ai.assistant")) {
      return prisma.workspace.update({
        where: { id: existing.id },
        data: {
          enabledModules: Array.from(
            new Set([...existing.enabledModules, "ai.assistant"])
          ),
          systemSettings: { ...sysObj, aiDefaultSeeded: true } as never,
        },
        include: {
          currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
          languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
        },
      });
    }

    return existing;
  }

  return prisma.workspace.create({
    data: {
      slug: "default",
      name: "ERP Solutions",
      nameAr: "حلول ERP",
      defaultCurrency: "SAR",
      defaultLanguage: "en",
      defaultTaxRate: 15,
      enabledModules: ["sales.invoicing", "ai.assistant"],
      systemSettings: { aiDefaultSeeded: true } as never,
      currencies: {
        create: DEFAULT_CURRENCIES,
      },
      languages: {
        create: DEFAULT_LANGUAGES,
      },
    },
    include: {
      currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
      languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
    },
  });
}
