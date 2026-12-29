"use client";

import React, { useEffect, useState } from "react";
import { Check, CreditCard, Loader2, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { PaymentMethodItem } from "@/lib/system-settings";
import { AmountInput } from "@/components/AmountInput";

interface TreasuryOpt {
  id: string;
  name: string;
  nameAr: string | null;
  currency: string;
}

export default function PaymentMethodsSettingsPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [methods, setMethods] = useState<PaymentMethodItem[]>([]);
  const [treasuries, setTreasuries] = useState<TreasuryOpt[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newNameAr, setNewNameAr] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newFee, setNewFee] = useState("0");

  useEffect(() => {
    fetch("/api/settings/payment-methods", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        setMethods(Array.isArray(d.paymentMethods) ? d.paymentMethods : []);
        setTreasuries(Array.isArray(d.treasuries) ? d.treasuries : []);
      })
      .finally(() => setLoading(false));
  }, []);

  const persist = async (next: PaymentMethodItem[]) => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/payment-methods", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethods: next }),
      });
      if (res.ok) {
        setMethods(next);
        setNotice(isAr ? "تم حفظ طرق الدفع." : "Payment methods saved.");
        setTimeout(() => setNotice(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const item: PaymentMethodItem = {
      id: `pm-${Date.now().toString(36)}`,
      code: (newCode.trim() || newName.trim().replace(/\s+/g, "_")).toUpperCase(),
      name: newName.trim(),
      nameAr: newNameAr.trim() || newName.trim(),
      treasuryAccountId: treasuries[0]?.id ?? "",
      feePercent: Number(newFee) || 0,
      isOnline: false,
      isDefault: false,
      isActive: true,
    };
    await persist([...methods, item]);
    setShowAdd(false);
    setNewName("");
    setNewNameAr("");
    setNewCode("");
    setNewFee("0");
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "طرق الدفع" : "Payment Methods"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إدارة وسائل الدفع والتحصيل وربطها بالخزائن والحسابات البنكية."
              : "Configure accepted payment methods, processing fees, and default treasury accounts."}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{isAr ? "إضافة طريقة دفع" : "Add Method"}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void persist(methods)}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{isAr ? "حفظ التغييرات" : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
        <table className="w-full min-w-[700px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
              <th className="px-4 py-3 text-start">{isAr ? "الطريقة" : "Method"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
              <th className="px-4 py-3 text-start">{isAr ? "الخزينة المرتبطة" : "Linked Treasury"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "الرسوم %" : "Fee %"}</th>
              <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Active"}</th>
              <th className="px-4 py-3 text-end">{isAr ? "حذف" : "Remove"}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {methods.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs font-semibold text-slate-900">
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-[#2b58c8]" />
                    <span>{isAr && m.nameAr ? m.nameAr : m.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{m.code}</td>
                <td className="px-4 py-3">
                  <select
                    value={m.treasuryAccountId}
                    onChange={(e) =>
                      setMethods((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, treasuryAccountId: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-xs border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="">{isAr ? "— تلقائي —" : "— Auto / Unlinked —"}</option>
                    {treasuries.map((tr) => (
                      <option key={tr.id} value={tr.id}>
                        {isAr && tr.nameAr ? tr.nameAr : tr.name} ({tr.currency})
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3 text-end font-mono text-xs">
                  {Number(m.feePercent || 0).toFixed(2)}%
                </td>
                <td className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={m.isActive}
                    onChange={(e) =>
                      setMethods((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, isActive: e.target.checked } : x
                        )
                      )
                    }
                    className="h-4 w-4 rounded border-slate-300 text-[#5cb071]"
                  />
                </td>
                <td className="px-4 py-3 text-end">
                  <button
                    type="button"
                    onClick={() =>
                      setMethods((prev) => prev.filter((x) => x.id !== m.id))
                    }
                    className="rounded-xs p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md space-y-4 rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {isAr ? "إضافة طريقة دفع" : "Add Payment Method"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={arabicEnabled ? "" : "col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? "Name (EN) *" : "Payment Method Name *"}
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Name (AR)</label>
                  <input
                    type="text"
                    dir="rtl"
                    value={newNameAr}
                    onChange={(e) => setNewNameAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Code</label>
                <input
                  type="text"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="SADAD / STC_PAY"
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">Fee %</label>
                <AmountInput
                  value={newFee}
                  onChange={(e) => setNewFee(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-end text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                className="rounded-xs bg-[#5cb071] px-5 py-2 text-xs font-semibold text-white"
              >
                {t.common.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
