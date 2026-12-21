"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface ParentCostCenterSummary {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
}

interface CostCenterRecord {
  id: string;
  code: string;
  name: string;
  nameAr: string | null;
  parentId: string | null;
  parent: ParentCostCenterSummary | null;
  description: string | null;
  isActive: boolean;
}

export default function CostCentersPage() {
  const { locale, t } = useLanguage();
  const isAr = locale === "ar";

  const [costCenters, setCostCenters] = useState<CostCenterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [parentId, setParentId] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/accounting/cost-centers", {
        cache: "no-store",
      });
      const data = await res.json();
      setCostCenters(Array.isArray(data.costCenters) ? data.costCenters : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openAdd = () => {
    setEditingId(null);
    setCode("");
    setName("");
    setNameAr("");
    setParentId("");
    setDescription("");
    setStatus("ACTIVE");
    setError(null);
    setShowModal(true);
  };

  const openEdit = (cc: CostCenterRecord) => {
    setEditingId(cc.id);
    setCode(cc.code);
    setName(cc.name);
    setNameAr(cc.nameAr || "");
    setParentId(cc.parentId || "");
    setDescription(cc.description || "");
    setStatus(cc.isActive ? "ACTIVE" : "INACTIVE");
    setError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editingId
        ? `/api/accounting/cost-centers/${editingId}`
        : "/api/accounting/cost-centers";
      const res = await fetch(url, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          nameAr,
          parentId: parentId || null,
          description,
          status,
          isActive: status === "ACTIVE",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to save cost center.");
        return;
      }
      setShowModal(false);
      await loadData();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (
      !window.confirm(
        isAr ? "هل تريد حذف مركز التكلفة؟" : "Delete this cost center?"
      )
    ) {
      return;
    }
    await fetch(`/api/accounting/cost-centers/${id}`, { method: "DELETE" });
    await loadData();
  };

  const parentOptions = costCenters.filter((c) => c.id !== editingId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">
          {isAr ? "مراكز التكلفة" : "Cost Centers"}
        </h1>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>{isAr ? "إضافة مركز تكلفة" : "Add Cost Center"}</span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white p-12 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="px-4 py-3 text-start">{isAr ? "الرمز" : "Code"}</th>
                <th className="px-4 py-3 text-start">{isAr ? "الاسم" : "Name"}</th>
                <th className="px-4 py-3 text-start">
                  {isAr ? "مركز التكلفة الرئيسي" : "Parent Cost Center"}
                </th>
                <th className="px-4 py-3 text-start">{isAr ? "الوصف" : "Description"}</th>
                <th className="px-4 py-3 text-center">{isAr ? "الحالة" : "Status"}</th>
                <th className="px-4 py-3 text-end">{isAr ? "إجراءات" : "Actions"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {costCenters.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-sm text-slate-500">
                    {isAr
                      ? "لا توجد مراكز تكلفة بعد."
                      : 'No cost centers yet. Click "Add Cost Center" to create one.'}
                  </td>
                </tr>
              ) : (
                costCenters.map((cc) => (
                  <tr key={cc.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                      {cc.code}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {isAr && cc.nameAr ? cc.nameAr : cc.name}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {cc.parent
                        ? `${cc.parent.code} — ${
                            isAr && cc.parent.nameAr
                              ? cc.parent.nameAr
                              : cc.parent.name
                          }`
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {cc.description || "—"}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          cc.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {cc.isActive
                          ? isAr
                            ? "نشط"
                            : "Active"
                          : isAr
                            ? "غير نشط"
                            : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEdit(cc)}
                          className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(cc.id)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr
                    ? "تعديل مركز التكلفة"
                    : "Edit Cost Center"
                  : isAr
                    ? "إضافة مركز تكلفة"
                    : "Add Cost Center"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الرمز" : "Code"} *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="CC-01"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  {isAr ? "الحالة" : "Status"}
                </label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as "ACTIVE" | "INACTIVE")
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ACTIVE">{isAr ? "نشط" : "Active"}</option>
                  <option value="INACTIVE">{isAr ? "غير نشط" : "Inactive"}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "مركز التكلفة الرئيسي (الأب)" : "Parent Cost Center"}
              </label>
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">
                  {isAr ? "بدون (مركز تكلفة رئيسي)" : "None (Top Level)"}
                </option>
                {parentOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} — {isAr && p.nameAr ? p.nameAr : p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الاسم (إنجليزي)" : "Name (English)"} *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الاسم (عربي)" : "Name (Arabic)"}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                {isAr ? "الوصف" : "Description"}
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                {t.common.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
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
