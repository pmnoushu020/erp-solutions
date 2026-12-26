"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckSquare,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";
import { useWorkspace } from "@/components/WorkspaceProvider";
import {
  buildEmptyPermissions,
  PERMISSION_ACTIONS,
  PERMISSION_MODULES,
  type ActionKey,
  type ModuleKey,
  type RolePermissionMatrix,
} from "@/lib/employees";

interface RoleRecord {
  id: string;
  name: string;
  nameAr: string | null;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  employeeCount: number;
  permissions: RolePermissionMatrix;
}

export default function EmployeeRolesPage() {
  const { locale, t } = useLanguage();
  const { arabicEnabled } = useWorkspace();
  const isAr = locale === "ar";

  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [permissions, setPermissions] = useState<RolePermissionMatrix>(() =>
    buildEmptyPermissions(false)
  );

  const loadRoles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/employees/roles", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to load roles.");
        return;
      }
      setRoles(Array.isArray(data.roles) ? data.roles : []);
    } catch {
      setError(isAr ? "تعذر تحميل الأدوار" : "Failed to load roles.");
    } finally {
      setLoading(false);
    }
  }, [isAr]);

  useEffect(() => {
    void loadRoles();
  }, [loadRoles]);

  const openAdd = () => {
    setEditingId(null);
    setName("");
    setNameAr("");
    setDescription("");
    setIsActive(true);
    setPermissions(buildEmptyPermissions(false));
    setError(null);
    setShowModal(true);
  };

  const openEdit = (r: RoleRecord) => {
    setEditingId(r.id);
    setName(r.name);
    setNameAr(r.nameAr ?? "");
    setDescription(r.description ?? "");
    setIsActive(r.isActive);
    setPermissions(JSON.parse(JSON.stringify(r.permissions)));
    setError(null);
    setShowModal(true);
  };

  const togglePerm = (mod: ModuleKey, act: ActionKey) => {
    setPermissions((prev) => ({
      ...prev,
      [mod]: { ...prev[mod], [act]: !prev[mod][act] },
    }));
  };

  const toggleModuleAll = (mod: ModuleKey, val: boolean) => {
    setPermissions((prev) => {
      const updated = { ...prev[mod] };
      for (const a of PERMISSION_ACTIONS) {
        updated[a.key] = val;
      }
      return { ...prev, [mod]: updated };
    });
  };

  const countGranted = (matrix: RolePermissionMatrix) => {
    let total = 0;
    for (const m of PERMISSION_MODULES) {
      for (const a of PERMISSION_ACTIONS) {
        if (matrix[m.key]?.[a.key]) total += 1;
      }
    }
    return total;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        editingId ? `/api/employees/roles/${editingId}` : "/api/employees/roles",
        {
          method: editingId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            nameAr: nameAr.trim() || null,
            description: description.trim() || null,
            isActive,
            permissions,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save role.");
        return;
      }
      setShowModal(false);
      await loadRoles();
      setNotice(isAr ? "تم حفظ الدور والصلاحيات." : "Role & permissions saved.");
      setTimeout(() => setNotice(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: RoleRecord) => {
    if (
      !window.confirm(
        isAr ? `حذف الدور "${r.name}"؟` : `Delete role "${r.name}"?`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/employees/roles/${r.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error || "Cannot delete role.");
      return;
    }
    await loadRoles();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            {isAr ? "إدارة أدوار الموظفين" : "Manage Employee Roles"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAr
              ? "تعريف الأدوار الوظيفية ومصفوفة الصلاحيات عبر جميع وحدات النظام."
              : "Define job roles and granular access permissions across all ERP modules."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/employees/users"
            className="inline-flex items-center gap-1.5 rounded-xs border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Users className="h-4 w-4 text-[#2b58c8]" />
            <span>{isAr ? "المستخدمون والصلاحيات" : "Users & Access"}</span>
          </Link>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xs bg-[#2b58c8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2349a8]"
          >
            <Plus className="h-4 w-4" />
            <span>{isAr ? "إضافة دور جديد" : "Add New Role"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xs border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xs border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xs border border-slate-200 bg-white py-16 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{t.common.loading}</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {roles.map((r) => {
            const granted = countGranted(r.permissions);
            const totalPossible = PERMISSION_MODULES.length * PERMISSION_ACTIONS.length;
            return (
              <div
                key={r.id}
                className="flex flex-col justify-between rounded-xs border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-[#2b58c8]" />
                      <div>
                        <h2 className="text-sm font-bold text-slate-900">
                          {isAr && r.nameAr ? r.nameAr : r.name}
                        </h2>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px]">
                          {r.isSystem && (
                            <span className="rounded-xs bg-blue-50 px-1.5 py-0.5 font-semibold text-[#2b58c8]">
                              {isAr ? "دور نظام" : "System"}
                            </span>
                          )}
                          <span
                            className={`rounded-xs px-1.5 py-0.5 font-semibold ${
                              r.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {r.isActive
                              ? isAr ? "نشط" : "Active"
                              : isAr ? "معطل" : "Inactive"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(r)}
                        className="rounded-xs p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        title={isAr ? "تعديل الصلاحيات" : "Edit Permissions"}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!r.isSystem && (
                        <button
                          type="button"
                          onClick={() => void handleDelete(r)}
                          className="rounded-xs p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                          title={isAr ? "حذف" : "Delete"}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600">
                    {r.description || (isAr ? "لا يوجد وصف" : "No description")}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Users className="h-3.5 w-3.5 text-slate-400" />
                    <strong>{r.employeeCount}</strong>{" "}
                    {isAr ? "موظف معين" : "assigned employee(s)"}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#2b58c8]">
                    <CheckSquare className="h-3.5 w-3.5" />
                    {granted}/{totalPossible} {isAr ? "صلاحية" : "permissions"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Role + Permission Matrix Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleSave}
            className="max-h-[92vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-lg bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {editingId
                  ? isAr ? "تعديل الدور والصلاحيات" : "Edit Role & Permissions"
                  : isAr ? "إنشاء دور جديد" : "Create Employee Role"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-xs p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className={`grid grid-cols-1 gap-3 ${arabicEnabled ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  {arabicEnabled ? (isAr ? "اسم الدور (EN)" : "Role Name (EN)") : "Role Name"} *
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
                    {isAr ? "اسم الدور (AR)" : "Role Name (AR)"}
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
              <div className="flex items-end pb-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#2b58c8]"
                  />
                  <span>{isAr ? "دور نشط" : "Active Role"}</span>
                </label>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {isAr ? "الوصف" : "Description"}
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xs border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase text-slate-700">
                {isAr ? "مصفوفة الصلاحيات" : "Module Permissions Matrix"}
              </h4>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPermissions(buildEmptyPermissions(true))}
                  className="rounded-xs border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#2b58c8] hover:bg-blue-50"
                >
                  {isAr ? "تحديد الكل" : "Grant All"}
                </button>
                <button
                  type="button"
                  onClick={() => setPermissions(buildEmptyPermissions(false))}
                  className="rounded-xs border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  {isAr ? "إلغاء الكل" : "Clear All"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xs border border-slate-200">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#f4f6f9] text-[11px] font-bold uppercase text-slate-600">
                    <th className="px-3 py-2.5 text-start">{isAr ? "الوحدة" : "Module"}</th>
                    {PERMISSION_ACTIONS.map((a) => (
                      <th key={a.key} className="px-3 py-2.5 text-center">
                        {isAr ? a.labelAr : a.label}
                      </th>
                    ))}
                    <th className="px-3 py-2.5 text-center">{isAr ? "الكل" : "All"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {PERMISSION_MODULES.map((m) => {
                    const allChecked = PERMISSION_ACTIONS.every(
                      (a) => permissions[m.key]?.[a.key]
                    );
                    return (
                      <tr key={m.key} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-semibold text-slate-800">
                          {isAr ? m.labelAr : m.label}
                        </td>
                        {PERMISSION_ACTIONS.map((a) => (
                          <td key={a.key} className="px-3 py-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(permissions[m.key]?.[a.key])}
                              onChange={() => togglePerm(m.key, a.key)}
                              className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#2b58c8]"
                            />
                          </td>
                        ))}
                        <td className="px-3 py-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={(e) => toggleModuleAll(m.key, e.target.checked)}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-[#5cb071]"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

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
