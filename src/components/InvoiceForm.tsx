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
  Eye,
  TrendingUp,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace, type InvoiceLayoutValue } from "./WorkspaceProvider";
import { getCountryFormMeta } from "@/lib/countries";
import {
  InvoiceDocumentLayout,
  InvoiceLayoutSwitcher,
  normalizeInvoiceLayout,
} from "./InvoiceDocumentLayout";
import { InvoiceCustomFieldsInputs } from "./InvoiceCustomFieldsInputs";
import { AmountInput } from "./AmountInput";
import { TaxRateSelector } from "./TaxRateSelector";
import { ProductFormModal } from "./inventory/ProductFormModal";
import { SearchableSelect } from "./SearchableSelect";
import {
  isCustomFieldEmpty,
  sanitizeCustomFieldValues,
  type InvoiceCustomFieldConfig,
  type PrintableCustomFieldEntry,
} from "@/lib/custom-fields";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import { ClientForm, type ClientRecord, type ClientTypeValue } from "./ClientForm";
import {
  calculateInvoiceTotals,
  type DiscountType,
  type InvoiceItemInput,
} from "@/lib/calculations";
import { formatCurrency, toDateInputValue } from "@/lib/format";

interface LineRow {
  key: string;
  productId?: string;
  description: string;
  descriptionAr: string;
  itemNote: string;
  quantity: string;
  unitPrice: string;
  costPrice: string;
  discount: string;
  taxRate: string;
  taxEdited?: boolean;
}

function createEmptyLine(defaultTaxRate: string): LineRow {
  return {
    key: Math.random().toString(36).slice(2, 10),
    description: "",
    descriptionAr: "",
    itemNote: "",
    quantity: "1",
    unitPrice: "0",
    costPrice: "0",
    discount: "0",
    taxRate: defaultTaxRate,
  };
}

export function InvoiceForm() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies, arabicEnabled, taxLabel } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>("");
  const [loadingClients, setLoadingClients] = useState(true);
  const [showQuickClient, setShowQuickClient] = useState(false);

  const today = useMemo(() => new Date(), []);
  const defaultTermsDays = Number(workspace.defaultPaymentTerms ?? 30);
  const defaultDue = useMemo(
    () =>
      new Date(today.getTime() + defaultTermsDays * 24 * 60 * 60 * 1000),
    [today, defaultTermsDays]
  );

  const workspaceTaxStr = String(Number(workspace.defaultTaxRate ?? 15));
  const [clientId, setClientId] = useState("");
  const [issueDate, setIssueDate] = useState(toDateInputValue(today));
  const [dueDate, setDueDate] = useState(toDateInputValue(defaultDue));
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [defaultTaxRate, setDefaultTaxRate] = useState(workspaceTaxStr);
  const taxEditedRef = useRef(false);
  const [products, setProducts] = useState<
    Array<{
      id: string;
      code: string;
      type: "PRODUCT" | "SERVICE";
      name: string;
      nameAr: string | null;
      unit: string;
      costPrice: string | number;
      sellingPrice: string | number;
      taxRate: string | number;
      isActive?: boolean;
    }>
  >([]);
  const [showProductModal, setShowProductModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/inventory/products", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.products)) {
          setProducts(data.products);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (taxEditedRef.current) return;
    const nextTax = String(Number(workspace.defaultTaxRate ?? 15));
    setDefaultTaxRate(nextTax);
    setRows((prev) =>
      prev.map((row) => (row.taxEdited ? row : { ...row, taxRate: nextTax }))
    );
  }, [workspace.defaultTaxRate]);

  const applyProductToRow = (rowKey: string, prodId: string) => {
    const found = products.find((p) => p.id === prodId);
    setRows((prev) =>
      prev.map((r) => {
        if (r.key !== rowKey) return r;
        if (!found) return { ...r, productId: "" };
        return {
          ...r,
          productId: found.id,
          description: found.name,
          descriptionAr: found.nameAr ?? r.descriptionAr,
          unitPrice: String(Number(found.sellingPrice ?? 0)),
          costPrice: String(Number(found.costPrice ?? 0)),
          taxRate: String(
            Number(found.taxRate ?? workspace.defaultTaxRate ?? 15)
          ),
          taxEdited: true,
        };
      })
    );
  };
  const [discountType, setDiscountType] = useState<DiscountType>("FIXED");
  const [discountValue, setDiscountValue] = useState("0");
  const [notes, setNotes] = useState(workspace.defaultInvoiceNotes ?? "");
  const [terms, setTerms] = useState(workspace.defaultInvoiceTerms ?? "");

  const [rows, setRows] = useState<LineRow[]>(() => [
    createEmptyLine(workspaceTaxStr),
  ]);
  const [activeTab, setActiveTab] = useState<"items" | "profit">("items");
  const [previewTarget, setPreviewTarget] = useState<
    "DRAFT" | "SENT" | "VIEW" | null
  >(null);
  const [previewLayoutOverride, setPreviewLayoutOverride] =
    useState<InvoiceLayoutValue | null>(null);
  const activePreviewLayout =
    previewLayoutOverride ?? normalizeInvoiceLayout(workspace.invoiceLayout);
  const [customFieldsTitle, setCustomFieldsTitle] = useState(
    "Invoice More Information"
  );
  const [customFieldsTitleAr, setCustomFieldsTitleAr] = useState<string | null>(
    "معلومات إضافية للفاتورة"
  );
  const [customFieldDefs, setCustomFieldDefs] = useState<
    InvoiceCustomFieldConfig[]
  >([]);
  const [customFieldValues, setCustomFieldValues] = useState<
    Record<string, unknown>
  >({});
  const [presetItemNotes, setPresetItemNotes] = useState<
    Array<{ id: string; title: string; content: string; contentAr: string | null }>
  >([]);
  const [submitting, setSubmitting] = useState<"DRAFT" | "SENT" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchClients = useCallback(async () => {
    setLoadingClients(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(cached);
        return;
      }

      const res = await fetch("/api/clients");
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(cached);
        return;
      }
      const list: ClientRecord[] = data.clients ?? [];
      setClients(list);
      await offlineDb.setClients(list);
    } catch {
      const cached = await offlineDb.getClients<ClientRecord>();
      setClients(cached);
    } finally {
      setLoadingClients(false);
    }
  }, [isOnline, dbConnected]);

  useEffect(() => {
    fetchClients();
  }, [fetchClients]);

  useEffect(() => {
    if (!workspace.enableItemNotes) return;
    let active = true;
    fetch("/api/sales-settings/item-notes", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.notes)) return;
        setPresetItemNotes(data.notes);
      })
      .catch(() => {
        // Ignore offline error
      });
    return () => {
      active = false;
    };
  }, [workspace.enableItemNotes]);

  useEffect(() => {
    let active = true;
    fetch("/api/sales-settings/custom-fields", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.title) setCustomFieldsTitle(data.title);
        if (data.titleAr !== undefined) setCustomFieldsTitleAr(data.titleAr);
        const defs: InvoiceCustomFieldConfig[] = Array.isArray(data.fields)
          ? data.fields
          : [];
        setCustomFieldDefs(defs);
        const defaults: Record<string, unknown> = {};
        for (const f of defs) {
          if (f.fieldType === "CHECKBOX" && f.defaultValue === "true") {
            defaults[f.fieldKey] = true;
          } else if (f.defaultValue) {
            defaults[f.fieldKey] = f.defaultValue;
          }
        }
        if (Object.keys(defaults).length > 0) {
          setCustomFieldValues((prev) => ({ ...defaults, ...prev }));
        }
      })
      .catch(() => {
        // Ignore offline/network error when loading custom fields
      });
    return () => {
      active = false;
    };
  }, []);

  const previewCustomFieldEntries: PrintableCustomFieldEntry[] = useMemo(
    () =>
      customFieldDefs
        .filter(
          (f) => f.showOnPrint && !isCustomFieldEmpty(customFieldValues[f.fieldKey])
        )
        .map((f) => ({
          key: f.fieldKey,
          label: locale === "ar" && f.labelAr ? f.labelAr : f.label,
          type: f.fieldType,
          value: customFieldValues[f.fieldKey],
        })),
    [customFieldDefs, customFieldValues, locale]
  );

  const filteredClients = useMemo(
    () =>
      clientTypeFilter
        ? clients.filter((c) => c.type === clientTypeFilter)
        : clients,
    [clients, clientTypeFilter]
  );

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === clientId) ?? null,
    [clients, clientId]
  );

  const applyClientDefaults = (client: ClientRecord) => {
    setClientId(client.id);
    if (client.currency) {
      setCurrency(client.currency);
    }
    const baseDate = issueDate ? new Date(issueDate) : new Date();
    if (!Number.isNaN(baseDate.getTime())) {
      const nextDue = new Date(
        baseDate.getTime() + (client.paymentTerms || 30) * 24 * 60 * 60 * 1000
      );
      setDueDate(toDateInputValue(nextDue));
    }
  };

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    const found = clients.find((c) => c.id === nextId);
    if (found) applyClientDefaults(found);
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
        itemNote: workspace.enableItemNotes ? r.itemNote.trim() || null : null,
        quantity: Number(r.quantity) || 0,
        unitPrice: Number(r.unitPrice) || 0,
        costPrice: Number(r.costPrice) || 0,
        discount: Number(r.discount) || 0,
        taxRate: Number(r.taxRate) || 0,
      })),
    [rows, workspace.enableItemNotes]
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

  const profitSummary = useMemo(() => {
    const netRevenue = Math.max(0, totals.subtotal - totals.discountAmount);
    const totalCost = totals.items.reduce(
      (sum, item) => sum + item.quantity * item.costPrice,
      0
    );
    const netProfit = netRevenue - totalCost;
    const marginPct = netRevenue > 0 ? (netProfit / netRevenue) * 100 : 0;
    return { netRevenue, totalCost, netProfit, marginPct };
  }, [totals]);

  const validateBeforeAction = () => {
    setError(null);
    if (!clientId) {
      setError(t.invoices.selectClient);
      return false;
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
      return false;
    }
    for (const f of customFieldDefs) {
      if (f.required && isCustomFieldEmpty(customFieldValues[f.fieldKey])) {
        const label = locale === "ar" && f.labelAr ? f.labelAr : f.label;
        setError(
          locale === "ar"
            ? `يرجى تعبئة الحقل المطلوب: ${label}`
            : `Please fill in the required field: ${label}`
        );
        return false;
      }
    }
    return true;
  };

  const handleActionClick = (targetStatus: "DRAFT" | "SENT") => {
    if (!validateBeforeAction()) return;
    if (workspace.invoicePreviewBeforeSave) {
      setPreviewTarget(targetStatus);
      return;
    }
    handleSubmit(targetStatus);
  };

  const handleSubmit = async (targetStatus: "DRAFT" | "SENT") => {
    if (!validateBeforeAction()) return;

    const validItems = parsedItems.filter(
      (i) => i.description.trim().length > 0 && i.quantity > 0
    );

    const clientMutationId = makeMutationId();
    const payload = {
      clientMutationId,
      clientId,
      status: targetStatus,
      issueDate,
      dueDate,
      currency,
      taxRate: Number(defaultTaxRate) || 0,
      discountType,
      discountValue: Number(discountValue) || 0,
      notes: notes.trim() || null,
      terms: terms.trim() || null,
      customFields: sanitizeCustomFieldValues(customFieldValues),
      items: validItems,
    };

    const saveOfflineFallback = async () => {
      const tempId = `temp_invoice_${Date.now()}`;
      const selectedClient = clients.find((c) => c.id === clientId);
      const offlineInvoiceNumber = `OFF-INV-${String(Date.now()).slice(-5)}`;
      const offlineInvoice = {
        id: tempId,
        invoiceNumber: offlineInvoiceNumber,
        status: targetStatus,
        issueDate: new Date(issueDate).toISOString(),
        dueDate: new Date(dueDate).toISOString(),
        currency,
        taxRate: Number(defaultTaxRate) || 0,
        discountType,
        discountValue: Number(discountValue) || 0,
        subtotal: totals.subtotal,
        discountAmount: totals.discountAmount,
        taxAmount: totals.taxAmount,
        total: totals.total,
        paidAmount: 0,
        notes: payload.notes,
        terms: payload.terms,
        customFields: payload.customFields,
        client: selectedClient ?? {
          id: clientId,
          clientCode: "OFFLINE",
          name: "Offline Client",
          nameAr: null,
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
          id: `temp_item_${idx}_${Date.now()}`,
          description: item.description,
          descriptionAr: item.descriptionAr ?? null,
          itemNote: item.itemNote ?? null,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          costPrice: item.costPrice,
          discount: item.discount,
          taxRate: item.taxRate,
          taxAmount: item.taxAmount,
          lineTotal: item.lineTotal,
        })),
        _count: { items: totals.items.length },
      };

      await offlineDb.putInvoice(offlineInvoice);
      await enqueueMutation({
        clientMutationId,
        type: "CREATE_INVOICE",
        endpoint: "/api/invoices",
        method: "POST",
        tempId,
        payload,
        label: `${t.nav.createInvoice}: ${offlineInvoiceNumber}`,
      });

      router.push(`/sales/invoicing/invoices/${tempId}`);
      router.refresh();
    };

    setSubmitting(targetStatus);
    try {
      if (!isOnline || !dbConnected || clientId.startsWith("temp_")) {
        await saveOfflineFallback();
        return;
      }

      const res = await fetch("/api/invoices", {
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
        setError(data.error || "Failed to create invoice.");
        return;
      }

      await offlineDb.putInvoice(data.invoice);
      router.push(`/sales/invoicing/invoices/${data.invoice.id}`);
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
            {t.invoices.createTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.invoices.createSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/sales/invoicing/invoices")}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
            <SearchableSelect
              value={clientId}
              onChange={(val) => handleClientChange(val)}
              disabled={loadingClients}
              placeholder={t.invoices.selectClient}
              options={filteredClients.map((c) => ({
                value: c.id,
                label: `${c.clientCode} — ${locale === "ar" && c.nameAr ? c.nameAr : c.name} (${c.type === "INDIVIDUAL" ? t.clients.individual : t.clients.business})`,
                keywords: `${c.name} ${c.nameAr ?? ""} ${c.clientCode} ${c.phone ?? ""} ${c.email ?? ""} ${c.vatNumber ?? ""} ${c.nationalId ?? ""}`,
              }))}
              className="py-2 text-base"
            />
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
                    ? `${t.clients.individual} · ${t.invoices.simplifiedTaxInvoice}`
                    : `${t.clients.business} · ${t.invoices.taxInvoice}`}
                </span>
                {selectedClient.type === "INDIVIDUAL" ? (
                  selectedClient.nationalId && (
                    <span className="font-mono">
                      {getCountryFormMeta(selectedClient.country).personalIdLabel}: {selectedClient.nationalId}
                    </span>
                  )
                ) : (
                  <>
                    {selectedClient.vatNumber && (
                      <span className="font-mono">
                        {getCountryFormMeta(selectedClient.country).taxIdLabel}: {selectedClient.vatNumber}
                      </span>
                    )}
                    {selectedClient.crNumber && (
                      <span className="font-mono">
                        {getCountryFormMeta(selectedClient.country).regLabel}: {selectedClient.crNumber}
                      </span>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.issueDate}
            </label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.invoices.dueDate}
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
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
                {taxLabel === "VAT" ? t.invoices.defaultVat : `Default ${taxLabel} %`}
              </label>
              <TaxRateSelector
                value={defaultTaxRate}
                onChange={(val) => {
                  taxEditedRef.current = true;
                  handleDefaultTaxChange(val);
                }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("items")}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                activeTab === "items"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {t.invoices.lineItems}
            </button>
            {workspace.showInvoiceProfitTab && (
              <button
                type="button"
                onClick={() => setActiveTab("profit")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  activeTab === "profit"
                    ? "bg-indigo-600 text-white"
                    : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                }`}
              >
                <TrendingUp className="h-4 w-4" />
                <span>{t.invoices.profitTab}</span>
              </button>
            )}
          </div>
          {activeTab === "items" && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowProductModal(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"
              >
                <Plus className="h-4 w-4" />
                <span>
                  {locale === "ar" ? "إضافة منتج / خدمة" : "Add Product / Service"}
                </span>
              </button>
              <button
                type="button"
                onClick={addRow}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
              >
                <Plus className="h-4 w-4" />
                <span>{t.invoices.addLineItem}</span>
              </button>
            </div>
          )}
        </div>

        {activeTab === "profit" && workspace.showInvoiceProfitTab ? (
          <div className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-base">
                <thead>
                  <tr className="border-b border-slate-200 text-sm font-semibold uppercase tracking-wider text-slate-600">
                    <th className="pb-2.5 pe-2 text-start">
                      {t.invoices.descriptionEn}
                    </th>
                    <th className="w-24 pb-2.5 px-2 text-end">
                      {t.invoices.qty}
                    </th>
                    <th className="w-32 pb-2.5 px-2 text-end">
                      {t.invoices.unitPrice}
                    </th>
                    <th className="w-36 pb-2.5 px-2 text-end">
                      {t.invoices.unitCost}
                    </th>
                    <th className="w-36 pb-2.5 px-2 text-end">
                      {t.invoices.lineCost}
                    </th>
                    <th className="w-36 pb-2.5 px-2 text-end">
                      {t.invoices.lineProfit}
                    </th>
                    <th className="w-28 pb-2.5 ps-2 text-end">
                      {t.invoices.marginPct}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, idx) => {
                    const calc = totals.items[idx];
                    const lineRev = calc?.lineSubtotal ?? 0;
                    const lineCost =
                      (calc?.quantity ?? 0) * (Number(row.costPrice) || 0);
                    const lineProfit = lineRev - lineCost;
                    const margin =
                      lineRev > 0 ? (lineProfit / lineRev) * 100 : 0;
                    return (
                      <tr key={row.key}>
                        <td className="py-2.5 pe-2 font-medium text-slate-800">
                          {row.description || `#${idx + 1}`}
                        </td>
                        <td className="py-2.5 px-2 text-end text-slate-700">
                          {calc?.quantity ?? 0}
                        </td>
                        <td className="py-2.5 px-2 text-end text-slate-700">
                          {formatCurrency(
                            calc?.unitPrice ?? 0,
                            currency,
                            locale
                          )}
                        </td>
                        <td className="py-2.5 px-2">
                          <AmountInput
                            value={row.costPrice}
                            onChange={(e) =>
                              updateRow(row.key, "costPrice", e.target.value)
                            }
                            className="w-full rounded-lg border border-indigo-200 px-2.5 py-1.5 text-end font-mono text-sm focus:border-indigo-500 focus:outline-none"
                          />
                        </td>
                        <td className="whitespace-nowrap py-2.5 px-2 text-end text-slate-700">
                          {formatCurrency(lineCost, currency, locale)}
                        </td>
                        <td
                          className={`whitespace-nowrap py-2.5 px-2 text-end font-semibold ${
                            lineProfit >= 0
                              ? "text-emerald-700"
                              : "text-rose-600"
                          }`}
                        >
                          {formatCurrency(lineProfit, currency, locale)}
                        </td>
                        <td className="whitespace-nowrap py-2.5 ps-2 text-end font-semibold text-slate-700">
                          {margin.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl bg-indigo-50/70 p-4 sm:grid-cols-4">
              <div>
                <p className="text-sm text-slate-600">
                  {t.invoices.totalRevenue}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatCurrency(profitSummary.netRevenue, currency, locale)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600">
                  {t.invoices.totalCost}
                </p>
                <p className="mt-1 text-lg font-bold text-slate-900">
                  {formatCurrency(profitSummary.totalCost, currency, locale)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600">
                  {t.invoices.netProfit}
                </p>
                <p
                  className={`mt-1 text-lg font-bold ${
                    profitSummary.netProfit >= 0
                      ? "text-emerald-700"
                      : "text-rose-600"
                  }`}
                >
                  {formatCurrency(profitSummary.netProfit, currency, locale)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-600">
                  {t.invoices.marginPct}
                </p>
                <p className="mt-1 text-lg font-bold text-indigo-700">
                  {profitSummary.marginPct.toFixed(1)}%
                </p>
              </div>
            </div>
          </div>
        ) : (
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
                <th className="w-32 pb-2.5 px-2 text-end">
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
                      <div className="space-y-1">
                        {products.length > 0 && (
                          <SearchableSelect
                            value={row.productId ?? ""}
                            onChange={(val) => applyProductToRow(row.key, val)}
                            placeholder={
                              locale === "ar"
                                ? "-- اختر منتج / خدمة (اختياري) --"
                                : "-- Select Product / Service (Optional) --"
                            }
                            options={products
                              .filter((p) => p.isActive !== false)
                              .map((p) => ({
                                value: p.id,
                                label: `${p.code} — ${
                                  locale === "ar" && p.nameAr ? p.nameAr : p.name
                                } (${Number(p.taxRate ?? 0)}% ${taxLabel})`,
                                keywords: `${p.code} ${p.name} ${p.nameAr ?? ""} ${p.type}`,
                              }))}
                            className="py-1 text-xs"
                          />
                        )}
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) =>
                            updateRow(row.key, "description", e.target.value)
                          }
                          placeholder="Service or product description"
                          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
                        />
                      </div>
                      {workspace.enableItemNotes && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <input
                            type="text"
                            value={row.itemNote}
                            onChange={(e) =>
                              updateRow(row.key, "itemNote", e.target.value)
                            }
                            placeholder={
                              locale === "ar"
                                ? "ملاحظة الصنف (اختياري)..."
                                : "Item note (optional)..."
                            }
                            className="min-w-0 flex-1 rounded-md border border-dashed border-slate-300 bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-emerald-500 focus:bg-white focus:outline-none"
                          />
                          {presetItemNotes.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                const picked = presetItemNotes.find(
                                  (n) => n.id === e.target.value
                                );
                                if (!picked) return;
                                const text =
                                  locale === "ar" && picked.contentAr
                                    ? picked.contentAr
                                    : picked.content;
                                updateRow(row.key, "itemNote", text);
                              }}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="">
                                {locale === "ar" ? "+ قالب" : "+ Preset"}
                              </option>
                              {presetItemNotes.map((n) => (
                                <option key={n.id} value={n.id}>
                                  {n.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )}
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
                      <AmountInput
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.key, "quantity", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end font-mono text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <AmountInput
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateRow(row.key, "unitPrice", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end font-mono text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <AmountInput
                        value={row.discount}
                        onChange={(e) =>
                          updateRow(row.key, "discount", e.target.value)
                        }
                        className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-end font-mono text-sm focus:border-emerald-500 focus:outline-none"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <TaxRateSelector
                        compact
                        value={row.taxRate}
                        onChange={(val) => {
                          taxEditedRef.current = true;
                          setRows((prev) =>
                            prev.map((r) =>
                              r.key === row.key
                                ? { ...r, taxRate: val, taxEdited: true }
                                : r
                            )
                          );
                        }}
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
        )}
      </div>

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
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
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
              <span>{t.invoices.invoiceDiscount}</span>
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
                <AmountInput
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  className="w-28 rounded-md border border-slate-200 px-2 py-1 text-end font-mono text-sm text-slate-900"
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

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
              <span>{t.invoices.grandTotal}</span>
              <span className="text-emerald-700">
                {formatCurrency(totals.total, currency, locale)}
              </span>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            {workspace.invoicePreviewBeforeSave && (
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => {
                  if (validateBeforeAction()) setPreviewTarget("VIEW");
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-60"
              >
                <Eye className="h-4 w-4" />
                <span>{t.invoices.previewInvoice}</span>
              </button>
            )}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleActionClick("DRAFT")}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>
                  {submitting === "DRAFT"
                    ? t.common.saving
                    : t.invoices.saveDraft}
                </span>
              </button>
              <button
                type="button"
                disabled={submitting !== null}
                onClick={() => handleActionClick("SENT")}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>
                  {submitting === "SENT"
                    ? t.common.saving
                    : t.invoices.issueInvoice}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {customFieldDefs.length > 0 && (
        <InvoiceCustomFieldsInputs
          title={customFieldsTitle}
          titleAr={customFieldsTitleAr}
          fields={customFieldDefs}
          values={customFieldValues}
          currency={currency}
          onChange={(key, value) =>
            setCustomFieldValues((prev) => ({ ...prev, [key]: value }))
          }
        />
      )}

      {previewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-slate-50 p-5 shadow-2xl sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900">
                {t.invoices.previewTitle}
              </h3>
              <div className="flex items-center gap-2">
                <InvoiceLayoutSwitcher
                  value={activePreviewLayout}
                  onChange={setPreviewLayoutOverride}
                  compact
                />
                <button
                  type="button"
                  onClick={() => setPreviewTarget(null)}
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <InvoiceDocumentLayout
              layout={activePreviewLayout}
              workspace={workspace}
              isPreviewModal
              doc={{
                kind: "INVOICE",
                documentNumber: `${workspace.invoicePrefix?.trim() || "INV"}-DRAFT`,
                issueDate: issueDate || new Date().toISOString(),
                issueDateLabel: t.invoices.issueDate,
                secondaryDate: dueDate || new Date().toISOString(),
                secondaryDateLabel: t.invoices.dueDate,
                currency,
                subtotal: totals.subtotal,
                discountAmount: totals.discountAmount,
                discountLabel: t.invoices.invoiceDiscount,
                taxAmount: totals.taxAmount,
                total: totals.total,
                balanceDue: totals.total,
                notes: notes.trim() || null,
                terms: terms.trim() || null,
                customFieldsTitle:
                  locale === "ar" && customFieldsTitleAr
                    ? customFieldsTitleAr
                    : customFieldsTitle,
                customFieldsEntries: previewCustomFieldEntries,
                client: selectedClient ?? {
                  name: "—",
                  type: "BUSINESS",
                },
                items: totals.items.filter(
                  (i) => i.description.trim().length > 0
                ),
              }}
            />

            <div className="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setPreviewTarget(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              {(previewTarget === "DRAFT" || previewTarget === "VIEW") && (
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => {
                    setPreviewTarget(null);
                    handleSubmit("DRAFT");
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <Save className="h-4 w-4" />
                  <span>{t.invoices.confirmSaveDraft}</span>
                </button>
              )}
              {(previewTarget === "SENT" || previewTarget === "VIEW") && (
                <button
                  type="button"
                  disabled={submitting !== null}
                  onClick={() => {
                    setPreviewTarget(null);
                    handleSubmit("SENT");
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  <Send className="h-4 w-4" />
                  <span>{t.invoices.confirmIssueInvoice}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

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

      <ProductFormModal
        open={showProductModal}
        onClose={() => setShowProductModal(false)}
        onSaved={(saved) => {
          setProducts((prev) => [saved, ...prev.filter((p) => p.id !== saved.id)]);
          setRows((prev) => {
            const emptyIdx = prev.findIndex(
              (r) => !r.productId && !r.description.trim()
            );
            const filledRow: LineRow = {
              key:
                emptyIdx >= 0
                  ? prev[emptyIdx].key
                  : Math.random().toString(36).slice(2, 10),
              productId: saved.id,
              description: saved.name,
              descriptionAr: saved.nameAr ?? "",
              itemNote: "",
              quantity: "1",
              unitPrice: String(Number(saved.sellingPrice ?? 0)),
              costPrice: String(Number(saved.costPrice ?? 0)),
              discount: "0",
              taxRate: String(
                Number(saved.taxRate ?? workspace.defaultTaxRate ?? 15)
              ),
              taxEdited: true,
            };
            if (emptyIdx >= 0) {
              return prev.map((r, i) => (i === emptyIdx ? filledRow : r));
            }
            return [...prev, filledRow];
          });
          taxEditedRef.current = true;
          setShowProductModal(false);
        }}
      />
    </div>
  );
}
