"use client";

import React from "react";
import {
  Star,
  Upload,
  ImageUp,
  X,
  FileText,
  Calendar,
  Clock,
  CalendarClock,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { AmountInput } from "./AmountInput";
import {
  isFileValue,
  type CustomFieldFileValue,
  type InvoiceCustomFieldConfig,
} from "@/lib/custom-fields";

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export function InvoiceCustomFieldsInputs({
  title,
  titleAr,
  fields,
  values,
  currency,
  onChange,
}: {
  title: string;
  titleAr?: string | null;
  fields: InvoiceCustomFieldConfig[];
  values: Record<string, unknown>;
  currency: string;
  onChange: (fieldKey: string, value: unknown) => void;
}) {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  if (fields.length === 0) return null;

  const heading = isAr && titleAr ? titleAr : title;

  const handleFileChange = (
    fieldKey: string,
    file: File | null,
    isImage: boolean
  ) => {
    if (!file) {
      onChange(fieldKey, null);
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      window.alert(
        isAr
          ? "الحد الأقصى لحجم الملف هو 2 ميجابايت."
          : "Maximum upload size is 2 MB."
      );
      return;
    }
    if (isImage && !file.type.startsWith("image/")) {
      window.alert(
        isAr ? "يرجى اختيار ملف صورة صالح." : "Please select a valid image file."
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const payload: CustomFieldFileValue = {
        name: file.name,
        size: file.size,
        mimeType: file.type,
        dataUrl: typeof reader.result === "string" ? reader.result : "",
      };
      onChange(fieldKey, payload);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
      <h2 className="mb-4 text-base font-bold text-slate-900">{heading}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((field) => {
          const label = isAr && field.labelAr ? field.labelAr : field.label;
          const val = values[field.fieldKey];
          const strVal = typeof val === "string" ? val : "";
          const fullSpan =
            field.fieldType === "TEXTAREA" ||
            field.fieldType === "MULTI_CHECKBOX" ||
            field.fieldType === "RADIO";

          const inputClass =
            "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20";

          return (
            <div
              key={field.fieldKey}
              className={fullSpan ? "sm:col-span-2" : undefined}
            >
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {label}
                {field.required && <span className="ms-1 text-rose-500">*</span>}
              </label>

              {field.fieldType === "TEXTAREA" && (
                <textarea
                  rows={3}
                  value={strVal}
                  placeholder={field.placeholder ?? ""}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "TEXT" && (
                <input
                  type="text"
                  value={strVal}
                  placeholder={field.placeholder ?? ""}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "NUMBER" && (
                <input
                  type="number"
                  step="1"
                  value={strVal}
                  placeholder={field.placeholder ?? "0"}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "DECIMAL" && (
                <AmountInput
                  allowNegative
                  value={strVal}
                  placeholder={field.placeholder ?? "0.00"}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "CURRENCY" && (
                <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20">
                  <span className="flex items-center border-e border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-600">
                    {currency}
                  </span>
                  <AmountInput
                    allowNegative
                    value={strVal}
                    placeholder={field.placeholder ?? "0.00"}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    className="w-full px-3 py-2 text-end text-sm text-slate-900 focus:outline-none"
                  />
                </div>
              )}

              {field.fieldType === "EMAIL" && (
                <input
                  type="email"
                  value={strVal}
                  placeholder={field.placeholder ?? "name@example.com"}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "URL" && (
                <input
                  type="url"
                  value={strVal}
                  placeholder={field.placeholder ?? "https://example.com"}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                />
              )}

              {field.fieldType === "DATE" && (
                <div className="relative flex items-center">
                  <Calendar className="pointer-events-none absolute start-3 h-4 w-4 text-slate-500" />
                  <input
                    type="date"
                    value={strVal}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    className={`${inputClass} ps-9`}
                  />
                </div>
              )}

              {field.fieldType === "TIME" && (
                <div className="relative flex items-center">
                  <Clock className="pointer-events-none absolute start-3 h-4 w-4 text-slate-500" />
                  <input
                    type="time"
                    value={strVal}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    className={`${inputClass} ps-9`}
                  />
                </div>
              )}

              {field.fieldType === "DATETIME" && (
                <div className="relative flex items-center">
                  <CalendarClock className="pointer-events-none absolute start-3 h-4 w-4 text-slate-500" />
                  <input
                    type="datetime-local"
                    value={strVal}
                    onChange={(e) => onChange(field.fieldKey, e.target.value)}
                    className={`${inputClass} ps-9`}
                  />
                </div>
              )}

              {field.fieldType === "SELECT" && (
                <select
                  value={strVal}
                  onChange={(e) => onChange(field.fieldKey, e.target.value)}
                  className={inputClass}
                >
                  <option value="">
                    {field.placeholder || (isAr ? "اختر..." : "Select...")}
                  </option>
                  {field.options.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              )}

              {field.fieldType === "MULTI_SELECT" && (
                <div className="space-y-2 rounded-lg border border-slate-300 bg-white p-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {field.options.map((opt) => {
                      const selected = Array.isArray(val) && val.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            const list = Array.isArray(val)
                              ? (val as string[])
                              : [];
                            const next = selected
                              ? list.filter((item) => item !== opt)
                              : [...list, opt];
                            onChange(field.fieldKey, next);
                          }}
                          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                            selected
                              ? "bg-emerald-600 text-white"
                              : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {field.fieldType === "RADIO" && (
                <div className="flex flex-wrap gap-4 pt-1">
                  {field.options.map((opt) => (
                    <label
                      key={opt}
                      className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                    >
                      <input
                        type="radio"
                        name={`cf_${field.fieldKey}`}
                        checked={strVal === opt}
                        onChange={() => onChange(field.fieldKey, opt)}
                        className="h-4 w-4 border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              )}

              {field.fieldType === "CHECKBOX" && (
                <label className="inline-flex cursor-pointer items-center gap-2 pt-1 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(val)}
                    onChange={(e) => onChange(field.fieldKey, e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>
                    {field.placeholder || (isAr ? "نعم" : "Yes")}
                  </span>
                </label>
              )}

              {field.fieldType === "MULTI_CHECKBOX" && (
                <div className="flex flex-wrap gap-4 pt-1">
                  {field.options.map((opt) => {
                    const list = Array.isArray(val) ? (val as string[]) : [];
                    const checked = list.includes(opt);
                    return (
                      <label
                        key={opt}
                        className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...list, opt]
                              : list.filter((item) => item !== opt);
                            onChange(field.fieldKey, next);
                          }}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {field.fieldType === "RATING" && (
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const currentRating = Number(val) || 0;
                    const active = star <= currentRating;
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          onChange(
                            field.fieldKey,
                            currentRating === star ? 0 : star
                          )
                        }
                        className="rounded p-0.5 transition hover:scale-110"
                        aria-label={`${star} star`}
                      >
                        <Star
                          className={`h-6 w-6 ${
                            active
                              ? "fill-amber-400 text-amber-400"
                              : "text-slate-300 hover:text-amber-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                  {Number(val) > 0 && (
                    <span className="ms-2 text-xs font-semibold text-slate-600">
                      {Number(val)} / 5
                    </span>
                  )}
                </div>
              )}

              {(field.fieldType === "FILE" || field.fieldType === "IMAGE") && (
                <div className="space-y-2">
                  {isFileValue(val) ? (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        {field.fieldType === "IMAGE" ? (
                          <img
                            src={val.dataUrl}
                            alt={val.name}
                            className="h-9 w-9 rounded object-cover"
                          />
                        ) : (
                          <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                        )}
                        <span className="truncate font-medium text-slate-700">
                          {val.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChange(field.fieldKey, null)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-600 transition hover:border-emerald-500 hover:bg-emerald-50/40 hover:text-emerald-700">
                      {field.fieldType === "IMAGE" ? (
                        <ImageUp className="h-4 w-4" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      <span>
                        {field.fieldType === "IMAGE"
                          ? isAr
                            ? "اختر صورة (حد أقصى 2MB)"
                            : "Choose Image (max 2 MB)"
                          : isAr
                            ? "اختر ملفاً (حد أقصى 2MB)"
                            : "Choose File (max 2 MB)"}
                      </span>
                      <input
                        type="file"
                        accept={
                          field.fieldType === "IMAGE" ? "image/*" : undefined
                        }
                        className="hidden"
                        onChange={(e) =>
                          handleFileChange(
                            field.fieldKey,
                            e.target.files?.[0] ?? null,
                            field.fieldType === "IMAGE"
                          )
                        }
                      />
                    </label>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
