"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  FilePlus2,
  FileSpreadsheet,
  FileMinus2,
  RotateCcw,
  Repeat,
  Wallet,
  Settings,
  Languages,
  Menu,
  X,
  Receipt,
  Wifi,
  WifiOff,
  RefreshCw,
  Trash2,
  ChevronDown,
  ChevronRight,
  Briefcase,
  Users,
  UserPlus,
  Contact,
  Package,
  ClipboardList,
  Tag,
  Warehouse,
  ClipboardCheck,
  Truck,
  Building2,
  Landmark,
  TrendingDown,
  TrendingUp,
  Printer,
  Banknote,
  BookOpen,
  Network,
  Target,
  Box,
  ShieldCheck,
  UserCog,
  BarChart3,
  Bot,
  Activity,
  Mail,
  Scale,
  FolderOpen,
  BellRing,
  Paintbrush,
  Hash,
  Percent,
  CreditCard,
  Code2,
  Blocks,
  Home,
  LayoutGrid,
  KeyRound,
  LogOut,
  ShieldAlert,
  Sparkles,
  ShoppingBag,
  Crown,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { useSync } from "./SyncProvider";
import { useAuth } from "./AuthProvider";
import { pathToModuleKey } from "@/lib/auth-shared";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, locale, languageCode, setLocale } = useLanguage();
  const { workspace, activeLanguages } = useWorkspace();
  const { user: authUser, loading: authLoading, can, logout } = useAuth();
  const {
    isOnline,
    dbConnected,
    isSyncing,
    pendingItems,
    pendingCount,
    lastSyncedAt,
    syncNow,
    removeQueueItem,
  } = useSync();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncPopoverOpen, setSyncPopoverOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(true);
  const [salesOpen, setSalesOpen] = useState(false);
  const [clientsOpen, setClientsOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [purchasesOpen, setPurchasesOpen] = useState(false);
  const [financeOpen, setFinanceOpen] = useState(false);
  const [accountingOpen, setAccountingOpen] = useState(false);
  const [employeesOpen, setEmployeesOpen] = useState(false);
  const [reportsOpen, setReportsOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    if (pathname.startsWith("/ai-assistant")) {
      setDashboardOpen(false);
      setSalesOpen(false);
      setClientsOpen(false);
      setInventoryOpen(false);
      setPurchasesOpen(false);
      setFinanceOpen(false);
      setAccountingOpen(false);
      setEmployeesOpen(false);
      setReportsOpen(false);
      setTemplatesOpen(false);
      setSettingsOpen(false);
      setAiOpen(true);
      return;
    }
    const active = pathToModuleKey(pathname);
    if (active) {
      setDashboardOpen(active === "dashboard");
      setSalesOpen(active === "sales");
      setClientsOpen(active === "clients");
      setInventoryOpen(active === "inventory");
      setPurchasesOpen(active === "purchases");
      setFinanceOpen(active === "finance");
      setAccountingOpen(active === "accounting");
      setEmployeesOpen(active === "employees");
      setReportsOpen(active === "reports");
      setTemplatesOpen(active === "templates");
      setSettingsOpen(active === "settings");
      setAiOpen(false);
    }
  }, [pathname]);

  const dashboardSubItems = [
    {
      href: "/dashboard",
      label: t.nav.dashboardSales,
      icon: Briefcase,
      isActive:
        pathname === "/dashboard" ||
        pathname.startsWith("/dashboard/zatca-setup"),
    },
    {
      href: "/dashboard/dashboards",
      label: t.nav.dashboards,
      icon: LayoutGrid,
      isActive: pathname.startsWith("/dashboard/dashboards"),
    },
  ];

  const aiSubItems = [
    {
      href: "/ai-assistant",
      label: t.nav.aiChat,
      icon: Bot,
      isActive: pathname === "/ai-assistant",
    },
    {
      href: "/ai-assistant/plans",
      label: t.nav.aiPlans,
      icon: ShoppingBag,
      isActive: pathname.startsWith("/ai-assistant/plans"),
    },
  ];

  const settingsSubItems = [
    {
      href: "/settings/account-info",
      label: t.nav.accountInformation,
      icon: Briefcase,
      isActive: pathname === "/settings" || pathname.startsWith("/settings/account-info"),
      trailingBrush: false,
    },
    {
      href: "/settings/account",
      label: t.nav.accountSettings,
      icon: UserCog,
      isActive: pathname === "/settings/account",
      trailingBrush: false,
    },
    {
      href: "/settings/subscription",
      label: t.nav.subscriptionPlan,
      icon: Crown,
      isActive: pathname.startsWith("/settings/subscription"),
      trailingBrush: false,
    },
    {
      href: "/settings/smtp",
      label: t.nav.smtpSettings,
      icon: Mail,
      isActive: pathname.startsWith("/settings/smtp"),
      trailingBrush: false,
    },
    {
      href: "/settings/payment-methods",
      label: t.nav.paymentMethods,
      icon: CreditCard,
      isActive: pathname.startsWith("/settings/payment-methods"),
      trailingBrush: false,
    },
    {
      href: "/settings/auto-number",
      label: t.nav.autoNumberSettings,
      icon: Hash,
      isActive: pathname.startsWith("/settings/auto-number"),
      trailingBrush: false,
    },
    {
      href: "/settings/tax",
      label: t.nav.taxSettings,
      icon: Percent,
      isActive: pathname.startsWith("/settings/tax"),
      trailingBrush: false,
    },
    {
      href: "/settings/apps",
      label: t.nav.appsManager,
      icon: Blocks,
      isActive: pathname.startsWith("/settings/apps"),
      trailingBrush: false,
    },
    {
      href: "/settings/branding",
      label: t.nav.systemLogoColor,
      icon: Paintbrush,
      isActive: pathname.startsWith("/settings/branding"),
      trailingBrush: true,
    },
    {
      href: "/settings/api",
      label: t.nav.apiSettings,
      icon: Code2,
      isActive: pathname.startsWith("/settings/api"),
      trailingBrush: false,
    },
  ];

  const templatesSubItems = [
    {
      href: "/templates/printable",
      label: t.nav.printableTemplates,
      icon: Printer,
      isActive: pathname.startsWith("/templates/printable"),
    },
    {
      href: "/templates/prefilled",
      label: t.nav.prefilledTemplates,
      icon: ClipboardCheck,
      isActive: pathname.startsWith("/templates/prefilled"),
    },
    {
      href: "/templates/email",
      label: t.nav.emailTemplates,
      icon: Mail,
      isActive: pathname.startsWith("/templates/email"),
    },
    {
      href: "/templates/terms",
      label: t.nav.termsConditions,
      icon: Scale,
      isActive: pathname.startsWith("/templates/terms"),
    },
    {
      href: "/templates/files",
      label: t.nav.manageFilesDocuments,
      icon: FolderOpen,
      isActive: pathname.startsWith("/templates/files"),
    },
    {
      href: "/templates/reminders",
      label: t.nav.autoReminderRules,
      icon: BellRing,
      isActive: pathname.startsWith("/templates/reminders"),
    },
  ];

  const reportsSubItems = [
    {
      href: "/reports/sales",
      label: t.nav.salesReports,
      icon: Receipt,
      isActive: pathname.startsWith("/reports/sales"),
      trailingBot: false,
    },
    {
      href: "/reports/purchases",
      label: t.nav.purchasesReports,
      icon: Truck,
      isActive: pathname.startsWith("/reports/purchases"),
      trailingBot: false,
    },
    {
      href: "/reports/accounting",
      label: t.nav.accountingReports,
      icon: Banknote,
      isActive: pathname.startsWith("/reports/accounting"),
      trailingBot: false,
    },
    {
      href: "/reports/clients",
      label: t.nav.clientsReports,
      icon: Users,
      isActive: pathname.startsWith("/reports/clients"),
      trailingBot: false,
    },
    {
      href: "/reports/store",
      label: t.nav.storeReports,
      icon: Warehouse,
      isActive: pathname.startsWith("/reports/store"),
      trailingBot: false,
    },
    {
      href: "/reports/aic-consumption",
      label: t.nav.aicConsumptionReport,
      icon: Bot,
      isActive: pathname.startsWith("/reports/aic-consumption"),
      trailingBot: true,
    },
    {
      href: "/reports/activity-log",
      label: t.nav.systemActivityLog,
      icon: Activity,
      isActive: pathname.startsWith("/reports/activity-log"),
      trailingBot: false,
    },
  ];

  const employeesSubItems = [
    {
      href: "/employees",
      label: t.nav.manageEmployees,
      icon: Users,
      isActive: pathname === "/employees",
    },
    {
      href: "/employees/roles",
      label: t.nav.manageEmployeeRoles,
      icon: ShieldCheck,
      isActive: pathname.startsWith("/employees/roles"),
    },
    {
      href: "/employees/users",
      label: t.nav.usersAndAccess,
      icon: KeyRound,
      isActive: pathname.startsWith("/employees/users"),
    },
    {
      href: "/employees/settings",
      label: t.nav.employeeSettings,
      icon: Settings,
      isActive: pathname.startsWith("/employees/settings"),
    },
  ];

  const accountingSubItems = [
    {
      href: "/accounting/journal-entries",
      label: t.nav.journalEntries,
      icon: BookOpen,
      isActive:
        pathname === "/accounting/journal-entries" ||
        (pathname.startsWith("/accounting/journal-entries/") &&
          pathname !== "/accounting/journal-entries/new"),
    },
    {
      href: "/accounting/journal-entries/new",
      label: t.nav.addEntry,
      icon: FilePlus2,
      isActive: pathname === "/accounting/journal-entries/new",
    },
    {
      href: "/accounting/chart-of-accounts",
      label: t.nav.chartOfAccounts,
      icon: Network,
      isActive: pathname.startsWith("/accounting/chart-of-accounts"),
    },
    {
      href: "/accounting/cost-centers",
      label: t.nav.costCenters,
      icon: Target,
      isActive: pathname.startsWith("/accounting/cost-centers"),
    },
    {
      href: "/accounting/assets",
      label: t.nav.assets,
      icon: Box,
      isActive: pathname.startsWith("/accounting/assets"),
    },
    {
      href: "/accounting/settings",
      label: t.nav.accountingSettings,
      icon: Settings,
      isActive: pathname.startsWith("/accounting/settings"),
    },
  ];

  const financeSubItems = [
    {
      href: "/finance/expenses",
      label: t.nav.expenses,
      icon: TrendingDown,
      isActive: pathname.startsWith("/finance/expenses"),
    },
    {
      href: "/finance/incomes",
      label: t.nav.incomes,
      icon: TrendingUp,
      isActive: pathname.startsWith("/finance/incomes"),
    },
    {
      href: "/finance/accounts",
      label: t.nav.treasuriesBankAccounts,
      icon: Landmark,
      isActive: pathname.startsWith("/finance/accounts"),
    },
    {
      href: "/finance/printable-templates",
      label: t.nav.printableTemplates,
      icon: Printer,
      isActive: pathname.startsWith("/finance/printable-templates"),
    },
    {
      href: "/finance/settings",
      label: t.nav.financeSettings,
      icon: Settings,
      isActive: pathname.startsWith("/finance/settings"),
    },
  ];

  const purchasesSubItems = [
    {
      href: "/purchases/invoices",
      label: t.nav.purchaseInvoices,
      icon: FileText,
      isActive: pathname.startsWith("/purchases/invoices"),
    },
    {
      href: "/purchases/refunds",
      label: t.nav.purchaseRefunds,
      icon: RotateCcw,
      isActive: pathname.startsWith("/purchases/refunds"),
    },
    {
      href: "/purchases/debit-notes",
      label: t.nav.debitNotes,
      icon: FileMinus2,
      isActive: pathname.startsWith("/purchases/debit-notes"),
    },
    {
      href: "/purchases/suppliers",
      label: t.nav.manageSuppliers,
      icon: Building2,
      isActive: pathname.startsWith("/purchases/suppliers"),
    },
    {
      href: "/purchases/payments",
      label: t.nav.suppliersPayments,
      icon: Wallet,
      isActive: pathname.startsWith("/purchases/payments"),
    },
    {
      href: "/purchases/settings",
      label: t.nav.purchaseSettings,
      icon: Settings,
      isActive: pathname.startsWith("/purchases/settings"),
    },
  ];

  const inventorySubItems = [
    {
      href: "/inventory/products",
      label: t.nav.productsServices,
      icon: Package,
      isActive: pathname.startsWith("/inventory/products"),
    },
    {
      href: "/inventory/requisitions",
      label: t.nav.manageRequisitions,
      icon: ClipboardList,
      isActive: pathname.startsWith("/inventory/requisitions"),
    },
    {
      href: "/inventory/price-list",
      label: t.nav.priceList,
      icon: Tag,
      isActive: pathname.startsWith("/inventory/price-list"),
    },
    {
      href: "/inventory/warehouses",
      label: t.nav.warehouses,
      icon: Warehouse,
      isActive: pathname.startsWith("/inventory/warehouses"),
    },
    {
      href: "/inventory/stocktakings",
      label: t.nav.manageStocktakings,
      icon: ClipboardCheck,
      isActive: pathname.startsWith("/inventory/stocktakings"),
    },
    {
      href: "/inventory/settings",
      label: t.nav.inventorySettings,
      icon: Settings,
      isActive: pathname.startsWith("/inventory/settings"),
    },
  ];

  const clientSubItems = [
    {
      href: "/clients",
      label: t.nav.manageClients,
      icon: Users,
      isActive: pathname === "/clients",
    },
    {
      href: "/clients/new",
      label: t.nav.addNewClient,
      icon: UserPlus,
      isActive: pathname === "/clients/new",
    },
    {
      href: "/clients/contacts",
      label: t.nav.contactList,
      icon: Contact,
      isActive: pathname === "/clients/contacts",
    },
    {
      href: "/clients/settings",
      label: t.nav.clientSettings,
      icon: Settings,
      isActive: pathname.startsWith("/clients/settings"),
    },
  ];

  const salesSubItems = [
    {
      href: "/sales/invoicing/invoices",
      label: t.nav.manageInvoice,
      icon: FileText,
      isActive:
        pathname === "/sales/invoicing/invoices" ||
        (pathname.startsWith("/sales/invoicing/invoices/") &&
          pathname !== "/sales/invoicing/invoices/new"),
    },
    {
      href: "/sales/invoicing/invoices/new",
      label: t.nav.createInvoice,
      icon: FilePlus2,
      isActive: pathname === "/sales/invoicing/invoices/new",
    },
    {
      href: "/sales/estimates",
      label: t.nav.manageEstimate,
      icon: FileSpreadsheet,
      isActive: pathname.startsWith("/sales/estimates"),
    },
    {
      href: "/sales/credit-notes",
      label: t.nav.creditNotes,
      icon: FileMinus2,
      isActive: pathname.startsWith("/sales/credit-notes"),
    },
    {
      href: "/sales/refund-receipts",
      label: t.nav.refundReceipts,
      icon: RotateCcw,
      isActive: pathname.startsWith("/sales/refund-receipts"),
    },
    {
      href: "/sales/recurring-invoices",
      label: t.nav.recurringInvoices,
      icon: Repeat,
      isActive: pathname.startsWith("/sales/recurring-invoices"),
    },
    {
      href: "/sales/client-payments",
      label: t.nav.clientPayments,
      icon: Wallet,
      isActive: pathname.startsWith("/sales/client-payments"),
    },
    {
      href: "/sales/settings",
      label: t.nav.salesSettings,
      icon: Settings,
      isActive: pathname.startsWith("/sales/settings"),
    },
  ];

  const closeAllMenus = (
    except?:
      | "dashboard"
      | "sales"
      | "clients"
      | "inventory"
      | "purchases"
      | "finance"
      | "accounting"
      | "employees"
      | "reports"
      | "templates"
      | "settings"
      | "ai"
  ) => {
    setDashboardOpen(except === "dashboard");
    setSalesOpen(except === "sales");
    setClientsOpen(except === "clients");
    setInventoryOpen(except === "inventory");
    setPurchasesOpen(except === "purchases");
    setFinanceOpen(except === "finance");
    setAccountingOpen(except === "accounting");
    setEmployeesOpen(except === "employees");
    setReportsOpen(except === "reports");
    setTemplatesOpen(except === "templates");
    setSettingsOpen(except === "settings");
    setAiOpen(except === "ai");
  };

  const handleAiTabClick = () => {
    if (aiOpen) {
      setAiOpen(false);
    } else {
      closeAllMenus("ai");
    }
  };

  const handleDashboardTabClick = () => {
    if (dashboardOpen) {
      setDashboardOpen(false);
    } else {
      closeAllMenus("dashboard");
    }
  };

  const handleSalesTabClick = () => {
    if (salesOpen) {
      setSalesOpen(false);
    } else {
      closeAllMenus("sales");
    }
  };

  const handleClientsTabClick = () => {
    if (clientsOpen) {
      setClientsOpen(false);
    } else {
      closeAllMenus("clients");
    }
  };

  const handleInventoryTabClick = () => {
    if (inventoryOpen) {
      setInventoryOpen(false);
    } else {
      closeAllMenus("inventory");
    }
  };

  const handlePurchasesTabClick = () => {
    if (purchasesOpen) {
      setPurchasesOpen(false);
    } else {
      closeAllMenus("purchases");
    }
  };

  const handleFinanceTabClick = () => {
    if (financeOpen) {
      setFinanceOpen(false);
    } else {
      closeAllMenus("finance");
    }
  };

  const handleAccountingTabClick = () => {
    if (accountingOpen) {
      setAccountingOpen(false);
    } else {
      closeAllMenus("accounting");
    }
  };

  const handleEmployeesTabClick = () => {
    if (employeesOpen) {
      setEmployeesOpen(false);
    } else {
      closeAllMenus("employees");
    }
  };

  const handleReportsTabClick = () => {
    if (reportsOpen) {
      setReportsOpen(false);
    } else {
      closeAllMenus("reports");
    }
  };

  const handleTemplatesTabClick = () => {
    if (templatesOpen) {
      setTemplatesOpen(false);
    } else {
      closeAllMenus("templates");
    }
  };

  const handleSettingsTabClick = () => {
    if (settingsOpen) {
      setSettingsOpen(false);
    } else {
      closeAllMenus("settings");
    }
  };

  const connected = isOnline && dbConnected;

  const syncLabel = isSyncing
    ? t.sync.syncing
    : connected
      ? pendingCount > 0
        ? t.sync.onlinePending.replace("{count}", String(pendingCount))
        : t.sync.onlineSynced
      : pendingCount > 0
        ? t.sync.offlineMode.replace("{count}", String(pendingCount))
        : t.sync.offlineClean;

  const syncBadgeStyle = isSyncing
    ? "border-sky-200 bg-sky-50 text-sky-700"
    : connected
      ? pendingCount > 0
        ? "border-amber-200 bg-amber-50 text-amber-800"
        : "border-emerald-200 bg-emerald-50 text-emerald-700"
      : "border-amber-300 bg-amber-50 text-amber-900";

  const orgName =
    locale === "ar" && workspace.nameAr ? workspace.nameAr : workspace.name;

  if (pathname.startsWith("/login")) {
    return <>{children}</>;
  }

  const aiAddonEnabled = (workspace.enabledModules || []).includes("ai.assistant");
  const currentModule = pathToModuleKey(pathname);
  const aiRouteBlockedByModule =
    pathname.startsWith("/ai-assistant") && !aiAddonEnabled;
  const routeDenied =
    !authLoading &&
    Boolean(authUser) &&
    (aiRouteBlockedByModule ||
      (currentModule !== null && !can(currentModule, "view")));

  const sysRoot =
    workspace.systemSettings &&
    typeof workspace.systemSettings === "object" &&
    !Array.isArray(workspace.systemSettings)
      ? (workspace.systemSettings as Record<string, unknown>)
      : {};
  const brandingObj =
    sysRoot.branding && typeof sysRoot.branding === "object"
      ? (sysRoot.branding as Record<string, unknown>)
      : {};
  const businessObj =
    sysRoot.businessDetails && typeof sysRoot.businessDetails === "object"
      ? (sysRoot.businessDetails as Record<string, unknown>)
      : {};
  const sidebarLogoUrl =
    (typeof brandingObj.logoDataUrl === "string" && brandingObj.logoDataUrl) ||
    (typeof businessObj.logoDataUrl === "string" && businessObj.logoDataUrl) ||
    "";
  const showLogoInSidebar = brandingObj.showLogoInSidebar !== false;
  const sidebarThemeCls =
    brandingObj.sidebarTheme === "NAVY_DARK"
      ? "bg-[#0b1938]"
      : brandingObj.sidebarTheme === "CARBON"
        ? "bg-zinc-950"
        : "bg-[#0D212A]";

  const sidebarContent = (
    <div className={`flex h-full flex-col ${sidebarThemeCls} text-slate-100 select-none`}>
      <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-md bg-emerald-600 text-white shadow-xs">
          {showLogoInSidebar && sidebarLogoUrl ? (
            <img
              src={sidebarLogoUrl}
              alt={orgName}
              className="h-full w-full bg-white object-contain p-0.5"
            />
          ) : (
            <Receipt className="h-4 w-4" />
          )}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight text-white">
            {orgName}
          </p>
          <p className="truncate text-[11px] text-slate-400">
            {t.brandSub} · {workspace.defaultCurrency}
          </p>
        </div>
      </div>

      <nav className="sidebar-scroll flex-1 overflow-y-auto px-2.5 py-2.5">
        {/* Main Dashboard Tab (Top of Sidebar) */}
        {can("dashboard", "view") && (
          <>
            <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleDashboardTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/dashboard"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/dashboard")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Home className="h-4 w-4 shrink-0" />
              <span>{t.dashboardSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardOpen((prev) => !prev)}
            aria-label={dashboardOpen ? "Hide Dashboard menu" : "Show Dashboard menu"}
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {dashboardOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {dashboardOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {dashboardSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Sales Tab */}
        {can("sales", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleSalesTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/sales"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/sales")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Briefcase className="h-4 w-4 shrink-0" />
              <span>{t.salesSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSalesOpen((prev) => !prev)}
            aria-label={salesOpen ? "Hide Sales menu" : "Show Sales menu"}
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {salesOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Sales */}
        {salesOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {salesSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Clients Tab below Sales */}
        {can("clients", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleClientsTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/clients"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/clients")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="h-4 w-4 shrink-0" />
              <span>{t.clientsSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setClientsOpen((prev) => !prev)}
            aria-label={clientsOpen ? "Hide Clients menu" : "Show Clients menu"}
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {clientsOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Clients */}
        {clientsOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {clientSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Inventory Tab below Clients */}
        {can("inventory", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleInventoryTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/inventory"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/inventory")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Package className="h-4 w-4 shrink-0" />
              <span>{t.inventorySection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setInventoryOpen((prev) => !prev)}
            aria-label={
              inventoryOpen ? "Hide Inventory menu" : "Show Inventory menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {inventoryOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Inventory */}
        {inventoryOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {inventorySubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Purchases Tab below Inventory */}
        {can("purchases", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handlePurchasesTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/purchases"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/purchases")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 shrink-0" />
              <span>{t.purchasesSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setPurchasesOpen((prev) => !prev)}
            aria-label={
              purchasesOpen ? "Hide Purchases menu" : "Show Purchases menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {purchasesOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Purchases */}
        {purchasesOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {purchasesSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Finance Tab below Purchases */}
        {can("finance", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleFinanceTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname.startsWith("/finance")
                ? "bg-white/10 text-white"
                : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Landmark className="h-4 w-4 shrink-0" />
              <span>{t.financeSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setFinanceOpen((prev) => !prev)}
            aria-label={financeOpen ? "Hide Finance menu" : "Show Finance menu"}
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {financeOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Finance */}
        {financeOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {financeSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Accounting Tab below Finance */}
        {can("accounting", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleAccountingTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname === "/accounting"
                ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                : pathname.startsWith("/accounting")
                  ? "bg-white/10 text-white"
                  : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Banknote className="h-4 w-4 shrink-0" />
              <span>{t.accountingSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setAccountingOpen((prev) => !prev)}
            aria-label={
              accountingOpen ? "Hide Accounting menu" : "Show Accounting menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {accountingOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Accounting */}
        {accountingOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {accountingSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Employees Tab below Accounting */}
        {can("employees", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleEmployeesTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname.startsWith("/employees")
                ? "bg-white/10 text-white"
                : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <UserCog className="h-4 w-4 shrink-0" />
              <span>{t.employeesSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setEmployeesOpen((prev) => !prev)}
            aria-label={
              employeesOpen ? "Hide Employees menu" : "Show Employees menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {employeesOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Employees */}
        {employeesOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {employeesSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Reports Tab below Employees */}
        {can("reports", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleReportsTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname.startsWith("/reports")
                ? "bg-white/10 text-white"
                : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BarChart3 className="h-4 w-4 shrink-0" />
              <span>{t.reportsSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setReportsOpen((prev) => !prev)}
            aria-label={reportsOpen ? "Hide Reports menu" : "Show Reports menu"}
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {reportsOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Reports */}
        {reportsOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {reportsSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.trailingBot && (
                      <Bot className="h-4 w-4 shrink-0 opacity-80" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Templates Tab below Reports */}
        {can("templates", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleTemplatesTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname.startsWith("/templates")
                ? "bg-white/10 text-white"
                : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FileText className="h-4 w-4 shrink-0" />
              <span>{t.templatesSection}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTemplatesOpen((prev) => !prev)}
            aria-label={
              templatesOpen ? "Hide Templates menu" : "Show Templates menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {templatesOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Templates */}
        {templatesOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {templatesSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main Settings Tab below Templates */}
        {can("settings", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
          <button
            type="button"
            onClick={handleSettingsTabClick}
            className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
              pathname.startsWith("/settings")
                ? "bg-white/10 text-white"
                : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Settings className="h-4 w-4 shrink-0" />
              <span>{t.common.settings}</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen((prev) => !prev)}
            aria-label={
              settingsOpen ? "Hide Settings menu" : "Show Settings menu"
            }
            className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {settingsOpen ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            )}
          </button>
        </div>

        {/* Hide / Unhide Sub-Menu under Settings */}
        {settingsOpen && (
          <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
            {settingsSubItems.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                      item.isActive
                        ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                        : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.trailingBrush && (
                      <Paintbrush className="h-4 w-4 shrink-0 opacity-80" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
          </>
        )}

        {/* Main AI Assistant Tab below Settings (Optional SaaS Module) */}
        {authUser && aiAddonEnabled && can("ai_assistant", "view") && (
          <>
            <div className="mt-1 flex items-center gap-0.5">
              <button
                type="button"
                onClick={handleAiTabClick}
                className={`flex flex-1 items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  pathname === "/ai-assistant"
                    ? "border-s-2 border-emerald-400 bg-[#153442] text-white"
                    : pathname.startsWith("/ai-assistant")
                      ? "bg-white/10 text-white"
                      : "text-slate-200 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Sparkles className="h-4.5 w-4.5 shrink-0 text-emerald-400" />
                  <span>{t.aiSection}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setAiOpen((prev) => !prev)}
                aria-label={aiOpen ? "Hide AI Assistant menu" : "Show AI Assistant menu"}
                className="rounded-xs p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                {aiOpen ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                )}
              </button>
            </div>

            {aiOpen && (
              <ul className="mt-1 space-y-0.5 border-s border-white/15 ps-2 ms-3">
                {aiSubItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[12.5px] font-normal transition-colors ${
                          item.isActive
                            ? "border-s-2 border-emerald-400 bg-[#153442] font-medium text-emerald-300"
                            : "text-slate-300 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </nav>
      <div className="border-t border-white/10 px-4 py-2.5 text-center text-[11px] text-slate-300/80">
        Powered by{" "}
        <span className="font-semibold text-emerald-400">Aamys &amp; PM Group</span>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#eef2f6] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-60 shrink-0 border-e border-black/20 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-60 max-w-[85vw]">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute end-3 top-3 rounded-xs p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex h-12 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-base text-slate-600">
              {pathname.startsWith("/ai-assistant") ? (
                <>
                  <Link
                    href="/ai-assistant"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.aiSection}
                  </Link>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname.startsWith("/ai-assistant/plans")
                      ? t.nav.aiPlans
                      : t.nav.aiChat}
                  </span>
                </>
              ) : pathname.startsWith("/dashboard") ? (
                <>
                  <Link
                    href="/dashboard"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.dashboardSection}
                  </Link>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname.startsWith("/dashboard/dashboards")
                      ? t.nav.dashboards
                      : pathname.startsWith("/dashboard/zatca-setup")
                        ? locale === "ar"
                          ? "إعداد هيئة الزكاة والضريبة والجمارك"
                          : "ZATCA Setup"
                        : t.nav.dashboardSales}
                  </span>
                </>
              ) : pathname.startsWith("/settings") ? (
                <>
                  <span className="font-medium text-slate-700">
                    {t.common.settings}
                  </span>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname === "/settings/account"
                      ? t.nav.accountSettings
                      : pathname.startsWith("/settings/subscription")
                        ? t.nav.subscriptionPlan
                        : pathname.startsWith("/settings/smtp")
                        ? t.nav.smtpSettings
                        : pathname.startsWith("/settings/payment-methods")
                          ? t.nav.paymentMethods
                          : pathname.startsWith("/settings/auto-number")
                            ? t.nav.autoNumberSettings
                            : pathname.startsWith("/settings/tax")
                              ? t.nav.taxSettings
                              : pathname.startsWith("/settings/apps")
                                ? t.nav.appsManager
                                : pathname.startsWith("/settings/branding")
                                  ? t.nav.systemLogoColor
                                  : pathname.startsWith("/settings/api")
                                    ? t.nav.apiSettings
                                    : t.nav.accountInformation}
                  </span>
                </>
              ) : pathname.startsWith("/clients") ? (
                <>
                  <Link
                    href="/clients"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.clientsSection}
                  </Link>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname === "/clients/new"
                      ? t.nav.addNewClient
                      : pathname === "/clients/contacts"
                        ? t.nav.contactList
                        : pathname.startsWith("/clients/settings")
                          ? t.nav.clientSettings
                          : t.nav.manageClients}
                  </span>
                </>
              ) : pathname.startsWith("/inventory") ? (
                <>
                  <Link
                    href="/inventory"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.inventorySection}
                  </Link>
                  {pathname !== "/inventory" && (
                    <>
                      <span>/</span>
                      <span className="font-semibold text-emerald-700">
                        {pathname.startsWith("/inventory/products")
                          ? t.nav.productsServices
                          : pathname.startsWith("/inventory/requisitions")
                            ? t.nav.manageRequisitions
                            : pathname.startsWith("/inventory/price-list")
                              ? t.nav.priceList
                              : pathname.startsWith("/inventory/warehouses")
                                ? t.nav.warehouses
                                : pathname.startsWith("/inventory/stocktakings")
                                  ? t.nav.manageStocktakings
                                  : t.nav.inventorySettings}
                      </span>
                    </>
                  )}
                </>
              ) : pathname.startsWith("/templates") ? (
                <>
                  <span className="font-medium text-slate-700">
                    {t.templatesSection}
                  </span>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname.startsWith("/templates/prefilled")
                      ? t.nav.prefilledTemplates
                      : pathname.startsWith("/templates/email")
                        ? t.nav.emailTemplates
                        : pathname.startsWith("/templates/terms")
                          ? t.nav.termsConditions
                          : pathname.startsWith("/templates/files")
                            ? t.nav.manageFilesDocuments
                            : pathname.startsWith("/templates/reminders")
                              ? t.nav.autoReminderRules
                              : t.nav.printableTemplates}
                  </span>
                </>
              ) : pathname.startsWith("/reports") ? (
                <>
                  <span className="font-medium text-slate-700">
                    {t.reportsSection}
                  </span>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname.startsWith("/reports/sales")
                      ? t.nav.salesReports
                      : pathname.startsWith("/reports/purchases")
                        ? t.nav.purchasesReports
                        : pathname.startsWith("/reports/accounting")
                          ? t.nav.accountingReports
                          : pathname.startsWith("/reports/clients")
                            ? t.nav.clientsReports
                            : pathname.startsWith("/reports/store")
                              ? t.nav.storeReports
                              : pathname.startsWith("/reports/aic-consumption")
                                ? t.nav.aicConsumptionReport
                                : t.nav.systemActivityLog}
                  </span>
                </>
              ) : pathname.startsWith("/employees") ? (
                <>
                  <span className="font-medium text-slate-700">
                    {t.employeesSection}
                  </span>
                  <span>/</span>
                  <span className="font-semibold text-emerald-700">
                    {pathname.startsWith("/employees/roles")
                      ? t.nav.manageEmployeeRoles
                      : pathname.startsWith("/employees/users")
                        ? t.nav.usersAndAccess
                        : pathname.startsWith("/employees/settings")
                          ? t.nav.employeeSettings
                          : t.nav.manageEmployees}
                  </span>
                </>
              ) : pathname.startsWith("/accounting") ? (
                <>
                  <Link
                    href="/accounting"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.accountingSection}
                  </Link>
                  {pathname !== "/accounting" && (
                    <>
                      <span>/</span>
                      <span className="font-semibold text-emerald-700">
                        {pathname === "/accounting/journal-entries/new"
                          ? t.nav.addEntry
                          : pathname.startsWith("/accounting/journal-entries")
                            ? t.nav.journalEntries
                            : pathname.startsWith("/accounting/chart-of-accounts")
                              ? t.nav.chartOfAccounts
                              : pathname.startsWith("/accounting/cost-centers")
                                ? t.nav.costCenters
                                : pathname.startsWith("/accounting/assets")
                                  ? t.nav.assets
                                  : t.nav.accountingSettings}
                      </span>
                    </>
                  )}
                </>
              ) : pathname.startsWith("/finance") ? (
                <>
                  <span className="font-medium text-slate-700">
                    {t.financeSection}
                  </span>
                  {pathname !== "/finance" && (
                    <>
                      <span>/</span>
                      <span className="font-semibold text-emerald-700">
                        {pathname.startsWith("/finance/expenses")
                          ? t.nav.expenses
                          : pathname.startsWith("/finance/incomes")
                            ? t.nav.incomes
                            : pathname.startsWith("/finance/accounts")
                              ? t.nav.treasuriesBankAccounts
                              : pathname.startsWith("/finance/printable-templates")
                                ? t.nav.printableTemplates
                                : t.nav.financeSettings}
                      </span>
                    </>
                  )}
                </>
              ) : pathname.startsWith("/purchases") ? (
                <>
                  <Link
                    href="/purchases"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.purchasesSection}
                  </Link>
                  {pathname !== "/purchases" && (
                    <>
                      <span>/</span>
                      <span className="font-semibold text-emerald-700">
                        {pathname.startsWith("/purchases/invoices")
                          ? t.nav.purchaseInvoices
                          : pathname.startsWith("/purchases/refunds")
                            ? t.nav.purchaseRefunds
                            : pathname.startsWith("/purchases/debit-notes")
                              ? t.nav.debitNotes
                              : pathname.startsWith("/purchases/suppliers")
                                ? t.nav.manageSuppliers
                                : pathname.startsWith("/purchases/payments")
                                  ? t.nav.suppliersPayments
                                  : pathname.startsWith("/purchases/reports")
                                    ? locale === "ar"
                                      ? "تقارير المشتريات"
                                      : "Purchases Reports"
                                    : t.nav.purchaseSettings}
                      </span>
                    </>
                  )}
                </>
              ) : (
                <>
                  <Link
                    href="/sales"
                    className="font-medium text-slate-700 hover:text-emerald-700"
                  >
                    {t.salesSection}
                  </Link>
                  {pathname !== "/sales" && (
                    <>
                      <span>/</span>
                      <span className="font-semibold text-emerald-700">
                        {pathname.startsWith("/sales/settings")
                          ? t.nav.salesSettings
                          : pathname.startsWith("/sales/estimates")
                            ? t.nav.manageEstimate
                            : pathname.startsWith("/sales/credit-notes")
                              ? t.nav.creditNotes
                              : pathname.startsWith("/sales/refund-receipts")
                                ? t.nav.refundReceipts
                                : pathname.startsWith("/sales/recurring-invoices")
                                  ? t.nav.recurringInvoices
                                  : pathname.startsWith("/sales/client-payments")
                                    ? t.nav.clientPayments
                                    : t.invoicingGroup}
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            {/* Quick Ask AI Button (when optional AI SaaS add-on is granted) */}
            {authUser && aiAddonEnabled && can("ai_assistant", "view") && (
              <Link
                href="/ai-assistant"
                className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#2b58c8]" />
                <span className="hidden sm:inline">
                  {locale === "ar" ? "اسأل AI" : "Ask AI"}
                </span>
              </Link>
            )}

            {/* Offline Sync Indicator */}
            <button
              type="button"
              onClick={() => {
                setUserMenuOpen(false);
                setSyncPopoverOpen((v) => !v);
              }}
              className={`inline-flex items-center gap-1.5 rounded-xs border px-2.5 py-1 text-xs font-medium transition ${syncBadgeStyle}`}
            >
              {isSyncing ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : connected ? (
                <Wifi className="h-3.5 w-3.5" />
              ) : (
                <WifiOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">{syncLabel}</span>
              {pendingCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] text-white sm:hidden">
                  {pendingCount}
                </span>
              )}
            </button>

            {syncPopoverOpen && (
              <div className="absolute end-0 top-11 z-50 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <p className="text-sm font-bold text-slate-900">
                    {t.sync.queueTitle}
                  </p>
                  <button
                    type="button"
                    disabled={isSyncing || !connected}
                    onClick={() => syncNow()}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3 w-3 ${isSyncing ? "animate-spin" : ""}`}
                    />
                    <span>{t.sync.syncNow}</span>
                  </button>
                </div>

                <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                  {pendingItems.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.sync.queueEmpty}</p>
                  ) : (
                    pendingItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-800">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.type} · {item.status}
                          </p>
                          {item.error && (
                            <p className="mt-0.5 text-[11px] text-rose-600">
                              {item.error}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeQueueItem(item.id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title={t.common.delete}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                {lastSyncedAt && (
                  <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-400">
                    {t.sync.lastSynced}:{" "}
                    {new Date(lastSyncedAt).toLocaleTimeString()}
                  </p>
                )}
              </div>
            )}

            {/* Dynamic Language Switcher */}
            {activeLanguages.length <= 2 ? (
              <button
                type="button"
                onClick={() => {
                  const next =
                    activeLanguages.find((l) => l.code !== languageCode)
                      ?.code ?? (languageCode === "ar" ? "en" : "ar");
                  setLocale(next);
                }}
                className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Languages className="h-4 w-4 text-emerald-600" />
                <span>
                  {activeLanguages.find((l) => l.code !== languageCode)
                    ?.nativeName ?? t.common.languageLabel}
                </span>
              </button>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Languages className="h-4 w-4 text-emerald-600" />
                <select
                  value={languageCode}
                  onChange={(e) => setLocale(e.target.value)}
                  className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none"
                >
                  {activeLanguages.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Signed-in User Menu & Access Control */}
            {authUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setSyncPopoverOpen(false);
                    setUserMenuOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-2 rounded-xs border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#2b58c8] text-[11px] font-bold text-white">
                    {authUser.fullName.slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[120px] truncate md:inline">
                    {locale === "ar" && authUser.fullNameAr
                      ? authUser.fullNameAr
                      : authUser.fullName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {userMenuOpen && (
                  <div className="absolute end-0 top-11 z-50 w-64 rounded-xl border border-slate-200 bg-white p-3 shadow-xl">
                    <div className="border-b border-slate-100 pb-2.5">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {locale === "ar" && authUser.fullNameAr
                          ? authUser.fullNameAr
                          : authUser.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        @{authUser.username}
                      </p>
                      <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#2b58c8]">
                        {authUser.isSuperAdmin
                          ? locale === "ar"
                            ? "تحكم كامل (مدير عام)"
                            : "Super Admin (Full Control)"
                          : (locale === "ar" && authUser.roleNameAr
                              ? authUser.roleNameAr
                              : authUser.roleName) || "Standard User"}
                      </span>
                    </div>

                    <div className="mt-2 space-y-1">
                      {can("employees", "view") && (
                        <>
                          <Link
                            href="/employees/users"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <KeyRound className="h-3.5 w-3.5 text-[#2b58c8]" />
                            <span>{t.nav.usersAndAccess}</span>
                          </Link>
                          <Link
                            href="/employees/roles"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                            <span>{t.nav.manageEmployeeRoles}</span>
                          </Link>
                        </>
                      )}
                      {can("settings", "view") && (
                        <Link
                          href="/settings/account"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Settings className="h-3.5 w-3.5 text-slate-500" />
                          <span>{t.nav.accountSettings}</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          void logout();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{locale === "ar" ? "تسجيل الخروج" : "Sign Out"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-5">
          {routeDenied ? (
            <div className="mx-auto max-w-lg rounded-xs border border-rose-200 bg-white p-8 text-center shadow-2xs">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                {aiRouteBlockedByModule
                  ? locale === "ar"
                    ? "وحدة المساعد الذكي غير مفعلة"
                    : "AI Assistant Add-on Not Enabled"
                  : locale === "ar"
                    ? "الوصول مقيد"
                    : "Access Restricted"}
              </h2>
              <p className="mt-1.5 text-xs text-slate-500">
                {aiRouteBlockedByModule
                  ? locale === "ar"
                    ? "المساعد الذكي وحدة اختيارية في النظام. يمكن للمدير تفعيلها ومنح الصلاحية من الإعدادات ← مدير التطبيقات."
                    : "AI Assistant is an optional SaaS module. An administrator can enable and grant access in Settings → Apps Manager."
                  : locale === "ar"
                    ? "لا يملك دورك الحالي صلاحية عرض هذه الوحدة. يرجى التواصل مع مدير النظام."
                    : "Your assigned role does not have view permission for this module. Contact your administrator."}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {aiRouteBlockedByModule && can("settings", "edit") && (
                  <Link
                    href="/settings/apps"
                    className="inline-flex items-center gap-1.5 rounded-xs bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <span>
                      {locale === "ar"
                        ? "تفعيل في مدير التطبيقات"
                        : "Enable in Apps Manager"}
                    </span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => router.push("/dashboard")}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
                >
                  <span>{locale === "ar" ? "العودة" : "Return"}</span>
                </button>
              </div>
            </div>
          ) : (
            children
          )}
        </main>
        <footer className="no-print border-t border-slate-200/80 bg-white/70 px-6 py-2.5 text-center text-xs text-slate-500">
          Powered by{" "}
          <span className="font-semibold text-slate-700">Aamys &amp; PM Group</span>
        </footer>
      </div>
    </div>
  );
}
