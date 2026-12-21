"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BarChart3,
  Bot,
  Calendar,
  Download,
  FileBarChart,
  Loader2,
  Printer,
  RotateCcw,
  Search,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ReportKpi {
  label: string;
  labelAr: string;
  value: string;
  sub?: string;
  tone?: "default" | "emerald" | "rose" | "blue" | "amber";
}

interface ReportOption {
  key: string;
  group?: string;
  groupAr?: string;
  title: string;
  titleAr: string;
  desc: string;
  descAr: string;
}

interface ReportPayload {
  sectionTitle: string;
  sectionTitleAr: string;
  options: ReportOption[];
  activeReport: string;
  kpis: ReportKpi[];
  columns: string[];
  rows: string[][];
  chartSeries: Array<{ label: string; value: number }>;
}

export default function ReportWorkbench({
  section,
  showRobotBadge = false,
}: {
  section: "sales" | "purchases" | "accounting" | "clients" | "store" | "aic";
  showRobotBadge?: boolean;
}) {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [reportKey, setReportKey] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [rowSearch, setRowSearch] = useState("");
  const [data, setData] = useState<ReportPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (reportKey) params.set("report", reportKey);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      const res = await fetch(
        `/api/reports/${section}?${params.toString()}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to generate report.");
        return;
      }
      setData(json);
      if (!reportKey && json.activeReport) {
        setReportKey(json.activeReport);
      }
    } catch {
      setError(isAr ? "تعذر تحميل التقرير" : "Failed to load report.");
    } finally {
      setLoading(false);
    }
  }, [section, reportKey, fromDate, toDate, isAr]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const applyPresetRange = (preset: "ALL" | "MONTH" | "QUARTER" | "YEAR") => {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (preset === "ALL") {
      setFromDate("");
      setToDate("");
    } else if (preset === "MONTH") {
      const m = String(now.getMonth() + 1).padStart(2, "0");
      setFromDate(`${now.getFullYear()}-${m}-01`);
      setToDate(today);
    } else if (preset === "QUARTER") {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      setFromDate(d.toISOString().slice(0, 10));
      setToDate(today);
    } else {
      setFromDate(`${now.getFullYear()}-01-01`);
      setToDate(today);
    }
  };

  const filteredRows = useMemo(() => {
    if (!data) return [];
    const q = rowSearch.trim().toLowerCase();
    if (!q) return data.rows;
    return data.rows.filter((r) =>
      r.some((cell) => String(cell).toLowerCase().includes(q))
    );
  }, [data, rowSearch]);

  const maxChartVal = useMemo(() => {
    if (!data?.chartSeries?.length) return 1;
    return Math.max(1, ...data.chartSeries.map((c) => Math.abs(c.value)));
  }, [data]);

  const exportCsv = () => {
    if (!data) return;
    const esc = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const csv = [
      data.columns.map(esc).join(","),
      ...filteredRows.map((r) => r.map(esc).join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${section}-${data.activeReport || "report"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const kpiStyle = (tone?: ReportKpi["tone"]) => {
    switch (tone) {
      case "emerald":
        return "border-emerald-200 bg-emerald-50/40 text-emerald-800";
      case "rose":
        return "border-rose-200 bg-rose-50/40 text-rose-800";
      case "blue":
        return "border-blue-200 bg-blue-50/40 text-[#2b58c8]";
      case "amber":
        return "border-amber-200 bg-amber-50/40 text-amber-800";
      default:
        return "border-slate-200 bg-white text-slate-900";
    }
  };

  const currentOpt = data?.options.find((o) => o.key === data.activeReport);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {showRobotBadge ? (
            <div className="flex h-9 w-9 items-center justify-center rounded-xs bg-blue-50 text-[#2b58c8]">
              <Bot className="h-5 w-5" />
            </div>
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xs bg-slate-100 text-slate-700">
              <FileBarChart className="h-5 w-5" />
            </div>
          )}
          <div>
            <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
              <span>{data ? (isAr ? data.sectionTitleAr : data.sectionTitle) : section}</span>
            </h1>
            {currentOpt && (
              <p className="text-xs text-slate-500">
                {isAr ? currentOpt.descAr : currentOpt.desc}
              </p>
            )}
          </div>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{isAr ? "طباعة" : "Print"}</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            disabled={!data}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#2349a8] disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{isAr ? "تصدير CSV" : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Sub-report Selector Cards (Grouped into sections when group metadata is present) */}
      {data && data.options.length > 1 && (
        (() => {
          const hasGroups = data.options.some((o) => Boolean(o.group));
          if (!hasGroups) {
            return (
              <div className="no-print grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {data.options.map((opt) => {
                  const active = opt.key === data.activeReport;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setReportKey(opt.key)}
                      className={`rounded-xs border p-3 text-start transition ${
                        active
                          ? "border-[#2b58c8] bg-blue-50/50 shadow-2xs"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <p
                        className={`text-xs font-bold ${
                          active ? "text-[#2b58c8]" : "text-slate-800"
                        }`}
                      >
                        {isAr ? opt.titleAr : opt.title}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                        {isAr ? opt.descAr : opt.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            );
          }

          const groups: Array<{ title: string; titleAr: string; items: ReportOption[] }> = [];
          for (const opt of data.options) {
            const gTitle = opt.group || "Reports";
            const gTitleAr = opt.groupAr || gTitle;
            let grp = groups.find((g) => g.title === gTitle);
            if (!grp) {
              grp = { title: gTitle, titleAr: gTitleAr, items: [] };
              groups.push(grp);
            }
            grp.items.push(opt);
          }

          return (
            <div className="no-print grid grid-cols-1 gap-4 lg:grid-cols-2">
              {groups.map((grp) => (
                <div
                  key={grp.title}
                  className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2">
                    <h2 className="text-xs font-bold uppercase tracking-wide text-slate-800">
                      {isAr ? grp.titleAr : grp.title}
                    </h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      {grp.items.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {grp.items.map((opt) => {
                      const active = opt.key === data.activeReport;
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          onClick={() => setReportKey(opt.key)}
                          className={`rounded-xs border px-3 py-2 text-start transition ${
                            active
                              ? "border-[#2b58c8] bg-blue-50/60 shadow-2xs"
                              : "border-slate-200 bg-slate-50/40 hover:border-slate-300 hover:bg-white"
                          }`}
                        >
                          <p
                            className={`text-xs font-bold ${
                              active ? "text-[#2b58c8]" : "text-slate-800"
                            }`}
                          >
                            {isAr ? opt.titleAr : opt.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                            {isAr ? opt.descAr : opt.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          );
        })()
      )}

      {/* Date Filters + Table Search */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xs border border-slate-200 bg-white p-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <Calendar className="me-1 h-4 w-4 text-slate-400" />
          {(
            [
              ["ALL", isAr ? "الكل" : "All Time"],
              ["MONTH", isAr ? "هذا الشهر" : "This Month"],
              ["QUARTER", isAr ? "آخر 3 أشهر" : "Last 3 Months"],
              ["YEAR", isAr ? "هذا العام" : "This Year"],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPresetRange(k)}
              className="rounded-xs border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              {lbl}
            </button>
          ))}
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="ms-1 rounded-xs border border-slate-300 px-2 py-1 text-xs"
          />
          <span className="text-xs text-slate-400">→</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-xs border border-slate-300 px-2 py-1 text-xs"
          />
          {(fromDate || toDate || rowSearch) && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
                setRowSearch("");
              }}
              className="inline-flex items-center gap-1 rounded-xs px-2 py-1 text-xs text-slate-500 hover:text-slate-800"
            >
              <RotateCcw className="h-3 w-3" />
              <span>{isAr ? "مسح" : "Reset"}</span>
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={rowSearch}
            onChange={(e) => setRowSearch(e.target.value)}
            placeholder={isAr ? "تصفية النتائج..." : "Filter rows..."}
            className="w-48 rounded-xs border border-slate-300 bg-white py-1 pe-2.5 ps-8 text-xs outline-none focus:border-[#2b58c8]"
          />
        </div>
      </div>

      {loading && !data ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white py-16 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : data ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.kpis.map((k, idx) => (
              <div
                key={idx}
                className={`rounded-xs border p-4 shadow-2xs ${kpiStyle(k.tone)}`}
              >
                <p className="text-[11px] font-semibold opacity-80">
                  {isAr ? k.labelAr : k.label}
                </p>
                <p className="mt-1.5 text-lg font-bold">{k.value}</p>
                {k.sub && <p className="mt-0.5 text-[11px] opacity-70">{k.sub}</p>}
              </div>
            ))}
          </div>

          {/* Chart Overview */}
          {data.chartSeries.length > 0 && (
            <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
              <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-slate-700">
                <BarChart3 className="h-4 w-4 text-[#2b58c8]" />
                <span>{isAr ? "التحليل البياني" : "Visual Breakdown"}</span>
              </div>
              <div className="space-y-2.5">
                {data.chartSeries.map((pt) => {
                  const pct = Math.max(
                    3,
                    Math.round((Math.abs(pt.value) / maxChartVal) * 100)
                  );
                  return (
                    <div key={pt.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">{pt.label}</span>
                        <span className="font-mono font-bold text-slate-900">
                          {pt.value.toFixed(2)}
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full ${
                            pt.value < 0 ? "bg-rose-500" : "bg-[#2b58c8]"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Report Table */}
          <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
              <h2 className="text-xs font-bold uppercase text-slate-800">
                {currentOpt ? (isAr ? currentOpt.titleAr : currentOpt.title) : "Report"}
              </h2>
              <span className="text-[11px] text-slate-500">
                {filteredRows.length} {isAr ? "سجل" : "rows"}
              </span>
            </div>
            <table className="w-full min-w-[700px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                  {data.columns.map((col, idx) => (
                    <th key={idx} className="px-3.5 py-2.5 text-start">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={Math.max(1, data.columns.length)}
                      className="py-12 text-center text-xs text-slate-400"
                    >
                      {isAr
                        ? "لا توجد بيانات في هذه الفترة."
                        : "No report records found for the selected period."}
                    </td>
                  </tr>
                ) : (
                  filteredRows.map((row, rIdx) => (
                    <tr key={rIdx} className="hover:bg-slate-50">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-3.5 py-2.5 text-xs ${
                            /^-?\d+\.\d{2}$/.test(cell)
                              ? "font-mono font-semibold text-slate-800"
                              : "text-slate-700"
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </div>
  );
}
