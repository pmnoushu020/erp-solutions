"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, ArrowLeft, UserPlus, X } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import {
  ClientForm,
  type ClientRecord,
  type ClientTypeValue,
} from "./ClientForm";
import type { RefundPaymentStatusType } from "./RefundReceiptsList";
import { toDateInputValue } from "@/lib/format";

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  currency: string;
  total: string | number;
  client: { id: string };
}

export function RefundReceiptForm() {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, activeCurrencies } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [clientTypeFilter, setClientTypeFilter] = useState<"" | ClientTypeValue>(
    ""
  );
  const [loadingData, setLoadingData] = useState(true);
  const [showQuickClient, setShowQuickClient] = useState(false);

  const [clientId, setClientId] = useState("");
  const [invoiceId, setInvoiceId] = useState("");
  const [refundDate, setRefundDate] = useState(toDateInputValue(new Date()));
  const [currency, setCurrency] = useState(workspace.defaultCurrency || "SAR");
  const [amount, setAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [paymentStatus, setPaymentStatus] =
    useState<RefundPaymentStatusType>("COMPLETED");
  const [referenceNo, setReferenceNo] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoadingData(true);
    try {
      if (!isOnline || !dbConnected) {
        const [cli, inv] = await Promise.all([
          offlineDb.getClients<ClientRecord>(),
          offlineDb.getInvoices<InvoiceOption>(),
        ]);
        setClients(cli);
        setInvoices(inv);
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
      const [cli, inv] = await Promise.all([
        offlineDb.getClients<ClientRecord>(),
        offlineDb.getInvoices<InvoiceOption>(),
      ]);
      setClients(cli);
      setInvoices(inv);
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
    () =>
      clientId
        ? invoices.filter((inv) => inv.client.id === clientId)
        : invoices,
    [invoices, clientId]
  );

  const handleClientChange = (nextId: string) => {
    setClientId(nextId);
    setInvoiceId("");
    const found = clients.find((c) => c.id === nextId);
    if (found?.currency) setCurrency(found.currency);
  };

  const handleInvoiceChange = (nextInvId: string) => {
    setInvoiceId(nextInvId);
    const inv = invoices.find((i) => i.id === nextInvId);
    if (inv) {
      if (!clientId) setClientId(inv.client.id);
      setCurrency(inv.currency);
      if (Number(amount) <= 0) {
        setAmount(String(Number(inv.total) || 0));
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!clientId) {
      setError(t.invoices.selectClient);
      return;
    }

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setError("Refund amount must be greater than zero.");
      return;
    }

    const clientMutationId = makeMutationId();
    const payload = {
      clientMutationId,
      clientId,
      invoiceId: invoiceId || null,
      refundDate,
      currency,
      amount: numAmount,
      paymentMethod,
      paymentStatus,
      referenceNo: referenceNo.trim() || null,
      reason: reason.trim() || null,
      notes: notes.trim() || null,
    };

    const saveOfflineFallback = async () => {
      const tempId = `temp_refund_${Date.now()}`;
      const selected = clients.find((c) => c.id === clientId);
      const linkedInv = invoices.find((i) => i.id === invoiceId) ?? null;
      const offlineNumber = `OFF-REF-${String(Date.now()).slice(-5)}`;

      const offlineRecord = {
        id: tempId,
        refundNumber: offlineNumber,
        paymentStatus,
        paymentMethod,
        refundDate: new Date(refundDate).toISOString(),
        currency,
        amount: numAmount,
        referenceNo: payload.referenceNo,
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
      };

      await offlineDb.putRefundReceipt(offlineRecord);
      await enqueueMutation({
        clientMutationId,
        type: "CREATE_REFUND_RECEIPT",
        endpoint: "/api/refund-receipts",
        method: "POST",
        tempId,
        payload,
        label: `${t.refundReceipts.newRefund}: ${offlineNumber}`,
      });

      router.push(`/sales/refund-receipts/${tempId}`);
      router.refresh();
    };

    setSubmitting(true);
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

      const res = await fetch("/api/refund-receipts", {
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
        setError(data.error || "Failed to save refund receipt.");
        return;
      }

      await offlineDb.putRefundReceipt(data.refundReceipt);
      router.push(`/sales/refund-receipts/${data.refundReceipt.id}`);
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
            {t.refundReceipts.createTitle}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {t.refundReceipts.createSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/sales/refund-receipts")}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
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
              disabled={loadingData}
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
            <label className="mb-2 block text-sm font-semibold text-slate-700">
              {t.creditNotes.linkedInvoice}
            </label>
            <select
              value={invoiceId}
              onChange={(e) => handleInvoiceChange(e.target.value)}
              disabled={loadingData}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
            >
              <option value="">{t.creditNotes.selectInvoice}</option>
              {clientInvoices.map((inv) => (
                <option key={inv.id} value={inv.id}>
                  {inv.invoiceNumber} ({inv.currency} {Number(inv.total)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.refundReceipts.refundDate}
            </label>
            <input
              type="date"
              value={refundDate}
              onChange={(e) => setRefundDate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.refundReceipts.amount} <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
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
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.refundReceipts.paymentMethod}
            </label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {Object.entries(t.paymentMethods).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.refundReceipts.paymentStatusLabel}
            </label>
            <select
              value={paymentStatus}
              onChange={(e) =>
                setPaymentStatus(e.target.value as RefundPaymentStatusType)
              }
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="COMPLETED">
                {t.refundReceipts.statuses.COMPLETED}
              </option>
              <option value="PENDING">
                {t.refundReceipts.statuses.PENDING}
              </option>
              <option value="FAILED">{t.refundReceipts.statuses.FAILED}</option>
              <option value="CANCELLED">
                {t.refundReceipts.statuses.CANCELLED}
              </option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.refundReceipts.referenceNo}
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.refundReceipts.reason}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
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
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {submitting ? t.common.saving : t.refundReceipts.saveRefund}
            </span>
          </button>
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
