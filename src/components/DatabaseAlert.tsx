"use client";

import { Database } from "lucide-react";
import { useLanguage } from "./LanguageProvider";

export function DatabaseAlert({ message }: { message?: string }) {
  const { t } = useLanguage();
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
      <div className="flex items-start gap-3">
        <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
        <div className="text-sm">
          <p className="font-semibold">{t.common.dbErrorTitle}</p>
          <p className="mt-1 text-amber-800">
            {message || t.common.dbErrorDesc}
          </p>
        </div>
      </div>
    </div>
  );
}
