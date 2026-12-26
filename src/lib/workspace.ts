import { cookies } from "next/headers";
import { prisma } from "./prisma";
import {
  ACTIVE_WORKSPACE_COOKIE_NAME,
  PLATFORM_OWNER_USERNAME,
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "./auth-shared";
import { getSubscriptionQuotas } from "./system-settings";

export const DEFAULT_CURRENCIES = [
  { code: "SAR", name: "Saudi Riyal", nameAr: "ريال سعودي", symbol: "SAR", exchangeRate: 1, isDefault: true, isActive: true },
  { code: "USD", name: "US Dollar", nameAr: "دولار أمريكي", symbol: "$", exchangeRate: 0.2667, isDefault: false, isActive: true },
  { code: "AED", name: "UAE Dirham", nameAr: "درهم إماراتي", symbol: "AED", exchangeRate: 0.9793, isDefault: false, isActive: true },
  { code: "EUR", name: "Euro", nameAr: "يورو", symbol: "€", exchangeRate: 0.245, isDefault: false, isActive: true },
  { code: "GBP", name: "British Pound", nameAr: "جنيه إسترليني", symbol: "£", exchangeRate: 0.21, isDefault: false, isActive: true },
];

export const DEFAULT_LANGUAGES = [
  { code: "en", name: "English", nativeName: "English", direction: "ltr", isDefault: true, isActive: true },
  { code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl", isDefault: false, isActive: true },
];

export function evaluateWorkspaceLicense(rawSystem: unknown): {
  allowed: boolean;
  reason: string | null;
} {
  const { subscription } = getSubscriptionQuotas(rawSystem);
  if (subscription.status === "SUSPENDED") {
    return {
      allowed: false,
      reason:
        "This company portal is currently suspended. Contact your SaaS provider to restore access.",
    };
  }
  const exp = subscription.expiresAt?.trim();
  if (exp) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(exp) && exp < todayIso) {
      return {
        allowed: false,
        reason: `Company license expired on ${exp}. Contact your SaaS provider to renew.`,
      };
    }
  }
  return { allowed: true, reason: null };
}

export function isPlatformOwnerRecord(user: {
  username: string;
  isSuperAdmin: boolean;
  workspace?: { slug: string; systemSettings?: unknown } | null;
}): boolean {
  if (!user.isSuperAdmin || !user.workspace || user.workspace.slug !== "default") {
    return false;
  }
  const sys =
    user.workspace.systemSettings &&
    typeof user.workspace.systemSettings === "object" &&
    !Array.isArray(user.workspace.systemSettings)
      ? (user.workspace.systemSettings as Record<string, unknown>)
      : {};
  const list = Array.isArray(sys.platformOwnerUsernames)
    ? sys.platformOwnerUsernames
        .filter((v): v is string => typeof v === "string")
        .map((v) => v.toLowerCase())
    : [];
  const uname = user.username.toLowerCase();
  return uname === PLATFORM_OWNER_USERNAME || list.includes(uname);
}

export async function getPlatformRootWorkspace() {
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
      systemSettings: {
        aiDefaultSeeded: true,
        platformOwnerUsernames: [PLATFORM_OWNER_USERNAME],
      } as never,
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

/**
 * Resolves the active tenant workspace for the current authenticated user
 * (or the Platform Owner's impersonated workspace if selected), falling back
 * to the default workspace only for unauthenticated/public routes.
 */
export async function getActiveSupportWorkspaceId(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(rawToken);
    if (!session?.userId) return null;

    const impersonateId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE_NAME)?.value;
    if (!impersonateId) return null;

    const currentUser = await prisma.user.findUnique({
      where: { id: session.userId },
      include: {
        workspace: { select: { slug: true, systemSettings: true } },
      },
    });
    if (currentUser && currentUser.isActive && isPlatformOwnerRecord(currentUser)) {
      return impersonateId;
    }
  } catch {
    // ignore outside request scope
  }
  return null;
}

export async function getOrCreateDefaultWorkspace() {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    const session = await verifySessionToken(rawToken);

    if (session?.workspaceId) {
      const impersonateId = cookieStore.get(ACTIVE_WORKSPACE_COOKIE_NAME)?.value;

      if (impersonateId) {
        const currentUser = await prisma.user.findUnique({
          where: { id: session.userId },
          include: {
            workspace: { select: { slug: true, systemSettings: true } },
          },
        });
        if (currentUser && currentUser.isActive && isPlatformOwnerRecord(currentUser)) {
          const target = await prisma.workspace.findUnique({
            where: { id: impersonateId },
            include: {
              currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
              languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
            },
          });
          if (target) return target;
        }
      }

      const tenantWs = await prisma.workspace.findUnique({
        where: { id: session.workspaceId },
        include: {
          currencies: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
          languages: { orderBy: [{ isDefault: "desc" }, { code: "asc" }] },
        },
      });
      if (tenantWs) return tenantWs;
    }
  } catch {
    // Called outside request scope (e.g. build/script) — fall back cleanly
  }

  return getPlatformRootWorkspace();
}
