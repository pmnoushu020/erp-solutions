"use client";

import React, { useMemo } from "react";
import { AmountInput } from "./AmountInput";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";

/**
 * Combines a country/workspace Tax Slab dropdown (e.g. 0%, 5%, 12%, 18%, 28%)
 * with an editable numeric Tax % input so users keep the country default (e.g. 18%)
 * while being able to switch slab or enter any custom rate product/service-wise.
 */
export function TaxRateSelector({
  value,
  onChange,
  compact = false,
  disabled = false,
  className = "",
}: {
  value: string;
  onChange: (nextRate: string) => void;
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const { locale } = useLanguage();
  const { activeTaxSlabs, taxLabel, workspace } = useWorkspace();
  const isAr = locale === "ar";
  const defaultRateNum = Number(workspace.defaultTaxRate ?? 15);

  // Build deduplicated rate choices sorted ascending/meaningfully
  const slabOptions = useMemo(() => {
    const seenRates = new Set<number>();
    const list: Array<{ rate: number; label: string }> = [];

    for (const s of activeTaxSlabs) {
      const r = Number(s.rate);
      if (!Number.isFinite(r) || seenRates.has(r)) continue;
      seenRates.add(r);
      const isDefault = Math.abs(r - defaultRateNum) < 0.001;
      const baseName = isAr && s.nameAr ? s.nameAr : s.name;
      list.push({
        rate: r,
        label: compact
          ? `${r}%${isDefault ? (isAr ? " (افتراضي)" : " *") : ""}`
          : `${baseName} (${r}%)${isDefault ? (isAr ? " — افتراضي" : " — Default") : ""}`,
      });
    }

    if (!seenRates.has(defaultRateNum)) {
      list.unshift({
        rate: defaultRateNum,
        label: compact
          ? `${defaultRateNum}%`
          : `${taxLabel} ${defaultRateNum}% (${isAr ? "افتراضي" : "Default"})`,
      });
      seenRates.add(defaultRateNum);
    }

    if (!seenRates.has(0)) {
      list.push({
        rate: 0,
        label: compact ? "0%" : `${taxLabel} 0% / Exempt`,
      });
    }

    return list;
  }, [activeTaxSlabs, defaultRateNum, isAr, compact, taxLabel]);

  const numVal = Number(value);
  const matchedOption = slabOptions.find(
    (opt) => Number.isFinite(numVal) && Math.abs(opt.rate - numVal) < 0.001
  );
  const selectValue = matchedOption ? String(matchedOption.rate) : "__CUSTOM__";

  if (compact) {
    return (
      <div className={`flex flex-col gap-1 ${className}`}>
        <select
          disabled={disabled}
          value={selectValue}
          onChange={(e) => {
            if (e.target.value !== "__CUSTOM__") {
              onChange(e.target.value);
            }
          }}
          aria-label={`${taxLabel} slab`}
          className="w-full rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-[11px] font-medium text-slate-700 focus:border-emerald-500 focus:outline-none disabled:opacity-60"
        >
          {slabOptions.map((opt) => (
            <option key={opt.rate} value={String(opt.rate)}>
              {opt.label}
            </option>
          ))}
          <option value="__CUSTOM__">{isAr ? "مخصص %" : "Custom %"}</option>
        </select>
        <AmountInput
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded border border-slate-300 px-2 py-1 text-end font-mono text-xs focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
        />
      </div>
    );
  }

  return (
    <div className={`grid grid-cols-2 gap-2 ${className}`}>
      <select
        disabled={disabled}
        value={selectValue}
        onChange={(e) => {
          if (e.target.value !== "__CUSTOM__") {
            onChange(e.target.value);
          }
        }}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
      >
        {slabOptions.map((opt) => (
          <option key={opt.rate} value={String(opt.rate)}>
            {opt.label}
          </option>
        ))}
        <option value="__CUSTOM__">{isAr ? "نسبة مخصصة %" : "Custom Rate %"}</option>
      </select>
      <div className="relative">
        <AmountInput
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 pe-7 text-end font-mono text-sm focus:border-emerald-500 focus:outline-none disabled:bg-slate-100"
        />
        <span className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-xs font-semibold text-slate-400">
          %
        </span>
      </div>
    </div>
  );
}
