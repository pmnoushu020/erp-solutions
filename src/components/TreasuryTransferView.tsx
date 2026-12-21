"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  CloudUpload,
  FileImage,
  Loader2,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";

type TreasuryAccountItem = {
  id: string;
  name: string;
  type: string;
  currency: string;
  currentBalance: number | string;
  isActive: boolean;
  allowOverdraft?: boolean;
};

type AttachmentDraft = {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
};

const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024;

function toLocalDateTimeInput(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function TreasuryTransferView({
  defaultFromId = "",
  backHref = "/finance/accounts",
}: {
  defaultFromId?: string;
  backHref?: string;
}) {
  const router = useRouter();
  const { locale } = useLanguage();
  const { activeCurrencies, workspace } = useWorkspace();
  const isAr = locale === "ar";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [accounts, setAccounts] = useState<TreasuryAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fromId, setFromId] = useState(defaultFromId);
  const [fromCurrency, setFromCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [amount, setAmount] = useState("");

  const [toId, setToId] = useState("");
  const [toCurrency, setToCurrency] = useState(workspace.defaultCurrency || "SAR");

  const [transferDate, setTransferDate] = useState(() =>
    toLocalDateTimeInput()
  );
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);
  const [dragOver, setDragOver] = useState(false);

  const currencyOptions = useMemo(() => {
    if (activeCurrencies.length > 0) return activeCurrencies;
    return [
      {
        code: workspace.defaultCurrency || "SAR",
        name: "Saudi Riyal",
        nameAr: "ريال سعودي",
        symbol: "SAR",
        exchangeRate: 1,
        isDefault: true,
        isActive: true,
      },
    ];
  }, [activeCurrencies, workspace.defaultCurrency]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch("/api/finance/accounts")
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error("Load failed"))))
      .then((data) => {
        if (!active) return;
        const list: TreasuryAccountItem[] = (data.accounts || []).filter(
          (a: TreasuryAccountItem) => a.isActive !== false
        );
        setAccounts(list);
        const initialFrom =
          (defaultFromId && list.find((a) => a.id === defaultFromId)) ||
          list[0] ||
          null;
        if (initialFrom) {
          setFromId(initialFrom.id);
          setFromCurrency(initialFrom.currency || workspace.defaultCurrency || "SAR");
        }
        const defaultTo =
          list.find((a) => a.id !== initialFrom?.id && a.currency) || null;
        if (defaultTo) {
          setToCurrency(defaultTo.currency || workspace.defaultCurrency || "SAR");
        }
      })
      .catch(() => {
        if (active) {
          setError(
            isAr
              ? "تعذر تحميل حسابات الخزائن والبنوك"
              : "Failed to load treasuries and bank accounts."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [defaultFromId, isAr, workspace.defaultCurrency]);

  const fromAccount = useMemo(
    () => accounts.find((a) => a.id === fromId) ?? null,
    [accounts, fromId]
  );

  const toAccount = useMemo(
    () => accounts.find((a) => a.id === toId) ?? null,
    [accounts, toId]
  );

  const availableToAccounts = useMemo(
    () => accounts.filter((a) => a.id !== fromId),
    [accounts, fromId]
  );

  const rateForCode = (code: string) => {
    const found = currencyOptions.find((c) => c.code === code);
    const r = Number(found?.exchangeRate ?? 1);
    return Number.isFinite(r) && r > 0 ? r : 1;
  };

  const parsedAmount = Math.max(0, Number(amount) || 0);
  const fromBefore = Number(fromAccount?.currentBalance ?? 0);
  const fromAfter = fromBefore - parsedAmount;

  const convertedAmount = useMemo(() => {
    if (parsedAmount <= 0) return 0;
    if (fromCurrency === toCurrency) return parsedAmount;
    const fromRate = rateForCode(fromCurrency);
    const toRate = rateForCode(toCurrency);
    return Number(((parsedAmount / fromRate) * toRate).toFixed(2));
  }, [parsedAmount, fromCurrency, toCurrency, currencyOptions]);

  const toBefore = Number(toAccount?.currentBalance ?? 0);
  const toAfter = toBefore + convertedAmount;

  const handleFromChange = (nextId: string) => {
    setFromId(nextId);
    const nextAcc = accounts.find((a) => a.id === nextId);
    if (nextAcc?.currency) setFromCurrency(nextAcc.currency);
    if (toId === nextId) setToId("");
  };

  const handleToChange = (nextId: string) => {
    setToId(nextId);
    const nextAcc = accounts.find((a) => a.id === nextId);
    if (nextAcc?.currency) setToCurrency(nextAcc.currency);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const nextList: AttachmentDraft[] = [];

    for (const file of Array.from(files)) {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        setError(
          isAr
            ? `حجم الملف "${file.name}" يتجاوز الحد الأقصى (2 ميجابايت).`
            : `File "${file.name}" exceeds the 2 MB limit.`
        );
        continue;
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Read failed"));
        reader.readAsDataURL(file);
      });
      nextList.push({
        name: file.name,
        size: file.size,
        type: file.type,
        dataUrl,
      });
    }

    if (nextList.length > 0) {
      setAttachments((prev) => [...prev, ...nextList]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fromId) {
      setError(isAr ? "يرجى اختيار خزينة المصدر" : "Please select a source treasury.");
      return;
    }
    if (!toId) {
      setError(isAr ? "يرجى اختيار خزينة الوجهة" : "Please choose a destination treasury.");
      return;
    }
    if (fromId === toId) {
      setError(
        isAr
          ? "يجب أن تكون خزينة المصدر والوجهة مختلفتين"
          : "Source and destination treasuries must be different."
      );
      return;
    }
    if (parsedAmount <= 0) {
      setError(
        isAr ? "يجب أن يكون مبلغ التحويل أكبر من 0" : "Transfer amount must be greater than 0."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/finance/accounts/${fromId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toAccountId: toId,
          amount: parsedAmount,
          fromCurrency,
          toCurrency,
          date: transferDate,
          notes,
          attachments,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isAr ? "فشل التحويل" : "Transfer failed."));
        return;
      }
      router.push(backHref);
      router.refresh();
    } catch {
      setError(isAr ? "حدث خطأ غير متوقع" : "Unexpected network error.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-[1180px] space-y-4 px-2 py-2"
    >
      {error && (
        <div className="flex items-center justify-between rounded-xs border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-red-500 hover:text-red-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Side-by-Side From / To Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* From Card */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="mb-4 text-base font-semibold text-slate-800">
            {isAr ? "من:" : "From:"}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "الخزينة" : "Treasury"}
              </label>
              <select
                value={fromId}
                onChange={(e) => handleFromChange(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              >
                <option value="">
                  {isAr ? "اختر الخزينة" : "Choose Treasury"}
                </option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "العملة" : "Currency"}
              </label>
              <select
                value={fromCurrency}
                onChange={(e) => setFromCurrency(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المبلغ" : "Amount"}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المتاح قبل" : "Available before"}
              </label>
              <input
                type="text"
                readOnly
                value={fromBefore.toFixed(2)}
                className="w-full rounded-xs border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المتاح بعد" : "Available after"}
              </label>
              <input
                type="text"
                readOnly
                value={fromAfter.toFixed(2)}
                className={`w-full rounded-xs border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium outline-none ${
                  fromAfter < 0 && fromAccount && !fromAccount.allowOverdraft
                    ? "text-red-600"
                    : "text-slate-800"
                }`}
              />
            </div>
          </div>
        </div>

        {/* To Card */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="mb-4 text-base font-semibold text-slate-800">
            {isAr ? "إلى:" : "To:"}
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "الخزينة" : "Treasury"}
              </label>
              <select
                value={toId}
                onChange={(e) => handleToChange(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              >
                <option value="">
                  {isAr ? "اختر الخزينة" : "Choose Treasury"}
                </option>
                {availableToAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "عملة التحويل" : "Exchange Currency"}
              </label>
              <select
                value={toCurrency}
                onChange={(e) => setToCurrency(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              >
                {currencyOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} {isAr ? c.nameAr || c.name : c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المتاح قبل" : "Available before"}
              </label>
              <input
                type="text"
                readOnly
                value={toBefore.toFixed(2)}
                className="w-full rounded-xs border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المتاح بعد" : "Available after"}
              </label>
              <input
                type="text"
                readOnly
                value={toAfter.toFixed(2)}
                className="w-full rounded-xs border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Middle Card: Transfer Date, Notes, Attachments */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {isAr ? "تاريخ التحويل" : "Transfer Date"}
            </label>
            <input
              type="datetime-local"
              value={transferDate}
              onChange={(e) => setTransferDate(e.target.value)}
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
            />
          </div>

          <div className="lg:row-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {isAr ? "ملاحظات" : "Notes"}
            </label>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {isAr ? "المرفقات" : "Attachments"}
            </label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer items-center justify-center gap-4 rounded-xs border border-dashed px-4 py-5 transition-colors ${
                dragOver
                  ? "border-[#2b58c8] bg-blue-50/40"
                  : "border-slate-300 bg-white hover:border-slate-400"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handleFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <FileImage className="h-9 w-9 text-slate-300" />
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <CloudUpload className="h-4 w-4 text-[#2b58c8]" />
                <span>
                  {isAr ? "اسحب الملف هنا أو " : "Drop file here or "}
                  <span className="font-medium text-[#2b58c8] hover:underline">
                    {isAr ? "اختر من جهازك" : "select from your computer"}
                  </span>
                </span>
              </div>
            </div>

            {attachments.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {attachments.map((att, idx) => (
                  <li
                    key={`${att.name}-${idx}`}
                    className="flex items-center justify-between rounded-xs border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
                  >
                    <span className="truncate">
                      {att.name} ({Math.max(1, Math.round(att.size / 1024))} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((_, itemIdx) => itemIdx !== idx)
                        )
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex items-center gap-4 rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {submitting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Check className="h-3.5 w-3.5" />
          )}
          <span>{isAr ? "تحويل" : "Transfer"}</span>
        </button>

        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 border-b border-red-400 pb-0.5 text-xs font-medium text-red-500 hover:text-red-600"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>{isAr ? "إلغاء" : "Cancel"}</span>
        </Link>
      </div>
    </form>
  );
}
