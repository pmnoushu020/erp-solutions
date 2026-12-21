"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { Locale } from "@/lib/format";
import { getTranslations, type Translations } from "@/lib/i18n";
import { useWorkspace } from "./WorkspaceProvider";

interface LanguageContextValue {
  locale: Locale;
  languageCode: string;
  dir: "ltr" | "rtl";
  t: Translations;
  toggleLocale: () => void;
  setLocale: (next: string) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const STORAGE_KEY = "erp_crm_locale";

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const { activeLanguages, workspace } = useWorkspace();
  const [languageCode, setLanguageCode] = useState<string>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setLanguageCode(saved);
      } else if (workspace.defaultLanguage) {
        setLanguageCode(workspace.defaultLanguage);
      }
    } catch {
      // Ignore storage errors
    }
  }, [workspace.defaultLanguage]);

  const activeLangObj = activeLanguages.find((l) => l.code === languageCode);
  const dir: "ltr" | "rtl" =
    activeLangObj?.direction ?? (languageCode === "ar" ? "rtl" : "ltr");
  const locale: Locale = languageCode === "ar" ? "ar" : "en";

  useEffect(() => {
    document.documentElement.lang = languageCode;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, languageCode);
    } catch {
      // Ignore storage errors
    }
  }, [languageCode, dir]);

  const setLocale = (next: string) => setLanguageCode(next);

  const toggleLocale = () => {
    const list =
      activeLanguages.length > 0
        ? activeLanguages.map((l) => l.code)
        : ["en", "ar"];
    const idx = list.indexOf(languageCode);
    const next = list[(idx + 1) % list.length];
    setLanguageCode(next);
  };

  const value: LanguageContextValue = {
    locale,
    languageCode,
    dir,
    t: getTranslations(locale),
    toggleLocale,
    setLocale,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}
