"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Mail, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { SmtpConfig } from "@/lib/system-settings";

export default function SmtpSettingsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [smtp, setSmtp] = useState<SmtpConfig>({
    enabled: false,
    driver: "SMTP",
    host: "",
    port: 587,
    encryption: "TLS",
    username: "",
    password: "",
    fromName: "",
    fromEmail: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/smtp", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.smtp) setSmtp(d.smtp);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings/smtp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smtp }),
      });
      if (res.ok) {
        setNotice(isAr ? "تم حفظ إعدادات البريد SMTP." : "SMTP settings saved.");
        setTimeout(() => setNotice(null), 3000);
      }
    } finally {
      setSaving(false);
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
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إعدادات SMTP" : "SMTP Settings"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "إعداد خادم البريد الصادر لإرسال الفواتير والتنبيهات التلقائية."
              : "Configure outgoing mail server for automated invoice emails and reminder rules."}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
          <span>{isAr ? "حفظ الإعدادات" : "Save SMTP Settings"}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Mail className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "خادم البريد الصادر" : "Outgoing Mail Server"}</span>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={smtp.enabled}
              onChange={(e) => setSmtp({ ...smtp, enabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#5cb071]"
            />
            <span>{isAr ? "تفعيل الإرسال" : "Enable Outgoing Email"}</span>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Driver</label>
            <select
              value={smtp.driver}
              onChange={(e) =>
                setSmtp({ ...smtp, driver: e.target.value as SmtpConfig["driver"] })
              }
              className="w-full rounded-xs border border-slate-300 bg-white px-3 py-2 text-xs"
            >
              <option value="SMTP">Custom SMTP</option>
              <option value="SENDGRID">SendGrid</option>
              <option value="MAILGUN">Mailgun</option>
              <option value="SES">Amazon SES</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">SMTP Host</label>
            <input
              type="text"
              value={smtp.host}
              onChange={(e) => setSmtp({ ...smtp, host: e.target.value })}
              placeholder="smtp.office365.com"
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Port</label>
              <input
                type="number"
                value={smtp.port}
                onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) || 587 })}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs font-mono"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Encryption</label>
              <select
                value={smtp.encryption}
                onChange={(e) =>
                  setSmtp({
                    ...smtp,
                    encryption: e.target.value as SmtpConfig["encryption"],
                  })
                }
                className="w-full rounded-xs border border-slate-300 bg-white px-2 py-2 text-xs"
              >
                <option value="TLS">TLS</option>
                <option value="SSL">SSL</option>
                <option value="NONE">None</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Username</label>
            <input
              type="text"
              value={smtp.username}
              onChange={(e) => setSmtp({ ...smtp, username: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">Password</label>
            <input
              type="password"
              value={smtp.password}
              onChange={(e) => setSmtp({ ...smtp, password: e.target.value })}
              placeholder="••••••••"
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">From Name</label>
            <input
              type="text"
              value={smtp.fromName}
              onChange={(e) => setSmtp({ ...smtp, fromName: e.target.value })}
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">From Email</label>
            <input
              type="email"
              value={smtp.fromEmail}
              onChange={(e) => setSmtp({ ...smtp, fromEmail: e.target.value })}
              placeholder="billing@company.com"
              className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-xs bg-slate-50 px-3 py-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-[#5cb071]" />
          <span>
            {isAr
              ? "يتم استخدام هذا الخادم عند تفعيل قواعد التذكير التلقائي وقوالب البريد الإلكتروني."
              : "Connected with Email Templates and Auto Reminder Rules."}
          </span>
        </div>
      </div>
    </form>
  );
}
