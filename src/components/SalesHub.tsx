"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  FileText,
  Users,
  UserPlus,
  ArrowRight,
  Receipt,
} from "lucide-react";
import { useLanguage } from "./LanguageProvider";
import { useSync } from "./SyncProvider";
import { offlineDb } from "@/lib/offline-db";

export function SalesHub() {
  const { t } = useLanguage();
  const { isOnline, dbConnected } = useSync();
  const [counts, setCounts] = useState<{
    invoices: number;
    clients: number;
    individual: number;
    business: number;
  }>({
    invoices: 0,
    clients: 0,
    individual: 0,
    business: 0,
  });

  useEffect(() => {
    const computeClientCounts = (
      list: Array<{ type?: string }>
    ) => {
      const individual = list.filter((c) => c.type === "INDIVIDUAL").length;
      const business = list.length - individual;
      return { clients: list.length, individual, business };
    };

    const loadCounts = async () => {
      try {
        if (isOnline && dbConnected) {
          const [invRes, cliRes] = await Promise.all([
            fetch("/api/invoices"),
            fetch("/api/clients"),
          ]);
          if (invRes.ok && cliRes.ok) {
            const invData = await invRes.json();
            const cliData = await cliRes.json();
            const cliList = Array.isArray(cliData.clients)
              ? cliData.clients
              : [];
            setCounts({
              invoices: Array.isArray(invData.invoices)
                ? invData.invoices.length
                : 0,
              ...computeClientCounts(cliList),
            });
            return;
          }
        }
        const [cachedInv, cachedCli] = await Promise.all([
          offlineDb.getInvoices(),
          offlineDb.getClients<{ type?: string }>(),
        ]);
        setCounts({
          invoices: cachedInv.length,
          ...computeClientCounts(cachedCli),
        });
      } catch {
        // Ignore
      }
    };

    loadCounts();
  }, [isOnline, dbConnected]);

  const cards = [
    {
      href: "/sales/invoicing/invoices/new",
      title: t.nav.createInvoice,
      desc: t.salesHub.createInvoiceDesc,
      icon: FilePlus2,
      accent: "bg-emerald-600 text-white",
      border: "border-emerald-200 hover:border-emerald-400",
      badge: null,
    },
    {
      href: "/sales/invoicing/invoices",
      title: t.nav.invoices,
      desc: t.salesHub.invoicesDesc,
      icon: FileText,
      accent: "bg-sky-600 text-white",
      border: "border-slate-200 hover:border-sky-400",
      badge: String(counts.invoices),
    },
    {
      href: "/sales/invoicing/clients",
      title: t.nav.clients,
      desc: `${t.clients.individual}: ${counts.individual} · ${t.clients.business}: ${counts.business}`,
      icon: Users,
      accent: "bg-indigo-600 text-white",
      border: "border-slate-200 hover:border-indigo-400",
      badge: String(counts.clients),
    },
    {
      href: "/sales/invoicing/clients/new",
      title: t.nav.newClient,
      desc: t.salesHub.newClientDesc,
      icon: UserPlus,
      accent: "bg-slate-900 text-white",
      border: "border-slate-200 hover:border-slate-400",
      badge: null,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {t.salesHub.title}
        </h1>
        <p className="mt-1 text-base text-slate-600">{t.salesHub.subtitle}</p>
      </div>

      {/* Invoicing Main Frame */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
            <Receipt className="h-4 w-4" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            {t.salesHub.invoicingSection}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className={`group flex flex-col justify-between rounded-xl border bg-slate-50/50 p-5 transition hover:bg-white hover:shadow-md ${card.border}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg shadow-xs ${card.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    {card.badge !== null && (
                      <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-slate-900">
                    {card.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {card.desc}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1 text-sm font-semibold text-emerald-700">
                  <span>{t.common.view}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
