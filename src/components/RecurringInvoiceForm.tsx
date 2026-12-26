"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Save, ArrowLeft, UserPlus, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  ClientForm,
  type ClientRecord,
  type ClientTypeValue,
} from "./ClientForm";
import type { RecurringFrequencyType } from "./RecurringInvoicesList";
import {
  calculateInvoiceTotals,
  type DiscountType,
  type InvoiceItemInput,
} from "@/lib/calculations";
import { formatCurrency, toDateInputValue } from "@/lib/format";

interface LineRow {
  key: string;
  description: string;
  descriptionAr: string;
  quantity: string;
  unitPrice: string;
  discount: string;
  taxRate: string;
}

function createEmptyLine(defaultTaxRate: string): LineRow {
  return {
    key: Math.random().toString(36).slice(2, 10),
    description: "",
    descriptionAr: "",
    quantity: "1",
    unitPrice: "0",
    discount: "0",
    taxRate: defaultTaxRate,
  };
}

export function RecurringInvoiceForm() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled, taxLabel } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loadingClients, setLoadingClients] = useState(true);
  const [showQuickClient, setShowQuickClient] = useState(false);

  const today = useMemo(() => new Date(), []);
  const workspaceTaxStr = String(Number(workspace.defaultTaxRate ?? 15));

  const [subscriptionName, setSubscriptionName] = useState("");
  const [clientId, setClientId] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequencyType>("MONTHLY");
  const [startDate, setStartDate] = useState(toDateInputValue(today));
  const [nextRunDate, setNextRunDate] = useState(toDateInputValue(today));
  const [endDate, setEndDate] = useState("");
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [defaultTaxRate, setDefaultTaxRate] = useState(workspaceTaxStr);
  const [discountType, setDiscountType] = useState<DiscountType>("FIXED");
  const [discountValue, setDiscountValue] = useState("0");
  const [notes, setNotes] = useState(workspace.defaultInvoiceNotes ?? "");
  const [terms, setTerms] = useState(workspace.defaultInvoiceTerms ?? "");

  const [rows, setRows] = useState<LineRow[]>(() => [
    createEmptyLine(workspaceTaxStr),
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchClients = useCallback(async () => {
    setLoadingClients(true);
    try {
      if (!isOnline || !dbConnected) {
        setClients(await offlineDb.getClients<ClientRecord>());
        return;
      }

      const res = await fetch("/api/clients");
      const data = await res.json();
      if (res.ok && Array.isArray(data.clients)) {
        setClients(data.clients);
        await offlineDb.setClients(data.clients);
      } else {
        setClients(await offlineDb.getClients<ClientRecord>());
      }
    } catch {
      setClients(await offlineDb.getClients<ClientRecord>());
    } finally {
      setLoadingClients(false);
    }
  }, [isOnline, dbConnected]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  const filteredClients = useMemo(
    () =>
      clientTypeFilter
        ? clients.filter((c) => c.type === clientTypeFilter)
        : clients,
    [clients, clientTypeFilter]
  );

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    const found = clients.find((c) => c.id === nextId);
    if (found?.currency) setCurrency(found.currency);
  };

  const handleDefaultTaxChange = (nextRate: string) => {
    const prevRate = defaultTaxRate;
    setDefaultTaxRate(nextRate);
    setRows((prev) =>
      prev.map((row) =>
        row.taxRate === prevRate ? { ...row, taxRate: nextRate } : row
      )
    );
  };

  const updateRow = (key: string, field: keyof LineRow, value: string) => {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
  };

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyLine(defaultTaxRate)]);
  };

  const removeRow = (key: string) => {
    setRows((prev) =>
      prev.length > 1 ? prev.filter((r) => r.key !== key) : prev
    );
  };

  const parsedItems: InvoiceItemInput[] = useMemo(
    () =>
      rows.map((r) => ({
        description: r.description,
        descriptionAr: r.descriptionAr,
        quantity: Number(r.quantity) || 0,
        unitPrice: Number(r.unitPrice) || 0,
        discount: Number(r.discount) || 0,
        taxRate: Number(r.taxRate) || 0,
      })),
    [rows]
  );

  const totals = useMemo(
    () =>
      calculateInvoiceTotals(
        parsedItems,
        discountType,
        Number(discountValue) || 0
      ),
    [parsedItems, discountType, discountValue]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!subscriptionName.trim()) {
      setError(`${t.recurringInvoices.subscriptionName} (${t.common.required})`);
      return;
    }

    if (!clientId) {
      setError(t.invoices.selectClient);
      return;
    }

    const validItems = parsedItems.filter(
      (i) => i.description.trim().length > 0 && i.quantity > 0
    );
    if (validItems.length === 0) {
      setError(
        locale === "ar"
          ? "أضف بنداً واحداً على الأقل بوصف وكمية أكبر من صفر."
          : "Add at least one line item with a description and quantity > 0."
      );
      return;
    }

    const clientMutationId = makeMutationId();
    const payload = {
      clientMutationId,
      subscriptionName: subscriptionName.trim(),
      clientId,
      frequency,
      status: "ACTIVE",
      startDate,
      nextRunDate,
      endDate: endDate || null,
      currency,
      taxRate: Number(defaultTaxRate) || 0,
      discountType,
      discountValue: Number(discountValue) || 0,
      notes: notes.trim() || null,
      terms: terms.trim() || null,
      items: validItems,
    };

    const saveOfflineFallback = async () => {
      const tempId = `temp_rec_${Date.now()}`;
      const selected = clients.find((c) => c.id === clientId);
      const offlineNumber = `OFF-REC-${String(Date.now()).slice(-5)}`;
      const offlineRecord = {
        id: tempId,
        recurringNumber: offlineNumber,
        subscriptionName: payload.subscriptionName,
        frequency,
        status: "ACTIVE" as const,
        startDate: new Date(startDate).toISOString(),
        nextRunDate: new Date(nextRunDate).toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : null,
        currency,
        taxRate: Number(defaultTaxRate) || 0,
        discountType,
        discountValue: Number(discountValue) || 0,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        notes: payload.notes,
        terms: payload.terms,
        client: selected ?? {
          id: clientId,
          clientCode: "OFFLINE",
          type: "BUSINESS",
          name: "Offline Client",
          nameAr: null,
          nationalId: null,
          vatNumber: null,
          crNumber: null,
          address: null,
          city: null,
          country: "SA",
          email: null,
          phone: null,
        },
        items: totals.items.map((item, idx) => ({
          id: `temp_rec_item_${idx}_${Date.now()}`,
          description: item.description,
          descriptionAr: item.descriptionAr ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          lineTotal: item.lineTotal,
        })),
      };

      await offlineDb.putRecurringInvoice(offlineRecord);
      await enqueueMutation({
        clientMutationId,
        type: "CREATE_RECURRING_INVOICE",
        endpoint: "/api/recurring-invoices",
        method: "POST",
        tempId,
        payload,
        label: `${t.recurringInvoices.newRecurring}: ${payload.subscriptionName}`,
      });

      router.push(`/sales/recurring-invoices/${tempId}`);
      router.refresh();
    };

    setSubmitting(true);
    try {
      if (!isOnline || !dbConnected || clientId.startsWith("temp_")) {
        await saveOfflineFallback();
        return;
      }

      const res = await fetch("/api/recurring-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          await saveOfflineFallback();
          return;
        }
        setError(data.error || "Failed to create recurring invoice.");
        return;
      }

      await offlineDb.putRecurringInvoice(data.recurringInvoice);
      router.push(`/sales/recurring-invoices/${data.recurringInvoice.id}`);
      router.refresh();
    } catch {
      await saveOfflineFallback();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.recurringInvoices.createTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.recurringInvoices.createSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/sales/recurring-invoices")}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
          <span>{t.common.back}</span>
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              {t.recurringInvoices.subscriptionName}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={subscriptionName}
              onChange={(e) => setSubscriptionName(e.target.value)}
              placeholder={t.recurringInvoices.subscriptionPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-700">
                {t.invoices.client} <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-sm font-semibold">
                  {(["", "INDIVIDUAL", "BUSINESS"] as const).map((tp) => (
                    <button
                      key={tp || "ALL"}
                      type="button"
                      onClick={() => setClientTypeFilter(tp)}
                      className={`rounded-md px-3 py-1 transition ${
                        clientTypeFilter === tp
                          ? "bg-slate-900 text-white"
                          : "text-slate-700 hover:text-slate-900"
                      }`}
                    >
                      {tp === ""
                        ? t.common.all
                        : tp === "INDIVIDUAL"
                          ? t.clients.individual
                          : t.clients.business}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickClient(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>{t.invoices.quickAddClient}</span>
                </button>
              </div>
            </div>
            <select
              value={clientId}
              onChange={(e) => handleClientChange(e.target.value)}
              disabled={loadingClients}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">{t.invoices.selectClient}</option>
              {filteredClients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.clientCode} —{" "}
                  {locale === "ar" && c.nameAr ? c.nameAr : c.name} (
                  {c.type === "INDIVIDUAL"
                    ? t.clients.individual
                    : t.clients.business}
                  )
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.recurringInvoices.frequency}
            </label>
            <select
              value={frequency}
              onChange={(e) =>
                setFrequency(e.target.value as RecurringFrequencyType)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="WEEKLY">
                {t.recurringInvoices.frequencies.WEEKLY}
              </option>
              <option value="MONTHLY">
                {t.recurringInvoices.frequencies.MONTHLY}
              </option>
              <option value="QUARTERLY">
                {t.recurringInvoices.frequencies.QUARTERLY}
              </option>
              <option value="YEARLY">
                {t.recurringInvoices.frequencies.YEARLY}
              </option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.recurringInvoices.startDate}
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.recurringInvoices.nextRunDate}
            </label>
            <input
              type="date"
              value={nextRunDate}
              onChange={(e) => setNextRunDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.recurringInvoices.endDate}
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.currency}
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

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.defaultVat}
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step="0.01"
              value={defaultTaxRate}
              onChange={(e) => handleDefaultTaxChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            {t.invoices.lineItems}
          </h2>
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Plus className="h-4 w-4" />
            <span>{t.invoices.addLineItem}</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-base">
            <thead>
              <tr className="border-b border-slate-200 text-sm font-semibold uppercase tracking-wider text-slate-600">
                <th className="pb-2.5 pe-2 text-start">
                  {arabicEnabled ? t.invoices.descriptionEn : "Description"}
                </th>
                {arabicEnabled && (
                  <th className="pb-2.5 px-2 text-start">
                    {t.invoices.descriptionAr}
                  </th>
                )}
                <th className="w-24 pb-2.5 px-2 text-end">{t.invoices.qty}</th>
                <th className="w-32 pb-2.5 px-2 text-end">
                  {t.invoices.unitPrice}
                </th>
                <th className="w-28 pb-2.5 px-2 text-end">
                  {t.invoices.discount}
                </th>
                <th className="w-24 pb-2.5 px-2 text-end">
                  {taxLabel === "VAT" ? t.invoices.vatPct : `${taxLabel} %`}
                </th>
                <th className="w-36 pb-2.5 px-2 text-end">
                  {t.invoices.lineTotal}
                </th>
                <th className="w-10 pb-2.5 ps-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row, idx) => {
                const calculated = totals.items[idx];
                return (
                  <tr key={row.key}>
                    <td className="py-2.5 pe-2">
                      <input
                        type="text"
                        value={row.description}
                        onChange={(e) =>
                          updateRow(row.key, "description", e.target.value)
                        }
                        placeholder="Subscription item"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                      />
                    </td>
                    {arabicEnabled && (
                      <td className="py-2.5 px-2">
                        <input
                          type="text"
                          dir="rtl"
                          value={row.descriptionAr}
                          onChange={(e) =>
                            updateRow(row.key, "descriptionAr", e.target.value)
                          }
                          placeholder="الوصف بالعربي"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                        />
                      </td>
                    )}
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.key, "quantity", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateRow(row.key, "unitPrice", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.discount}
                        onChange={(e) =>
                          updateRow(row.key, "discount", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step="0.01"
                        value={row.taxRate}
                        onChange={(e) =>
                          updateRow(row.key, "taxRate", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm"
                      />
                    </td>
                    <td className="whitespace-nowrap py-2.5 px-2 text-end font-semibold text-slate-800">
                      {formatCurrency(
                        calculated?.lineTotal ?? 0,
                        currency,
                        locale
                      )}
                    </td>
                    <td className="py-2.5 ps-2 text-end">
                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={rows.length === 1}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Notes + Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.notes}
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.terms}
            </label>
            <textarea
              rows={2}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between text-slate-600">
              <span>{t.invoices.subtotal}</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(totals.subtotal, currency, locale)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-slate-600">
              <span>{t.invoices.invoiceDiscount}</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as DiscountType)
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-medium"
                >
                  <option value="FIXED">{t.invoices.fixed}</option>
                  <option value="PERCENT">{t.invoices.percent}</option>
                </select>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-24 rounded-md border border-slate-200 px-2 py-1 text-end text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-slate-600">
              <span>{taxLabel === "VAT" ? t.invoices.vatTotal : `${taxLabel} Total`}</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(totals.taxAmount, currency, locale)}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>{t.invoices.grandTotal}</span>
              <span className="text-emerald-700">
                {formatCurrency(totals.total, currency, locale)}
              </span>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {submitting
                  ? t.common.saving
                  : t.recurringInvoices.saveSchedule}
              </span>
            </button>
          </div>
        </div>
      </div>

      {showQuickClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-slate-50 p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {t.clients.quickAddTitle}
              </h3>
              <button
                type="button"
                onClick={() => setShowQuickClient(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <ClientForm
              compact
              onCancel={() => setShowQuickClient(false)}
              onSuccess={(newClient) => {
                setClients((prev) => [newClient, ...prev]);
                setClientId(newClient.id);
                setCurrency(newClient.currency);
                setShowQuickClient(false);
              }}
            />
          </div>
        </div>
      )}
    </form>
  );
}
