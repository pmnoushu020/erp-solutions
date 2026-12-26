"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BellRing, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import type { AutoReminderRuleItem, EmailTemplateItem } from "@/lib/templates";

const TRIGGER_LABELS: Record<
  AutoReminderRuleItem["triggerEvent"],
  { en: string; ar: string }
> = {
  INVOICE_DUE_SOON: { en: "Invoice Due Soon", ar: "اقتراب استحقاق فاتورة مبيعات" },
  INVOICE_OVERDUE: { en: "Invoice Overdue", ar: "تأخر سداد فاتورة مبيعات" },
  ESTIMATE_EXPIRING: { en: "Estimate Expiring", ar: "قرب انتهاء عرض السعر" },
  BILL_DUE_SOON: { en: "Purchase Bill Due Soon", ar: "استحقاق فاتورة مورد" },
  LOW_STOCK: { en: "Low Stock Threshold Reached", ar: "انخفاض المخزون للحد الأدنى" },
  RECURRING_UPCOMING: { en: "Upcoming Recurring Invoice", ar: "موعد فاتورة متكررة قادم" },
};

export default function AutoReminderRulesPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [items, setItems] = useState<AutoReminderRuleItem[]>([]);
  const [emailTemplates, setEmailTemplates] = useState<EmailTemplateItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [triggerEvent, setTriggerEvent] =
    useState<AutoReminderRuleItem["triggerEvent"]>("INVOICE_DUE_SOON");
  const [daysOffset, setDaysOffset] = useState("-3");
  const [channel, setChannel] = useState<AutoReminderRuleItem["channel"]>("BOTH");
  const [emailTemplateId, setEmailTemplateId] = useState("");
  const [recipients, setRecipients] = useState("Client Email");
  const [isActive, setIsActive] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/templates/reminders", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setItems(Array.isArray(data.items) ? data.items : []);
        setEmailTemplates(
          Array.isArray(data.allSections?.email) ? data.allSections.email : []
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setTriggerEvent("INVOICE_DUE_SOON");
    setDaysOffset("-3");
    setChannel("BOTH");
    setEmailTemplateId(emailTemplates[0]?.id || "");
    setRecipients("Client Email");
    setIsActive(true);
    setShowModal(true);
  };

  const openEdit = (item: AutoReminderRuleItem) => {
    setEditingId(item.id);
    setName(item.name);
    setNameAr(item.nameAr || "");
    setTriggerEvent(item.triggerEvent);
    setDaysOffset(String(item.daysOffset));
    setChannel(item.channel);
    setEmailTemplateId(item.emailTemplateId || "");
    setRecipients(item.recipients || "");
    setIsActive(item.isActive);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/templates/reminders", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          name: name.trim(),
          nameAr: nameAr.trim() || name.trim(),
          triggerEvent,
          daysOffset: Number(daysOffset) || 0,
          channel,
          emailTemplateId,
          recipients: recipients.trim(),
          isActive,
        }),
      });
      if (res.ok) {
        setShowModal(false);
        await load();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleRule = async (item: AutoReminderRuleItem) => {
    await fetch("/api/templates/reminders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    await load();
  };

  const handleDelete = async (item: AutoReminderRuleItem) => {
    if (!window.confirm(isAr ? `حذف "${item.name}"؟` : `Delete "${item.name}"?`)) return;
    await fetch(`/api/templates/reminders?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    });
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "قواعد التذكير التلقائي" : "Auto Reminder Rules"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "ضبط تنبيهات الفواتير المستحقة والمتأخرة وفواتير الموردين والمخزون المنخفض."
              : "Configure automated reminders connected to Email Templates across invoices, supplier bills, and stock alerts."}
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Plus className="h-4 w-4" />
          <span>{isAr ? "إنشاء قاعدة تذكير" : "Create Reminder Rule"}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-slate-200 bg-white shadow-2xs">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "القاعدة" : "Rule Name"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الحدث" : "Trigger"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الأيام" : "Offset (Days)"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "القناة" : "Channel"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "المستلمون" : "Recipients"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Active"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((item) => {
                const trg = TRIGGER_LABELS[item.triggerEvent] ?? {
                  en: item.triggerEvent,
                  ar: item.triggerEvent,
                };
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-semibold text-slate-900 text-xs">
                        <BellRing className="h-3.5 w-3.5 text-[#2b58c8]" />
                        <span>{isAr && item.nameAr ? item.nameAr : item.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {isAr ? trg.ar : trg.en}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-slate-800">
                      {item.daysOffset > 0 ? `+${item.daysOffset}` : item.daysOffset}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{item.channel}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{item.recipients}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => void toggleRule(item)}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          item.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {item.isActive
                          ? isAr ? "مفعل" : "Active"
                          : isAr ? "معطل" : "Paused"}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-end">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="rounded-xs p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(item)}
                          className="rounded-xs p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg space-y-4 rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل قاعدة التذكير" : "Edit Reminder Rule"
                  : isAr ? "إنشاء قاعدة تذكير جديدة" : "Create Auto Reminder Rule"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={arabicEnabled ? "" : "sm:col-span-2"}>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "اسم القاعدة (EN)" : "Rule Name (EN)") : "Rule Name"} *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              {arabicEnabled && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {isAr ? "اسم القاعدة (AR)" : "Rule Name (AR)"}
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={nameAr}
                    onChange={(e) => setNameAr(e.target.value)}
                    className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الحدث" : "Trigger Event"}
                </label>
                <select
                  value={triggerEvent}
                  onChange={(e) =>
                    setTriggerEvent(e.target.value as AutoReminderRuleItem["triggerEvent"])
                  }
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {(Object.keys(TRIGGER_LABELS) as AutoReminderRuleItem["triggerEvent"][]).map(
                    (k) => (
                      <option key={k} value={k}>
                        {isAr ? TRIGGER_LABELS[k].ar : TRIGGER_LABELS[k].en}
                      </option>
                    )
                  )}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "الإزاحة بالأيام (- قبل / + بعد)" : "Days Offset (- before / + after)"}
                </label>
                <input
                  type="number"
                  value={daysOffset}
                  onChange={(e) => setDaysOffset(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "قناة التنبيه" : "Channel"}
                </label>
                <select
                  value={channel}
                  onChange={(e) =>
                    setChannel(e.target.value as AutoReminderRuleItem["channel"])
                  }
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="BOTH">Email & In-App</option>
                  <option value="EMAIL">Email Only</option>
                  <option value="IN_APP">In-App Notification</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {isAr ? "قالب البريد المرتبط" : "Email Template"}
                </label>
                <select
                  value={emailTemplateId}
                  onChange={(e) => setEmailTemplateId(e.target.value)}
                  className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="">{isAr ? "— افتراضي —" : "— Default —"}</option>
                  {emailTemplates.map((et) => (
                    <option key={et.id} value={et.id}>
                      {isAr && et.nameAr ? et.nameAr : et.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "المستلمون" : "Recipients"}
              </label>
              <input
                type="text"
                value={recipients}
                onChange={(e) => setRecipients(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
              />
              <span>{isAr ? "تفعيل القاعدة" : "Rule Active"}</span>
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xs bg-[#5cb071] px-5 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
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
