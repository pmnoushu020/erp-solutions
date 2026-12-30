"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  X,
  Loader2,
  Trash2,
  Upload,
  CloudUpload,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AmountInput } from "@/components/AmountInput";
import { TaxRateSelector } from "@/components/TaxRateSelector";

export interface ItemGroupOption {
  id: string;
  name: string;
  nameAr: string | null;
}

export interface ProductRecord {
  id: string;
  code: string;
  barcode: string | null;
  type: "PRODUCT" | "SERVICE";
  name: string;
  nameAr: string | null;
  description: string | null;
  category: string | null;
  brand: string | null;
  itemGroupId: string | null;
  itemGroup: { id: string; name: string; nameAr: string | null } | null;
  unit: string;
  costPrice: string | number;
  sellingPrice: string | number;
  taxRate: string | number;
  stockQty: string | number;
  lowStockAlert: string | number;
  imageUrl: string | null;
  isActive: boolean;
}

const UNIT_OPTIONS = [
  "Pcs",
  "Box",
  "Set",
  "Kg",
  "Liter",
  "Meter",
  "Hour",
  "Day",
  "Month",
  "Service",
];

interface ProductFormModalProps {
  open: boolean;
  initialProduct?: ProductRecord | null;
  itemGroups?: ItemGroupOption[];
  onClose: () => void;
  onSaved: (product: ProductRecord, mode: "create" | "edit") => void | Promise<void>;
  zIndexClass?: string;
}

export function ProductFormModal({
  open,
  initialProduct,
  itemGroups: itemGroupsProp,
  onClose,
  onSaved,
  zIndexClass = "z-[60]",
}: ProductFormModalProps) {
  const { t, locale } = useLanguage();
  const { workspace, arabicEnabled, taxLabel } = useWorkspace();
  const isAr = locale === "ar";
  const currency = workspace.defaultCurrency || "SAR";
  const editingId = initialProduct?.id ?? null;

  const [fetchedGroups, setFetchedGroups] = useState<ItemGroupOption[]>([]);
  const itemGroups = itemGroupsProp ?? fetchedGroups;

  const [pType, setPType] = useState<"PRODUCT" | "SERVICE">("PRODUCT");
  const [pName, setPName] = useState("");
  const [pNameAr, setPNameAr] = useState("");
  const [pCode, setPCode] = useState("");
  const [pBarcode, setPBarcode] = useState("");
  const [pCategory, setPCategory] = useState("");
  const [pBrand, setPBrand] = useState("");
  const [pGroupId, setPGroupId] = useState("");
  const [pUnit, setPUnit] = useState("Pcs");
  const [pCostPrice, setPCostPrice] = useState("0");
  const [pSellingPrice, setPSellingPrice] = useState("0");
  const [pTaxRate, setPTaxRate] = useState(String(Number(workspace.defaultTaxRate ?? 15)));
  const [pStockQty, setPStockQty] = useState("0");
  const [pLowStock, setPLowStock] = useState("5");
  const [pDescription, setPDescription] = useState("");
  const [pImageUrl, setPImageUrl] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const taxEditedRef = useRef(false);
  const [pActive, setPActive] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialProduct) {
      setPType(initialProduct.type);
      setPName(initialProduct.name);
      setPNameAr(initialProduct.nameAr ?? "");
      setPCode(initialProduct.code);
      setPBarcode(initialProduct.barcode ?? "");
      setPCategory(initialProduct.category ?? "");
      setPBrand(initialProduct.brand ?? "");
      setPGroupId(initialProduct.itemGroupId ?? "");
      setPUnit(initialProduct.unit || "Pcs");
      setPCostPrice(String(Number(initialProduct.costPrice)));
      setPSellingPrice(String(Number(initialProduct.sellingPrice)));
      setPTaxRate(String(Number(initialProduct.taxRate)));
      taxEditedRef.current = true;
      setPStockQty(String(Number(initialProduct.stockQty)));
      setPLowStock(String(Number(initialProduct.lowStockAlert)));
      setPDescription(initialProduct.description ?? "");
      setPImageUrl(initialProduct.imageUrl ?? null);
      setPActive(Boolean(initialProduct.isActive));
    } else {
      setPType("PRODUCT");
      setPName("");
      setPNameAr("");
      setPCode("");
      setPBarcode("");
      setPCategory("");
      setPBrand("");
      setPGroupId("");
      setPUnit("Pcs");
      setPCostPrice("0");
      setPSellingPrice("0");
      setPTaxRate(String(Number(workspace.defaultTaxRate ?? 15)));
      taxEditedRef.current = false;
      setPStockQty("0");
      setPLowStock("5");
      setPDescription("");
      setPImageUrl(null);
      setPActive(true);
    }
    setPhotoError(null);
    setIsDraggingPhoto(false);
    setError(null);
  }, [open, initialProduct]);

  useEffect(() => {
    if (open && !initialProduct && !taxEditedRef.current) {
      setPTaxRate(String(Number(workspace.defaultTaxRate ?? 15)));
    }
  }, [open, initialProduct, workspace.defaultTaxRate]);

  useEffect(() => {
    if (!open || itemGroupsProp !== undefined) return;
    let cancelled = false;
    fetch("/api/inventory/item-groups", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.itemGroups)) {
          setFetchedGroups(data.itemGroups);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, itemGroupsProp]);

  if (!open) return null;

  const handlePhotoFile = async (file: File | undefined | null) => {
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.type)) {
      setPhotoError(
        isAr
          ? "صيغة الملف غير مدعومة. يرجى رفع صورة JPG أو PNG أو WebP أو GIF."
          : "Unsupported file format. Please upload JPG, PNG, WebP, or GIF."
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError(
        isAr
          ? "حجم الصورة يجب ألا يتجاوز 5 ميجابايت."
          : "Image size must be 5 MB or less."
      );
      return;
    }
    setPhotoError(null);
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/inventory/products/photo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setPhotoError(
          data.error || (isAr ? "فشل رفع الصورة." : "Failed to upload photo.")
        );
        return;
      }
      setPImageUrl(data.url);
    } catch {
      setPhotoError(
        isAr
          ? "خطأ في الشبكة أثناء رفع الصورة."
          : "Network error while uploading photo."
      );
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = "";
      }
    }
  };

  const handlePhotoDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingPhoto(false);
    const file = e.dataTransfer.files?.[0];
    void handlePhotoFile(file);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      setError(
        isAr ? "يرجى إدخال اسم المنتج أو الخدمة." : "Product/service name is required."
      );
      return;
    }

    setSavingProduct(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/inventory/products/${editingId}`
        : "/api/inventory/products";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: pType,
          name: pName.trim(),
          nameAr: pNameAr.trim() || null,
          code: pCode.trim() || null,
          barcode: pBarcode.trim() || null,
          category: pCategory.trim() || null,
          brand: pBrand.trim() || null,
          itemGroupId: pGroupId || null,
          unit: pUnit.trim() || "Pcs",
          costPrice: Number(pCostPrice) || 0,
          sellingPrice: Number(pSellingPrice) || 0,
          taxRate: Number(pTaxRate) || 0,
          stockQty: pType === "SERVICE" ? 0 : Number(pStockQty) || 0,
          lowStockAlert: Number(pLowStock) || 5,
          description: pDescription.trim() || null,
          imageUrl: pImageUrl,
          isActive: pActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save product/service.");
        return;
      }
      await onSaved(data.product as ProductRecord, editingId ? "edit" : "create");
      onClose();
    } catch {
      setError("Network error while saving product/service.");
    } finally {
      setSavingProduct(false);
    }
  };

  return (
    <div className={`fixed inset-0 ${zIndexClass} flex items-center justify-center bg-slate-950/60 p-4`}>
      <form
        onSubmit={handleSaveProduct}
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-lg font-bold text-slate-900">
            {editingId
              ? isAr
                ? "تعديل منتج / خدمة"
                : "Edit Product / Service"
              : isAr
                ? "إضافة منتج / خدمة"
                : "Add Product / Service"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-4 space-y-4">
          <div className="flex gap-2">
            {(["PRODUCT", "SERVICE"] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setPType(tp)}
                className={`flex-1 rounded-lg border-2 py-2 text-sm font-bold transition ${
                  pType === tp
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                {tp === "PRODUCT"
                  ? isAr
                    ? "منتج"
                    : "Product"
                  : isAr
                    ? "خدمة"
                    : "Service"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className={arabicEnabled ? "" : "sm:col-span-2"}>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {arabicEnabled ? (isAr ? "الاسم (إنجليزي)" : "Name (EN)") : "Name"} *
              </label>
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                autoFocus
              />
            </div>
            {arabicEnabled && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الاسم (عربي)" : "Name (AR)"}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={pNameAr}
                  onChange={(e) => setPNameAr(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الكود / SKU (تلقائي إذا ترك فارغاً)" : "Code / SKU (auto if blank)"}
              </label>
              <input
                type="text"
                value={pCode}
                onChange={(e) => setPCode(e.target.value)}
                placeholder="PRD-0001"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الباركود" : "Barcode"}
              </label>
              <input
                type="text"
                value={pBarcode}
                onChange={(e) => setPBarcode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "التصنيف" : "Category"}
              </label>
              <input
                type="text"
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "العلامة التجارية" : "Brand"}
              </label>
              <input
                type="text"
                value={pBrand}
                onChange={(e) => setPBrand(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "مجموعة الأصناف" : "Item Group"}
              </label>
              <select
                value={pGroupId}
                onChange={(e) => setPGroupId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">{isAr ? "بدون مجموعة" : "None"}</option>
                {itemGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {isAr && g.nameAr ? g.nameAr : g.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الوحدة" : "Unit"}
              </label>
              <select
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? `التكلفة (${currency})` : `Cost Price (${currency})`}
              </label>
              <AmountInput
                value={pCostPrice}
                onChange={(e) => setPCostPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? `سعر البيع (${currency})` : `Selling Price (${currency})`}
              </label>
              <AmountInput
                value={pSellingPrice}
                onChange={(e) => setPSellingPrice(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الضريبة %" : `${taxLabel} %`}
              </label>
              <TaxRateSelector
                value={pTaxRate}
                onChange={(val) => {
                  taxEditedRef.current = true;
                  setPTaxRate(val);
                }}
              />
            </div>
          </div>

          {pType === "PRODUCT" && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الكمية المتوفرة" : "Stock Quantity"}
                </label>
                <AmountInput
                  value={pStockQty}
                  onChange={(e) => setPStockQty(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "تنبيه انخفاض المخزون" : "Low Stock Alert"}
                </label>
                <AmountInput
                  value={pLowStock}
                  onChange={(e) => setPLowStock(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={pActive ? "ACTIVE" : "INACTIVE"}
                  onChange={(e) => setPActive(e.target.value === "ACTIVE")}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">{t.common.active}</option>
                  <option value="INACTIVE">{t.common.inactive}</option>
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {isAr ? "الوصف" : "Description"}
            </label>
            <textarea
              rows={2}
              value={pDescription}
              onChange={(e) => setPDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {isAr ? "صورة المنتج / الخدمة" : "Photo"}
            </label>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) => void handlePhotoFile(e.target.files?.[0])}
            />
            {pImageUrl ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={handlePhotoDrop}
                className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-dashed p-3 transition ${
                  isDraggingPhoto
                    ? "border-emerald-500 bg-emerald-50/60"
                    : "border-slate-200 bg-slate-50/60"
                }`}
              >
                <div className="flex items-center gap-3">
                  <img
                    src={pImageUrl}
                    alt={pName || "Product photo"}
                    className="h-20 w-20 rounded-lg border border-slate-200 bg-white object-cover"
                  />
                  <div className="text-xs text-slate-600">
                    <p className="font-semibold text-slate-800">
                      {isAr ? "تم إضافة الصورة" : "Photo added"}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      {isAr
                        ? "اسحب صورة أخرى هنا للاستبدال"
                        : "Drop another file here to replace"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => photoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>{isAr ? "تغيير" : "Change"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => {
                      setPImageUrl(null);
                      setPhotoError(null);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isAr ? "حذف" : "Remove"}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => !uploadingPhoto && photoInputRef.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !uploadingPhoto) {
                    e.preventDefault();
                    photoInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={handlePhotoDrop}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                  isDraggingPhoto
                    ? "border-emerald-500 bg-emerald-50/70"
                    : "border-slate-300 bg-slate-50/50 hover:border-emerald-400 hover:bg-emerald-50/30"
                }`}
              >
                {uploadingPhoto ? (
                  <div className="flex flex-col items-center gap-2 text-emerald-700">
                    <Loader2 className="h-7 w-7 animate-spin" />
                    <span className="text-sm font-medium">
                      {isAr ? "جاري رفع الصورة..." : "Uploading photo..."}
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-500 shadow-2xs ring-1 ring-slate-200">
                      <CloudUpload className="h-5 w-5" />
                    </div>
                    <p className="text-sm text-slate-700">
                      {isAr ? "أفلت الملف هنا أو " : "Drop file here or "}
                      <span className="font-semibold text-emerald-600 underline underline-offset-2">
                        {isAr ? "اختر من جهازك" : "select from your computer"}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {isAr
                        ? "PNG, JPG, WebP أو GIF (الحد الأقصى 5 ميجابايت)"
                        : "PNG, JPG, WebP, or GIF (max 5 MB)"}
                    </p>
                  </>
                )}
              </div>
            )}
            {photoError && (
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {photoError}
              </p>
            )}
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            {t.common.cancel}
          </button>
          <button
            type="submit"
            disabled={savingProduct || uploadingPhoto}
            className="inline-flex items-center gap-2 rounded-lg bg-[#5cb071] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4ea063] disabled:opacity-60"
          >
            {savingProduct && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{savingProduct ? t.common.saving : t.common.save}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
