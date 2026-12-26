"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Search,
  SquarePen,
  Check,
  CheckCircle2,
  Copy,
  Trash2,
  GripVertical,
  SlidersHorizontal,
  Plus,
  X,
  RectangleHorizontal,
  AlignLeft,
  Hash,
  Binary,
  Mail,
  Calendar,
  Clock,
  CalendarClock,
  ChevronDownSquare,
  ListChecks,
  CircleDot,
  CheckSquare,
  Globe,
  DollarSign,
  Upload,
  ImageUp,
  Star,
  Printer,
  EyeOff,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import {
  CUSTOM_FIELD_TYPES,
  getCustomFieldMeta,
  slugifyFieldKey,
  type CustomFieldType,
  type InvoiceCustomFieldConfig,
} from "@/lib/custom-fields";

const FIELD_ICONS: Record<CustomFieldType, LucideIcon> = {
  TEXT: RectangleHorizontal,
  TEXTAREA: AlignLeft,
  NUMBER: Hash,
  DECIMAL: Binary,
  EMAIL: Mail,
  DATE: Calendar,
  TIME: Clock,
  DATETIME: CalendarClock,
  SELECT: ChevronDownSquare,
  MULTI_SELECT: ListChecks,
  RADIO: CircleDot,
  CHECKBOX: CheckSquare,
  MULTI_CHECKBOX: ListChecks,
  URL: Globe,
  CURRENCY: DollarSign,
  FILE: Upload,
  IMAGE: ImageUp,
  RATING: Star,
};

interface BuilderField extends InvoiceCustomFieldConfig {
  localId: string;
}

function makeLocalId() {
  return `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function createFieldFromType(
  fieldType: CustomFieldType,
  existingCount: number,
  existingKeys: Set<string>
): BuilderField {
  const meta = getCustomFieldMeta(fieldType);
  const baseKey = slugifyFieldKey(meta.defaultLabel, existingCount);
  let fieldKey = baseKey;
  let counter = 2;
  while (existingKeys.has(fieldKey)) {
    fieldKey = `${baseKey}_${counter}`;
    counter += 1;
  }

  return {
    id: "",
    localId: makeLocalId(),
    fieldKey,
    fieldType,
    label: meta.defaultLabel,
    labelAr: meta.defaultLabelAr,
    placeholder: meta.defaultPlaceholder ?? null,
    defaultValue: null,
    options: meta.hasOptions ? ["Option 1", "Option 2", "Option 3"] : [],
    required: false,
    showOnPrint: true,
    sortOrder: existingCount,
  };
}

export interface CustomFieldsBuilderProps {
  apiUrl?: string;
  backHref?: string;
  backLabel?: string;
  defaultTitle?: string;
  defaultTitleAr?: string;
  savedMessage?: string;
  savedMessageAr?: string;
}

export function CustomFieldsBuilder({
  apiUrl = "/api/sales-settings/custom-fields",
  backHref = "/sales/settings",
  backLabel,
  defaultTitle = "Invoice More Information",
  defaultTitleAr = "معلومات إضافية للفاتورة",
  savedMessage = "Invoice custom fields saved.",
  savedMessageAr = "تم حفظ الحقول المخصصة للفاتورة بنجاح.",
}: CustomFieldsBuilderProps = {}) {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [sectionTitle, setSectionTitle] = useState(defaultTitle);
  const [sectionTitleAr, setSectionTitleAr] = useState(defaultTitleAr);
  const [editingTitle, setEditingTitle] = useState(false);

  const [fields, setFields] = useState<BuilderField[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [newOptionText, setNewOptionText] = useState<Record<string, string>>(
    {}
  );

  const [isDragOverCanvas, setIsDragOverCanvas] = useState(false);
  const [draggingPaletteType, setDraggingPaletteType] =
    useState<CustomFieldType | null>(null);
  const [draggingFieldLocalId, setDraggingFieldLocalId] = useState<
    string | null
  >(null);
  const [dragOverFieldLocalId, setDragOverFieldLocalId] = useState<
    string | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFields = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load custom fields.");
        return;
      }
      if (data.title) setSectionTitle(data.title);
      if (data.titleAr) setSectionTitleAr(data.titleAr);
      const loaded: BuilderField[] = Array.isArray(data.fields)
        ? data.fields.map((f: InvoiceCustomFieldConfig) => ({
            ...f,
            localId: f.id || makeLocalId(),
          }))
        : [];
      setFields(loaded);
    } catch {
      setError("Network error while loading custom fields.");
    } finally {
      setLoading(false);
    }
  }, [apiUrl]);

  useEffect(() => {
    loadFields();
  }, [loadFields]);

  const filteredPalette = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return CUSTOM_FIELD_TYPES;
    return CUSTOM_FIELD_TYPES.filter(
      (f) =>
        f.label.toLowerCase().includes(q) ||
        f.labelAr.toLowerCase().includes(q) ||
        f.type.toLowerCase().includes(q)
    );
  }, [searchTerm]);

  const addField = (fieldType: CustomFieldType, insertAtIndex?: number) => {
    setFields((prev) => {
      const existingKeys = new Set(prev.map((f) => f.fieldKey));
      const created = createFieldFromType(fieldType, prev.length, existingKeys);
      setExpandedId(created.localId);
      if (
        insertAtIndex !== undefined &&
        insertAtIndex >= 0 &&
        insertAtIndex <= prev.length
      ) {
        const next = [...prev];
        next.splice(insertAtIndex, 0, created);
        return next;
      }
      return [...prev, created];
    });
    setSaved(false);
  };

  const updateField = (
    localId: string,
    patch: Partial<BuilderField>
  ) => {
    setFields((prev) =>
      prev.map((f) => (f.localId === localId ? { ...f, ...patch } : f))
    );
    setSaved(false);
  };

  const duplicateField = (localId: string) => {
    setFields((prev) => {
      const idx = prev.findIndex((f) => f.localId === localId);
      if (idx === -1) return prev;
      const src = prev[idx];
      const existingKeys = new Set(prev.map((f) => f.fieldKey));
      let nextKey = `${src.fieldKey}_copy`;
      let counter = 2;
      while (existingKeys.has(nextKey)) {
        nextKey = `${src.fieldKey}_copy_${counter}`;
        counter += 1;
      }
      const clone: BuilderField = {
        ...src,
        id: "",
        localId: makeLocalId(),
        fieldKey: nextKey,
        label: `${src.label} (Copy)`,
        options: [...src.options],
      };
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      setExpandedId(clone.localId);
      return next;
    });
    setSaved(false);
  };

  const deleteField = (localId: string) => {
    setFields((prev) => prev.filter((f) => f.localId !== localId));
    if (expandedId === localId) setExpandedId(null);
    setSaved(false);
  };

  const moveField = (localId: string, direction: -1 | 1) => {
    setFields((prev) => {
      const idx = prev.findIndex((f) => f.localId === localId);
      const target = idx + direction;
      if (idx === -1 || target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setSaved(false);
  };

  const handlePaletteDragStart = (
    e: React.DragEvent,
    fieldType: CustomFieldType
  ) => {
    setDraggingPaletteType(fieldType);
    setDraggingFieldLocalId(null);
    e.dataTransfer.setData("application/x-erp-field-type", fieldType);
    e.dataTransfer.setData("text/plain", fieldType);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handleFieldDragStart = (e: React.DragEvent, localId: string) => {
    setDraggingFieldLocalId(localId);
    setDraggingPaletteType(null);
    e.dataTransfer.setData("application/x-erp-field-local-id", localId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleCanvasDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = draggingFieldLocalId ? "move" : "copy";
    if (!isDragOverCanvas) setIsDragOverCanvas(true);
  };

  const handleCanvasDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverCanvas(false);
    setDragOverFieldLocalId(null);

    const paletteType =
      (e.dataTransfer.getData("application/x-erp-field-type") as CustomFieldType) ||
      draggingPaletteType;

    if (paletteType && FIELD_ICONS[paletteType]) {
      addField(paletteType);
    }

    setDraggingPaletteType(null);
    setDraggingFieldLocalId(null);
  };

  const handleFieldDrop = (e: React.DragEvent, targetLocalId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOverCanvas(false);
    setDragOverFieldLocalId(null);

    const sourceLocalId =
      e.dataTransfer.getData("application/x-erp-field-local-id") ||
      draggingFieldLocalId;

    const paletteType =
      (e.dataTransfer.getData("application/x-erp-field-type") as CustomFieldType) ||
      draggingPaletteType;

    if (sourceLocalId && sourceLocalId !== targetLocalId) {
      setFields((prev) => {
        const fromIdx = prev.findIndex((f) => f.localId === sourceLocalId);
        const toIdx = prev.findIndex((f) => f.localId === targetLocalId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        return next;
      });
      setSaved(false);
    } else if (paletteType && FIELD_ICONS[paletteType]) {
      const targetIdx = fields.findIndex((f) => f.localId === targetLocalId);
      addField(paletteType, targetIdx >= 0 ? targetIdx : undefined);
    }

    setDraggingPaletteType(null);
    setDraggingFieldLocalId(null);
  };

  const handleAddOption = (localId: string) => {
    const raw = (newOptionText[localId] ?? "").trim();
    if (!raw) return;
    setFields((prev) =>
      prev.map((f) =>
        f.localId === localId && !f.options.includes(raw)
          ? { ...f, options: [...f.options, raw] }
          : f
      )
    );
    setNewOptionText((prev) => ({ ...prev, [localId]: "" }));
    setSaved(false);
  };

  const handleRemoveOption = (localId: string, optionToRemove: string) => {
    setFields((prev) =>
      prev.map((f) =>
        f.localId === localId
          ? { ...f, options: f.options.filter((o) => o !== optionToRemove) }
          : f
      )
    );
    setSaved(false);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const res = await fetch(apiUrl, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: sectionTitle.trim() || defaultTitle,
          titleAr: sectionTitleAr.trim() || null,
          fields: fields.map((f, idx) => ({
            fieldKey: f.fieldKey,
            fieldType: f.fieldType,
            label: f.label.trim() || `Custom Field ${idx + 1}`,
            labelAr: f.labelAr?.trim() || null,
            placeholder: f.placeholder?.trim() || null,
            defaultValue: f.defaultValue?.trim() || null,
            options: f.options,
            required: f.required,
            showOnPrint: f.showOnPrint,
            sortOrder: idx,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save custom fields.");
        return;
      }
      if (data.title) setSectionTitle(data.title);
      if (data.titleAr) setSectionTitleAr(data.titleAr);
      if (Array.isArray(data.fields)) {
        setFields(
          data.fields.map((f: InvoiceCustomFieldConfig) => ({
            ...f,
            localId: f.id || makeLocalId(),
          }))
        );
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setError("Network error while saving custom fields.");
    } finally {
      setSaving(false);
    }
  };

  const renderFieldPreview = (field: BuilderField) => {
    const placeholder = field.placeholder || "";
    switch (field.fieldType) {
      case "TEXTAREA":
        return (
          <div className="h-14 w-full rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-400">
            {placeholder || (isAr ? "نص متعدد الأسطر..." : "Multi line text...")}
          </div>
        );
      case "SELECT":
        return (
          <div className="flex h-9 w-full items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 text-xs text-slate-500">
            <span>{field.options[0] || placeholder || "Select..."}</span>
            <ChevronDownSquare className="h-4 w-4 text-slate-400" />
          </div>
        );
      case "MULTI_SELECT":
        return (
          <div className="flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
            {(field.options.length > 0 ? field.options.slice(0, 3) : ["Option 1"]).map(
              (opt) => (
                <span
                  key={opt}
                  className="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-800"
                >
                  {opt}
                </span>
              )
            )}
          </div>
        );
      case "RADIO":
        return (
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            {(field.options.length > 0 ? field.options : ["Option 1", "Option 2"]).map(
              (opt, idx) => (
                <span key={opt} className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-3.5 w-3.5 rounded-full border ${
                      idx === 0
                        ? "border-blue-600 bg-blue-600 ring-2 ring-inset ring-white"
                        : "border-slate-300 bg-white"
                    }`}
                  />
                  {opt}
                </span>
              )
            )}
          </div>
        );
      case "CHECKBOX":
        return (
          <div className="inline-flex items-center gap-2 text-xs text-slate-600">
            <span className="flex h-4 w-4 items-center justify-center rounded border border-slate-300 bg-white" />
            <span>{placeholder || (isAr ? "نعم / لا" : "Yes / No")}</span>
          </div>
        );
      case "MULTI_CHECKBOX":
        return (
          <div className="flex flex-wrap gap-3 text-xs text-slate-600">
            {(field.options.length > 0 ? field.options : ["Option 1", "Option 2"]).map(
              (opt) => (
                <span key={opt} className="inline-flex items-center gap-1.5">
                  <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white" />
                  {opt}
                </span>
              )
            )}
          </div>
        );
      case "RATING":
        return (
          <div className="inline-flex items-center gap-1 text-amber-400">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                className={`h-4 w-4 ${star <= 3 ? "fill-amber-400" : "text-slate-300"}`}
              />
            ))}
          </div>
        );
      case "FILE":
      case "IMAGE":
        return (
          <div className="flex h-9 w-full items-center gap-2 rounded border border-dashed border-slate-300 bg-slate-50 px-3 text-xs text-slate-500">
            {field.fieldType === "IMAGE" ? (
              <ImageUp className="h-4 w-4 text-slate-400" />
            ) : (
              <Upload className="h-4 w-4 text-slate-400" />
            )}
            <span>
              {field.fieldType === "IMAGE"
                ? isAr
                  ? "رفع صورة..."
                  : "Upload image..."
                : isAr
                  ? "رفع ملف..."
                  : "Upload file..."}
            </span>
          </div>
        );
      case "DATE":
        return (
          <div className="flex h-9 w-full items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400">
            <span>{placeholder || (isAr ? "اختر التاريخ" : "YYYY-MM-DD")}</span>
            <Calendar className="h-4 w-4 shrink-0 text-slate-500" />
          </div>
        );
      case "TIME":
        return (
          <div className="flex h-9 w-full items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400">
            <span>{placeholder || (isAr ? "اختر الوقت" : "HH:MM")}</span>
            <Clock className="h-4 w-4 shrink-0 text-slate-500" />
          </div>
        );
      case "DATETIME":
        return (
          <div className="flex h-9 w-full items-center justify-between rounded border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400">
            <span>
              {placeholder || (isAr ? "اختر التاريخ والوقت" : "YYYY-MM-DD HH:MM")}
            </span>
            <CalendarClock className="h-4 w-4 shrink-0 text-slate-500" />
          </div>
        );
      case "CURRENCY":
        return (
          <div className="flex h-9 w-full items-center rounded border border-slate-200 bg-slate-50 text-xs text-slate-400">
            <span className="border-e border-slate-200 px-2.5 py-2 font-semibold text-slate-500">
              SAR
            </span>
            <span className="px-3">{placeholder || "0.00"}</span>
          </div>
        );
      default:
        return (
          <div className="flex h-9 w-full items-center rounded border border-slate-200 bg-slate-50 px-3 text-xs text-slate-400">
            {placeholder || getCustomFieldMeta(field.fieldType).label}
          </div>
        );
    }
  };

  return (
    <div className="-m-4 flex min-h-[calc(100vh-4rem)] flex-col overflow-hidden bg-slate-100 sm:-m-6 lg:flex-row">
      {/* Main Builder Area (Left/Start) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* White Top Header matching screenshot */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            {editingTitle ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={sectionTitle}
                  onChange={(e) => {
                    setSectionTitle(e.target.value);
                    setSaved(false);
                  }}
                  placeholder="Invoice More Information"
                  className="rounded-md border border-blue-400 px-2.5 py-1 text-base font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  autoFocus
                />
                {arabicEnabled && (
                  <input
                    type="text"
                    dir="rtl"
                    value={sectionTitleAr}
                    onChange={(e) => {
                      setSectionTitleAr(e.target.value);
                      setSaved(false);
                    }}
                    placeholder="عنوان القسم بالعربي"
                    className="rounded-md border border-slate-300 px-2.5 py-1 text-sm text-slate-800 focus:border-blue-400 focus:outline-none"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setEditingTitle(false)}
                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{isAr ? "تم" : "Done"}</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className="group inline-flex items-center gap-2 rounded-md px-1.5 py-1 text-start text-lg font-medium text-slate-800 transition hover:bg-slate-100"
                title={isAr ? "تعديل عنوان القسم" : "Rename section"}
              >
                <span className="truncate">
                  {isAr && sectionTitleAr ? sectionTitleAr : sectionTitle}
                </span>
                <SquarePen className="h-4 w-4 shrink-0 text-slate-600 group-hover:text-blue-700" />
              </button>
            )}
          </div>

          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>
              {backLabel ?? t.salesSettings.invoicingForm.backToSalesSettings}
            </span>
          </Link>
        </div>

        {/* Canvas Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="max-w-3xl space-y-5">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            {saved && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4" />
                <span>{isAr ? savedMessageAr : savedMessage}</span>
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white p-10 text-sm text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{t.common.loading}</span>
              </div>
            ) : (
              <div
                onDragOver={handleCanvasDragOver}
                onDragLeave={() => setIsDragOverCanvas(false)}
                onDrop={handleCanvasDrop}
                className="space-y-3"
              >
                {fields.map((field, index) => {
                  const meta = getCustomFieldMeta(field.fieldType);
                  const Icon = FIELD_ICONS[field.fieldType] ?? RectangleHorizontal;
                  const isExpanded = expandedId === field.localId;
                  const isDragTarget = dragOverFieldLocalId === field.localId;

                  return (
                    <div
                      key={field.localId}
                      draggable
                      onDragStart={(e) =>
                        handleFieldDragStart(e, field.localId)
                      }
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverFieldLocalId !== field.localId) {
                          setDragOverFieldLocalId(field.localId);
                        }
                      }}
                      onDragLeave={() => {
                        if (dragOverFieldLocalId === field.localId) {
                          setDragOverFieldLocalId(null);
                        }
                      }}
                      onDrop={(e) => handleFieldDrop(e, field.localId)}
                      onDragEnd={() => {
                        setDraggingFieldLocalId(null);
                        setDragOverFieldLocalId(null);
                        setIsDragOverCanvas(false);
                      }}
                      className={`rounded-lg border bg-white shadow-2xs transition ${
                        isDragTarget
                          ? "border-blue-500 ring-2 ring-blue-500/20"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex items-start gap-3 p-4">
                        <div
                          className="mt-1 cursor-grab text-slate-400 hover:text-slate-600 active:cursor-grabbing"
                          title={isAr ? "اسحب لإعادة الترتيب" : "Drag to reorder"}
                        >
                          <GripVertical className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {isAr && field.labelAr
                                  ? field.labelAr
                                  : field.label}
                              </span>
                              {field.required && (
                                <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-semibold text-rose-600">
                                  * {isAr ? "مطلوب" : "Required"}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                                <Icon className="h-3 w-3" />
                                {isAr ? meta.labelAr : meta.label}
                              </span>
                              {field.showOnPrint ? (
                                <span
                                  className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700"
                                  title={
                                    isAr
                                      ? "يظهر عند الطباعة"
                                      : "Shown on print/PDF"
                                  }
                                >
                                  <Printer className="h-3 w-3" />
                                  {isAr ? "طباعة" : "Print"}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                                  <EyeOff className="h-3 w-3" />
                                  {isAr ? "داخلي" : "Internal"}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                disabled={index === 0}
                                onClick={() => moveField(field.localId, -1)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                title={isAr ? "تحريك للأعلى" : "Move up"}
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={index === fields.length - 1}
                                onClick={() => moveField(field.localId, 1)}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                title={isAr ? "تحريك للأسفل" : "Move down"}
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedId(
                                    isExpanded ? null : field.localId
                                  )
                                }
                                className={`rounded p-1.5 transition ${
                                  isExpanded
                                    ? "bg-blue-100 text-blue-700"
                                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                }`}
                                title={isAr ? "تعديل الخصائص" : "Edit properties"}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicateField(field.localId)}
                                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                                title={isAr ? "نسخ" : "Duplicate"}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteField(field.localId)}
                                className="rounded p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700"
                                title={isAr ? "حذف" : "Delete"}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {renderFieldPreview(field)}
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 p-4 text-xs">
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div>
                              <label className="mb-1 block font-semibold text-slate-700">
                                {arabicEnabled ? (isAr ? "التسمية (إنجليزي)" : "Field Label (EN)") : "Field Label"}
                              </label>
                              <input
                                type="text"
                                value={field.label}
                                onChange={(e) =>
                                  updateField(field.localId, {
                                    label: e.target.value,
                                  })
                                }
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                            {arabicEnabled && (
                              <div>
                                <label className="mb-1 block font-semibold text-slate-700">
                                  {isAr ? "التسمية (عربي)" : "Field Label (AR)"}
                                </label>
                                <input
                                  type="text"
                                  dir="rtl"
                                  value={field.labelAr ?? ""}
                                  onChange={(e) =>
                                    updateField(field.localId, {
                                      labelAr: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                                />
                              </div>
                            )}
                            <div>
                              <label className="mb-1 block font-semibold text-slate-700">
                                {isAr ? "النص التوضيحي" : "Placeholder"}
                              </label>
                              <input
                                type="text"
                                value={field.placeholder ?? ""}
                                onChange={(e) =>
                                  updateField(field.localId, {
                                    placeholder: e.target.value,
                                  })
                                }
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block font-semibold text-slate-700">
                                {isAr ? "مفتاح الحقل (API Key)" : "Field Key"}
                              </label>
                              <input
                                type="text"
                                value={field.fieldKey}
                                onChange={(e) =>
                                  updateField(field.localId, {
                                    fieldKey: e.target.value
                                      .toLowerCase()
                                      .replace(/[^a-z0-9_]+/g, "_"),
                                  })
                                }
                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 focus:border-blue-500 focus:outline-none"
                              />
                            </div>
                          </div>

                          {field.fieldType !== "FILE" &&
                            field.fieldType !== "IMAGE" &&
                            field.fieldType !== "MULTI_SELECT" &&
                            field.fieldType !== "MULTI_CHECKBOX" && (
                              <div className="sm:w-1/2">
                                <label className="mb-1 block font-semibold text-slate-700">
                                  {isAr ? "القيمة الافتراضية" : "Default Value"}
                                </label>
                                <input
                                  type="text"
                                  value={field.defaultValue ?? ""}
                                  onChange={(e) =>
                                    updateField(field.localId, {
                                      defaultValue: e.target.value,
                                    })
                                  }
                                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                                />
                              </div>
                            )}

                          {meta.hasOptions && (
                            <div className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
                              <p className="font-semibold text-slate-700">
                                {isAr ? "خيارات الحقل" : "Field Options"}
                              </p>
                              <div className="flex flex-wrap gap-1.5">
                                {field.options.map((opt) => (
                                  <span
                                    key={opt}
                                    className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                                  >
                                    {opt}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleRemoveOption(field.localId, opt)
                                      }
                                      className="text-slate-400 hover:text-rose-600"
                                    >
                                      <X className="h-3 w-3" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                              <div className="flex gap-2">
                                <input
                                  type="text"
                                  value={newOptionText[field.localId] ?? ""}
                                  onChange={(e) =>
                                    setNewOptionText((prev) => ({
                                      ...prev,
                                      [field.localId]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") {
                                      e.preventDefault();
                                      handleAddOption(field.localId);
                                    }
                                  }}
                                  placeholder={
                                    isAr ? "أضف خياراً..." : "Add an option..."
                                  }
                                  className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddOption(field.localId)}
                                  className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  {isAr ? "إضافة" : "Add"}
                                </button>
                              </div>
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-5 pt-1">
                            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={field.required}
                                onChange={(e) =>
                                  updateField(field.localId, {
                                    required: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                              <span>{isAr ? "حقل مطلوب" : "Required field"}</span>
                            </label>

                            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={field.showOnPrint}
                                onChange={(e) =>
                                  updateField(field.localId, {
                                    showOnPrint: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                              />
                              <span>
                                {isAr
                                  ? "إظهار في الطباعة وملف PDF"
                                  : "Show on Print / PDF"}
                              </span>
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* "Drop Here" Dropzone matching the screenshot */}
                <div
                  className={`flex items-center justify-center rounded-sm border transition ${
                    fields.length === 0 ? "min-h-36 py-12" : "min-h-20 py-5"
                  } ${
                    isDragOverCanvas
                      ? "border-2 border-dashed border-blue-500 bg-blue-50/70 text-blue-700"
                      : "border border-dashed border-slate-300 bg-slate-200/40 text-slate-500"
                  }`}
                >
                  <p className="text-xl font-medium tracking-tight">
                    {isAr ? "أفلت الحقل هنا" : "Drop Here"}
                  </p>
                </div>
              </div>
            )}

            {/* Prominent Green Save Button matching screenshot */}
            <div className="pt-2">
              <button
                type="button"
                disabled={saving || loading}
                onClick={handleSave}
                className="flex w-full max-w-xl items-center justify-center gap-2 rounded-sm bg-[#5cb071] px-6 py-3.5 text-lg font-semibold text-white shadow-xs transition hover:bg-[#4ea063] disabled:opacity-60"
              >
                {saving && <Loader2 className="h-5 w-5 animate-spin" />}
                <span>{saving ? t.common.saving : isAr ? "حفظ" : "Save"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Right Blue Field Palette Sidebar matching screenshot */}
      <aside className="flex w-full shrink-0 flex-col bg-[#437ef0] text-white shadow-lg lg:w-64 xl:w-72">
        {/* Search Header */}
        <div className="flex items-center gap-2.5 border-b border-white/20 px-3 py-2.5">
          <Search className="h-5 w-5 shrink-0 text-white/90" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isAr ? "ابحث عن نوع الحقل" : "Enter Input Name"}
            className="w-full rounded-xs bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-300"
          />
        </div>

        {/* Field Types List */}
        <div className="flex-1 overflow-y-auto divide-y divide-white/15">
          {filteredPalette.length === 0 ? (
            <div className="px-4 py-6 text-center text-xs text-white/80">
              {isAr ? "لا توجد حقول مطابقة." : "No matching input types."}
            </div>
          ) : (
            filteredPalette.map((item) => {
              const Icon = FIELD_ICONS[item.type];
              return (
                <button
                  key={item.type}
                  type="button"
                  draggable
                  onDragStart={(e) => handlePaletteDragStart(e, item.type)}
                  onDragEnd={() => setDraggingPaletteType(null)}
                  onClick={() => addField(item.type)}
                  className="flex w-full cursor-grab items-center gap-3 px-4 py-3 text-start text-sm font-medium text-white transition hover:bg-[#5b90f5] active:cursor-grabbing active:bg-[#316ad8]"
                  title={
                    isAr
                      ? "اسحب إلى منطقة الإفلات أو انقر للإضافة"
                      : "Drag to Drop Here or click to add"
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 text-white/95" strokeWidth={2} />
                  <span className="truncate">
                    {isAr ? item.labelAr : item.label}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
