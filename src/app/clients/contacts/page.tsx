"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Search,
  Mail,
  Phone,
  Building2,
  User,
  MapPin,
  Pencil,
  UserPlus,
  Loader2,
  Contact,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useSync } from "@/components/SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientRecord, ClientTypeValue } from "@/components/ClientForm";

export default function ContactListPage() {
  const { t, locale } = useLanguage();
  const { isOnline, dbConnected } = useSync();
  const isAr = locale === "ar";

  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | ClientTypeValue>("");
  const [onlyWithContact, setOnlyWithContact] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(cached);
        return;
      }
      const res = await fetch("/api/clients", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && Array.isArray(data.clients)) {
        setClients(data.clients);
        await offlineDb.setClients(data.clients);
      } else {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(cached);
      }
    } catch {
      const cached = await offlineDb.getClients<ClientRecord>();
      setClients(cached);
    } finally {
      setLoading(false);
    }
  }, [isOnline, dbConnected]);

  useEffect(() => {
    loadContacts();
    const onSync = () => loadContacts();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [loadContacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (typeFilter && c.type !== typeFilter) return false;
      if (onlyWithContact && !c.email && !c.phone && !c.contactPerson) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.nameAr?.toLowerCase().includes(q) ?? false) ||
        (c.contactPerson?.toLowerCase().includes(q) ?? false) ||
        (c.email?.toLowerCase().includes(q) ?? false) ||
        (c.phone?.toLowerCase().includes(q) ?? false) ||
        (c.city?.toLowerCase().includes(q) ?? false) ||
        c.clientCode.toLowerCase().includes(q)
      );
    });
  }, [clients, search, typeFilter, onlyWithContact]);

  const stats = useMemo(() => {
    const total = clients.length;
    const withEmail = clients.filter((c) => Boolean(c.email)).length;
    const withPhone = clients.filter((c) => Boolean(c.phone)).length;
    return { total, withEmail, withPhone };
  }, [clients]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.nav.contactList}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            {isAr
              ? "دليل سريع لجهات الاتصال وأرقام الهواتف والبريد الإلكتروني للعملاء."
              : "Searchable directory of client contacts, emails, phone numbers, and locations."}
          </p>
        </div>

        <Link
          href="/clients/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>{t.nav.addNewClient}</span>
        </Link>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {isAr ? "إجمالي جهات الاتصال" : "Total Contacts"}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {isAr ? "لديهم بريد إلكتروني" : "With Email"}
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {stats.withEmail}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {isAr ? "لديهم رقم هاتف" : "With Phone"}
          </p>
          <p className="mt-1 text-2xl font-bold text-sky-700">
            {stats.withPhone}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr
                ? "ابحث بالاسم، مسؤول التواصل، البريد، الجوال أو المدينة..."
                : "Search contact person, client, email, phone, or city..."
            }
            className="w-full rounded-lg border border-slate-300 py-2 pe-3 ps-9 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) =>
            setTypeFilter(e.target.value as "" | ClientTypeValue)
          }
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          <option value="">{t.clients.typeAll}</option>
          <option value="BUSINESS">{t.clients.business}</option>
          <option value="INDIVIDUAL">{t.clients.individual}</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={onlyWithContact}
            onChange={(e) => setOnlyWithContact(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600"
          />
          <span>
            {isAr ? "ذوي بيانات تواصل فقط" : "Has contact info"}
          </span>
        </label>
      </div>

      {/* Contact Directory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Contact className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-base font-bold text-slate-900">
              {isAr ? "لا توجد جهات اتصال مطابقة" : "No contacts found"}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {isAr
                ? "أضف عميلاً جديداً لتظهر بيانات التواصل الخاصة به هنا."
                : "Add a client to see their contact details in this directory."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">
                    {isAr ? "مسؤول التواصل / العميل" : "Contact / Client"}
                  </th>
                  <th className="px-4 py-3 text-start">
                    {t.clients.clientType}
                  </th>
                  <th className="px-4 py-3 text-start">{t.clients.email}</th>
                  <th className="px-4 py-3 text-start">{t.clients.phone}</th>
                  <th className="px-4 py-3 text-start">
                    {isAr ? "الموقع" : "Location"}
                  </th>
                  <th className="w-20 px-4 py-3 text-end">
                    {t.common.actions}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((client) => {
                  const clientName =
                    isAr && client.nameAr ? client.nameAr : client.name;
                  const location = [client.city, client.country]
                    .filter(Boolean)
                    .join(", ");
                  const isIndividual = client.type === "INDIVIDUAL";
                  return (
                    <tr key={client.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">
                          {client.contactPerson || clientName}
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono">{client.clientCode}</span>
                          {client.contactPerson ? ` · ${clientName}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isIndividual
                              ? "bg-sky-100 text-sky-800"
                              : "bg-indigo-100 text-indigo-800"
                          }`}
                        >
                          {isIndividual ? (
                            <User className="h-3 w-3" />
                          ) : (
                            <Building2 className="h-3 w-3" />
                          )}
                          {isIndividual
                            ? t.clients.individual
                            : t.clients.business}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {client.email ? (
                          <a
                            href={`mailto:${client.email}`}
                            className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline"
                          >
                            <Mail className="h-3.5 w-3.5 shrink-0" />
                            <span>{client.email}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {client.phone ? (
                          <a
                            href={`tel:${client.phone}`}
                            className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-700 hover:text-emerald-700 hover:underline"
                          >
                            <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{client.phone}</span>
                          </a>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            <span>{location}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <Link
                          href={`/sales/invoicing/clients/${client.id}/edit`}
                          className="inline-flex rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          title={t.common.edit}
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
