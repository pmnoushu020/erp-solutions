"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Download,
  Loader2,
  RotateCcw,
  Search,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { formatCurrency } from "@/lib/format";

interface ActivityEvent {
  id: string;
  module: string;
  action: string;
  ref: string;
  title: string;
  actor: string;
  amount: number | null;
  currency: string | null;
  date: string;
}

const MODULES = [
  { key: "ALL", en: "All Modules", ar: "كل الوحدات" },
  { key: "SALES", en: "Sales", ar: "المبيعات" },
  { key: "PURCHASES", en: "Purchases", ar: "المشتريات" },
  { key: "FINANCE", en: "Finance", ar: "المالية" },
  { key: "ACCOUNTING", en: "Accounting", ar: "المحاسبة" },
  { key: "CLIENTS", en: "Clients", ar: "العملاء" },
  { key: "INVENTORY", en: "Inventory", ar: "المخزون" },
  { key: "EMPLOYEES", en: "Employees", ar: "الموظفين" },
];

const MODULE_BADGE: Record<string, string> = {
  SALES: "bg-blue-50 text-[#2b58c8]",
  PURCHASES: "bg-amber-50 text-amber-700",
  FINANCE: "bg-emerald-50 text-emerald-700",
  ACCOUNTING: "bg-purple-50 text-purple-700",
  CLIENTS: "bg-cyan-50 text-cyan-700",
  INVENTORY: "bg-orange-50 text-orange-700",
  EMPLOYEES: "bg-indigo-50 text-indigo-700",
};

function formatStamp(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function SystemActivityLogPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [moduleCounts, setModuleCounts] = useState<Record<string, number>>({});
  const [currency, setCurrency] = useState("SAR");
  const [loading, setLoading] = useState(true);

  const loadLog = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      p.set("module", moduleFilter);
      if (search.trim()) p.set("search", search.trim());
      if (from) p.set("from", from);
      if (to) p.set("to", to);
      const res = await fetch(`/api/reports/activity-log?${p.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (res.ok) {
        setEvents(Array.isArray(json.events) ? json.events : []);
        setModuleCounts(json.moduleCounts || {});
        if (json.currency) setCurrency(json.currency);
      }
    } finally {
      setLoading(false);
    }
  }, [moduleFilter, search, from, to]);

  useEffect(() => {
    void loadLog();
  }, [loadLog]);

  const exportCsv = () => {
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const headers = ["Timestamp", "Module", "Action", "Ref", "Event", "Actor", "Amount", "Currency"];
    const rows = events.map((e) => [
      formatStamp(e.date),
      e.module,
      e.action,
      e.ref,
      e.title,
      e.actor,
      e.amount !== null ? e.amount.toFixed(2) : "",
      e.currency ?? "",
    ]);
    const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "system-activity-log.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xs bg-slate-100 text-slate-700">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {isAr ? "سجل نشاط النظام" : "System Activity Log"}
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "سجل موحد لجميع العمليات والتغييرات عبر المبيعات والمشتريات والمالية والمحاسبة والموظفين."
                : "Unified live audit feed across Sales, Purchases, Finance, Accounting, Clients, Inventory, and Employees."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2349a8]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
        </button>
      </div>

      {/* Module Pills */}
      <div className="flex flex-wrap gap-1.5 rounded-xs border border-slate-200 bg-white p-3 shadow-2xs">
        {MODULES.map((m) => {
          const active = moduleFilter === m.key;
          const cnt =
            m.key === "ALL"
              ? Object.values(moduleCounts).reduce((a, b) => a + b, 0)
              : moduleCounts[m.key] ?? 0;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => setModuleFilter(m.key)}
              className={`inline-flex items-center gap-1.5 rounded-xs px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-[#2b58c8] text-white"
                  : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span>{isAr ? m.ar : m.en}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                  active ? "bg-white/20 text-white" : "bg-white text-slate-500"
                }`}
              >
                {cnt}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Date Filter */}
      <div className="flex flex-wrap items-center gap-2 rounded-xs border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isAr ? "بحث بالرقم، العملية، الوصف، الموظف..." : "Search ref, action, event, actor..."
            }
            className="w-full rounded-xs border border-slate-300 bg-white py-1.5 pe-3 ps-8 text-xs outline-none focus:border-[#2b58c8]"
          />
        </div>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
        />
        <span className="text-xs text-slate-400">→</span>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="rounded-xs border border-slate-300 px-2.5 py-1.5 text-xs"
        />
        {(moduleFilter !== "ALL" || search || from || to) && (
          <button
            type="button"
            onClick={() => {
              setModuleFilter("ALL");
              setSearch("");
              setFrom("");
              setTo("");
            }}
            className="inline-flex items-center gap-1 rounded-xs border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isAr ? "مسح" : "Reset"}</span>
          </button>
        )}
      </div>

      {/* Events Table */}
      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t.common.loading}</span>
          </div>
        ) : (
          <table className="w-full min-w-[780px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                <th className="px-3.5 py-2.5 text-start">{isAr ? "التاريخ والوقت" : "Timestamp"}</th>
                <th className="px-3.5 py-2.5 text-start">{isAr ? "الوحدة" : "Module"}</th>
                <th className="px-3.5 py-2.5 text-start">{isAr ? "الإجراء" : "Action"}</th>
                <th className="px-3.5 py-2.5 text-start">{isAr ? "المرجع" : "Ref"}</th>
                <th className="px-3.5 py-2.5 text-start">{isAr ? "الحدث" : "Details"}</th>
                <th className="px-3.5 py-2.5 text-start">{isAr ? "المستخدم / القسم" : "Actor"}</th>
                <th className="px-3.5 py-2.5 text-end">{isAr ? "القيمة" : "Amount"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-xs text-slate-400">
                    {isAr ? "لا توجد سجلات نشاط مطابقة." : "No activity log entries match your filters."}
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50">
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-xs text-slate-500">
                      {formatStamp(ev.date)}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          MODULE_BADGE[ev.module] ?? "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {ev.module}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                      {ev.action}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-mono text-xs text-slate-700">
                      {ev.ref}
                    </td>
                    <td className="px-3.5 py-2.5 text-xs text-slate-800">{ev.title}</td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-xs text-slate-500">
                      {ev.actor}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 text-end font-mono text-xs font-bold text-slate-800">
                      {ev.amount !== null
                        ? formatCurrency(ev.amount, ev.currency || currency, locale)
                        : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
