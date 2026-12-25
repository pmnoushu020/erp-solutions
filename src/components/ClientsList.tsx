"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  UserPlus,
  Building2,
  User,
  Pencil,
  Trash2,
  Mail,
  Phone,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";
import type { ClientRecord, ClientTypeValue } from "./ClientForm";

export function ClientsList() {
  const { t, locale } = useLanguage();
  const { isOnline, dbConnected, enqueueMutation } = useSync();
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"" | ClientTypeValue>("");
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);

  const filterOfflineClients = useCallback(
    (items: ClientRecord[]) => {
      const q = search.trim().toLowerCase();
      return items.filter((c) => {
        if (typeFilter && c.type !== typeFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.nameAr?.toLowerCase().includes(q) ?? false) ||
          c.clientCode.toLowerCase().includes(q) ||
          (c.email?.toLowerCase().includes(q) ?? false) ||
          (c.phone?.toLowerCase().includes(q) ?? false) ||
          (c.nationalId?.toLowerCase().includes(q) ?? false) ||
          (c.vatNumber?.toLowerCase().includes(q) ?? false)
        );
      });
    },
    [search, typeFilter]
  );

  const fetchClients = useCallback(async () => {
    setLoading(true);
    try {
      if (!isOnline || !dbConnected) {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(filterOfflineClients(cached));
        return;
      }

      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (typeFilter) params.set("type", typeFilter);

      const res = await fetch(`/api/clients?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        const cached = await offlineDb.getClients<ClientRecord>();
        setClients(filterOfflineClients(cached));
        return;
      }
      const list: ClientRecord[] = data.clients ?? [];
      setClients(list);
      if (!search.trim() && !typeFilter) {
        await offlineDb.setClients(list);
      }
    } catch {
      const cached = await offlineDb.getClients<ClientRecord>();
      setClients(filterOfflineClients(cached));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, isOnline, dbConnected, filterOfflineClients]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchClients();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchClients]);

  useEffect(() => {
    const onSync = () => fetchClients();
    window.addEventListener("erp:synced", onSync);
    return () => window.removeEventListener("erp:synced", onSync);
  }, [fetchClients]);

  const handleDelete = async (client: ClientRecord) => {
    setActionError(null);
    if (!window.confirm(t.clients.deleteConfirm)) return;

    const queueDeleteOffline = async () => {
      await offlineDb.deleteClient(client.id);
      setClients((prev) => prev.filter((c) => c.id !== client.id));
      await enqueueMutation({
        type: "DELETE_CLIENT",
        endpoint: `/api/clients/${client.id}`,
        method: "DELETE",
        targetId: client.id,
        payload: {},
        label: `${t.common.delete}: ${client.name}`,
      });
    };

    try {
      if (!isOnline || !dbConnected || client.id.startsWith("temp_")) {
        await queueDeleteOffline();
        return;
      }

      const res = await fetch(`/api/clients/${client.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 503) {
          await queueDeleteOffline();
          return;
        }
        setActionError(data.error || "Failed to delete client.");
        return;
      }
      await offlineDb.deleteClient(client.id);
      fetchClients();
    } catch {
      await queueDeleteOffline();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {t.clients.title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{t.clients.subtitle}</p>
        </div>

        <Link
          href="/sales/invoicing/clients/new"
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
        >
          <UserPlus className="h-4 w-4" />
          <span>{t.nav.newClient}</span>
        </Link>
      </div>

      {actionError && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.clients.searchPlaceholder}
            className="w-full rounded-lg border border-slate-200 py-2 pe-3 ps-9 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          {(["", "INDIVIDUAL", "BUSINESS"] as const).map((val) => {
            const label =
              val === ""
                ? t.clients.typeAll
                : val === "INDIVIDUAL"
                  ? t.clients.individual
                  : t.clients.business;
            return (
              <button
                key={val || "ALL"}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                  typeFilter === val
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            {t.common.loading}
          </div>
        ) : clients.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-base font-semibold text-slate-800">
              {t.clients.emptyTitle}
            </p>
            <p className="mt-1 text-sm text-slate-500">{t.clients.emptyDesc}</p>
            <Link
              href="/sales/invoicing/clients/new"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <UserPlus className="h-4 w-4" />
              <span>{t.nav.newClient}</span>
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-start text-base">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-sm font-semibold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3 text-start">{t.clients.clientCode}</th>
                  <th className="px-4 py-3 text-start">{t.clients.clientType}</th>
                  <th className="px-4 py-3 text-start">{t.invoices.client}</th>
                  <th className="px-4 py-3 text-start">{t.clients.idColumn}</th>
                  <th className="px-4 py-3 text-start">{t.clients.city}</th>
                  <th className="px-4 py-3 text-start">{t.clients.currency}</th>
                  <th className="px-4 py-3 text-center">
                    {t.clients.invoicesCount}
                  </th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {clients.map((client) => {
                  const displayName =
                    locale === "ar" && client.nameAr
                      ? client.nameAr
                      : client.name;
                  const secondaryName =
                    locale === "ar" ? client.name : client.nameAr;
                  const isIndividual = client.type === "INDIVIDUAL";

                  return (
                    <tr
                      key={client.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm font-semibold text-slate-700">
                        <div>{client.clientCode}</div>
                        {client.accountCode && (
                          <Link
                            href="/accounting/chart-of-accounts"
                            className="mt-0.5 inline-block rounded bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                          >
                            AR: {client.accountCode}
                          </Link>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${
                            isIndividual
                              ? "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200"
                              : "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200"
                          }`}
                        >
                          {isIndividual ? (
                            <User className="h-3.5 w-3.5" />
                          ) : (
                            <Building2 className="h-3.5 w-3.5" />
                          )}
                          {isIndividual
                            ? t.clients.individual
                            : t.clients.business}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">
                          {displayName}
                        </div>
                        {secondaryName && (
                          <div className="text-sm text-slate-600">
                            {secondaryName}
                          </div>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                          {client.contactPerson && !isIndividual && (
                            <span>{client.contactPerson}</span>
                          )}
                          {client.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="h-3.5 w-3.5" />
                              {client.email}
                            </span>
                          )}
                          {client.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="h-3.5 w-3.5" />
                              {client.phone}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-sm text-slate-700">
                        {isIndividual ? (
                          <div>{client.nationalId || "—"}</div>
                        ) : (
                          <>
                            <div>{client.vatNumber || "—"}</div>
                            {client.crNumber && (
                              <div className="text-xs text-slate-600">
                                CR: {client.crNumber}
                              </div>
                            )}
                          </>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                        {[client.city, client.country].filter(Boolean).join(", ")}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-700">
                        {client.currency}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center">
                        <span className="inline-flex min-w-7 items-center justify-center rounded-full bg-slate-100 px-2.5 py-0.5 text-sm font-semibold text-slate-700">
                          {client._count?.invoices ?? 0}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/sales/invoicing/clients/${client.id}/edit`}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                            title={t.common.edit}
                          >
                            <Pencil className="h-4 w-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(client)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title={t.common.delete}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
