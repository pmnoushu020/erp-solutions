"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, User, Save, ArrowLeft } from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useWorkspace } from "./WorkspaceProvider";
import { makeMutationId, useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import { SUPPORTED_COUNTRIES } from "@/lib/format";
import { getCountryFormMeta } from "@/lib/countries";
import { SearchableSelect } from "./SearchableSelect";

export type ClientTypeValue = "INDIVIDUAL" | "BUSINESS";

export interface ClientRecord {
  id: string;
  clientCode: string;
  type: ClientTypeValue;
  name: string;
  nameAr: string | null;
  contactPerson: string | null;
  nationalId: string | null;
  email: string | null;
  phone: string | null;
  vatNumber: string | null;
  crNumber: string | null;
  address: string | null;
  city: string | null;
  country: string;
  postalCode: string | null;
  currency: string;
  paymentTerms: number;
  notes: string | null;
  accountCode?: string | null;
  _count?: { invoices: number };
}

interface ClientFormProps {
  initialData?: ClientRecord;
  mode?: "create" | "edit";
  onSuccess?: (client: ClientRecord) => void;
  onCancel?: () => void;
  compact?: boolean;
}

export function ClientForm({
  initialData,
  mode = "create",
  onSuccess,
  onCancel,
  compact = false,
}: ClientFormProps) {
  const router = useRouter();
  const { t, locale } = useLanguage();
  const { workspace, countryProfile, activeCurrencies, arabicEnabled } = useWorkspace();
  const { isOnline, dbConnected, enqueueMutation } = useSync();

  const initialType: ClientTypeValue =
    initialData?.type === "INDIVIDUAL" ? "INDIVIDUAL" : "BUSINESS";

  const [type, setType] = useState<ClientTypeValue>(initialType);
  const [name, setName] = useState(initialData?.name ?? "");
  const [nameAr, setNameAr] = useState(initialData?.nameAr ?? "");
  const [contactPerson, setContactPerson] = useState(
    initialData?.contactPerson ?? ""
  );
  const [nationalId, setNationalId] = useState(initialData?.nationalId ?? "");
  const [email, setEmail] = useState(initialData?.email ?? "");
  const [phone, setPhone] = useState(initialData?.phone ?? "");
  const [vatNumber, setVatNumber] = useState(initialData?.vatNumber ?? "");
  const [crNumber, setCrNumber] = useState(initialData?.crNumber ?? "");
  const [address, setAddress] = useState(initialData?.address ?? "");
  const [city, setCity] = useState(initialData?.city ?? "");
  const countryTouchedRef = useRef(false);
  const [country, setCountry] = useState(
    initialData?.country ?? countryProfile.code ?? "SA"
  );
  useEffect(() => {
    if (!initialData && !countryTouchedRef.current && countryProfile.code) {
      setCountry(countryProfile.code);
    }
  }, [initialData, countryProfile.code]);
  const clientMeta = getCountryFormMeta(country);
  const isAr = locale === "ar";
  const [postalCode, setPostalCode] = useState(initialData?.postalCode ?? "");
  const [currency, setCurrency] = useState(
    initialData?.currency ?? workspace.defaultCurrency ?? "SAR"
  );
  const [paymentTerms, setPaymentTerms] = useState(
    String(initialData?.paymentTerms ?? workspace.defaultPaymentTerms ?? 30)
  );
  const [notes, setNotes] = useState(initialData?.notes ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isIndividual = type === "INDIVIDUAL";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError(
        `${isIndividual ? t.clients.fullNameEn : t.clients.businessNameEn} (${t.common.required})`
      );
      return;
    }

    const clientMutationId = makeMutationId();
    const payload = {
      clientMutationId,
      type,
      name: name.trim(),
      nameAr: nameAr.trim() || null,
      contactPerson: isIndividual ? null : contactPerson.trim() || null,
      nationalId: isIndividual ? nationalId.trim() || null : null,
      email: email.trim() || null,
      phone: phone.trim() || null,
      vatNumber: isIndividual ? null : vatNumber.trim() || null,
      crNumber: isIndividual ? null : crNumber.trim() || null,
      address: address.trim() || null,
      city: city.trim() || null,
      country,
      postalCode: postalCode.trim() || null,
      currency,
      paymentTerms: Number(paymentTerms) || 30,
      notes: notes.trim() || null,
    };

    const saveOfflineFallback = async () => {
      if (mode === "edit" && initialData) {
        const updated: ClientRecord = { ...initialData, ...payload };
        await offlineDb.putClient(updated);
        await enqueueMutation({
          clientMutationId,
          type: "UPDATE_CLIENT",
          endpoint: `/api/clients/${initialData.id}`,
          method: "PATCH",
          targetId: initialData.id,
          payload,
          label: `${t.clients.editTitle}: ${payload.name}`,
        });
        if (onSuccess) onSuccess(updated);
        else {
          router.push("/sales/invoicing/clients");
          router.refresh();
        }
        return;
      }

      const tempId = `temp_client_${Date.now()}`;
      const offlineClient: ClientRecord = {
        id: tempId,
        clientCode: `OFF-${String(Date.now()).slice(-4)}`,
        ...payload,
        _count: { invoices: 0 },
      };
      await offlineDb.putClient(offlineClient);
      await enqueueMutation({
        clientMutationId,
        type: "CREATE_CLIENT",
        endpoint: "/api/clients",
        method: "POST",
        tempId,
        payload,
        label: `${t.nav.newClient}: ${payload.name}`,
      });
      if (onSuccess) onSuccess(offlineClient);
      else {
        router.push("/sales/invoicing/clients");
        router.refresh();
      }
    };

    setSubmitting(true);
    try {
      if (!isOnline || !dbConnected) {
        await saveOfflineFallback();
        return;
      }

      const endpoint =
        mode === "edit" && initialData
          ? `/api/clients/${initialData.id}`
          : "/api/clients";
      const method = mode === "edit" ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          await saveOfflineFallback();
          return;
        }
        setError(data.error || "Failed to save client.");
        return;
      }

      await offlineDb.putClient(data.client);

      if (onSuccess) {
        onSuccess(data.client);
      } else {
        router.push("/sales/invoicing/clients");
        router.refresh();
      }
    } catch {
      await saveOfflineFallback();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {!compact && (
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {mode === "edit" ? t.clients.editTitle : t.clients.addTitle}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {mode === "edit" ? t.clients.editSubtitle : t.clients.addSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onCancel ? onCancel() : router.push("/sales/invoicing/clients")
            }
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4 rtl:rotate-180" />
            <span>{t.common.back}</span>
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        {/* Two Client Types: Individual & Business */}
        <div className="mb-6">
          <label className="mb-2 block text-sm font-medium text-slate-700">
            {t.clients.clientType}
          </label>
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            <button
              type="button"
              onClick={() => setType("INDIVIDUAL")}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                type === "INDIVIDUAL"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <User className="h-4 w-4" />
              <span>{t.clients.individual}</span>
            </button>
            <button
              type="button"
              onClick={() => setType("BUSINESS")}
              className={`flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-semibold transition ${
                type === "BUSINESS"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Building2 className="h-4 w-4" />
              <span>{t.clients.business}</span>
            </button>
          </div>
        </div>

        {/* Dynamic Fields Arranged for Individual vs Business */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={arabicEnabled ? "" : "sm:col-span-2"}>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {arabicEnabled
                ? isIndividual
                  ? t.clients.fullNameEn
                  : t.clients.businessNameEn
                : isIndividual
                  ? "Full Name"
                  : "Business / Client Name"}{" "}
              <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={
                isIndividual
                  ? "e.g. Rajesh Kumar"
                  : "e.g. Acme Trading Pvt. Ltd."
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {arabicEnabled && (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isIndividual ? t.clients.fullNameAr : t.clients.businessNameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder={
                  isIndividual
                    ? "مثال: عبدالله محمد"
                    : "مثال: شركة النور للتجارة"
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          )}

          {isIndividual ? (
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {isAr ? clientMeta.personalIdLabelAr : clientMeta.personalIdLabel}
              </label>
              <input
                type="text"
                value={nationalId}
                onChange={(e) => setNationalId(e.target.value)}
                placeholder={clientMeta.personalIdPlaceholder}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <p className="mt-1 text-sm text-slate-500">
                {clientMeta.personalIdHint}
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {t.clients.contactPerson}
                </label>
                <input
                  type="text"
                  value={contactPerson}
                  onChange={(e) => setContactPerson(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {isAr ? clientMeta.taxIdLabelAr : clientMeta.taxIdLabel}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    ({isAr ? "اختياري" : "Optional"})
                  </span>
                </label>
                <input
                  type="text"
                  value={vatNumber}
                  onChange={(e) => setVatNumber(e.target.value)}
                  placeholder={`${clientMeta.taxIdPlaceholder} (${isAr ? "اختياري" : "Optional"})`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-sm text-slate-500">
                  {clientMeta.taxIdHint}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  {isAr ? clientMeta.regLabelAr : clientMeta.regLabel}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    ({isAr ? "اختياري" : "Optional"})
                  </span>
                </label>
                <input
                  type="text"
                  value={crNumber}
                  onChange={(e) => setCrNumber(e.target.value)}
                  placeholder={`${clientMeta.regPlaceholder} (${isAr ? "اختياري" : "Optional"})`}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
                <p className="mt-1 text-sm text-slate-500">
                  {clientMeta.regHint}
                </p>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.phone}
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={clientMeta.phonePlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.email}
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                isIndividual ? "name@example.com" : "billing@company.com"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.currency}
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {activeCurrencies.map((c) => (
                <option key={c.code} value={c.code}>
                  {locale === "ar" && c.nameAr
                    ? `${c.nameAr} (${c.code})`
                    : `${c.name} (${c.code})`}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.paymentTerms}
            </label>
            <input
              type="number"
              min={0}
              max={365}
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Address Section */}
        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.address}
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={clientMeta.streetPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.city}
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder={clientMeta.cityPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.country}
            </label>
            <SearchableSelect
              value={country}
              onChange={(val) => {
                countryTouchedRef.current = true;
                setCountry(val);
              }}
              placeholder={isAr ? "اختر الدولة..." : "Select country..."}
              options={SUPPORTED_COUNTRIES.map((c) => ({
                value: c.code,
                label: isAr ? c.nameAr : c.nameEn,
                keywords: `${c.code} ${c.nameEn} ${c.nameAr}`,
              }))}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              {t.clients.postalCode}
            </label>
            <input
              type="text"
              value={postalCode}
              onChange={(e) => setPostalCode(e.target.value)}
              placeholder={clientMeta.postalPlaceholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          {!compact && (
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1.5 block text-sm font-medium text-slate-700">
                {t.clients.notes}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.common.cancel}
            </button>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>
              {submitting
                ? t.common.saving
                : mode === "edit"
                  ? t.clients.updateButton
                  : t.clients.createButton}
            </span>
          </button>
        </div>
      </div>
    </form>
  );
}
