"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { offlineDb } from "@/lib/offline-db";
import {
  readWorkspaceCountryProfile,
  type CountryZonePreset,
} from "@/lib/country-presets";

export interface CurrencyConfigItem {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  symbol: string;
  exchangeRate: string | number;
  isDefault: boolean;
  isActive: boolean;
}

export interface LanguageConfigItem {
  id: string;
  code: string;
  name: string;
  nativeName: string;
  direction: "ltr" | "rtl";
  isDefault: boolean;
  isActive: boolean;
}

export type InvoicingMethodValue = "BOTH" | "PRINT" | "EMAIL_PDF";
export type InvoiceLayoutValue = "CLASSIC" | "MODERN" | "MINIMAL";

export interface WorkspaceTaxSlab {
  id?: string;
  taxCategory: string;
  name: string;
  nameAr: string | null;
  rate: number;
  description?: string | null;
}

export interface WorkspaceData {
  id: string;
  slug: string;
  name: string;
  nameAr: string | null;
  vatNumber: string | null;
  crNumber: string | null;
  address: string | null;
  defaultCurrency: string;
  defaultLanguage: string;
  defaultTaxRate: string | number;
  invoicePrefix: string;
  defaultPaymentTerms: number;
  defaultInvoiceNotes: string | null;
  defaultInvoiceTerms: string | null;
  invoicePreviewBeforeSave: boolean;
  showInvoiceProfitTab: boolean;
  invoicingMethod: InvoicingMethodValue;
  invoiceLayout: InvoiceLayoutValue;
  enableItemNotes: boolean;
  salesOrdersEnabled: boolean;
  enabledModules: string[];
  systemSettings?: Record<string, unknown> | null;
  currencies: CurrencyConfigItem[];
  languages: LanguageConfigItem[];
  taxCodes?: Array<{
    id: string;
    taxCategory: string;
    name: string;
    nameAr: string | null;
    rate: string | number;
    description?: string | null;
  }>;
}

const FALLBACK_WORKSPACE: WorkspaceData = {
  id: "default",
  slug: "default",
  name: "ERP Solutions",
  nameAr: "حلول ERP",
  vatNumber: null,
  crNumber: null,
  address: null,
  defaultCurrency: "SAR",
  defaultLanguage: "en",
  defaultTaxRate: 15,
  invoicePrefix: "INV",
  defaultPaymentTerms: 30,
  defaultInvoiceNotes: null,
  defaultInvoiceTerms: null,
  invoicePreviewBeforeSave: true,
  showInvoiceProfitTab: false,
  invoicingMethod: "BOTH",
  invoiceLayout: "CLASSIC",
  enableItemNotes: false,
  salesOrdersEnabled: false,
  enabledModules: ["sales.invoicing", "ai.assistant"],
  systemSettings: null,
  currencies: [
    { id: "c-sar", code: "SAR", name: "Saudi Riyal", nameAr: "ريال سعودي", symbol: "SAR", exchangeRate: 1, isDefault: true, isActive: true },
    { id: "c-usd", code: "USD", name: "US Dollar", nameAr: "دولار أمريكي", symbol: "$", exchangeRate: 0.2667, isDefault: false, isActive: true },
    { id: "c-aed", code: "AED", name: "UAE Dirham", nameAr: "درهم إماراتي", symbol: "AED", exchangeRate: 0.9793, isDefault: false, isActive: true },
    { id: "c-eur", code: "EUR", name: "Euro", nameAr: "يورو", symbol: "€", exchangeRate: 0.245, isDefault: false, isActive: true },
    { id: "c-gbp", code: "GBP", name: "British Pound", nameAr: "جنيه إسترليني", symbol: "£", exchangeRate: 0.21, isDefault: false, isActive: true },
  ],
  languages: [
    { id: "l-en", code: "en", name: "English", nativeName: "English", direction: "ltr", isDefault: true, isActive: true },
    { id: "l-ar", code: "ar", name: "Arabic", nativeName: "العربية", direction: "rtl", isDefault: false, isActive: true },
  ],
};

interface WorkspaceContextValue {
  workspace: WorkspaceData;
  countryProfile: CountryZonePreset;
  arabicEnabled: boolean;
  taxLabel: string;
  activeTaxSlabs: WorkspaceTaxSlab[];
  supportWorkspaceId: string | null;
  isSupportMode: boolean;
  activeCurrencies: CurrencyConfigItem[];
  activeLanguages: LanguageConfigItem[];
  loading: boolean;
  refreshWorkspace: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [workspace, setWorkspace] = useState<WorkspaceData>(FALLBACK_WORKSPACE);
  const [supportWorkspaceId, setSupportWorkspaceId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshWorkspace = useCallback(async () => {
    try {
      const res = await fetch("/api/workspace");
      if (res.ok) {
        const data = await res.json();
        setSupportWorkspaceId(
          typeof data.supportWorkspaceId === "string" && data.supportWorkspaceId
            ? data.supportWorkspaceId
            : null
        );
        if (data.workspace) {
          setWorkspace(data.workspace);
          await offlineDb.setWorkspace(data.workspace);
          return;
        }
      }
      const cached = await offlineDb.getWorkspace<WorkspaceData>();
      if (cached) setWorkspace(cached);
    } catch {
      const cached = await offlineDb.getWorkspace<WorkspaceData>();
      if (cached) setWorkspace(cached);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshWorkspace();
    const onSync = () => {
      refreshWorkspace();
    };
    window.addEventListener("erp:synced", onSync);
    const preventNumberWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        target.tagName === "INPUT" &&
        (target as HTMLInputElement).type === "number" &&
        document.activeElement === target
      ) {
        (target as HTMLInputElement).blur();
      }
    };
    window.addEventListener("wheel", preventNumberWheel, { passive: true });
    return () => {
      window.removeEventListener("erp:synced", onSync);
      window.removeEventListener("wheel", preventNumberWheel);
    };
  }, [refreshWorkspace]);

  const countryProfile = useMemo(
    () =>
      readWorkspaceCountryProfile(
        workspace.systemSettings,
        workspace.defaultCurrency
      ),
    [workspace.systemSettings, workspace.defaultCurrency]
  );

  const arabicEnabled = countryProfile.arabicEnabled;

  const taxLabel = useMemo(() => {
    const sys = countryProfile.taxSystemName.toUpperCase();
    if (sys.includes("GST")) return "GST";
    if (sys.includes("SALES TAX")) return "Tax";
    return "VAT";
  }, [countryProfile.taxSystemName]);

  const activeCurrencies = useMemo(
    () => workspace.currencies.filter((c) => c.isActive),
    [workspace.currencies]
  );

  const activeLanguages = useMemo(
    () =>
      workspace.languages.filter(
        (l) => l.isActive && (arabicEnabled || l.code !== "ar")
      ),
    [workspace.languages, arabicEnabled]
  );

  const activeTaxSlabs = useMemo<WorkspaceTaxSlab[]>(() => {
    const dbCodes = Array.isArray(workspace.taxCodes)
      ? workspace.taxCodes
      : [];
    if (dbCodes.length > 0) {
      return dbCodes.map((tc) => ({
        id: tc.id,
        taxCategory: tc.taxCategory,
        name: tc.name,
        nameAr: tc.nameAr,
        rate: Number(tc.rate) || 0,
        description: tc.description ?? null,
      }));
    }
    return countryProfile.taxCodes.map((tc) => ({
      taxCategory: tc.taxCategory,
      name: tc.name,
      nameAr: tc.nameAr,
      rate: tc.rate,
      description: tc.description,
    }));
  }, [workspace.taxCodes, countryProfile.taxCodes]);

  return (
    <WorkspaceContext.Provider
      value={{
        workspace,
        countryProfile,
        arabicEnabled,
        taxLabel,
        activeTaxSlabs,
        supportWorkspaceId,
        isSupportMode: Boolean(supportWorkspaceId),
        activeCurrencies,
        activeLanguages,
        loading,
        refreshWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
