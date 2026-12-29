"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Trash2, Save, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { JournalEntryConfig } from "@/lib/accounting";
import { InvoiceCustomFieldsInputs } from "@/components/InvoiceCustomFieldsInputs";
import type { InvoiceCustomFieldConfig } from "@/lib/custom-fields";

interface AccountOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface CostCenterOption {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface DraftLine {
  key: string;
  accountId: string;
  costCenterId: string;
  description: string;
  debit: string;
  credit: string;
}

interface LoadedJournalLine {
  id: string;
  accountId: string;
  costCenterId: string | null;
  description: string | null;
  debit: string | number;
  credit: string | number;
}

interface LoadedJournalEntry {
  id: string;
  entryNumber: string;
  entryDate: string;
  currency: string;
  exchangeRate: string | number;
  referenceNo: string | null;
  sourceType: string;
  description: string | null;
  status: string;
  notes: string | null;
  customFields?: Record<string, unknown> | null;
  lines: LoadedJournalLine[];
}

export function JournalEntryForm({ entryId }: { entryId?: string }) {
  const isEdit = Boolean(entryId);
  const router = useRouter();
  const { locale, t } = useLanguage();
  const { workspace, activeCurrencies } = useWorkspace();
  const isAr = locale === "ar";

  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterOption[]>([]);
  const [config, setConfig] = useState<JournalEntryConfig | null>(null);
  const [customFieldsTitle, setCustomFieldsTitle] = useState("Journal Entry More Information");
  const [customFieldsTitleAr, setCustomFieldsTitleAr] = useState<string | null>(null);
  const [customFieldDefs, setCustomFieldDefs] = useState<InvoiceCustomFieldConfig[]>([]);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, unknown>>({});

  const [entryNumber, setEntryNumber] = useState("");
  const [entryDate, setEntryDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [exchangeRate, setExchangeRate] = useState("1");
  const [referenceNo, setReferenceNo] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [sourceType, setSourceType] = useState("MANUAL");
  const [status, setStatus] = useState<"POSTED" | "DRAFT" | "REVERSED">("POSTED");
  const [lines, setLines] = useState<DraftLine[]>([
    { key: "l-1", accountId: "", costCenterId: "", description: "", debit: "0", credit: "0" },
    { key: "l-2", accountId: "", costCenterId: "", description: "", debit: "0", credit: "0" },
  ]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [metaRes, entryRes] = await Promise.all([
        fetch("/api/accounting/journal-entries", { cache: "no-store" }),
        entryId
          ? fetch(`/api/accounting/journal-entries/${entryId}`, {
              cache: "no-store",
            })
          : Promise.resolve(null),
      ]);

      const json = await metaRes.json();
      setAccounts(Array.isArray(json.accounts) ? json.accounts : []);
      setCostCenters(Array.isArray(json.costCenters) ? json.costCenters : []);
      if (json.journalConfig) {
        setConfig(json.journalConfig);
        if (!entryId) {
          setStatus(json.journalConfig.defaultStatus || "POSTED");
        }
      }
      if (json.customFieldsConfig) {
        setCustomFieldsTitle(
          json.customFieldsConfig.title || "Journal Entry More Information"
        );
        setCustomFieldsTitleAr(json.customFieldsConfig.titleAr ?? null);
        setCustomFieldDefs(
          Array.isArray(json.customFieldsConfig.fields)
            ? json.customFieldsConfig.fields
            : []
        );
      }
      if (!entryId && json.nextEntryNumber) {
        setEntryNumber(json.nextEntryNumber);
      }

      if (entryRes) {
        const entryJson = await entryRes.json();
        if (!entryRes.ok || !entryJson.entry) {
          setError(entryJson.error || "Journal entry not found.");
          return;
        }
        const entry = entryJson.entry as LoadedJournalEntry;
        setEntryNumber(entry.entryNumber || "");
        setEntryDate(
          entry.entryDate
            ? new Date(entry.entryDate).toISOString().slice(0, 10)
            : new Date().toISOString().slice(0, 10)
        );
        setCurrency(entry.currency || workspace.defaultCurrency || "SAR");
        setExchangeRate(String(Number(entry.exchangeRate) || 1));
        setReferenceNo(entry.referenceNo || "");
        setDescription(entry.description || "");
        setNotes(entry.notes || "");
        setSourceType(entry.sourceType || "MANUAL");
        setStatus(
          entry.status === "DRAFT" || entry.status === "REVERSED"
            ? entry.status
            : "POSTED"
        );
        if (entry.customFields && typeof entry.customFields === "object") {
          setCustomFieldValues(entry.customFields);
        }
        if (Array.isArray(entry.lines) && entry.lines.length > 0) {
          const mappedLines: DraftLine[] = entry.lines.map((l, idx) => ({
            key: l.id || `line-${idx}-${Date.now()}`,
            accountId: l.accountId || "",
            costCenterId: l.costCenterId || "",
            description: l.description || "",
            debit: String(Number(l.debit) || 0),
            credit: String(Number(l.credit) || 0),
          }));
          while (mappedLines.length < 2) {
            mappedLines.push({
              key: `pad-${mappedLines.length}-${Date.now()}`,
              accountId: "",
              costCenterId: "",
              description: "",
              debit: "0",
              credit: "0",
            });
          }
          setLines(mappedLines);
        }
      }
    } catch {
      setError("Failed to load journal entry.");
    } finally {
      setLoading(false);
    }
  }, [entryId, workspace.defaultCurrency]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totals = useMemo(() => {
    const totalDebit = lines.reduce(
      (sum, l) => sum + (Number(l.debit) || 0),
      0
    );
    const totalCredit = lines.reduce(
      (sum, l) => sum + (Number(l.credit) || 0),
      0
    );
    return {
      totalDebit,
      totalCredit,
      diff: Math.abs(totalDebit - totalCredit),
    };
  }, [lines]);

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: `l-${Date.now()}-${prev.length}`,
        accountId: "",
        costCenterId: "",
        description: "",
        debit: "0",
        credit: "0",
      },
    ]);
  };

  const updateLine = (key: string, field: keyof DraftLine, value: string) => {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, [field]: value } : line))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const endpoint = entryId
        ? `/api/accounting/journal-entries/${entryId}`
        : "/api/accounting/journal-entries";
      const method = entryId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryNumber: entryNumber.trim() || null,
          entryDate,
          currency,
          exchangeRate: Number(exchangeRate) || 1,
          referenceNo: referenceNo.trim() || null,
          description: description.trim() || null,
          notes: notes.trim() || null,
          status,
          customFields: customFieldValues,
          lines: lines.map((l) => ({
            accountId: l.accountId,
            costCenterId: l.costCenterId || null,
            description: l.description.trim() || null,
            debit: Number(l.debit) || 0,
            credit: Number(l.credit) || 0,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save journal entry.");
        return;
      }
      router.push("/accounting/journal-entries");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        <span>{t.common.loading}</span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/accounting/journal-entries"
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{isAr ? "العودة إلى القيود اليومية" : "Back to Journal Entries"}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {isEdit
                ? isAr
                  ? "تعديل قيد يومية"
                  : "Edit Journal Entry"
                : isAr
                  ? "إضافة قيد يومية"
                  : "Add Journal Entry"}
            </h1>
            {isEdit && sourceType && sourceType !== "MANUAL" && (
              <span className="rounded bg-blue-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#2b58c8]">
                {sourceType}
              </span>
            )}
          </div>
        </div>

        <button
          type="submit"
          disabled={saving || config?.enabled === false}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          <span>
            {saving
              ? t.common.saving
              : isEdit
                ? isAr
                  ? "حفظ التعديلات"
                  : "Save Changes"
                : t.common.save}
          </span>
        </button>
      </div>

      {config?.enabled === false && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {isAr
            ? "وحدة القيود اليومية معطّلة من إعدادات المحاسبة."
            : "Journal Entries module is currently disabled in Accounting Settings."}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "رقم القيد" : "Entry Number"}
            </label>
            <input
              type="text"
              value={entryNumber}
              onChange={(e) => setEntryNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "التاريخ" : "Entry Date"}
            </label>
            <input
              type="date"
              value={entryDate}
              onChange={(e) => setEntryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "العملة" : "Currency"}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {activeCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code}
                </option>
              ))}
            </select>
          </div>

          {config?.showCurrencyConversionRate !== false && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "سعر تحويل العملة" : "Currency Conversion Rate"}
              </label>
              <input
                type="number"
                step="0.0001"
                min="0.0001"
                value={exchangeRate}
                onChange={(e) => setExchangeRate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "المرجع" : "Reference #"}
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "الحالة" : "Status"}
            </label>
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "POSTED" | "DRAFT" | "REVERSED")
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="POSTED">{isAr ? "مرحل" : "Posted"}</option>
              <option value="DRAFT">{isAr ? "مسودة" : "Draft"}</option>
              {isEdit && (
                <option value="REVERSED">{isAr ? "معكوس" : "Reversed"}</option>
              )}
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {isAr ? "البيان" : "Description"}
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isAr ? "شرح مختصر للقيد..." : "Journal entry description..."}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {isEdit && (
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "ملاحظات" : "Notes"}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={isAr ? "ملاحظات إضافية (اختياري)..." : "Optional internal notes..."}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">
            {isAr ? "بنود القيد" : "Journal Lines"}
          </h2>
          <button
            type="button"
            onClick={addLine}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة سطر" : "Add Line"}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                <th className="px-3 py-2 text-start">{isAr ? "الحساب" : "Account"}</th>
                <th className="px-3 py-2 text-start">{isAr ? "مركز التكلفة" : "Cost Center"}</th>
                <th className="px-3 py-2 text-start">{isAr ? "الوصف" : "Notes"}</th>
                <th className="px-3 py-2 text-end">{isAr ? "مدين" : "Debit"}</th>
                <th className="px-3 py-2 text-end">{isAr ? "دائن" : "Credit"}</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((line) => (
                <tr key={line.key}>
                  <td className="p-2">
                    <select
                      value={line.accountId}
                      onChange={(e) =>
                        updateLine(line.key, "accountId", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="">{isAr ? "اختر الحساب..." : "Select account..."}</option>
                      {accounts.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.code} — {isAr && a.nameAr ? a.nameAr : a.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <select
                      value={line.costCenterId}
                      onChange={(e) =>
                        updateLine(line.key, "costCenterId", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="">{isAr ? "بدون" : "None"}</option>
                      {costCenters.map((cc) => (
                        <option key={cc.id} value={cc.id}>
                          {cc.code} — {isAr && cc.nameAr ? cc.nameAr : cc.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2">
                    <input
                      type="text"
                      value={line.description}
                      onChange={(e) =>
                        updateLine(line.key, "description", e.target.value)
                      }
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.debit}
                      onChange={(e) => updateLine(line.key, "debit", e.target.value)}
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-2 text-end font-mono text-xs"
                    />
                  </td>
                  <td className="p-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={line.credit}
                      onChange={(e) => updateLine(line.key, "credit", e.target.value)}
                      className="w-28 rounded-lg border border-slate-300 px-2.5 py-2 text-end font-mono text-xs"
                    />
                  </td>
                  <td className="p-2 text-end">
                    {lines.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setLines((prev) => prev.filter((x) => x.key !== line.key))
                        }
                        className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-900">
                <td colSpan={3} className="px-3 py-2.5 text-end text-xs">
                  {totals.diff > 0.01 ? (
                    <span className="text-rose-600">
                      {isAr ? "غير متوازن (الفرق:" : "Out of balance (Diff:"}{" "}
                      {totals.diff.toFixed(2)})
                    </span>
                  ) : (
                    <span className="text-emerald-700">
                      {isAr ? "القيد متوازن" : "Balanced"}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-end font-mono text-sm">
                  {totals.totalDebit.toFixed(2)}
                </td>
                <td className="px-3 py-2.5 text-end font-mono text-sm">
                  {totals.totalCredit.toFixed(2)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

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
    </form>
  );
}
