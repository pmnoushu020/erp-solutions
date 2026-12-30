"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  CloudUpload,
  FileImage,
  FileText,
  Loader2,
  BookOpen,
  Plus,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { AmountInput } from "@/components/AmountInput";
import { SearchableSelect } from "@/components/SearchableSelect";
import type { ChartAccountRecord } from "@/components/accounting/AccountFormModal";
import { classifyCashOrBank } from "@/lib/account-helpers";

interface ContraAccountItem {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  kind: "CASH" | "BANK";
}

type AttachmentDraft = {
  name: string;
  size: number;
  type: string;
  dataUrl: string;
};

interface SavedContraSummary {
  id: string;
  entryNumber: string;
  fromAccountId: string;
  toAccountId: string;
  fromLabel: string;
  toLabel: string;
  amount: number;
  currency: string;
}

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
  const { locale } = useLanguage();
  const { workspace } = useWorkspace();
  const isAr = locale === "ar";
  const companyCurrency = workspace.defaultCurrency || "SAR";
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [contraAccounts, setContraAccounts] = useState<ContraAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedContra, setSavedContra] = useState<SavedContraSummary | null>(
    null
  );

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [amount, setAmount] = useState("");
  const [transferDate, setTransferDate] = useState(() =>
    toLocalDateTimeInput()
  );
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState<AttachmentDraft[]>([]);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      fetch("/api/accounting/chart-of-accounts", { cache: "no-store" }).then(
        (res) => (res.ok ? res.json() : Promise.reject(new Error("COA failed")))
      ),
      fetch("/api/finance/accounts", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : { accounts: [] }))
        .catch(() => ({ accounts: [] })),
    ])
      .then(([coaData, finData]) => {
        if (!active) return;
        const rawCoa: ChartAccountRecord[] = Array.isArray(coaData.accounts)
          ? coaData.accounts
          : [];
        const rawTreasuries: Array<{
          id: string;
          type: string;
          chartAccountId?: string | null;
        }> = Array.isArray(finData.accounts) ? finData.accounts : [];

        const byCode = new Map(rawCoa.map((a) => [a.code, a]));
        const items: ContraAccountItem[] = [];

        for (const acc of rawCoa) {
          if (!acc.isActive || acc.isGroup) continue;
          const kind = classifyCashOrBank(acc, byCode);
          if (!kind) continue;
          items.push({
            id: acc.id,
            code: acc.code,
            name: acc.name,
            nameAr: acc.nameAr,
            kind,
          });
        }

        items.sort((a, b) =>
          a.code.localeCompare(b.code, undefined, { numeric: true })
        );
        setContraAccounts(items);

        // If defaultFromId is a TreasuryAccount ID, map to its ChartAccount ID
        const matchedTreasury = defaultFromId
          ? rawTreasuries.find((tr) => tr.id === defaultFromId)
          : undefined;
        const targetChartId = matchedTreasury?.chartAccountId || defaultFromId;
        const initialFrom =
          (targetChartId && items.find((a) => a.id === targetChartId)) ||
          items[0] ||
          null;
        if (initialFrom) {
          setFromId(initialFrom.id);
        }
      })
      .catch(() => {
        if (active) {
          setError(
            isAr
              ? "تعذر تحميل حسابات النقدية والبنوك من دليل الحسابات"
              : "Failed to load Cash and Bank accounts from Chart of Accounts."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [defaultFromId, isAr]);

  const fromAccount = useMemo(
    () => contraAccounts.find((a) => a.id === fromId) ?? null,
    [contraAccounts, fromId]
  );

  const toAccount = useMemo(
    () => contraAccounts.find((a) => a.id === toId) ?? null,
    [contraAccounts, toId]
  );

  // Contra logic:
  // If Bank is selected on From side -> do NOT show Bank on To side (show Cash accounts only).
  // Symmetrically, if Cash is selected on From side -> show Bank accounts (unless no Bank exists).
  const availableToAccounts = useMemo(() => {
    const others = contraAccounts.filter((a) => a.id !== fromId);
    if (!fromAccount) return others;
    if (fromAccount.kind === "BANK") {
      return others.filter((a) => a.kind !== "BANK");
    }
    const nonSameKind = others.filter((a) => a.kind !== fromAccount.kind);
    return nonSameKind.length > 0 ? nonSameKind : others;
  }, [contraAccounts, fromId, fromAccount]);

  // Keep `toId` valid whenever `fromId` changes
  useEffect(() => {
    if (!toId) return;
    if (!availableToAccounts.some((a) => a.id === toId)) {
      setToId("");
    }
  }, [availableToAccounts, toId]);

  const formatAccountOption = (acc: ContraAccountItem) => {
    const display = isAr && acc.nameAr ? acc.nameAr : acc.name;
    const typeTag =
      acc.kind === "BANK"
        ? isAr
          ? "بنك"
          : "Bank"
        : isAr
          ? "نقدية"
          : "Cash";
    return `${acc.code} — ${display} (${typeTag})`;
  };

  const parsedAmount = Math.max(0, Number(amount) || 0);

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
    setSavedContra(null);

    if (!fromAccount) {
      setError(
        isAr ? "يرجى اختيار حساب المصدر" : "Please select a source account."
      );
      return;
    }
    if (!toAccount) {
      setError(
        isAr ? "يرجى اختيار حساب الوجهة" : "Please select a destination account."
      );
      return;
    }
    if (fromAccount.id === toAccount.id) {
      setError(
        isAr
          ? "يجب أن يكون حساب المصدر والوجهة مختلفين"
          : "From and To accounts must be different."
      );
      return;
    }
    if (parsedAmount <= 0) {
      setError(
        isAr
          ? "يجب أن يكون المبلغ أكبر من 0"
          : "Transfer amount must be greater than 0."
      );
      return;
    }

    setSubmitting(true);
    try {
      const fromLabel = `${fromAccount.code} ${fromAccount.name}`;
      const toLabel = `${toAccount.code} ${toAccount.name}`;
      const attachmentNames =
        attachments.length > 0
          ? ` | Attachments: ${attachments.map((a) => a.name).join(", ")}`
          : "";
      const desc = notes.trim()
        ? `Contra: ${fromLabel} → ${toLabel} — ${notes.trim()}`
        : `Contra Transfer: ${fromLabel} → ${toLabel}`;

      const res = await fetch("/api/accounting/journal-entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate: transferDate ? transferDate.slice(0, 10) : undefined,
          currency: companyCurrency,
          sourceType: "TREASURY_TRANSFER",
          description: desc,
          status: "POSTED",
          notes: `${notes.trim()}${attachmentNames}`.trim() || null,
          lines: [
            {
              accountId: toAccount.id,
              description: `Contra In from ${fromLabel}`,
              debit: parsedAmount,
              credit: 0,
            },
            {
              accountId: fromAccount.id,
              description: `Contra Out to ${toLabel}`,
              debit: 0,
              credit: parsedAmount,
            },
          ],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || (isAr ? "فشل التحويل" : "Contra transfer failed."));
        return;
      }

      setSavedContra({
        id: data.entry.id,
        entryNumber: data.entry.entryNumber,
        fromAccountId: fromAccount.id,
        toAccountId: toAccount.id,
        fromLabel,
        toLabel,
        amount: parsedAmount,
        currency: companyCurrency,
      });
      setAmount("");
      setNotes("");
      setAttachments([]);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "سند قيد مقابل / تحويل (Contra)" : "Contra Voucher"}
          </h1>
          <p className="text-xs text-slate-500">
            {isAr
              ? "تحويل بين حسابات النقدية والبنوك من دليل الحسابات."
              : "Transfer between Cash and Bank accounts from Chart of Accounts."}
          </p>
        </div>
      </div>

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

      {savedContra && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div className="space-y-1 text-sm">
                <p className="font-bold">
                  {isAr
                    ? `تم تسجيل سند التحويل ${savedContra.entryNumber} بنجاح`
                    : `Contra Voucher ${savedContra.entryNumber} recorded`}
                </p>
                <p className="text-xs text-emerald-900">
                  <span className="font-mono font-semibold">
                    {savedContra.currency} {savedContra.amount.toFixed(2)}
                  </span>{" "}
                  · Dr{" "}
                  <span className="font-medium">{savedContra.toLabel}</span> →
                  Cr{" "}
                  <span className="font-medium">{savedContra.fromLabel}</span>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/accounting/ledger?accountId=${savedContra.fromAccountId}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>{isAr ? "كشف الحساب (من)" : "Statement (From)"}</span>
              </Link>
              <Link
                href={`/accounting/journal-entries/${savedContra.id}/edit`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>{isAr ? "عرض القيد" : "View Voucher"}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setSavedContra(null);
                  setToId("");
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{isAr ? "تحويل جديد" : "New Contra"}</span>
              </button>
            </div>
          </div>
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
                {isAr ? "الحساب (نقدية / بنك)" : "Cash / Bank Account"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <SearchableSelect
                value={fromId}
                onChange={(val) => setFromId(val)}
                placeholder={
                  isAr ? "اختر حساب النقدية أو البنك" : "Choose Cash or Bank Account"
                }
                options={contraAccounts.map((acc) => ({
                  value: acc.id,
                  label: formatAccountOption(acc),
                  keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""} ${acc.kind}`,
                }))}
                className="rounded-xs py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-600">
                {isAr ? "المبلغ" : "Amount"}{" "}
                <span className="text-rose-500">*</span>
                <span className="ms-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                  {companyCurrency}
                </span>
              </label>
              <AmountInput
                required
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-end text-sm text-slate-800 outline-none focus:border-[#2b58c8]"
              />
            </div>
          </div>
        </div>

        {/* To Card */}
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs">
          <h2 className="mb-4 text-base font-semibold text-slate-800">
            {isAr ? "إلى:" : "To:"}
          </h2>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-600">
              {fromAccount?.kind === "BANK"
                ? isAr
                  ? "حساب النقدية"
                  : "Cash Account"
                : fromAccount?.kind === "CASH"
                  ? isAr
                    ? "حساب البنك"
                    : "Bank Account"
                  : isAr
                    ? "الحساب (نقدية / بنك)"
                    : "Cash / Bank Account"}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={toId}
              onChange={(val) => setToId(val)}
              placeholder={
                fromAccount?.kind === "BANK"
                  ? isAr
                    ? "اختر حساب النقدية"
                    : "Choose Cash Account"
                  : fromAccount?.kind === "CASH"
                    ? isAr
                      ? "اختر حساب البنك"
                      : "Choose Bank Account"
                    : isAr
                      ? "اختر الحساب"
                      : "Choose Account"
              }
              options={availableToAccounts.map((acc) => ({
                value: acc.id,
                label: formatAccountOption(acc),
                keywords: `${acc.code} ${acc.name} ${acc.nameAr ?? ""} ${acc.kind}`,
              }))}
              className="rounded-xs py-2 text-sm"
            />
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
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xs border border-slate-200 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60 cursor-pointer"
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

        {fromAccount && toAccount && (
          <div className="text-xs text-slate-500">
            <span className="font-semibold text-slate-700">
              {isAr ? "القيد:" : "Posting:"}
            </span>{" "}
            Dr {toAccount.code} {toAccount.name} → Cr {fromAccount.code}{" "}
            {fromAccount.name}
          </div>
        )}
      </div>
    </form>
  );
}
