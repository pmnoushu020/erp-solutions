"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Coins,
  CreditCard,
  Loader2,
  Receipt,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type {
  AiCreditPackage,
  AiPurchaseRecord,
  AiUsageRecord,
} from "@/lib/ai-assistant";

interface TreasuryItem {
  id: string;
  name: string;
  nameAr: string | null;
  type: string;
  currency: string;
  currentBalance: number;
}

export default function AiPlansPurchasePage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState("SAR");
  const [creditsBalance, setCreditsBalance] = useState(0);
  const [totalPurchased, setTotalPurchased] = useState(0);
  const [totalUsed, setTotalUsed] = useState(0);
  const [unlockedTier, setUnlockedTier] = useState<"standard" | "pro">("standard");
  const [packages, setPackages] = useState<AiCreditPackage[]>([]);
  const [purchases, setPurchases] = useState<AiPurchaseRecord[]>([]);
  const [recentUsage, setRecentUsage] = useState<AiUsageRecord[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryItem[]>([]);

  // Checkout Modal
  const [selectedPkg, setSelectedPkg] = useState<AiCreditPackage | null>(null);
  const [treasuryId, setTreasuryId] = useState("");
  const [recordExpense, setRecordExpense] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ai", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setCurrency(data.currency || "SAR");
      setCreditsBalance(data.creditsBalance ?? 0);
      setTotalPurchased(data.totalPurchased ?? 0);
      setTotalUsed(data.totalUsed ?? 0);
      setUnlockedTier(data.unlockedTier === "pro" ? "pro" : "standard");
      setPackages(Array.isArray(data.packages) ? data.packages : []);
      setPurchases(Array.isArray(data.purchases) ? data.purchases : []);
      setRecentUsage(Array.isArray(data.recentUsage) ? data.recentUsage : []);
      const trs = Array.isArray(data.treasuries) ? data.treasuries : [];
      setTreasuries(trs);
      if (trs.length > 0) setTreasuryId(trs[0].id);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPkg) return;
    setPurchasing(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          packageId: selectedPkg.id,
          treasuryAccountId: treasuryId || null,
          recordExpense: Boolean(treasuryId && recordExpense),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Purchase failed.");
        return;
      }
      setNotice(
        isAr
          ? `تم شراء ${selectedPkg.nameAr} (+${selectedPkg.credits} نقطة) بنجاح!`
          : `Purchased ${selectedPkg.name} (+${selectedPkg.credits} AI Credits)!`
      );
      setSelectedPkg(null);
      await loadData();
    } finally {
      setPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            {isAr ? "شراء نقاط الذكاء الاصطناعي وفتح النماذج" : "AI Credits & Model Plans"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "اشترِ رصيد النقاط لاستخدام Claude وGemini وGPT داخل التطبيق مع تسجيل الفاتورة والمصروف بالخزينة."
              : "Purchase AI query credits to unlock Claude Sonnet 4, Gemini 2.5 Pro, and GPT-4o with optional Treasury & Expense posting."}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/reports/aic-consumption"
            className="rounded-xs border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isAr ? "تقرير استهلاك AIC" : "AIC Consumption Report"}
          </Link>
          <Link
            href="/ai-assistant"
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{isAr ? "العودة للمحادثة" : "Back to AI Chat"}</span>
          </Link>
        </div>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">{isAr ? "الرصيد الحالي" : "Available Credits"}</p>
          <p className="mt-1 text-xl font-bold text-emerald-700">{creditsBalance}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">{isAr ? "إجمالي المشتراة" : "Total Purchased"}</p>
          <p className="mt-1 text-xl font-bold text-[#2b58c8]">{totalPurchased}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">{isAr ? "النقاط المستهلكة" : "Total Consumed"}</p>
          <p className="mt-1 text-xl font-bold text-slate-900">{totalUsed}</p>
        </div>
        <div className="rounded-xs border border-slate-200 bg-white p-4 shadow-2xs">
          <p className="text-xs text-slate-500">{isAr ? "المستوى المفتوح" : "Unlocked Model Tier"}</p>
          <p className="mt-1 text-sm font-bold text-purple-700">
            {unlockedTier === "pro"
              ? isAr ? "Pro (جميع النماذج)" : "Pro (All Claude, Gemini & GPT)"
              : isAr ? "Standard (الأساسية)" : "Standard (Flash, Haiku, Mini)"}
          </p>
        </div>
      </div>

      {/* Packages */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            className={`relative flex flex-col justify-between rounded-xs border bg-white p-6 shadow-2xs ${
              pkg.popular ? "border-[#2b58c8] ring-1 ring-[#2b58c8]" : "border-slate-200"
            }`}
          >
            {pkg.popular && (
              <span className="absolute end-4 top-4 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-[#2b58c8]">
                <Sparkles className="h-3 w-3" />
                {isAr ? "الأكثر طلباً" : "Most Popular"}
              </span>
            )}
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {isAr ? pkg.nameAr : pkg.name}
                </h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold text-slate-900">{pkg.price}</span>
                  <span className="text-xs font-bold text-slate-500">{currency}</span>
                </div>
                <p className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                  <Coins className="h-3.5 w-3.5" />
                  <span>
                    +{pkg.credits.toLocaleString()} {isAr ? "نقطة" : "AI Credits"}
                  </span>
                </p>
              </div>

              <ul className="space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                {(isAr ? pkg.featuresAr : pkg.features).map((f, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setSelectedPkg(pkg)}
              className={`mt-6 flex w-full items-center justify-center gap-2 rounded-xs px-4 py-2.5 text-xs font-semibold text-white transition ${
                pkg.popular
                  ? "bg-[#2b58c8] hover:bg-[#2349a8]"
                  : "bg-[#5cb071] hover:bg-[#4ea062]"
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{isAr ? "شراء الباقة الآن" : "Purchase Package"}</span>
            </button>
          </div>
        ))}
      </div>

      {/* Purchase History & Recent Usage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Receipt className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "سجل المشتريات" : "Credit Purchase History"}</span>
          </h3>
          {purchases.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {isAr ? "لا توجد عمليات شراء بعد." : "No AI credit purchases recorded yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                    <th className="px-3 py-2 text-start">Ref</th>
                    <th className="px-3 py-2 text-start">Package</th>
                    <th className="px-3 py-2 text-end">Credits</th>
                    <th className="px-3 py-2 text-end">Amount</th>
                    <th className="px-3 py-2 text-start">Treasury</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono font-semibold text-[#2b58c8]">{p.invoiceRef}</td>
                      <td className="px-3 py-2 font-medium text-slate-900">{p.packageName}</td>
                      <td className="px-3 py-2 text-end font-bold text-emerald-700">+{p.credits}</td>
                      <td className="px-3 py-2 text-end">{p.amount} {p.currency}</td>
                      <td className="px-3 py-2 text-slate-500">{p.treasuryName || "Direct"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Coins className="h-4 w-4 text-emerald-600" />
            <span>{isAr ? "آخر استعلامات AI" : "Recent AI Query Usage"}</span>
          </h3>
          {recentUsage.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">
              {isAr ? "لا توجد استعلامات مسجلة بعد." : "No AI queries recorded yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-600">
                    <th className="px-3 py-2 text-start">User</th>
                    <th className="px-3 py-2 text-start">Model</th>
                    <th className="px-3 py-2 text-start">Query</th>
                    <th className="px-3 py-2 text-end">Credits</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentUsage.slice(0, 10).map((u) => (
                    <tr key={u.id}>
                      <td className="px-3 py-2 font-medium text-slate-800">{u.userName}</td>
                      <td className="px-3 py-2 font-mono text-[11px] text-[#2b58c8]">{u.modelId}</td>
                      <td className="max-w-[200px] truncate px-3 py-2 text-slate-600">{u.question}</td>
                      <td className="px-3 py-2 text-end font-semibold text-rose-600">-{u.creditsUsed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Purchase Checkout Modal */}
      {selectedPkg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-xs border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <CreditCard className="h-4 w-4 text-[#2b58c8]" />
                <span>{isAr ? "تأكيد شراء الباقة" : "Confirm AI Credit Purchase"}</span>
              </h2>
              <button
                type="button"
                onClick={() => setSelectedPkg(null)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPurchase} className="space-y-4 p-5 text-xs">
              <div className="rounded-xs border border-blue-200 bg-blue-50/60 p-3.5 space-y-1">
                <p className="font-bold text-slate-900">
                  {isAr ? selectedPkg.nameAr : selectedPkg.name}
                </p>
                <p className="text-slate-600">
                  +{selectedPkg.credits.toLocaleString()} AI Credits ·{" "}
                  <strong>
                    {selectedPkg.price} {currency}
                  </strong>
                </p>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  {isAr ? "حساب الخزينة / البنك للدفع (اختياري)" : "Pay From Treasury / Bank Account (Optional)"}
                </label>
                <select
                  value={treasuryId}
                  onChange={(e) => setTreasuryId(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— بدون خصم من الخزينة —" : "— Direct Allocation (No Treasury Deduction) —"}</option>
                  {treasuries.map((t) => (
                    <option key={t.id} value={t.id}>
                      {isAr && t.nameAr ? t.nameAr : t.name} ({t.currentBalance.toFixed(2)} {t.currency})
                    </option>
                  ))}
                </select>
              </div>

              {treasuryId && (
                <label className="flex cursor-pointer items-center gap-2 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={recordExpense}
                    onChange={(e) => setRecordExpense(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                  />
                  <span>
                    {isAr
                      ? "تسجيل كمصروف وخصم المبلغ من رصيد الخزينة تلقائياً"
                      : "Record Expense & deduct amount from Treasury balance automatically"}
                  </span>
                </label>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setSelectedPkg(null)}
                  className="rounded-xs border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  {isAr ? "إلغاء" : "Cancel"}
                </button>
                <button
                  type="submit"
                  disabled={purchasing}
                  className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-5 py-2 font-semibold text-white hover:bg-[#4ea062]"
                >
                  {purchasing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{isAr ? "إتمام الشراء" : "Complete Purchase"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
