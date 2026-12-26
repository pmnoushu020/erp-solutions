"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Trash2,
  Save,
  Send,
  ArrowLeft,
  UserPlus,
  X,
  CloudUpload,
  Paperclip,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  ClientForm,
  type ClientRecord,
  type ClientTypeValue,
} from "./ClientForm";
import {
  calculateInvoiceTotals,
  type DiscountType,
  type InvoiceItemInput,
} from "@/lib/calculations";
import { formatCurrency, toDateInputValue } from "@/lib/format";

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  currency: string;
  taxRate?: string | number;
  client: {
    id: string;
  };
}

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

export function CreditNoteForm() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled, taxLabel } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loadingData, setLoadingData] = useState(true);
  const [showQuickClient, setShowQuickClient] = useState(false);

  const today = useMemo(() => new Date(), []);
  const workspaceTaxStr = String(Number(workspace.defaultTaxRate ?? 15));

  const [clientId, setClientId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [issueDate, setIssueDate] = useState(toDateInputValue(today));
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [defaultTaxRate, setDefaultTaxRate] = useState(workspaceTaxStr);
  const [discountType, setDiscountType] = useState<DiscountType>("FIXED");
  const [discountValue, setDiscountValue] = useState("0");
  const [shippingFee, setShippingFee] = useState("0");
  const [adjustmentLabel, setAdjustmentLabel] = useState("");
  const [adjustmentAmount, setAdjustmentAmount] = useState("0");
  const [depositAmount, setDepositAmount] = useState("0");
  const [attachments, setAttachments] = useState<Array<{ name: string; url: string; size: number; type: string }>>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [optionTab, setOptionTab] = useState<"DISCOUNT" | "DEPOSIT" | "SHIPPING" | "ATTACHMENTS">("DISCOUNT");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [rows, setRows] = useState<LineRow[]>(() => [
    createEmptyLine(workspaceTaxStr),
  ]);
  const [submitting, setSubmitting] = useState<"DRAFT" | "ISSUED" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoadingData(true);
    try {
      if (!isOnline || !dbConnected) {
        const [cachedCli, cachedInv] = await Promise.all([
          offlineDb.getClients<ClientRecord>(),
          offlineDb.getInvoices<InvoiceOption>(),
        ]);
        setClients(cachedCli);
        setInvoices(cachedInv);
        return;
      }

      const [cliRes, invRes] = await Promise.all([
        fetch("/api/clients"),
        fetch("/api/invoices"),
      ]);
      const cliData = await cliRes.json().catch(() => ({}));
      const invData = await invRes.json().catch(() => ({}));

      if (cliRes.ok && Array.isArray(cliData.clients)) {
        setClients(cliData.clients);
        await offlineDb.setClients(cliData.clients);
      } else {
        setClients(await offlineDb.getClients<ClientRecord>());
      }

      if (invRes.ok && Array.isArray(invData.invoices)) {
        setInvoices(invData.invoices);
        await offlineDb.setInvoices(invData.invoices);
      } else {
        setInvoices(await offlineDb.getInvoices<InvoiceOption>());
      }
    } catch {
      const [cachedCli, cachedInv] = await Promise.all([
        offlineDb.getClients<ClientRecord>(),
        offlineDb.getInvoices<InvoiceOption>(),
      ]);
      setClients(cachedCli);
      setInvoices(cachedInv);
    } finally {
      setLoadingData(false);
    }
  }, [isOnline, dbConnected]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const filteredClients = useMemo(
    () =>
      clientTypeFilter
        ? clients.filter((c) => c.type === clientTypeFilter)
        : clients,
    [clients, clientTypeFilter]
  );

  const clientInvoices = useMemo(
    () => (clientId ? invoices.filter((inv) => inv.client.id === clientId) : invoices),
    [invoices, clientId]
  );

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) ?? null,
    [clients, clientId]
  );

  const applyClientDefaults = (client: ClientRecord) => {
    setClientId(client.id);
    setInvoiceId("");
    if (client.currency) {
      setCurrency(client.currency);
    }
  };

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    setInvoiceId("");
    const found = clients.find((c) => c.id === nextId);
    if (found) applyClientDefaults(found);
  };

  const handleInvoiceChange = async (nextInvId: string) => {
    setInvoiceId(nextInvId);
    if (!nextInvId) return;
    const found = invoices.find((i) => i.id === nextInvId);
    if (found) {
      if (!clientId) setClientId(found.client.id);
      if (found.currency) setCurrency(found.currency);
    }
    if (isOnline && dbConnected && !nextInvId.startsWith("temp_")) {
      try {
        const res = await fetch(`/api/invoices/${nextInvId}`);
        const data = await res.json();
        if (res.ok && data.invoice && Array.isArray(data.invoice.items)) {
          const invTax = String(Number(data.invoice.taxRate ?? defaultTaxRate));
          setDefaultTaxRate(invTax);
          setRows(
            data.invoice.items.map((item: Record<string, unknown>) => ({
              key: Math.random().toString(36).slice(2, 10),
              description: String(item.description ?? ""),
              descriptionAr: String(item.descriptionAr ?? ""),
              quantity: String(item.quantity ?? "1"),
              unitPrice: String(item.unitPrice ?? "0"),
              discount: String(item.discount ?? "0"),
              taxRate: String(item.taxRate ?? invTax),
            }))
          );
        }
      } catch {
        // Ignore auto-fill error
      }
    }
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

  const handleSubmit = async (targetStatus: "DRAFT" | "ISSUED") => {
    setError(null);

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
      clientId,
      invoiceId: invoiceId || null,
      status: targetStatus,
      issueDate,
      currency,
      taxRate: Number(defaultTaxRate) || 0,
      discountType,
      discountValue: Number(discountValue) || 0,
      shippingFee: Number(shippingFee) || 0,
      adjustmentLabel: adjustmentLabel.trim() || null,
      adjustmentAmount: Number(adjustmentAmount) || 0,
      depositAmount: Number(depositAmount) || 0,
      attachments,
      reason: reason.trim() || null,
      notes: notes.trim() || null,
      items: validItems,
    };

    const saveOfflineFallback = async () => {
      const tempId = `temp_cn_${Date.now()}`;
      const selected = clients.find((c) => c.id === clientId);
      const linkedInv = invoices.find((i) => i.id === invoiceId) ?? null;
      const offlineCnNum = `OFF-CN-${String(Date.now()).slice(-5)}`;
      const offlineCreditNote = {
        id: tempId,
        creditNoteNumber: offlineCnNum,
        status: targetStatus,
        issueDate: new Date(issueDate).toISOString(),
        currency,
        taxRate: Number(defaultTaxRate) || 0,
        discountType,
        discountValue: Number(discountValue) || 0,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        reason: payload.reason,
        notes: payload.notes,
        invoice: linkedInv
          ? { id: linkedInv.id, invoiceNumber: linkedInv.invoiceNumber }
          : null,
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
          postalCode: null,
          email: null,
          phone: null,
        },
        items: totals.items.map((item, idx) => ({
          id: `temp_cn_item_${idx}_${Date.now()}`,
          description: item.description,
          descriptionAr: item.descriptionAr ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discount: item.discount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          lineTotal: item.lineTotal,
        })),
        _count: { items: totals.items.length },
      };

      await offlineDb.putCreditNote(offlineCreditNote);
      await enqueueMutation({
        clientMutationId,
        type: "CREATE_CREDIT_NOTE",
        endpoint: "/api/credit-notes",
        method: "POST",
        tempId,
        payload,
        label: `${t.creditNotes.newCreditNote}: ${offlineCnNum}`,
      });

      router.push(`/sales/credit-notes/${tempId}`);
      router.refresh();
    };

    setSubmitting(targetStatus);
    try {
      if (
        !isOnline ||
        !dbConnected ||
        clientId.startsWith("temp_") ||
        invoiceId.startsWith("temp_")
      ) {
        await saveOfflineFallback();
        return;
      }

      const res = await fetch("/api/credit-notes", {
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
        setError(data.error || "Failed to create credit note.");
        return;
      }

      await offlineDb.putCreditNote(data.creditNote);
      router.push(`/sales/credit-notes/${data.creditNote.id}`);
      router.refresh();
    } catch {
      await saveOfflineFallback();
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.creditNotes.createTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.creditNotes.createSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/sales/credit-notes")}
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
          <div className="sm:col-span-2">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-slate-700">
                {t.invoices.client} <span className="text-rose-500">*</span>
              </label>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-sm font-semibold">
                  {(["", "INDIVIDUAL", "BUSINESS"] as const).map((tp) => (
                    <button
                      key={tp || "ALL"}
                      type="button"
                      onClick={() => setClientTypeFilter(tp)}
                      className={`rounded-md px-3 py-1 transition ${
                        clientTypeFilter === tp
                          ? "bg-slate-900 text-white shadow-xs"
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
              disabled={loadingData}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
            {selectedClient && (
              <div className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-sm font-semibold ${
                    selectedClient.type === "INDIVIDUAL"
                      ? "bg-sky-100 text-sky-800"
                      : "bg-indigo-100 text-indigo-800"
                  }`}
                >
                  {selectedClient.type === "INDIVIDUAL"
                    ? t.clients.individual
                    : t.clients.business}
                </span>
                {selectedClient.type === "INDIVIDUAL" ? (
                  selectedClient.nationalId && (
                    <span className="font-mono">
                      ID: {selectedClient.nationalId}
                    </span>
                  )
                ) : (
                  <>
                    {selectedClient.vatNumber && (
                      <span className="font-mono">
                        VAT: {selectedClient.vatNumber}
                      </span>
                    )}
                    {selectedClient.crNumber && (
                      <span className="font-mono">
                        CR: {selectedClient.crNumber}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.creditNotes.linkedInvoice}
            </label>
            <select
              value={invoiceId}
              onChange={(e) => handleInvoiceChange(e.target.value)}
              disabled={loadingData}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              <option value="">{t.creditNotes.selectInvoice}</option>
              {clientInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} ({inv.currency})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.creditNotes.issueDate}
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.invoices.currency}
              </label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-6">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.creditNotes.reason}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t.creditNotes.reasonPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
                        placeholder="Returned item or credit adjustment"
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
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
                          placeholder="الوصف بالعربي (اختياري)"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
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
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm focus:border-emerald-500 focus:outline-none"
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
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm focus:border-emerald-500 focus:outline-none"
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
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm focus:border-emerald-500 focus:outline-none"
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
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end text-sm focus:border-emerald-500 focus:outline-none"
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
                        aria-label="Remove row"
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
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
              <span>{t.creditNotes.creditNoteDiscount}</span>
              <div className="flex items-center gap-1.5">
                <select
                  value={discountType}
                  onChange={(e) =>
                    setDiscountType(e.target.value as DiscountType)
                  }
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-sm font-medium text-slate-700"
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
                  className="w-24 rounded-md border border-slate-200 px-2 py-1 text-end text-sm text-slate-900"
                />
              </div>
            </div>

            {totals.discountAmount > 0 && (
              <div className="flex items-center justify-between text-sm text-rose-600">
                <span>{t.invoices.discount}</span>
                <span>
                  -{formatCurrency(totals.discountAmount, currency, locale)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-slate-600">
              <span>{taxLabel === "VAT" ? t.invoices.vatTotal : `${taxLabel} Total`}</span>
              <span className="font-medium text-slate-900">
                {formatCurrency(totals.taxAmount, currency, locale)}
              </span>
            </div>

            {Number(shippingFee) > 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>{locale === "ar" ? "الشحن" : "Shipping"}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(Number(shippingFee) || 0, currency, locale)}
                </span>
              </div>
            )}

            {Number(adjustmentAmount) !== 0 && (
              <div className="flex items-center justify-between text-slate-600">
                <span>{adjustmentLabel || (locale === "ar" ? "التسوية" : "Adjustment")}</span>
                <span className="font-medium text-slate-900">
                  {formatCurrency(Number(adjustmentAmount) || 0, currency, locale)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>{t.invoices.grandTotal}</span>
              <span className="text-emerald-700">
                {formatCurrency(
                  Math.max(
                    0,
                    totals.total + (Number(shippingFee) || 0) + (Number(adjustmentAmount) || 0)
                  ),
                  currency,
                  locale
                )}
              </span>
            </div>

            {Number(depositAmount) > 0 && (
              <>
                <div className="flex items-center justify-between text-emerald-700">
                  <span>{locale === "ar" ? "الدفعة المقدمة" : "Deposit"}</span>
                  <span className="font-medium">
                    -{formatCurrency(Number(depositAmount) || 0, currency, locale)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm font-bold text-blue-700">
                  <span>{locale === "ar" ? "الرصيد المستحق" : "Balance Due"}</span>
                  <span>
                    {formatCurrency(
                      Math.max(
                        0,
                        totals.total +
                          (Number(shippingFee) || 0) +
                          (Number(adjustmentAmount) || 0) -
                          (Number(depositAmount) || 0)
                      ),
                      currency,
                      locale
                    )}
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleSubmit("DRAFT")}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {submitting === "DRAFT"
                  ? t.common.saving
                  : t.creditNotes.saveDraft}
              </span>
            </button>
            <button
              type="button"
              disabled={submitting !== null}
              onClick={() => handleSubmit("ISSUED")}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>
                {submitting === "ISSUED"
                  ? t.common.saving
                  : t.creditNotes.issueCreditNote}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Additional Options Tabs */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap border-b border-slate-200 bg-slate-50">
          {([
            ["DISCOUNT", locale === "ar" ? "الخصم والتسوية" : "Discount & Adjustment"],
            ["DEPOSIT", locale === "ar" ? "الدفعة المقدمة" : "Deposit"],
            ["SHIPPING", locale === "ar" ? "الشحن" : "Shipping"],
            ["ATTACHMENTS", locale === "ar" ? `إرفاق مستندات (${attachments.length})` : `Attach Documents (${attachments.length})`],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setOptionTab(key)}
              className={`px-4 py-3 text-xs font-semibold transition ${
                optionTab === key
                  ? "border-b-2 border-emerald-600 bg-white text-emerald-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5">
          {optionTab === "DISCOUNT" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {locale === "ar" ? "نوع الخصم" : "Discount Type"}
                </label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="FIXED">{t.invoices.fixed}</option>
                  <option value="PERCENT">{t.invoices.percent}</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {locale === "ar" ? "قيمة الخصم" : "Discount Value"}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {locale === "ar" ? "وصف التسوية" : "Adjustment Label"}
                </label>
                <input
                  type="text"
                  value={adjustmentLabel}
                  onChange={(e) => setAdjustmentLabel(e.target.value)}
                  placeholder={locale === "ar" ? "مثل: تقريب" : "e.g. Rounding / Fee"}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {locale === "ar" ? "مبلغ التسوية (+/-)" : "Adjustment (+/-)"}
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={adjustmentAmount}
                  onChange={(e) => setAdjustmentAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
                />
              </div>
            </div>
          )}

          {optionTab === "DEPOSIT" && (
            <div className="max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {locale === "ar" ? `الدفعة المقدمة (${currency})` : `Deposit (${currency})`}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
              />
            </div>
          )}

          {optionTab === "SHIPPING" && (
            <div className="max-w-xs">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {locale === "ar" ? `رسوم الشحن (${currency})` : `Shipping Fee (${currency})`}
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-end text-sm"
              />
            </div>
          )}

          {optionTab === "ATTACHMENTS" && (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setUploadingFile(true);
                  try {
                    const fd = new FormData();
                    fd.append("file", file);
                    const res = await fetch("/api/purchases/suppliers/attachment", { method: "POST", body: fd });
                    const data = await res.json();
                    if (res.ok && data.attachment) {
                      setAttachments((prev) => [...prev, data.attachment]);
                    }
                  } finally {
                    setUploadingFile(false);
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }
                }}
              />
              <div
                role="button"
                tabIndex={0}
                onClick={() => !uploadingFile && fileInputRef.current?.click()}
                onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={async (e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const file = e.dataTransfer.files?.[0];
                  if (!file) return;
                  setUploadingFile(true);
                  try {
                    const fd = new FormData();
                    fd.append("file", file);
                    const res = await fetch("/api/purchases/suppliers/attachment", { method: "POST", body: fd });
                    const data = await res.json();
                    if (res.ok && data.attachment) {
                      setAttachments((prev) => [...prev, data.attachment]);
                    }
                  } finally {
                    setUploadingFile(false);
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
                  isDraggingFile ? "border-emerald-500 bg-emerald-50/70" : "border-slate-300 bg-slate-50/50 hover:border-emerald-400"
                }`}
              >
                {uploadingFile ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-700">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {locale === "ar" ? "جاري الرفع..." : "Uploading..."}
                  </div>
                ) : (
                  <>
                    <CloudUpload className="mb-1.5 h-5 w-5 text-slate-500" />
                    <p className="text-xs text-slate-700">
                      {locale === "ar" ? "أفلت الملف هنا أو " : "Drop file here or "}
                      <span className="font-semibold text-emerald-600 underline">
                        {locale === "ar" ? "اختر من جهازك" : "select from your computer"}
                      </span>
                    </p>
                  </>
                )}
              </div>
              {attachments.length > 0 && (
                <div className="mt-2 space-y-1.5">
                  {attachments.map((att, idx) => (
                    <div key={`${att.url}-${idx}`} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs">
                      <a href={att.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-medium text-blue-700 hover:underline">
                        <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                        <span>{att.name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded p-1 text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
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
                applyClientDefaults(newClient);
                setShowQuickClient(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
