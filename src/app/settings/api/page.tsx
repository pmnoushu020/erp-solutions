"use client";

import React, { useEffect, useState } from "react";
import { Check, Code2, Copy, Key, Loader2, Plus, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import type { ApiConfigPayload, ApiKeyItem } from "@/lib/system-settings";

export default function ApiSettingsPage() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";

  const [apiCfg, setApiCfg] = useState<ApiConfigPayload>({
    apiEnabled: true,
    webhookUrl: "",
    webhookEvents: ["invoice.created", "payment.received"],
    keys: [],
  });
  const [newKeyName, setNewKeyName] = useState("");
  const [newlyGeneratedToken, setNewlyGeneratedToken] = useState<string | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/api", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.api) setApiCfg(d.api);
      })
      .finally(() => setLoading(false));
  }, []);

  const persist = async (next: ApiConfigPayload) => {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/api", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api: next }),
      });
      if (res.ok) {
        setApiCfg(next);
        setNotice(isAr ? "تم حفظ إعدادات API." : "API settings saved.");
        setTimeout(() => setNotice(null), 2500);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    const raw = `erp_live_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    const item: ApiKeyItem = {
      id: `key-${Date.now().toString(36)}`,
      name: newKeyName.trim(),
      prefix: raw.slice(0, 12),
      tokenPreview: `${raw.slice(0, 12)}...${raw.slice(-4)}`,
      scopes: ["read", "write"],
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    setNewlyGeneratedToken(raw);
    setNewKeyName("");
    await persist({ ...apiCfg, keys: [item, ...apiCfg.keys] });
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
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xs bg-slate-100 text-slate-700">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              {isAr ? "واجهة برمجة التطبيقات (API)" : "API & Webhooks"}
            </h1>
            <p className="text-xs text-slate-500">
              {isAr
                ? "إدارة مفاتيح الربط البرمجي وروابط Webhooks ونقاط الاتصال."
                : "Manage REST API access keys, webhook endpoints, and integration scopes."}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void persist(apiCfg)}
          className="inline-flex items-center gap-1.5 rounded-xs bg-[#5cb071] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4ea062]"
        >
          <Check className="h-3.5 w-3.5" />
          <span>{isAr ? "حفظ الإعدادات" : "Save API Settings"}</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {newlyGeneratedToken && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xs border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <div>
            <strong>{isAr ? "انسخ المفتاح الآن:" : "Copy your new API key now:"}</strong>{" "}
            <code className="ms-1 rounded-xs bg-white px-2 py-0.5 font-mono">
              {newlyGeneratedToken}
            </code>
          </div>
          <button
            type="button"
            onClick={() => navigator.clipboard?.writeText(newlyGeneratedToken)}
            className="inline-flex items-center gap-1 font-semibold text-[#2b58c8] hover:underline"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>{isAr ? "نسخ" : "Copy"}</span>
          </button>
        </div>
      )}

      {/* Generate Key */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Key className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "مفاتيح الوصول (API Keys)" : "API Keys"}</span>
          </h2>
          <form onSubmit={handleGenerateKey} className="flex gap-2">
            <input
              type="text"
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder={isAr ? "اسم التطبيق / التكامل..." : "Integration / key name..."}
              className="rounded-xs border border-slate-300 px-3 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xs bg-[#2b58c8] px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{isAr ? "إنشاء مفتاح" : "Generate Key"}</span>
            </button>
          </form>
        </div>

        {apiCfg.keys.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            {isAr ? "لا توجد مفاتيح API بعد." : "No API keys generated yet."}
          </p>
        ) : (
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                <th className="px-3 py-2 text-start">Name</th>
                <th className="px-3 py-2 text-start">Token</th>
                <th className="px-3 py-2 text-start">Created</th>
                <th className="px-3 py-2 text-end">Revoke</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apiCfg.keys.map((k) => (
                <tr key={k.id}>
                  <td className="px-3 py-2 font-semibold text-slate-800">{k.name}</td>
                  <td className="px-3 py-2 font-mono text-slate-600">{k.tokenPreview}</td>
                  <td className="px-3 py-2 font-mono text-slate-400">
                    {k.createdAt.slice(0, 10)}
                  </td>
                  <td className="px-3 py-2 text-end">
                    <button
                      type="button"
                      onClick={() =>
                        void persist({
                          ...apiCfg,
                          keys: apiCfg.keys.filter((x) => x.id !== k.id),
                        })
                      }
                      className="text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Webhook & Endpoints */}
      <div className="rounded-xs border border-slate-200 bg-white p-5 shadow-2xs space-y-3">
        <h2 className="border-b border-slate-100 pb-2 text-sm font-bold text-slate-800">
          {isAr ? "رابط Webhooks" : "Webhook Endpoint"}
        </h2>
        <input
          type="url"
          value={apiCfg.webhookUrl}
          onChange={(e) => setApiCfg({ ...apiCfg, webhookUrl: e.target.value })}
          placeholder="https://your-service.example.com/webhooks/erp"
          className="w-full rounded-xs border border-slate-300 px-3 py-2 font-mono text-xs"
        />
        <div className="rounded-xs bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1">
          <p className="font-bold text-slate-700">Available REST Endpoints:</p>
          <p className="font-mono">GET /api/workspace · GET/POST /api/sales/invoices · GET/POST /api/finance/accounts</p>
          <p className="font-mono">GET/POST /api/employees · GET /api/reports/[section] · GET/POST /api/templates/[section]</p>
        </div>
      </div>
    </div>
  );
}
