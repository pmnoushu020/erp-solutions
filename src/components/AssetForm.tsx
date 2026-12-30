"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  X,
  Save,
  Loader2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Barcode,
  UploadCloud,
  Trash2,
  FileText,
  Info,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { InvoiceCustomFieldsInputs } from "@/components/InvoiceCustomFieldsInputs";
import type { InvoiceCustomFieldConfig } from "@/lib/custom-fields";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";

interface ChartAccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  accountType: string;
  parentCode?: string | null;
}

interface CostCenterOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface LocationOption {
  id: string;
  code: string;
  name: string;
  nameAr?: string;
}

interface StorageOption {
  id: string;
  code: string;
  name: string;
  nameAr?: string;
}

interface TaxCodeOption {
  id: string;
  name: string;
  nameAr: string | null;
  rate: string | number;
}

interface UnitDetailRow {
  unitNumber: number;
  serialNumber: string;
  location: string;
  assignedTo: string;
}

interface AttachmentItem {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
}

function SearchableAccountSelect({
  label,
  required,
  value,
  options,
  placeholder,
  isAr,
  onChange,
}: {
  label: string;
  required?: boolean;
  value: string;
  options: ChartAccountOption[];
  placeholder: string;
  isAr: boolean;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selected = options.find((o) => o.id === value);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.code.toLowerCase().includes(q) ||
        o.name.toLowerCase().includes(q) ||
        (o.nameAr?.toLowerCase().includes(q) ?? false)
    );
  }, [options, search]);

  return (
    <div ref={containerRef} className="relative">
      <label className="mb-1.5 block text-xs font-bold text-slate-800">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-start text-sm text-slate-700 transition hover:border-slate-300 focus:border-blue-500 focus:outline-none"
      >
        <span className={selected ? "text-slate-900" : "text-slate-400"}>
          {selected
            ? `${selected.code} - ${isAr && selected.nameAr ? selected.nameAr : selected.name}`
            : placeholder}
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-slate-500" />
        ) : (
          <ChevronDown className="h-4 w-4 text-slate-500" />
        )}
      </button>

      {open && (
        <div className="absolute z-40 mt-1 w-full rounded-xs border border-slate-300 bg-white shadow-xl">
          <div className="border-b border-slate-100 p-2">
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                isAr
                  ? "أدخل كلمة للبحث..."
                  : "Please enter 1 keyword or more to search."
              }
              className="w-full rounded-xs border border-slate-200 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="max-h-52 overflow-y-auto py-1 text-sm">
            <button
              type="button"
              onClick={() => {
                onChange("");
                setOpen(false);
                setSearch("");
              }}
              className={`block w-full px-3 py-2 text-start text-xs transition hover:bg-slate-100 ${
                !value ? "bg-sky-50 font-semibold text-slate-900" : "text-slate-600"
              }`}
            >
              {isAr ? "اختر الحساب" : "Select Account"}
            </button>
            {filtered.length === 0 ? (
              <p className="px-3 py-3 text-xs text-slate-400">
                {isAr ? "لا توجد نتائج" : "No matching accounts"}
              </p>
            ) : (
              filtered.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => {
                    onChange(acc.id);
                    setOpen(false);
                    setSearch("");
                  }}
                  className={`block w-full px-3 py-2 text-start text-xs transition hover:bg-sky-50 ${
                    acc.id === value
                      ? "bg-sky-100/70 font-semibold text-slate-900"
                      : "text-slate-700"
                  }`}
                >
                  {acc.code} - {isAr && acc.nameAr ? acc.nameAr : acc.name}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export function AssetForm({ assetId }: { assetId?: string }) {
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { workspace, activeCurrencies, taxLabel, activeTaxSlabs } = useWorkspace();
  const isAr = locale === "ar";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [accounts, setAccounts] = useState<ChartAccountOption[]>([]);
  const [accountGroups, setAccountGroups] = useState<ChartAccountOption[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [locations, setLocations] = useState<LocationOption[]>([]);
  const [storages, setStorages] = useState<StorageOption[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCodeOption[]>([]);
  const [users, setUsers] = useState<string[]>([]);
  const [customFieldsTitle, setCustomFieldsTitle] = useState("Asset More Information");
  const [customFieldsTitleAr, setCustomFieldsTitleAr] = useState<string | null>(null);
  const [customFieldDefs, setCustomFieldDefs] = useState<InvoiceCustomFieldConfig[]>([]);

  // Basic Information
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [assetCode, setAssetCode] = useState("000001");
  const [categoryAccountId, setCategoryAccountId] = useState("");
  const [locationName, setLocationName] = useState("");
  const [usefulLifeYears, setUsefulLifeYears] = useState("");
  const [usefulLifeUnit, setUsefulLifeUnit] = useState("YEARS");
  const [inServiceDate, setInServiceDate] = useState("");
  const [barcode, setBarcode] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [defineUnitDetails, setDefineUnitDetails] = useState(false);
  const [unitDetails, setUnitDetails] = useState<UnitDetailRow[]>([]);
  const [usedBy, setUsedBy] = useState("");

  // Purchase Details
  const [purchaseCost, setPurchaseCost] = useState("");
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [cashAccountId, setCashAccountId] = useState("");
  const [tax1, setTax1] = useState("");
  const [tax2, setTax2] = useState("");

  // Asset Depreciation
  const [depreciationMethod, setDepreciationMethod] = useState("");
  const [salvageValue, setSalvageValue] = useState("");
  const [accumulatedDepAccountId, setAccumulatedDepAccountId] = useState("");
  const [depreciationExpAccountId, setDepreciationExpAccountId] = useState("");

  // Notes, Attachments, Storage, Cost Center & Custom Fields
  const [storageName, setStorageName] = useState("");
  const [costCenterId, setCostCenterId] = useState("");
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, unknown>>({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadMetadataAndAsset = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const metaRes = await fetch("/api/accounting/assets", { cache: "no-store" });
      const meta = await metaRes.json();

      setAccounts(Array.isArray(meta.accounts) ? meta.accounts : []);
      setAccountGroups(Array.isArray(meta.accountGroups) ? meta.accountGroups : []);
      setCostCenters(Array.isArray(meta.costCenters) ? meta.costCenters : []);
      setLocations(Array.isArray(meta.locations) ? meta.locations : []);
      setStorages(Array.isArray(meta.storages) ? meta.storages : []);
      setTaxCodes(Array.isArray(meta.taxCodes) ? meta.taxCodes : []);
      setUsers(Array.isArray(meta.users) ? meta.users : []);
      if (meta.customFieldsConfig) {
        setCustomFieldsTitle(
          meta.customFieldsConfig.title || "Asset More Information"
        );
        setCustomFieldsTitleAr(meta.customFieldsConfig.titleAr ?? null);
        setCustomFieldDefs(
          Array.isArray(meta.customFieldsConfig.fields)
            ? meta.customFieldsConfig.fields
            : []
        );
      }

      if (assetId) {
        const res = await fetch(`/api/accounting/assets/${assetId}`, {
          cache: "no-store",
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json.error || "Failed to load asset.");
          return;
        }
        const a = json.asset;
        setName(a.name || "");
        setNameAr(a.nameAr || "");
        setAssetCode(a.assetCode || "000001");
        setCategoryAccountId(a.categoryAccountId || "");
        setLocationName(a.locationName || "");
        setUsefulLifeYears(a.usefulLifeYears ? String(a.usefulLifeYears) : "");
        setUsefulLifeUnit(a.usefulLifeUnit || "YEARS");
        setInServiceDate(a.inServiceDate ? a.inServiceDate.slice(0, 10) : "");
        setBarcode(a.barcode || "");
        setQuantity(String(a.quantity || 1));
        setDefineUnitDetails(Boolean(a.defineUnitDetails));
        setUnitDetails(Array.isArray(a.unitDetails) ? a.unitDetails : []);
        setUsedBy(a.usedBy || "");
        setPurchaseCost(a.purchaseCost !== undefined ? String(Number(a.purchaseCost)) : "");
        setCurrency(a.currency || workspace.defaultCurrency || "SAR");
        setPurchaseDate(a.purchaseDate ? a.purchaseDate.slice(0, 10) : "");
        setCashAccountId(a.cashAccountId || "");
        setTax1(a.tax1 || "");
        setTax2(a.tax2 || "");
        setDepreciationMethod(a.depreciationMethod || "");
        setSalvageValue(a.salvageValue !== undefined ? String(Number(a.salvageValue)) : "");
        setAccumulatedDepAccountId(a.accumulatedDepAccountId || "");
        setDepreciationExpAccountId(a.depreciationExpAccountId || "");
        setStorageName(a.storageName || "");
        setCostCenterId(a.costCenterId || "");
        setNotes(a.notes || "");
        setAttachments(Array.isArray(a.attachments) ? a.attachments : []);
        setCustomFieldValues(a.customFields ?? {});
      } else {
        setAssetCode(meta.nextAssetCode || "000001");
      }
    } catch {
      setError("Network error while loading asset form.");
    } finally {
      setLoading(false);
    }
  }, [assetId, workspace.defaultCurrency]);

  useEffect(() => {
    void loadMetadataAndAsset();
  }, [loadMetadataAndAsset]);

  // Keep unitDetails synced with quantity when Define Individual Unit Details is enabled
  useEffect(() => {
    if (!defineUnitDetails) return;
    const qty = Math.max(1, Math.min(50, Math.floor(Number(quantity) || 1)));
    setUnitDetails((prev) => {
      if (prev.length === qty) return prev;
      return Array.from({ length: qty }, (_, idx) => {
        return (
          prev[idx] ?? {
            unitNumber: idx + 1,
            serialNumber: "",
            location: locationName,
            assignedTo: usedBy,
          }
        );
      });
    });
  }, [defineUnitDetails, quantity, locationName, usedBy]);

  const generateBarcode = () => {
    const codeDigits = assetCode.replace(/\D/g, "").padStart(6, "0");
    const rand = String(Math.floor(100000 + Math.random() * 899999));
    setBarcode(`628${codeDigits.slice(-4)}${rand}`.slice(0, 13));
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(
          isAr
            ? `الملف "${file.name}" يتجاوز الحد الأقصى 2 ميجابايت.`
            : `File "${file.name}" exceeds the 2 MB limit.`
        );
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type,
            dataUrl: typeof reader.result === "string" ? reader.result : "",
          },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const groupByCode = useMemo(
    () => new Map(accountGroups.map((g) => [g.code, g])),
    [accountGroups]
  );

  const hasAncestorCode = useCallback(
    (acc: ChartAccountOption, targetCode: string) => {
      const visited = new Set<string>();
      let cursor = acc.parentCode ?? null;
      while (cursor && !visited.has(cursor)) {
        if (cursor === targetCode) return true;
        visited.add(cursor);
        cursor = groupByCode.get(cursor)?.parentCode ?? null;
      }
      return false;
    },
    [groupByCode]
  );

  const sortedCategoryAccounts = useMemo(() => {
    const isPpe = (a: ChartAccountOption) =>
      hasAncestorCode(a, "1510") || a.code.startsWith("111");
    const isNonCurrent = (a: ChartAccountOption) =>
      hasAncestorCode(a, "1500") || a.code.startsWith("15");
    const ppe = accounts.filter(isPpe);
    const nonCurrentOther = accounts.filter((a) => !isPpe(a) && isNonCurrent(a));
    const currentAssets = accounts.filter(
      (a) => !isPpe(a) && !isNonCurrent(a) && (hasAncestorCode(a, "1100") || a.accountType === "ASSET")
    );
    const others = accounts.filter(
      (a) => !isPpe(a) && !isNonCurrent(a) && !(hasAncestorCode(a, "1100") || a.accountType === "ASSET")
    );
    return [...ppe, ...nonCurrentOther, ...currentAssets, ...others];
  }, [accounts, hasAncestorCode]);

  const cashAccounts = useMemo(() => {
    const cash = accounts.filter(
      (a) =>
        hasAncestorCode(a, "1100") ||
        a.code.startsWith("110") ||
        a.accountType === "ASSET"
    );
    return cash.length > 0 ? cash : accounts;
  }, [accounts, hasAncestorCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError(isAr ? "اسم الأصل مطلوب." : "Asset Name is required.");
      return;
    }
    if (!assetCode.trim()) {
      setError(isAr ? "رمز الأصل مطلوب." : "Asset Code is required.");
      return;
    }
    setSaving(true);
    try {
      const catAcc = accounts.find((a) => a.id === categoryAccountId);
      const url = assetId
        ? `/api/accounting/assets/${assetId}`
        : "/api/accounting/assets";
      const res = await fetch(url, {
        method: assetId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          nameAr: nameAr.trim() || null,
          assetCode: assetCode.trim(),
          category: catAcc ? `${catAcc.code} - ${catAcc.name}` : null,
          categoryAccountId: categoryAccountId || null,
          locationName: locationName || null,
          storageName: storageName || null,
          usefulLifeYears: Number(usefulLifeYears) || 5,
          usefulLifeUnit,
          inServiceDate: inServiceDate || null,
          barcode: barcode.trim() || null,
          quantity: Math.max(1, Math.floor(Number(quantity) || 1)),
          defineUnitDetails,
          unitDetails: defineUnitDetails ? unitDetails : [],
          usedBy: usedBy || null,
          purchaseCost: Number(purchaseCost) || 0,
          currency,
          purchaseDate: purchaseDate || new Date().toISOString().slice(0, 10),
          cashAccountId: cashAccountId || null,
          tax1: tax1 || null,
          tax2: tax2 || null,
          depreciationMethod: depreciationMethod || "STRAIGHT_LINE",
          salvageValue: Number(salvageValue) || 0,
          accumulatedDepAccountId: accumulatedDepAccountId || null,
          depreciationExpAccountId: depreciationExpAccountId || null,
          costCenterId: costCenterId || null,
          notes: notes.trim() || null,
          attachments,
          customFields: customFieldValues,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save asset.");
        return;
      }
      router.push("/accounting/assets");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="-m-4 min-h-[calc(100vh-4rem)] bg-[#eef2f6] pb-12 sm:-m-6"
    >
      {/* Top Action Bar matching screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3 shadow-2xs">
        <h1 className="text-lg font-bold text-slate-900">
          {assetId
            ? isAr
              ? "تعديل الأصل"
              : "Edit Asset"
            : isAr
              ? "إضافة أصل جديد"
              : "Add Asset"}
        </h1>
        <div className="flex items-center gap-2.5">
          <Link
            href="/accounting/assets"
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-200 bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            <X className="h-4 w-4" />
            <span>{isAr ? "إلغاء" : "Cancel"}</span>
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{saving ? t.common.saving : isAr ? "حفظ" : "Save"}</span>
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        {error && (
          <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {/* 1. Basic Information */}
        <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-800">
              {isAr ? "المعلومات الأساسية" : "Basic Information"}
            </h2>
          </div>

          <div className="space-y-4 p-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "الاسم" : "Name"} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isAr ? "مثال: كرسي مكتب" : "e.g. Office Chair"}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "الرمز" : "Code"} <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={assetCode}
                  onChange={(e) => setAssetCode(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2.5 font-mono text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-3">
                <SearchableAccountSelect
                  label={isAr ? "حساب التصنيف" : "Category Account"}
                  required
                  value={categoryAccountId}
                  options={sortedCategoryAccounts}
                  placeholder={isAr ? "اختر الحساب" : "Please Select Account"}
                  isAr={isAr}
                  onChange={setCategoryAccountId}
                />
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "الموقع الفعلي" : "Physical Location"}
                </label>
                <select
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 focus:border-blue-500 focus:outline-none"
                >
                  <option value="">{isAr ? "اختر الموقع" : "Please Select"}</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.name}>
                      {loc.code} - {isAr && loc.nameAr ? loc.nameAr : loc.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "العمر الإنتاجي" : "Useful Life"}
                </label>
                <div className="flex">
                  <input
                    type="number"
                    min={1}
                    value={usefulLifeYears}
                    onChange={(e) => setUsefulLifeYears(e.target.value)}
                    placeholder={isAr ? "أدخل العمر الإنتاجي" : "Enter Useful Life"}
                    className="w-full rounded-s-xs border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                  <select
                    value={usefulLifeUnit}
                    onChange={(e) => setUsefulLifeUnit(e.target.value)}
                    className="rounded-e-xs border border-s-0 border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-700 focus:outline-none"
                  >
                    <option value="YEARS">{isAr ? "سنوات" : "Years"}</option>
                    <option value="MONTHS">{isAr ? "أشهر" : "Months"}</option>
                  </select>
                </div>
              </div>

              <div className="md:col-span-3">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "تاريخ بدء الخدمة" : "In Service Date"}{" "}
                  <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={inServiceDate}
                  onChange={(e) => setInServiceDate(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-3 md:col-start-10">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "الباركود" : "Barcode"}
                </label>
                <div className="flex items-center rounded-xs border border-slate-200 bg-white px-2.5">
                  <Barcode className="h-4 w-4 shrink-0 text-slate-500" />
                  <input
                    type="text"
                    value={barcode}
                    onChange={(e) => setBarcode(e.target.value)}
                    placeholder={isAr ? "أدخل الباركود" : "Enter Barcode"}
                    className="w-full px-2 py-2.5 font-mono text-sm focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={generateBarcode}
                    title={isAr ? "توليد باركود" : "Generate Barcode"}
                    className="rounded p-1 text-blue-600 hover:bg-blue-50"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
              <div className="md:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-slate-800">
                  {isAr ? "الكمية" : "Quantity"}
                </label>
                <input
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full rounded-xs border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="md:col-span-5 md:pt-5">
                <div className="flex items-center gap-3 rounded-xs border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={defineUnitDetails}
                    onClick={() => setDefineUnitDetails((v) => !v)}
                    className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full transition-colors ${
                      defineUnitDetails ? "bg-[#8eb858]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`pointer-events-none mt-0.5 inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${
                        defineUnitDetails
                          ? "translate-x-5 rtl:-translate-x-5"
                          : "translate-x-0.5 rtl:-translate-x-0.5"
                      }`}
                    />
                  </button>
                  <span className="text-xs font-semibold text-slate-700">
                    {isAr
                      ? "تحديد تفاصيل كل وحدة على حدة"
                      : "Define Individual Unit Details"}
                  </span>
                  <Info className="ms-auto h-3.5 w-3.5 text-slate-400" />
                </div>
              </div>

              <div className="md:col-span-5 md:pt-5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      {isAr ? "المخزن" : "Storage"}
                    </label>
                    <SearchableSelect
                      value={storageName}
                      onChange={(val) => setStorageName(val)}
                      placeholder={isAr ? "اختر المخزن" : "Please Select"}
                      options={storages.map((stg) => ({
                        value: stg.name,
                        label: `${stg.code} - ${isAr && stg.nameAr ? stg.nameAr : stg.name}`,
                        keywords: `${stg.code} ${stg.name} ${stg.nameAr ?? ""}`,
                      }))}
                      className="rounded-xs px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      {isAr ? "مركز التكلفة" : "Cost Center"}
                    </label>
                    <SearchableSelect
                      value={costCenterId}
                      onChange={(val) => setCostCenterId(val)}
                      placeholder={isAr ? "بدون" : "None"}
                      options={costCenters.map((cc) => ({
                        value: cc.id,
                        label: `${cc.code} - ${isAr && cc.nameAr ? cc.nameAr : cc.name}`,
                        keywords: `${cc.code} ${cc.name} ${cc.nameAr ?? ""}`,
                      }))}
                      className="rounded-xs px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {defineUnitDetails && unitDetails.length > 0 && (
              <div className="rounded-xs border border-slate-200 bg-slate-50/70 p-3">
                <p className="mb-2 text-xs font-bold text-slate-700">
                  {isAr ? "تفاصيل الوحدات الفردية" : "Individual Unit Details"}
                </p>
                <div className="space-y-2">
                  {unitDetails.map((row, idx) => (
                    <div
                      key={row.unitNumber}
                      className="grid grid-cols-1 gap-2 sm:grid-cols-4"
                    >
                      <div className="flex items-center text-xs font-semibold text-slate-600">
                        {isAr ? `وحدة #${row.unitNumber}` : `Unit #${row.unitNumber}`}
                      </div>
                      <input
                        type="text"
                        value={row.serialNumber}
                        onChange={(e) =>
                          setUnitDetails((prev) =>
                            prev.map((u, i) =>
                              i === idx ? { ...u, serialNumber: e.target.value } : u
                            )
                          )
                        }
                        placeholder={isAr ? "الرقم التسلسلي" : "Serial Number"}
                        className="rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={row.location}
                        onChange={(e) =>
                          setUnitDetails((prev) =>
                            prev.map((u, i) =>
                              i === idx ? { ...u, location: e.target.value } : u
                            )
                          )
                        }
                        placeholder={isAr ? "الموقع" : "Location"}
                        className="rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        value={row.assignedTo}
                        onChange={(e) =>
                          setUnitDetails((prev) =>
                            prev.map((u, i) =>
                              i === idx ? { ...u, assignedTo: e.target.value } : u
                            )
                          )
                        }
                        placeholder={isAr ? "المستخدم" : "Assigned To"}
                        className="rounded-xs border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="max-w-md">
              <label className="mb-1.5 block text-xs font-bold text-slate-800">
                {isAr ? "مستخدم بواسطة" : "Used By"}
              </label>
              <SearchableSelect
                value={usedBy}
                onChange={(val) => setUsedBy(val)}
                placeholder={isAr ? "غير معيّن" : "Not Assigned"}
                options={users.map((u) => ({
                  value: u,
                  label: u,
                }))}
                className="rounded-xs py-2.5 text-sm"
              />
            </div>
          </div>
        </section>

        {/* 2. Purchase Details & 3. Asset Depreciation */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Purchase Details */}
          <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-800">
                {isAr ? "تفاصيل الشراء" : "Purchase Details"}
              </h2>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "سعر الشراء" : "Purchase Price"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex">
                    <AmountInput
                      required
                      value={purchaseCost}
                      onChange={(e) => setPurchaseCost(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-s-xs border border-slate-200 px-3 py-2.5 text-end text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="rounded-e-xs border border-s-0 border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700"
                    >
                      {activeCurrencies.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "تاريخ الشراء" : "Purchase Date"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full rounded-xs border border-slate-200 px-3 py-2.5 text-sm focus:border-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <SearchableAccountSelect
                label={isAr ? "حساب النقدية / الدفع" : "Cash Account"}
                required
                value={cashAccountId}
                options={cashAccounts}
                placeholder={isAr ? "اختر الحساب" : "Please Select Account"}
                isAr={isAr}
                onChange={setCashAccountId}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "ضريبة 1" : "Tax 1"}
                  </label>
                  <select
                    value={tax1}
                    onChange={(e) => setTax1(e.target.value)}
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                  >
                    <option value="">{isAr ? "يرجى الاختيار" : "Please Select"}</option>
                    {taxCodes.length > 0
                      ? taxCodes.map((tc) => (
                          <option key={tc.id} value={tc.name}>
                            {isAr && tc.nameAr ? tc.nameAr : tc.name} ({Number(tc.rate)}%)
                          </option>
                        ))
                      : activeTaxSlabs.map((slab) => (
                          <option key={`t1-${slab.id}-${slab.rate}`} value={slab.name}>
                            {isAr && slab.nameAr ? slab.nameAr : slab.name} ({slab.rate}%)
                          </option>
                        ))}
                    {!taxCodes.some(
                      (tc) =>
                        Math.abs(Number(tc.rate) - Number(workspace.defaultTaxRate ?? 15)) < 0.001
                    ) &&
                      (taxCodes.length > 0 ||
                        !activeTaxSlabs.some(
                          (s) =>
                            Math.abs(Number(s.rate) - Number(workspace.defaultTaxRate ?? 15)) < 0.001
                        )) && (
                        <option value="DEFAULT">
                          {taxLabel} {Number(workspace.defaultTaxRate ?? 15)}% (
                          {isAr ? "افتراضي" : "Default"})
                        </option>
                      )}
                    <option value="ZERO">Zero Rated (0%)</option>
                    <option value="EXEMPT">Exempt (0%)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "ضريبة 2" : "Tax 2"}
                  </label>
                  <select
                    value={tax2}
                    onChange={(e) => setTax2(e.target.value)}
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                  >
                    <option value="">{isAr ? "يرجى الاختيار" : "Please Select"}</option>
                    {taxCodes.length > 0
                      ? taxCodes.map((tc) => (
                          <option key={`t2-${tc.id}`} value={tc.name}>
                            {isAr && tc.nameAr ? tc.nameAr : tc.name} ({Number(tc.rate)}%)
                          </option>
                        ))
                      : activeTaxSlabs.map((slab) => (
                          <option key={`t2-${slab.id}-${slab.rate}`} value={slab.name}>
                            {isAr && slab.nameAr ? slab.nameAr : slab.name} ({slab.rate}%)
                          </option>
                        ))}
                    <option value="WHT_5">Withholding Tax</option>
                    <option value="ZERO">Zero Rated (0%)</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Asset Depreciation */}
          <section className="rounded-xs border border-slate-200 bg-white shadow-2xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h2 className="text-sm font-bold text-slate-800">
                {isAr ? "إهلاك الأصل" : "Asset Depreciation"}
              </h2>
            </div>

            <div className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "طريقة الإهلاك" : "Depreciation Method"}{" "}
                    <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={depreciationMethod}
                    onChange={(e) => setDepreciationMethod(e.target.value)}
                    className="w-full rounded-xs border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
                  >
                    <option value="">{isAr ? "يرجى الاختيار" : "Please Select"}</option>
                    <option value="STRAIGHT_LINE">
                      {isAr ? "القسط الثابت" : "Straight Line"}
                    </option>
                    <option value="DECLINING_BALANCE">
                      {isAr ? "القسط المتناقص" : "Declining Balance"}
                    </option>
                    <option value="SUM_OF_YEARS">
                      {isAr ? "مجموع أرقام السنوات" : "Sum of Years Digits"}
                    </option>
                    <option value="UNITS_OF_PRODUCTION">
                      {isAr ? "وحدات الإنتاج" : "Units of Production"}
                    </option>
                    <option value="NONE">
                      {isAr ? "بدون إهلاك" : "No Depreciation"}
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-slate-800">
                    {isAr ? "قيمة الخردة" : "Salvage Value"}
                  </label>
                  <div className="flex">
                    <AmountInput
                      value={salvageValue}
                      onChange={(e) => setSalvageValue(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-s-xs border border-slate-200 px-3 py-2.5 text-end text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <span className="inline-flex items-center rounded-e-xs border border-s-0 border-slate-200 bg-slate-50 px-3 text-sm text-slate-500">
                      {currency}
                    </span>
                  </div>
                </div>
              </div>

              <SearchableAccountSelect
                label={
                  isAr ? "حساب مجمع الإهلاك" : "Accumulated Depreciation Account"
                }
                value={accumulatedDepAccountId}
                options={accounts}
                placeholder={isAr ? "اختر الحساب" : "Please Select Account"}
                isAr={isAr}
                onChange={setAccumulatedDepAccountId}
              />

              <SearchableAccountSelect
                label={isAr ? "حساب مصروف الإهلاك" : "Depreciation Expense Account"}
                value={depreciationExpAccountId}
                options={accounts}
                placeholder={isAr ? "اختر الحساب" : "Please Select Account"}
                isAr={isAr}
                onChange={setDepreciationExpAccountId}
              />
            </div>
          </section>
        </div>

        {/* 4. Notes & Attachments */}
        <section className="max-w-[calc(50%-0.625rem)] rounded-xs border border-slate-200 bg-white shadow-2xs max-lg:max-w-none">
          <div className="border-b border-slate-100 px-5 py-3.5">
            <h2 className="text-sm font-bold text-slate-800">
              {isAr ? "الملاحظات والمرفقات" : "Notes & Attachments"}
            </h2>
          </div>

          <div className="space-y-4 p-5">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-800">
                {isAr ? "المرفقات" : "Attachments"}
              </label>
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xs border border-dashed border-slate-300 bg-slate-50/50 px-4 py-6 text-center transition hover:border-blue-400 hover:bg-blue-50/30"
              >
                <UploadCloud className="h-6 w-6 text-blue-500" />
                <p className="mt-1.5 text-xs text-slate-600">
                  {isAr ? "اسحب الملف هنا أو " : "Drop file here or "}
                  <span className="font-semibold text-blue-600 underline">
                    {isAr ? "اختر من جهازك" : "select from your computer"}
                  </span>
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => handleFilesSelected(e.target.files)}
                />
              </div>

              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((att, idx) => (
                    <div
                      key={`${att.name}-${idx}`}
                      className="flex items-center justify-between rounded-xs border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-2 truncate text-slate-700">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        <span className="truncate">{att.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded p-1 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-800">
                {isAr ? "ملاحظات" : "Notes"}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? "أضف ملاحظات..." : "Optional notes..."}
                className="w-full rounded-xs border border-slate-200 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Connected Assets Custom Fields */}
        {customFieldDefs.length > 0 && (
          <InvoiceCustomFieldsInputs
            title={customFieldsTitle}
            titleAr={customFieldsTitleAr}
            fields={customFieldDefs}
            values={customFieldValues}
            currency={currency}
            onChange={(k, v) =>
              setCustomFieldValues((prev) => ({ ...prev, [k]: v }))
            }
          />
        )}
      </div>
    </form>
  );
}
