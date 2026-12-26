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
  const { activeLanguages, workspace, arabicEnabled } = useWorkspace();
  const [languageCode, setLanguageCode] = useState<string>("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && (arabicEnabled || saved !== "ar")) {
        setLanguageCode(saved);
      } else if (
        workspace.defaultLanguage &&
        (arabicEnabled || workspace.defaultLanguage !== "ar")
      ) {
        setLanguageCode(workspace.defaultLanguage);
      } else {
        setLanguageCode("en");
      }
    } catch {
      // Ignore storage errors
    }
  }, [workspace.defaultLanguage, arabicEnabled]);

  useEffect(() => {
    if (!arabicEnabled && languageCode === "ar") {
      setLanguageCode("en");
    }
  }, [arabicEnabled, languageCode]);

  const effectiveCode =
    !arabicEnabled && languageCode === "ar" ? "en" : languageCode;

  const activeLangObj = activeLanguages.find((l) => l.code === effectiveCode);
  const dir: "ltr" | "rtl" = arabicEnabled
    ? activeLangObj?.direction ?? (effectiveCode === "ar" ? "rtl" : "ltr")
    : "ltr";
  const locale: Locale = arabicEnabled && effectiveCode === "ar" ? "ar" : "en";

  useEffect(() => {
    document.documentElement.lang = effectiveCode;
    document.documentElement.dir = dir;
    try {
      window.localStorage.setItem(STORAGE_KEY, effectiveCode);
    } catch {
      // Ignore storage errors
    }
  }, [effectiveCode, dir]);

  const setLocale = (next: string) => {
    if (!arabicEnabled && next === "ar") {
      setLanguageCode("en");
      return;
    }
    setLanguageCode(next);
  };

  const toggleLocale = () => {
    if (!arabicEnabled) {
      setLanguageCode("en");
      return;
    }
    const list =
      activeLanguages.length > 0
        ? activeLanguages.map((l) => l.code)
        : ["en", "ar"];
    const idx = list.indexOf(effectiveCode);
    const next = list[(idx + 1) % list.length];
    setLanguageCode(next);
  };

  const value: LanguageContextValue = {
    locale,
    languageCode: effectiveCode,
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
